// src/server/routes-cbt.ts
import crypto from "crypto";
import { Router } from "express";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "../db/index.ts";
import {
  auditLogs,
  examActivityLogs,
  examQuestions,
  examResults,
  exams,
  examSessions,
  questionOptions,
  questions,
  studentAnswers,
  students,
  users,
} from "../db/schema.ts";
import { AuthRequest, requireAuth, requireRole } from "./auth.ts";
import { extractAnswerValue, gradeExamSession } from "./grading.ts";
import { broadcastExamEvent } from "./realtime.ts";

export const cbtRouter = Router();

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function parseDeviceLabel(ua: string): string {
  const lower = ua.toLowerCase();
  if (lower.includes("ipad") || lower.includes("tablet")) return "Tablet";
  if (lower.includes("mobile") || lower.includes("android") || lower.includes("iphone")) return "Smartphone";
  if (lower.includes("macintosh") || lower.includes("mac os")) return "Mac Desktop/Laptop";
  if (lower.includes("windows")) return "Windows PC/Laptop";
  if (lower.includes("linux")) return "Linux Desktop";
  return "Browser Web";
}

// ==================== EXAMS MANAGEMENT (TEACHER / ADMIN) ====================

cbtRouter.get("/exams", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req: AuthRequest, res) => {
  try {
    const allExams = await db.select().from(exams).orderBy(desc(exams.createdAt));
    const eqRows = await db.select().from(examQuestions);
    const countMap = new Map<number, number>();
    for (const r of eqRows) {
      countMap.set(r.examId, (countMap.get(r.examId) || 0) + 1);
    }

    const filtered =
      req.currentUser!.role === "SUPER_ADMIN" || !req.currentUser!.schoolId
        ? allExams
        : allExams.filter((e) => e.schoolId === req.currentUser!.schoolId);

    res.json(
      filtered.map((e) => ({
        ...e,
        assignedQuestionCount: countMap.get(e.id) || 0,
      }))
    );
  } catch {
    res.status(500).json({ error: "Gagal mengambil daftar ujian." });
  }
});

cbtRouter.post("/exams", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    if (!b.title || !b.subjectId) {
      return res.status(400).json({ error: "Nama ujian dan mata pelajaran wajib diisi." });
    }
    const token =
      (b.token && String(b.token).trim().toUpperCase()) ||
      crypto.randomBytes(3).toString("hex").toUpperCase();

    const startTime = b.startTime ? new Date(b.startTime) : new Date();
    const endTime = b.endTime
      ? new Date(b.endTime)
      : new Date(startTime.getTime() + 1000 * 60 * 60 * 24 * 7);

    const [created] = await db
      .insert(exams)
      .values({
        schoolId: Number(b.schoolId || req.currentUser!.schoolId || 1),
        subjectId: Number(b.subjectId),
        teacherId: req.currentUser!.id,
        classId: b.classId ? Number(b.classId) : null,
        title: String(b.title).trim(),
        description: b.description || "",
        instructions: b.instructions || "Kerjakan soal dengan jujur dan teliti.",
        token,
        durationMinutes: Number(b.durationMinutes || 60),
        passingScore: Number(b.passingScore || 75),
        maxAttempts: Number(b.maxAttempts || 1),
        totalQuestions: Number(b.totalQuestions || 10),
        shuffleQuestions: b.shuffleQuestions !== false,
        shuffleOptions: b.shuffleOptions !== false,
        requireFullscreen: b.requireFullscreen !== false,
        requireWebcam: Boolean(b.requireWebcam),
        maxViolations: Number(b.maxViolations || 3),
        violationPolicy: b.violationPolicy || "NOTIFY_PROCTOR",
        startTime,
        endTime,
        publishResultsAt: b.publishResultsAt ? new Date(b.publishResultsAt) : null,
        isResultsPublished: Boolean(b.isResultsPublished),
        status: b.status || "ACTIVE",
      })
      .returning();

    if (Array.isArray(b.questionIds) && b.questionIds.length > 0) {
      const qRows = await db
        .select()
        .from(questions)
        .where(inArray(questions.id, b.questionIds.map(Number)));
      const weightMap = new Map(qRows.map((q) => [q.id, q.weight]));
      for (let i = 0; i < b.questionIds.length; i++) {
        const qId = Number(b.questionIds[i]);
        await db.insert(examQuestions).values({
          examId: created.id,
          questionId: qId,
          orderIndex: i,
          weight: weightMap.get(qId) ?? 1,
        });
      }
      await db
        .update(exams)
        .set({ totalQuestions: b.questionIds.length })
        .where(eq(exams.id, created.id));
    }

    res.status(201).json(created);
  } catch (err: unknown) {
    console.error("Create exam error:", err);
    res.status(400).json({ error: "Gagal membuat jadwal ujian." });
  }
});

cbtRouter.put("/exams/:id", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body;
    const [updated] = await db
      .update(exams)
      .set({
        title: b.title,
        description: b.description,
        instructions: b.instructions,
        token: b.token ? String(b.token).trim().toUpperCase() : undefined,
        durationMinutes: b.durationMinutes !== undefined ? Number(b.durationMinutes) : undefined,
        passingScore: b.passingScore !== undefined ? Number(b.passingScore) : undefined,
        maxAttempts: b.maxAttempts !== undefined ? Number(b.maxAttempts) : undefined,
        shuffleQuestions: b.shuffleQuestions,
        shuffleOptions: b.shuffleOptions,
        requireFullscreen: b.requireFullscreen,
        requireWebcam: b.requireWebcam,
        maxViolations: b.maxViolations !== undefined ? Number(b.maxViolations) : undefined,
        violationPolicy: b.violationPolicy,
        startTime: b.startTime ? new Date(b.startTime) : undefined,
        endTime: b.endTime ? new Date(b.endTime) : undefined,
        isResultsPublished: b.isResultsPublished,
        status: b.status,
      })
      .where(eq(exams.id, id))
      .returning();

    if (!updated) return res.status(404).json({ error: "Ujian tidak ditemukan." });
    res.json(updated);
  } catch {
    res.status(400).json({ error: "Gagal memperbarui ujian." });
  }
});

cbtRouter.post("/exams/:id/select-questions", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req, res) => {
  try {
    const examId = Number(req.params.id);
    const { questionIds, randomCount, subjectId } = req.body as {
      questionIds?: number[];
      randomCount?: number;
      subjectId?: number;
    };

    let selectedIds: number[] = Array.isArray(questionIds) ? questionIds.map(Number) : [];

    if (randomCount && randomCount > 0 && subjectId) {
      const pool = await db
        .select()
        .from(questions)
        .where(and(eq(questions.subjectId, Number(subjectId)), eq(questions.isArchived, false)));
      selectedIds = shuffleArray(pool)
        .slice(0, Number(randomCount))
        .map((q) => q.id);
    }

    await db.delete(examQuestions).where(eq(examQuestions.examId, examId));

    if (selectedIds.length > 0) {
      const qRows = await db.select().from(questions).where(inArray(questions.id, selectedIds));
      const weightMap = new Map(qRows.map((q) => [q.id, q.weight]));
      for (let i = 0; i < selectedIds.length; i++) {
        await db.insert(examQuestions).values({
          examId,
          questionId: selectedIds[i],
          orderIndex: i,
          weight: weightMap.get(selectedIds[i]) ?? 1,
        });
      }
    }

    await db
      .update(exams)
      .set({ totalQuestions: selectedIds.length })
      .where(eq(exams.id, examId));

    res.json({ examId, assignedCount: selectedIds.length, questionIds: selectedIds });
  } catch (err: unknown) {
    console.error("Select exam questions error:", err);
    res.status(400).json({ error: "Gagal menetapkan soal ke ujian." });
  }
});

cbtRouter.get("/exams/:id/questions", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req, res) => {
  try {
    const examId = Number(req.params.id);
    const rows = await db
      .select()
      .from(examQuestions)
      .where(eq(examQuestions.examId, examId))
      .orderBy(examQuestions.orderIndex);
    res.json(rows);
  } catch {
    res.status(500).json({ error: "Gagal mengambil daftar soal ujian." });
  }
});

cbtRouter.post("/exams/:id/publish-results", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req, res) => {
  try {
    const examId = Number(req.params.id);
    const publish = req.body.publish !== false;
    const [updated] = await db
      .update(exams)
      .set({
        isResultsPublished: publish,
        publishResultsAt: publish ? new Date() : null,
      })
      .where(eq(exams.id, examId))
      .returning();

    await db
      .update(examResults)
      .set({ publishedAt: publish ? new Date() : null, updatedAt: new Date() })
      .where(eq(examResults.examId, examId));

    res.json(updated);
  } catch {
    res.status(400).json({ error: "Gagal mengubah status publikasi nilai." });
  }
});

cbtRouter.delete("/exams/:id", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req, res) => {
  try {
    await db.delete(exams).where(eq(exams.id, Number(req.params.id)));
    res.json({ success: true });
  } catch {
    res.status(400).json({ error: "Gagal menghapus ujian." });
  }
});

// ==================== STUDENT CBT ENGINE (SECURE) ====================

cbtRouter.get("/cbt/available", requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.currentUser!;
    const allExams = await db.select().from(exams).orderBy(desc(exams.startTime));
    const sessions = await db
      .select()
      .from(examSessions)
      .where(eq(examSessions.studentId, user.id))
      .orderBy(desc(examSessions.startedAt));
    const results = await db
      .select()
      .from(examResults)
      .where(eq(examResults.studentId, user.id));

    const eqRows = await db.select().from(examQuestions);
    const qCountMap = new Map<number, number>();
    for (const r of eqRows) qCountMap.set(r.examId, (qCountMap.get(r.examId) || 0) + 1);

    const [studentProfile] = await db
      .select()
      .from(students)
      .where(eq(students.userId, user.id))
      .limit(1);

    const scoped = allExams.filter((e) => {
      if (e.status === "DRAFT") return false;
      if (user.schoolId && e.schoolId !== user.schoolId) return false;
      if (e.classId && studentProfile?.classId && e.classId !== studentProfile.classId) return false;
      return true;
    });

    res.json(
      scoped.map((e) => {
        const mySessions = sessions.filter((s) => s.examId === e.id);
        const activeSession = mySessions.find((s) => s.status === "IN_PROGRESS" || s.status === "LOCKED");
        const latestResult = results.find((r) => mySessions.some((s) => s.id === r.sessionId));
        return {
          id: e.id,
          title: e.title,
          description: e.description,
          instructions: e.instructions,
          subjectId: e.subjectId,
          durationMinutes: e.durationMinutes,
          passingScore: e.passingScore,
          maxAttempts: e.maxAttempts,
          totalQuestions: qCountMap.get(e.id) || e.totalQuestions,
          requireFullscreen: e.requireFullscreen,
          requireWebcam: e.requireWebcam,
          maxViolations: e.maxViolations,
          startTime: e.startTime,
          endTime: e.endTime,
          status: e.status,
          isResultsPublished: e.isResultsPublished,
          attemptsUsed: mySessions.length,
          activeSessionId: activeSession?.id || null,
          activeSessionStatus: activeSession?.status || null,
          latestResult:
            e.isResultsPublished && latestResult
              ? {
                  finalScore: latestResult.finalScore,
                  isPassed: latestResult.isPassed,
                  correctCount: latestResult.correctCount,
                  incorrectCount: latestResult.incorrectCount,
                }
              : null,
        };
      })
    );
  } catch (err: unknown) {
    console.error("Available CBT error:", err);
    res.status(500).json({ error: "Gagal memuat daftar ujian siswa." });
  }
});

cbtRouter.post("/cbt/start", requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.currentUser!;
    const { examId, token, initialPhotoData } = req.body as {
      examId: number;
      token?: string;
      initialPhotoData?: string;
    };

    const [exam] = await db.select().from(exams).where(eq(exams.id, Number(examId))).limit(1);
    if (!exam) return res.status(404).json({ error: "Ujian tidak ditemukan." });
    if (exam.status !== "ACTIVE") return res.status(400).json({ error: "Ujian belum aktif atau sudah ditutup." });

    const now = new Date();
    if (now < exam.startTime || now > exam.endTime) {
      return res.status(400).json({ error: "Di luar jadwal pelaksanaan ujian." });
    }

    const existingSessions = await db
      .select()
      .from(examSessions)
      .where(and(eq(examSessions.examId, exam.id), eq(examSessions.studentId, user.id)))
      .orderBy(desc(examSessions.attemptNumber));

    const ipAddress = (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() || req.ip || "";
    const userAgent = req.headers["user-agent"] || "";
    const deviceLabel = parseDeviceLabel(userAgent);
    const newNonce = crypto.randomBytes(16).toString("hex");

    // Check if there is an IN_PROGRESS or LOCKED session to resume
    const resumable = existingSessions.find((s) => s.status === "IN_PROGRESS" || s.status === "LOCKED");
    if (resumable) {
      if (resumable.status === "LOCKED") {
        return res.status(403).json({
          error: "Sesi ujian Anda sedang dikunci sementara oleh pengawas karena pelanggaran. Hubungi pengawas ujian.",
        });
      }

      // Detect potential concurrent login from different IP or UA
      const isDifferentDevice =
        (resumable.userAgent && resumable.userAgent !== userAgent) ||
        (resumable.ipAddress && resumable.ipAddress !== ipAddress);

      if (isDifferentDevice) {
        await db.insert(examActivityLogs).values({
          sessionId: resumable.id,
          examId: exam.id,
          studentId: user.id,
          eventType: "DUPLICATE_LOGIN",
          severity: "CRITICAL",
          details: `Login terdeteksi dari perangkat/IP berbeda (${deviceLabel}, ${ipAddress}). Sesi sebelumnya dinonaktifkan.`,
          ipAddress,
          userAgent,
        });
        broadcastExamEvent(exam.id, "activity:log", {
          sessionId: resumable.id,
          studentId: user.id,
          studentName: user.fullName,
          eventType: "DUPLICATE_LOGIN",
          severity: "CRITICAL",
        });
      }

      await db
        .update(examSessions)
        .set({
          sessionNonce: newNonce,
          ipAddress,
          userAgent,
          deviceLabel,
          lastHeartbeatAt: new Date(),
        })
        .where(eq(examSessions.id, resumable.id));

      return res.json({ sessionId: resumable.id, sessionNonce: newNonce, resumed: true });
    }

    // New attempt requires Token check
    if (!token || token.trim().toUpperCase() !== exam.token.toUpperCase()) {
      return res.status(400).json({ error: "Token ujian tidak valid." });
    }

    if (existingSessions.length >= exam.maxAttempts) {
      return res.status(400).json({ error: "Batas maksimal percobaan ujian telah tercapai." });
    }

    if (exam.requireWebcam && !initialPhotoData) {
      return res.status(400).json({ error: "Foto verifikasi awal kamera wajib diambil sebelum memulai ujian." });
    }

    const eqRows = await db
      .select()
      .from(examQuestions)
      .where(eq(examQuestions.examId, exam.id))
      .orderBy(examQuestions.orderIndex);

    if (eqRows.length === 0) {
      return res.status(400).json({ error: "Ujian ini belum memiliki soal." });
    }

    let questionIds = eqRows.map((r) => r.questionId);
    if (exam.shuffleQuestions) {
      questionIds = shuffleArray(questionIds);
    }

    const optionOrderMap: Record<string, string[]> = {};
    if (exam.shuffleOptions) {
      const optRows = await db
        .select()
        .from(questionOptions)
        .where(inArray(questionOptions.questionId, questionIds))
        .orderBy(questionOptions.orderIndex);
      const qRows = await db.select().from(questions).where(inArray(questions.id, questionIds));
      const qTypeMap = new Map(qRows.map((q) => [q.id, q.questionType]));

      for (const qId of questionIds) {
        const qType = qTypeMap.get(qId);
        if (qType === "PG" || qType === "PG_KOMPLEKS") {
          const keys = optRows.filter((o) => o.questionId === qId).map((o) => o.optionKey);
          optionOrderMap[String(qId)] = shuffleArray(keys);
        }
      }
    }

    const [createdSession] = await db
      .insert(examSessions)
      .values({
        examId: exam.id,
        studentId: user.id,
        attemptNumber: existingSessions.length + 1,
        status: "IN_PROGRESS",
        startedAt: new Date(),
        questionOrderJson: questionIds,
        optionOrderJson: optionOrderMap,
        ipAddress,
        userAgent,
        deviceLabel,
        sessionNonce: newNonce,
        initialPhotoData: initialPhotoData || "",
        lastHeartbeatAt: new Date(),
      })
      .returning();

    await db.insert(examActivityLogs).values({
      sessionId: createdSession.id,
      examId: exam.id,
      studentId: user.id,
      eventType: "SESSION_START",
      severity: "INFO",
      details: `Memulai ujian (${deviceLabel})`,
      ipAddress,
      userAgent,
    });

    broadcastExamEvent(exam.id, "proctor:update", {
      sessionId: createdSession.id,
      studentId: user.id,
      studentName: user.fullName,
      status: "IN_PROGRESS",
    });

    res.status(201).json({ sessionId: createdSession.id, sessionNonce: newNonce, resumed: false });
  } catch (err: unknown) {
    console.error("Start CBT error:", err);
    res.status(500).json({ error: "Gagal memulai sesi ujian." });
  }
});

// STRICT SECURITY: NEVER send answerKey, explanation, or isCorrect to student!
cbtRouter.get("/cbt/session/:sessionId", requireAuth, async (req: AuthRequest, res) => {
  try {
    const sessionId = Number(req.params.sessionId);
    const nonceHeader = String(req.headers["x-session-nonce"] || "");
    const [session] = await db
      .select()
      .from(examSessions)
      .where(eq(examSessions.id, sessionId))
      .limit(1);

    if (!session) return res.status(404).json({ error: "Sesi tidak ditemukan." });
    if (session.studentId !== req.currentUser!.id && req.currentUser!.role === "SISWA") {
      return res.status(403).json({ error: "Akses ditolak." });
    }

    if (nonceHeader && session.sessionNonce && nonceHeader !== session.sessionNonce) {
      return res.status(409).json({
        error: "Akun Anda sedang aktif pada perangkat atau tab lain. Sesi ini telah diambil alih.",
        code: "DUPLICATE_LOGIN",
      });
    }

    const [exam] = await db.select().from(exams).where(eq(exams.id, session.examId)).limit(1);
    if (!exam) return res.status(404).json({ error: "Ujian tidak ditemukan." });

    const qOrder = (session.questionOrderJson as number[]) || [];
    const optOrderMap = (session.optionOrderJson as Record<string, string[]>) || {};

    const [qRows, optRows, savedAnswers] = await Promise.all([
      qOrder.length > 0 ? db.select().from(questions).where(inArray(questions.id, qOrder)) : Promise.resolve([]),
      qOrder.length > 0
        ? db
            .select()
            .from(questionOptions)
            .where(inArray(questionOptions.questionId, qOrder))
            .orderBy(questionOptions.orderIndex)
        : Promise.resolve([]),
      db.select().from(studentAnswers).where(eq(studentAnswers.sessionId, session.id)),
    ]);

    const qMap = new Map(qRows.map((q) => [q.id, q]));
    const ansMap = new Map(savedAnswers.map((a) => [a.questionId, a]));

    const sanitizedQuestions = qOrder
      .map((qId, idx) => {
        const q = qMap.get(qId);
        if (!q) return null;
        let opts = optRows.filter((o) => o.questionId === qId);

        // Apply per-student option shuffling if configured
        const customOrder = optOrderMap[String(qId)];
        if (customOrder && customOrder.length > 0) {
          const byKey = new Map(opts.map((o) => [o.optionKey, o]));
          opts = customOrder.map((k) => byKey.get(k)).filter(Boolean) as typeof opts;
        }

        // For MENJODOHKAN, shuffle right-side match texts separately so student actually matches!
        const matchChoices =
          q.questionType === "MENJODOHKAN"
            ? shuffleArray(opts.map((o) => o.matchText).filter(Boolean))
            : [];

        const saved = ansMap.get(qId);

        return {
          index: idx,
          id: q.id,
          code: q.code,
          questionType: q.questionType,
          stimulusText: q.stimulusText,
          promptText: q.promptText,
          imageUrl: q.imageUrl,
          options: opts.map((o) => ({
            optionKey: o.optionKey,
            optionText: o.optionText,
            // NEVER expose isCorrect or matchText pairing directly!
          })),
          matchChoices,
          savedAnswer: saved ? extractAnswerValue(saved.answerPayload) : null,
          isFlagged: saved?.isFlagged ?? false,
          timeSpentSeconds: saved?.timeSpentSeconds ?? 0,
        };
      })
      .filter(Boolean);

    const totalAllowedSeconds = (exam.durationMinutes + session.extraMinutes) * 60;
    const elapsedSeconds = Math.floor((Date.now() - new Date(session.startedAt).getTime()) / 1000);
    const remainingSeconds = Math.max(0, totalAllowedSeconds - elapsedSeconds);

    res.json({
      session: {
        id: session.id,
        examId: session.examId,
        status: session.status,
        startedAt: session.startedAt,
        extraMinutes: session.extraMinutes,
        violationCount: session.violationCount,
        currentQuestionIndex: session.currentQuestionIndex,
        remainingSeconds,
      },
      exam: {
        id: exam.id,
        title: exam.title,
        instructions: exam.instructions,
        durationMinutes: exam.durationMinutes,
        requireFullscreen: exam.requireFullscreen,
        requireWebcam: exam.requireWebcam,
        maxViolations: exam.maxViolations,
        violationPolicy: exam.violationPolicy,
      },
      questions: sanitizedQuestions,
    });
  } catch (err: unknown) {
    console.error("Load CBT session error:", err);
    res.status(500).json({ error: "Gagal memuat soal ujian." });
  }
});

cbtRouter.post("/cbt/session/:sessionId/answer", requireAuth, async (req: AuthRequest, res) => {
  try {
    const sessionId = Number(req.params.sessionId);
    const { questionId, answer, isFlagged, timeSpentSeconds, currentQuestionIndex } = req.body;
    const nonceHeader = String(req.headers["x-session-nonce"] || "");

    const [session] = await db
      .select()
      .from(examSessions)
      .where(eq(examSessions.id, sessionId))
      .limit(1);

    if (!session || session.studentId !== req.currentUser!.id) {
      return res.status(403).json({ error: "Sesi tidak valid." });
    }
    if (session.status !== "IN_PROGRESS") {
      return res.status(400).json({ error: "Sesi ujian sudah berakhir atau terkunci." });
    }
    if (nonceHeader && session.sessionNonce && nonceHeader !== session.sessionNonce) {
      return res.status(409).json({ error: "Sesi aktif pada perangkat lain.", code: "DUPLICATE_LOGIN" });
    }

    const [existingAns] = await db
      .select()
      .from(studentAnswers)
      .where(and(eq(studentAnswers.sessionId, sessionId), eq(studentAnswers.questionId, Number(questionId))))
      .limit(1);

    if (existingAns) {
      await db
        .update(studentAnswers)
        .set({
          answerPayload: { value: answer ?? "" },
          isFlagged: Boolean(isFlagged),
          timeSpentSeconds: Number(timeSpentSeconds ?? existingAns.timeSpentSeconds),
          updatedAt: new Date(),
        })
        .where(eq(studentAnswers.id, existingAns.id));
    } else {
      await db.insert(studentAnswers).values({
        sessionId,
        questionId: Number(questionId),
        answerPayload: { value: answer ?? "" },
        isFlagged: Boolean(isFlagged),
        timeSpentSeconds: Number(timeSpentSeconds ?? 0),
      });
    }

    await db
      .update(examSessions)
      .set({
        lastHeartbeatAt: new Date(),
        currentQuestionIndex:
          currentQuestionIndex !== undefined ? Number(currentQuestionIndex) : session.currentQuestionIndex,
      })
      .where(eq(examSessions.id, sessionId));

    broadcastExamEvent(session.examId, "proctor:update", {
      sessionId,
      studentId: session.studentId,
      lastHeartbeatAt: new Date().toISOString(),
    });

    res.json({ saved: true, savedAt: new Date().toISOString() });
  } catch (err: unknown) {
    console.error("Save answer error:", err);
    res.status(500).json({ error: "Gagal menyimpan jawaban." });
  }
});

cbtRouter.post("/cbt/session/:sessionId/activity", requireAuth, async (req: AuthRequest, res) => {
  try {
    const sessionId = Number(req.params.sessionId);
    const { eventType, details } = req.body as { eventType: string; details?: string };
    const [session] = await db
      .select()
      .from(examSessions)
      .where(eq(examSessions.id, sessionId))
      .limit(1);
    if (!session || session.studentId !== req.currentUser!.id) {
      return res.status(403).json({ error: "Sesi tidak valid." });
    }

    const [exam] = await db.select().from(exams).where(eq(exams.id, session.examId)).limit(1);
    if (!exam) return res.status(404).json({ error: "Ujian tidak ditemukan." });

    const violationEvents = new Set([
      "FULLSCREEN_EXIT",
      "TAB_SWITCH",
      "WINDOW_BLUR",
      "COPY_ATTEMPT",
      "RIGHT_CLICK",
    ]);
    const isViolation = violationEvents.has(eventType);

    let newViolations = session.violationCount;
    let newStatus = session.status;
    let policyMessage = "";

    if (isViolation && session.status === "IN_PROGRESS") {
      newViolations += 1;
      if (newViolations === 1) {
        policyMessage = "Peringatan 1: Aktivitas terdeteksi dan dicatat dalam sistem.";
      } else if (newViolations === 2) {
        policyMessage = "Peringatan 2: Pelanggaran berulang telah dilaporkan ke Pengawas Ujian.";
      } else if (newViolations >= exam.maxViolations) {
        if (exam.violationPolicy === "LOCK_SESSION") {
          newStatus = "LOCKED";
          policyMessage = `Peringatan ${newViolations}: Batas pelanggaran tercapai. Sesi dikunci sementara oleh kebijakan ujian.`;
        } else {
          policyMessage = `Peringatan ${newViolations}: Pelanggaran berulang diteruskan ke Pengawas Ujian untuk tindakan lanjut.`;
        }
      }

      await db
        .update(examSessions)
        .set({ violationCount: newViolations, status: newStatus, lastHeartbeatAt: new Date() })
        .where(eq(examSessions.id, sessionId));
    } else {
      await db
        .update(examSessions)
        .set({ lastHeartbeatAt: new Date() })
        .where(eq(examSessions.id, sessionId));
    }

    const severity =
      newViolations >= exam.maxViolations
        ? "CRITICAL"
        : isViolation
        ? "WARNING"
        : "INFO";

    const [logEntry] = await db
      .insert(examActivityLogs)
      .values({
        sessionId,
        examId: exam.id,
        studentId: req.currentUser!.id,
        eventType,
        severity,
        details: details || policyMessage || eventType,
        ipAddress: (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() || req.ip || "",
        userAgent: req.headers["user-agent"] || "",
      })
      .returning();

    broadcastExamEvent(exam.id, "activity:log", {
      ...logEntry,
      studentName: req.currentUser!.fullName,
      violationCount: newViolations,
      sessionStatus: newStatus,
    });

    res.json({
      violationCount: newViolations,
      status: newStatus,
      policyMessage,
    });
  } catch (err: unknown) {
    console.error("Activity log error:", err);
    res.status(500).json({ error: "Gagal mencatat aktivitas." });
  }
});

cbtRouter.post("/cbt/session/:sessionId/submit", requireAuth, async (req: AuthRequest, res) => {
  try {
    const sessionId = Number(req.params.sessionId);
    const { autoSubmitted } = req.body as { autoSubmitted?: boolean };

    const [session] = await db
      .select()
      .from(examSessions)
      .where(eq(examSessions.id, sessionId))
      .limit(1);

    if (!session || (session.studentId !== req.currentUser!.id && req.currentUser!.role === "SISWA")) {
      return res.status(403).json({ error: "Sesi tidak valid." });
    }

    if (session.status === "SUBMITTED") {
      const [existingRes] = await db
        .select()
        .from(examResults)
        .where(eq(examResults.sessionId, sessionId))
        .limit(1);
      const [exam] = await db.select().from(exams).where(eq(exams.id, session.examId)).limit(1);
      return res.json({
        submitted: true,
        isResultsPublished: exam?.isResultsPublished ?? false,
        result: exam?.isResultsPublished ? existingRes : null,
      });
    }

    await db
      .update(examSessions)
      .set({
        status: "SUBMITTED",
        submittedAt: new Date(),
      })
      .where(eq(examSessions.id, sessionId));

    await db.insert(examActivityLogs).values({
      sessionId,
      examId: session.examId,
      studentId: session.studentId,
      eventType: "SUBMITTED",
      severity: "INFO",
      details: autoSubmitted ? "Dikumpulkan otomatis saat waktu ujian habis." : "Siswa menyelesaikan dan mengumpulkan ujian.",
      ipAddress: (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() || req.ip || "",
      userAgent: req.headers["user-agent"] || "",
    });

    const result = await gradeExamSession(sessionId);
    const [exam] = await db.select().from(exams).where(eq(exams.id, session.examId)).limit(1);

    broadcastExamEvent(session.examId, "proctor:update", {
      sessionId,
      studentId: session.studentId,
      status: "SUBMITTED",
    });

    res.json({
      submitted: true,
      isResultsPublished: exam?.isResultsPublished ?? false,
      result: exam?.isResultsPublished ? result : null,
    });
  } catch (err: unknown) {
    console.error("Submit CBT error:", err);
    res.status(500).json({ error: "Gagal mengumpulkan jawaban ujian." });
  }
});

// ==================== REAL-TIME PROCTORING DASHBOARD ====================

cbtRouter.get("/proctor/exams/:examId", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req, res) => {
  try {
    const examId = Number(req.params.examId);
    const [exam] = await db.select().from(exams).where(eq(exams.id, examId)).limit(1);
    if (!exam) return res.status(404).json({ error: "Ujian tidak ditemukan." });

    const allStudentProfiles = await db.select().from(students);
    const eligibleProfiles = exam.classId
      ? allStudentProfiles.filter((s) => s.classId === exam.classId)
      : allStudentProfiles.filter((s) => s.schoolId === exam.schoolId);

    const allUsers = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        username: users.username,
        email: users.email,
        lastLoginAt: users.lastLoginAt,
      })
      .from(users);
    const userMap = new Map(allUsers.map((u) => [u.id, u]));

    const sessions = await db
      .select()
      .from(examSessions)
      .where(eq(examSessions.examId, examId))
      .orderBy(desc(examSessions.startedAt));

    const answersRows =
      sessions.length > 0
        ? await db
            .select({ sessionId: studentAnswers.sessionId, answerPayload: studentAnswers.answerPayload })
            .from(studentAnswers)
            .where(inArray(studentAnswers.sessionId, sessions.map((s) => s.id)))
        : [];

    const answeredCountMap = new Map<number, number>();
    for (const a of answersRows) {
      const v = extractAnswerValue(a.answerPayload);
      const hasVal =
        v !== null &&
        v !== undefined &&
        v !== "" &&
        !(Array.isArray(v) && v.length === 0) &&
        !(typeof v === "object" && Object.keys(v as object).length === 0);
      if (hasVal) {
        answeredCountMap.set(a.sessionId, (answeredCountMap.get(a.sessionId) || 0) + 1);
      }
    }

    const logs = await db
      .select()
      .from(examActivityLogs)
      .where(eq(examActivityLogs.examId, examId))
      .orderBy(desc(examActivityLogs.createdAt))
      .limit(100);

    const participantRows = eligibleProfiles.map((sp) => {
      const u = userMap.get(sp.userId);
      const latestSession = sessions.find((s) => s.studentId === sp.userId);
      const isConnectionStale =
        latestSession?.status === "IN_PROGRESS" &&
        latestSession.lastHeartbeatAt &&
        Date.now() - new Date(latestSession.lastHeartbeatAt).getTime() > 45000;

      return {
        studentId: sp.userId,
        fullName: u?.fullName || "Siswa",
        nisn: sp.nisn,
        loggedIn: Boolean(u?.lastLoginAt),
        sessionId: latestSession?.id || null,
        status: latestSession?.status || "NOT_STARTED",
        startedAt: latestSession?.startedAt || null,
        submittedAt: latestSession?.submittedAt || null,
        extraMinutes: latestSession?.extraMinutes || 0,
        violationCount: latestSession?.violationCount || 0,
        answeredCount: latestSession ? answeredCountMap.get(latestSession.id) || 0 : 0,
        totalQuestions: exam.totalQuestions,
        ipAddress: latestSession?.ipAddress || "-",
        deviceLabel: latestSession?.deviceLabel || "-",
        connectionIssue: Boolean(isConnectionStale),
        hasInitialPhoto: Boolean(latestSession?.initialPhotoData),
        initialPhotoData: latestSession?.initialPhotoData || "",
      };
    });

    const summary = {
      registered: participantRows.length,
      loggedIn: participantRows.filter((p) => p.loggedIn).length,
      inProgress: participantRows.filter((p) => p.status === "IN_PROGRESS").length,
      completed: participantRows.filter((p) => p.status === "SUBMITTED" || p.status === "TERMINATED").length,
      notStarted: participantRows.filter((p) => p.status === "NOT_STARTED").length,
      connectionIssues: participantRows.filter((p) => p.connectionIssue).length,
      warned: participantRows.filter((p) => p.violationCount > 0).length,
    };

    res.json({
      exam,
      summary,
      participants: participantRows,
      logs: logs.map((l) => ({
        ...l,
        studentName: userMap.get(l.studentId)?.fullName || "Siswa",
      })),
    });
  } catch (err: unknown) {
    console.error("Proctor dashboard error:", err);
    res.status(500).json({ error: "Gagal memuat dashboard pengawas." });
  }
});

cbtRouter.post("/proctor/sessions/:sessionId/warn", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req: AuthRequest, res) => {
  try {
    const sessionId = Number(req.params.sessionId);
    const { message } = req.body as { message?: string };
    const [session] = await db.select().from(examSessions).where(eq(examSessions.id, sessionId)).limit(1);
    if (!session) return res.status(404).json({ error: "Sesi tidak ditemukan." });

    const msgText = message?.trim() || "Peringatan resmi dari Pengawas Ujian: Harap tetap fokus pada layar ujian.";
    const [log] = await db
      .insert(examActivityLogs)
      .values({
        sessionId,
        examId: session.examId,
        studentId: session.studentId,
        eventType: "PROCTOR_WARNING",
        severity: "WARNING",
        details: `${req.currentUser!.fullName}: ${msgText}`,
      })
      .returning();

    broadcastExamEvent(
      session.examId,
      "proctor:command",
      { action: "WARN", message: msgText, log },
      sessionId
    );
    res.json({ success: true, log });
  } catch {
    res.status(500).json({ error: "Gagal mengirim peringatan." });
  }
});

cbtRouter.post("/proctor/sessions/:sessionId/extra-time", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req: AuthRequest, res) => {
  try {
    const sessionId = Number(req.params.sessionId);
    const { minutes, reason } = req.body as { minutes: number; reason?: string };
    const addMins = Math.max(1, Math.min(120, Number(minutes || 10)));
    const [session] = await db.select().from(examSessions).where(eq(examSessions.id, sessionId)).limit(1);
    if (!session) return res.status(404).json({ error: "Sesi tidak ditemukan." });

    const newExtra = session.extraMinutes + addMins;
    const [updated] = await db
      .update(examSessions)
      .set({
        extraMinutes: newExtra,
        extraTimeReason: reason || "Tambahan waktu dari pengawas",
        status: session.status === "LOCKED" ? "IN_PROGRESS" : session.status,
      })
      .where(eq(examSessions.id, sessionId))
      .returning();

    await db.insert(examActivityLogs).values({
      sessionId,
      examId: session.examId,
      studentId: session.studentId,
      eventType: "PROCTOR_EXTRA_TIME",
      severity: "INFO",
      details: `Tambahan waktu +${addMins} menit oleh ${req.currentUser!.fullName}. Alasan: ${reason || "-"}`,
    });

    broadcastExamEvent(
      session.examId,
      "proctor:command",
      { action: "EXTRA_TIME", addedMinutes: addMins, totalExtraMinutes: newExtra, reason },
      sessionId
    );

    res.json(updated);
  } catch {
    res.status(500).json({ error: "Gagal memberikan tambahan waktu." });
  }
});

cbtRouter.post("/proctor/sessions/:sessionId/terminate", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req: AuthRequest, res) => {
  try {
    const sessionId = Number(req.params.sessionId);
    const { reason } = req.body as { reason?: string };
    const [session] = await db.select().from(examSessions).where(eq(examSessions.id, sessionId)).limit(1);
    if (!session) return res.status(404).json({ error: "Sesi tidak ditemukan." });

    await db
      .update(examSessions)
      .set({ status: "TERMINATED", submittedAt: new Date() })
      .where(eq(examSessions.id, sessionId));

    await db.insert(examActivityLogs).values({
      sessionId,
      examId: session.examId,
      studentId: session.studentId,
      eventType: "PROCTOR_TERMINATE",
      severity: "CRITICAL",
      details: `Ujian diakhiri oleh pengawas (${req.currentUser!.fullName}). Alasan: ${reason || "Kebijakan pengawasan"}`,
    });

    await gradeExamSession(sessionId);

    broadcastExamEvent(
      session.examId,
      "proctor:command",
      { action: "TERMINATE", reason: reason || "Sesi ujian diakhiri oleh pengawas." },
      sessionId
    );

    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Gagal mengakhiri sesi peserta." });
  }
});

// ==================== RESULTS, GRADING & ITEM ANALYSIS ====================

cbtRouter.get("/results/exam/:examId", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req, res) => {
  try {
    const examId = Number(req.params.examId);
    const [exam] = await db.select().from(exams).where(eq(exams.id, examId)).limit(1);
    if (!exam) return res.status(404).json({ error: "Ujian tidak ditemukan." });

    const results = await db
      .select()
      .from(examResults)
      .where(eq(examResults.examId, examId))
      .orderBy(desc(examResults.finalScore));

    const allUsers = await db.select({ id: users.id, fullName: users.fullName, username: users.username }).from(users);
    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const studentProfiles = await db.select().from(students);
    const profileMap = new Map(studentProfiles.map((s) => [s.userId, s]));

    const sessions = await db.select().from(examSessions).where(eq(examSessions.examId, examId));
    const sessionMap = new Map(sessions.map((s) => [s.id, s]));

    const scores = results.map((r) => r.finalScore);
    const avgScore = scores.length > 0 ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2)) : 0;
    const maxScore = scores.length > 0 ? Math.max(...scores) : 0;
    const minScore = scores.length > 0 ? Math.min(...scores) : 0;
    const passCount = results.filter((r) => r.isPassed).length;
    const passRate = results.length > 0 ? Math.round((passCount / results.length) * 100) : 0;

    // Item Analysis (Difficulty Index p & Discrimination Index D)
    const eqRows = await db
      .select()
      .from(examQuestions)
      .where(eq(examQuestions.examId, examId))
      .orderBy(examQuestions.orderIndex);
    const qIds = eqRows.map((r) => r.questionId);
    const qRows = qIds.length > 0 ? await db.select().from(questions).where(inArray(questions.id, qIds)) : [];
    const qMap = new Map(qRows.map((q) => [q.id, q]));

    const ansRows =
      sessions.length > 0
        ? await db.select().from(studentAnswers).where(inArray(studentAnswers.sessionId, sessions.map((s) => s.id)))
        : [];

    // Sort sessions by finalScore to compute upper vs lower group discrimination if >= 2 results
    const sortedByScore = [...results].sort((a, b) => b.finalScore - a.finalScore);
    const groupSize = Math.max(1, Math.floor(sortedByScore.length / 2));
    const upperSessionIds = new Set(sortedByScore.slice(0, groupSize).map((r) => r.sessionId));
    const lowerSessionIds = new Set(sortedByScore.slice(-groupSize).map((r) => r.sessionId));

    const itemAnalysis = eqRows.map((eqRow, idx) => {
      const q = qMap.get(eqRow.questionId);
      const qAnswers = ansRows.filter((a) => a.questionId === eqRow.questionId);
      const totalAnswered = qAnswers.length;
      const correctCount = qAnswers.filter((a) => a.isCorrect === true).length;
      const incorrectCount = qAnswers.filter((a) => a.isCorrect === false).length;
      const difficultyIndex = totalAnswered > 0 ? Number((correctCount / totalAnswered).toFixed(2)) : 0;

      let discriminationIndex: number | null = null;
      if (sortedByScore.length >= 2) {
        const upperCorrect = qAnswers.filter((a) => upperSessionIds.has(a.sessionId) && a.isCorrect).length;
        const lowerCorrect = qAnswers.filter((a) => lowerSessionIds.has(a.sessionId) && a.isCorrect).length;
        discriminationIndex = Number(((upperCorrect - lowerCorrect) / groupSize).toFixed(2));
      }

      let difficultyCategory = "Sedang";
      if (difficultyIndex >= 0.71) difficultyCategory = "Mudah";
      else if (difficultyIndex <= 0.3) difficultyCategory = "Sukar";

      return {
        number: idx + 1,
        questionId: eqRow.questionId,
        code: q?.code || `Q-${eqRow.questionId}`,
        promptSnippet: q?.promptText.slice(0, 90) || "",
        questionType: q?.questionType || "PG",
        cognitiveLevel: q?.cognitiveLevel || "C3",
        correctCount,
        incorrectCount,
        totalAnswered,
        difficultyIndex,
        difficultyCategory,
        discriminationIndex,
      };
    });

    const recommendations: string[] = [];
    if (passRate < 70 && results.length > 0) {
      recommendations.push(
        `Ketuntasan klasikal saat ini ${passRate}% (di bawah 70%). Disarankan mengadakan pembelajaran remedial klasikal pada materi dengan tingkat kesalahan tinggi.`
      );
    } else if (results.length > 0) {
      recommendations.push(
        `Ketuntasan klasikal mencapai ${passRate}%. Siswa yang belum mencapai KKM (${exam.passingScore}) dapat mengikuti program remedial terarah.`
      );
    }
    const hardItems = itemAnalysis.filter((i) => i.totalAnswered > 0 && i.difficultyIndex <= 0.3);
    if (hardItems.length > 0) {
      recommendations.push(
        `Butir soal nomor ${hardItems.map((h) => h.number).join(", ")} memiliki indeks kesukaran tinggi (p ≤ 0.30); guru disarankan meninjau ulang pembahasan materi terkait.`
      );
    }

    res.json({
      exam,
      summary: {
        totalParticipants: results.length,
        avgScore,
        maxScore,
        minScore,
        passCount,
        failCount: results.length - passCount,
        passRate,
      },
      results: results.map((r) => {
        const u = userMap.get(r.studentId);
        const sp = profileMap.get(r.studentId);
        const sess = sessionMap.get(r.sessionId);
        return {
          ...r,
          studentName: u?.fullName || "Siswa",
          username: u?.username || "",
          nisn: sp?.nisn || "",
          violationCount: sess?.violationCount || 0,
          submittedAt: sess?.submittedAt || null,
        };
      }),
      itemAnalysis,
      recommendations,
    });
  } catch (err: unknown) {
    console.error("Exam results error:", err);
    res.status(500).json({ error: "Gagal mengambil hasil dan analisis ujian." });
  }
});

cbtRouter.get("/results/session/:sessionId/review", requireAuth, async (req: AuthRequest, res) => {
  try {
    const sessionId = Number(req.params.sessionId);
    const [session] = await db.select().from(examSessions).where(eq(examSessions.id, sessionId)).limit(1);
    if (!session) return res.status(404).json({ error: "Sesi tidak ditemukan." });

    const [exam] = await db.select().from(exams).where(eq(exams.id, session.examId)).limit(1);
    if (!exam) return res.status(404).json({ error: "Ujian tidak ditemukan." });

    if (req.currentUser!.role === "SISWA") {
      if (session.studentId !== req.currentUser!.id) {
        return res.status(403).json({ error: "Akses ditolak." });
      }
      if (!exam.isResultsPublished || session.status !== "SUBMITTED") {
        return res.status(403).json({ error: "Hasil ujian belum dipublikasikan oleh guru." });
      }
    }

    const qOrder = (session.questionOrderJson as number[]) || [];
    const [qRows, ansRows, eqRows, resultRows, studentRows] = await Promise.all([
      qOrder.length > 0 ? db.select().from(questions).where(inArray(questions.id, qOrder)) : Promise.resolve([]),
      db.select().from(studentAnswers).where(eq(studentAnswers.sessionId, sessionId)),
      db.select().from(examQuestions).where(eq(examQuestions.examId, exam.id)),
      db.select().from(examResults).where(eq(examResults.sessionId, sessionId)).limit(1),
      db.select({ id: users.id, fullName: users.fullName }).from(users).where(eq(users.id, session.studentId)).limit(1),
    ]);

    const qMap = new Map(qRows.map((q) => [q.id, q]));
    const ansMap = new Map(ansRows.map((a) => [a.questionId, a]));
    const weightMap = new Map(eqRows.map((e) => [e.questionId, e.weight]));

    const items = qOrder
      .map((qId, idx) => {
        const q = qMap.get(qId);
        if (!q) return null;
        const a = ansMap.get(qId);
        return {
          number: idx + 1,
          answerId: a?.id || null,
          questionId: q.id,
          code: q.code,
          questionType: q.questionType,
          promptText: q.promptText,
          answerKey: q.answerKey,
          explanation: q.explanation,
          maxWeight: weightMap.get(qId) ?? q.weight,
          studentAnswer: a ? extractAnswerValue(a.answerPayload) : null,
          isCorrect: a?.isCorrect ?? null,
          scoreEarned: a?.scoreEarned ?? 0,
          teacherFeedback: a?.teacherFeedback ?? "",
          aiSuggestedScore: a?.aiSuggestedScore ?? null,
          aiSuggestedFeedback: a?.aiSuggestedFeedback ?? "",
        };
      })
      .filter(Boolean);

    res.json({
      exam,
      session,
      studentName: studentRows[0]?.fullName || "Siswa",
      result: resultRows[0] || null,
      items,
    });
  } catch (err: unknown) {
    console.error("Review session error:", err);
    res.status(500).json({ error: "Gagal mengambil detail jawaban peserta." });
  }
});

cbtRouter.post("/results/answer/:answerId/grade", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req: AuthRequest, res) => {
  try {
    const answerId = Number(req.params.answerId);
    const { scoreEarned, teacherFeedback, aiSuggestedScore, aiSuggestedFeedback } = req.body;

    const [existing] = await db.select().from(studentAnswers).where(eq(studentAnswers.id, answerId)).limit(1);
    if (!existing) return res.status(404).json({ error: "Jawaban tidak ditemukan." });

    const newScore = Number(scoreEarned ?? 0);
    const [updated] = await db
      .update(studentAnswers)
      .set({
        scoreEarned: newScore,
        isCorrect: newScore > 0,
        teacherFeedback: teacherFeedback || "",
        aiSuggestedScore: aiSuggestedScore !== undefined ? Number(aiSuggestedScore) : existing.aiSuggestedScore,
        aiSuggestedFeedback: aiSuggestedFeedback ?? existing.aiSuggestedFeedback,
        gradedBy: req.currentUser!.id,
        updatedAt: new Date(),
      })
      .where(eq(studentAnswers.id, answerId))
      .returning();

    await db.insert(auditLogs).values({
      actorId: req.currentUser!.id,
      actorName: req.currentUser!.fullName,
      action: "MANUAL_GRADE_ANSWER",
      entityType: "student_answer",
      entityId: answerId,
      oldValue: { scoreEarned: existing.scoreEarned },
      newValue: { scoreEarned: newScore, teacherFeedback },
      reason: "Penilaian uraian / koreksi guru",
    });

    const updatedResult = await gradeExamSession(existing.sessionId);
    res.json({ answer: updated, result: updatedResult });
  } catch (err: unknown) {
    console.error("Grade answer error:", err);
    res.status(400).json({ error: "Gagal menyimpan nilai jawaban." });
  }
});

cbtRouter.get("/results/student/my-results", requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.currentUser!;
    const results = await db
      .select()
      .from(examResults)
      .where(eq(examResults.studentId, user.id))
      .orderBy(desc(examResults.updatedAt));
    const allExams = await db.select().from(exams);
    const examMap = new Map(allExams.map((e) => [e.id, e]));

    const published = results
      .filter((r) => examMap.get(r.examId)?.isResultsPublished)
      .map((r) => {
        const e = examMap.get(r.examId)!;
        return {
          ...r,
          examTitle: e.title,
          passingScore: e.passingScore,
          durationMinutes: e.durationMinutes,
        };
      });

    res.json(published);
  } catch {
    res.status(500).json({ error: "Gagal mengambil daftar nilai siswa." });
  }
});
