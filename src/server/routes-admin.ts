// src/server/routes-admin.ts
import { Router } from "express";
import { desc, eq, or } from "drizzle-orm";
import { db } from "../db/index.ts";
import {
  auditLogs,
  classes,
  examResults,
  exams,
  examSessions,
  learningObjectives,
  questionBanks,
  questions,
  schools,
  settings,
  students,
  subjects,
  teachers,
  users,
} from "../db/schema.ts";
import {
  AuthRequest,
  authenticateBearerToken,
  hashPassword,
  requireAuth,
  requireRole,
  signSessionToken,
  verifyPassword,
} from "./auth.ts";
import { ensureSeeded } from "./seed.ts";

export const adminRouter = Router();

// Public Login (Username/Email/NISN + Password)
adminRouter.post("/auth/login", async (req, res) => {
  try {
    await ensureSeeded();
    const { identifier, password } = req.body as { identifier?: string; password?: string };
    if (!identifier || !password) {
      return res.status(400).json({ error: "Username/Email dan password wajib diisi." });
    }

    const cleanId = identifier.trim().toLowerCase();
    const [found] = await db
      .select()
      .from(users)
      .where(or(eq(users.email, cleanId), eq(users.username, cleanId)))
      .limit(1);

    if (!found || !found.isActive || !verifyPassword(password, found.passwordHash)) {
      return res.status(401).json({ error: "Kredensial tidak valid atau akun dinonaktifkan." });
    }

    await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, found.id));

    const token = signSessionToken({
      userId: found.id,
      uid: found.uid,
      role: found.role as "SUPER_ADMIN" | "ADMIN_SEKOLAH" | "GURU" | "SISWA",
    });

    res.json({
      token,
      user: {
        id: found.id,
        uid: found.uid,
        schoolId: found.schoolId,
        username: found.username,
        email: found.email,
        fullName: found.fullName,
        role: found.role,
        avatarUrl: found.avatarUrl,
      },
    });
  } catch (err: unknown) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Terjadi kesalahan saat proses login." });
  }
});

// Firebase Auth Google Sign-In Session Exchange
adminRouter.post("/auth/firebase", async (req, res) => {
  try {
    await ensureSeeded();
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Token Firebase tidak ditemukan." });
    }
    const idToken = authHeader.slice(7).trim();
    const user = await authenticateBearerToken(idToken);
    if (!user) {
      return res.status(401).json({ error: "Verifikasi token Google/Firebase gagal." });
    }

    const token = signSessionToken({
      userId: user.id,
      uid: user.uid,
      role: user.role,
    });

    res.json({ token, user });
  } catch (err: unknown) {
    console.error("Firebase auth error:", err);
    res.status(500).json({ error: "Gagal memverifikasi sesi Google." });
  }
});

adminRouter.get("/auth/me", requireAuth, async (req: AuthRequest, res) => {
  res.json({ user: req.currentUser });
});

// Dashboard Summary
adminRouter.get("/dashboard", requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeeded();
    const user = req.currentUser!;

    const [allSchools, allUsers, allClasses, allSubjects, allBanks, allQuestions, allExams, allSessions, allResults] =
      await Promise.all([
        db.select().from(schools),
        db.select({ id: users.id, role: users.role, schoolId: users.schoolId, isActive: users.isActive }).from(users),
        db.select().from(classes),
        db.select().from(subjects),
        db.select().from(questionBanks),
        db.select({ id: questions.id, questionType: questions.questionType, cognitiveLevel: questions.cognitiveLevel, difficulty: questions.difficulty, isHots: questions.isHots }).from(questions),
        db.select().from(exams).orderBy(desc(exams.createdAt)),
        db.select().from(examSessions).orderBy(desc(examSessions.startedAt)),
        db.select().from(examResults),
      ]);

    const scopedExams =
      user.role === "SUPER_ADMIN" || !user.schoolId
        ? allExams
        : allExams.filter((e) => e.schoolId === user.schoolId);

    const avgScore =
      allResults.length > 0
        ? Number((allResults.reduce((acc, r) => acc + r.finalScore, 0) / allResults.length).toFixed(1))
        : 0;
    const passCount = allResults.filter((r) => r.isPassed).length;
    const passRate = allResults.length > 0 ? Math.round((passCount / allResults.length) * 100) : 0;

    // Cognitive distribution for chart
    const cognitiveMap: Record<string, number> = { C1: 0, C2: 0, C3: 0, C4: 0, C5: 0, C6: 0 };
    for (const q of allQuestions) {
      if (cognitiveMap[q.cognitiveLevel] !== undefined) cognitiveMap[q.cognitiveLevel]++;
    }

    // Type distribution
    const typeMap: Record<string, number> = {};
    for (const q of allQuestions) {
      typeMap[q.questionType] = (typeMap[q.questionType] || 0) + 1;
    }

    res.json({
      stats: {
        totalSchools: allSchools.length,
        totalUsers: allUsers.length,
        totalTeachers: allUsers.filter((u) => u.role === "GURU").length,
        totalStudents: allUsers.filter((u) => u.role === "SISWA").length,
        totalClasses: allClasses.length,
        totalSubjects: allSubjects.length,
        totalBanks: allBanks.length,
        totalQuestions: allQuestions.length,
        hotsQuestions: allQuestions.filter((q) => q.isHots).length,
        activeExams: scopedExams.filter((e) => e.status === "ACTIVE").length,
        totalExams: scopedExams.length,
        activeSessions: allSessions.filter((s) => s.status === "IN_PROGRESS").length,
        completedSessions: allSessions.filter((s) => s.status === "SUBMITTED").length,
        avgScore,
        passRate,
      },
      cognitiveDistribution: Object.entries(cognitiveMap).map(([level, count]) => ({ level, count })),
      questionTypeDistribution: Object.entries(typeMap).map(([type, count]) => ({ type, count })),
      recentExams: scopedExams.slice(0, 5),
    });
  } catch (err: unknown) {
    console.error("Dashboard error:", err);
    res.status(500).json({ error: "Gagal memuat ringkasan dashboard." });
  }
});

// SCHOOLS CRUD
adminRouter.get("/schools", requireAuth, async (_req, res) => {
  try {
    await ensureSeeded();
    const rows = await db.select().from(schools).orderBy(desc(schools.id));
    res.json(rows);
  } catch {
    res.status(500).json({ error: "Gagal mengambil data sekolah." });
  }
});

adminRouter.post("/schools", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH"), async (req: AuthRequest, res) => {
  try {
    const { npsn, name, level, address, phone, email, principalName, academicYear } = req.body;
    if (!npsn || !name) return res.status(400).json({ error: "NPSN dan nama sekolah wajib diisi." });
    const [created] = await db
      .insert(schools)
      .values({
        npsn: String(npsn).trim(),
        name: String(name).trim(),
        level: level || "SMA",
        address: address || "",
        phone: phone || "",
        email: email || "",
        principalName: principalName || "",
        academicYear: academicYear || "2026/2027",
      })
      .returning();
    res.status(201).json(created);
  } catch (err: unknown) {
    console.error("Create school error:", err);
    res.status(400).json({ error: "Gagal menambah sekolah (NPSN mungkin sudah terdaftar)." });
  }
});

adminRouter.put("/schools/:id", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH"), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { npsn, name, level, address, phone, email, principalName, academicYear, isActive } = req.body;
    const [updated] = await db
      .update(schools)
      .set({ npsn, name, level, address, phone, email, principalName, academicYear, isActive })
      .where(eq(schools.id, id))
      .returning();
    if (!updated) return res.status(404).json({ error: "Sekolah tidak ditemukan." });
    res.json(updated);
  } catch {
    res.status(400).json({ error: "Gagal memperbarui data sekolah." });
  }
});

adminRouter.delete("/schools/:id", requireAuth, requireRole("SUPER_ADMIN"), async (req, res) => {
  try {
    await db.delete(schools).where(eq(schools.id, Number(req.params.id)));
    res.json({ success: true });
  } catch {
    res.status(400).json({ error: "Gagal menghapus sekolah." });
  }
});

// USERS CRUD
adminRouter.get("/users", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req: AuthRequest, res) => {
  try {
    const allUsers = await db
      .select({
        id: users.id,
        uid: users.uid,
        schoolId: users.schoolId,
        username: users.username,
        email: users.email,
        fullName: users.fullName,
        role: users.role,
        isActive: users.isActive,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.id));

    const [teacherRows, studentRows] = await Promise.all([
      db.select().from(teachers),
      db.select().from(students),
    ]);

    const tMap = new Map(teacherRows.map((t) => [t.userId, t]));
    const sMap = new Map(studentRows.map((s) => [s.userId, s]));

    const enriched = allUsers
      .filter((u) => req.currentUser!.role === "SUPER_ADMIN" || !req.currentUser!.schoolId || u.schoolId === req.currentUser!.schoolId)
      .map((u) => ({
        ...u,
        teacher: tMap.get(u.id) || null,
        student: sMap.get(u.id) || null,
      }));

    res.json(enriched);
  } catch {
    res.status(500).json({ error: "Gagal mengambil daftar pengguna." });
  }
});

adminRouter.post("/users", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH"), async (req: AuthRequest, res) => {
  try {
    const { username, email, password, fullName, role, schoolId, nip, specialty, nisn, nis, classId, gender } = req.body;
    if (!username || !email || !fullName || !role) {
      return res.status(400).json({ error: "Username, email, nama lengkap, dan role wajib diisi." });
    }
    const targetSchoolId = schoolId ? Number(schoolId) : req.currentUser!.schoolId;
    const pwdHash = hashPassword(password || "smartcbt2026");

    const [created] = await db
      .insert(users)
      .values({
        uid: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        schoolId: targetSchoolId,
        username: String(username).trim().toLowerCase(),
        email: String(email).trim().toLowerCase(),
        passwordHash: pwdHash,
        fullName: String(fullName).trim(),
        role,
        isActive: true,
      })
      .returning();

    if (role === "GURU" && targetSchoolId) {
      await db.insert(teachers).values({
        userId: created.id,
        schoolId: targetSchoolId,
        nip: nip || "",
        specialty: specialty || "",
      });
    } else if (role === "SISWA" && targetSchoolId) {
      await db.insert(students).values({
        userId: created.id,
        schoolId: targetSchoolId,
        classId: classId ? Number(classId) : null,
        nisn: nisn || "",
        nis: nis || "",
        gender: gender || "L",
      });
    }

    res.status(201).json({
      id: created.id,
      username: created.username,
      email: created.email,
      fullName: created.fullName,
      role: created.role,
      schoolId: created.schoolId,
    });
  } catch (err: unknown) {
    console.error("Create user error:", err);
    res.status(400).json({ error: "Gagal membuat akun pengguna (username/email mungkin sudah terdaftar)." });
  }
});

adminRouter.put("/users/:id", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH"), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { fullName, role, schoolId, isActive, password, classId, nisn, nip, specialty } = req.body;
    const updateData: Record<string, unknown> = {
      fullName,
      role,
      schoolId: schoolId ? Number(schoolId) : null,
      isActive,
    };
    if (password && String(password).trim().length >= 6) {
      updateData.passwordHash = hashPassword(String(password));
    }

    const [updated] = await db.update(users).set(updateData).where(eq(users.id, id)).returning();
    if (!updated) return res.status(404).json({ error: "Pengguna tidak ditemukan." });

    if (role === "SISWA" && updated.schoolId) {
      await db
        .insert(students)
        .values({
          userId: id,
          schoolId: updated.schoolId,
          classId: classId ? Number(classId) : null,
          nisn: nisn || "",
        })
        .onConflictDoUpdate({
          target: students.userId,
          set: { classId: classId ? Number(classId) : null, nisn: nisn || "" },
        });
    }
    if (role === "GURU" && updated.schoolId) {
      await db
        .insert(teachers)
        .values({ userId: id, schoolId: updated.schoolId, nip: nip || "", specialty: specialty || "" })
        .onConflictDoUpdate({
          target: teachers.userId,
          set: { nip: nip || "", specialty: specialty || "" },
        });
    }

    res.json({ id: updated.id, fullName: updated.fullName, role: updated.role, isActive: updated.isActive });
  } catch {
    res.status(400).json({ error: "Gagal memperbarui pengguna." });
  }
});

adminRouter.delete("/users/:id", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH"), async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(users).where(eq(users.id, id));
    res.json({ success: true });
  } catch {
    res.status(400).json({ error: "Gagal menghapus pengguna." });
  }
});

// CLASSES CRUD
adminRouter.get("/classes", requireAuth, async (_req, res) => {
  try {
    const rows = await db.select().from(classes).orderBy(classes.gradeLevel, classes.name);
    res.json(rows);
  } catch {
    res.status(500).json({ error: "Gagal mengambil data kelas." });
  }
});

adminRouter.post("/classes", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req: AuthRequest, res) => {
  try {
    const { schoolId, name, gradeLevel, phase, academicYear, homeroomTeacherName } = req.body;
    if (!name) return res.status(400).json({ error: "Nama kelas wajib diisi." });
    const [created] = await db
      .insert(classes)
      .values({
        schoolId: Number(schoolId || req.currentUser!.schoolId || 1),
        name,
        gradeLevel: gradeLevel || "XI",
        phase: phase || "F",
        academicYear: academicYear || "2026/2027",
        homeroomTeacherName: homeroomTeacherName || "",
      })
      .returning();
    res.status(201).json(created);
  } catch {
    res.status(400).json({ error: "Gagal membuat kelas." });
  }
});

adminRouter.put("/classes/:id", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH"), async (req, res) => {
  try {
    const { name, gradeLevel, phase, academicYear, homeroomTeacherName } = req.body;
    const [updated] = await db
      .update(classes)
      .set({ name, gradeLevel, phase, academicYear, homeroomTeacherName })
      .where(eq(classes.id, Number(req.params.id)))
      .returning();
    res.json(updated);
  } catch {
    res.status(400).json({ error: "Gagal memperbarui kelas." });
  }
});

adminRouter.delete("/classes/:id", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH"), async (req, res) => {
  try {
    await db.delete(classes).where(eq(classes.id, Number(req.params.id)));
    res.json({ success: true });
  } catch {
    res.status(400).json({ error: "Gagal menghapus kelas." });
  }
});

// SUBJECTS CRUD
adminRouter.get("/subjects", requireAuth, async (_req, res) => {
  try {
    const rows = await db.select().from(subjects).orderBy(subjects.name);
    res.json(rows);
  } catch {
    res.status(500).json({ error: "Gagal mengambil mata pelajaran." });
  }
});

adminRouter.post("/subjects", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req: AuthRequest, res) => {
  try {
    const { schoolId, code, name, gradeLevel, phase, kkm } = req.body;
    if (!code || !name) return res.status(400).json({ error: "Kode dan nama mata pelajaran wajib diisi." });
    const [created] = await db
      .insert(subjects)
      .values({
        schoolId: Number(schoolId || req.currentUser!.schoolId || 1),
        code,
        name,
        gradeLevel: gradeLevel || "XI",
        phase: phase || "F",
        kkm: Number(kkm || 75),
      })
      .returning();
    res.status(201).json(created);
  } catch {
    res.status(400).json({ error: "Gagal membuat mata pelajaran." });
  }
});

adminRouter.put("/subjects/:id", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req, res) => {
  try {
    const { code, name, gradeLevel, phase, kkm } = req.body;
    const [updated] = await db
      .update(subjects)
      .set({ code, name, gradeLevel, phase, kkm: Number(kkm || 75) })
      .where(eq(subjects.id, Number(req.params.id)))
      .returning();
    res.json(updated);
  } catch {
    res.status(400).json({ error: "Gagal memperbarui mata pelajaran." });
  }
});

adminRouter.delete("/subjects/:id", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH"), async (req, res) => {
  try {
    await db.delete(subjects).where(eq(subjects.id, Number(req.params.id)));
    res.json({ success: true });
  } catch {
    res.status(400).json({ error: "Gagal menghapus mata pelajaran." });
  }
});

// LEARNING OBJECTIVES (CP / TP)
adminRouter.get("/learning-objectives", requireAuth, async (_req, res) => {
  try {
    const rows = await db.select().from(learningObjectives).orderBy(desc(learningObjectives.id));
    res.json(rows);
  } catch {
    res.status(500).json({ error: "Gagal mengambil capaian pembelajaran." });
  }
});

adminRouter.post("/learning-objectives", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req: AuthRequest, res) => {
  try {
    const { schoolId, subjectId, gradeLevel, semester, cpCode, cpText, tpText, topic } = req.body;
    const [created] = await db
      .insert(learningObjectives)
      .values({
        schoolId: Number(schoolId || req.currentUser!.schoolId || 1),
        subjectId: Number(subjectId),
        teacherId: req.currentUser!.id,
        gradeLevel: gradeLevel || "XI",
        semester: semester || "Ganjil",
        cpCode: cpCode || "CP-1",
        cpText: cpText || "",
        tpText: tpText || "",
        topic: topic || "Umum",
      })
      .returning();
    res.status(201).json(created);
  } catch {
    res.status(400).json({ error: "Gagal menyimpan CP/TP." });
  }
});

// SETTINGS & AUDIT LOGS
adminRouter.get("/settings", requireAuth, async (_req, res) => {
  try {
    const rows = await db.select().from(settings).orderBy(settings.category, settings.key);
    res.json(rows);
  } catch {
    res.status(500).json({ error: "Gagal mengambil konfigurasi aplikasi." });
  }
});

adminRouter.put("/settings", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH"), async (req: AuthRequest, res) => {
  try {
    const items = req.body.items as { key: string; value: string; category?: string }[];
    if (!Array.isArray(items)) return res.status(400).json({ error: "Format pengaturan tidak valid." });

    for (const item of items) {
      await db
        .insert(settings)
        .values({
          key: item.key,
          value: String(item.value),
          category: item.category || "GENERAL",
          updatedBy: req.currentUser!.id,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: settings.key,
          set: {
            value: String(item.value),
            updatedBy: req.currentUser!.id,
            updatedAt: new Date(),
          },
        });
    }

    await db.insert(auditLogs).values({
      actorId: req.currentUser!.id,
      actorName: req.currentUser!.fullName,
      action: "UPDATE_SETTINGS",
      entityType: "settings",
      newValue: items,
      reason: "Pembaruan konfigurasi sistem oleh administrator",
    });

    const rows = await db.select().from(settings).orderBy(settings.category, settings.key);
    res.json(rows);
  } catch {
    res.status(400).json({ error: "Gagal menyimpan pengaturan." });
  }
});

adminRouter.get("/audit-logs", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (_req, res) => {
  try {
    const rows = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(100);
    res.json(rows);
  } catch {
    res.status(500).json({ error: "Gagal mengambil log audit." });
  }
});
