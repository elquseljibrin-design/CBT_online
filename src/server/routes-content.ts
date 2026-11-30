// src/server/routes-content.ts
import { Router } from "express";
import { desc, eq, inArray } from "drizzle-orm";
import mammoth from "mammoth";
import * as XLSX from "xlsx";
import { db } from "../db/index.ts";
import {
  auditLogs,
  blueprints,
  questionBanks,
  questionOptions,
  questions,
} from "../db/schema.ts";
import { GEMINI_DEFAULT_MODEL, getGeminiClient, Type } from "../lib/gemini.ts";
import { AuthRequest, requireAuth, requireRole } from "./auth.ts";

export const contentRouter = Router();

// ==================== BLUEPRINTS (KISI-KISI) ====================

contentRouter.get("/blueprints", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (_req, res) => {
  try {
    const rows = await db.select().from(blueprints).orderBy(blueprints.questionNumber, desc(blueprints.id));
    res.json(rows);
  } catch {
    res.status(500).json({ error: "Gagal mengambil data kisi-kisi." });
  }
});

contentRouter.post("/blueprints", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const [created] = await db
      .insert(blueprints)
      .values({
        schoolId: Number(b.schoolId || req.currentUser!.schoolId || 1),
        subjectId: Number(b.subjectId),
        learningObjectiveId: b.learningObjectiveId ? Number(b.learningObjectiveId) : null,
        teacherId: req.currentUser!.id,
        title: b.title || "Kisi-Kisi Asesmen",
        gradeLevel: b.gradeLevel || "XI",
        semester: b.semester || "Ganjil",
        questionNumber: Number(b.questionNumber || 1),
        cpText: b.cpText || "",
        tpText: b.tpText || "",
        topic: b.topic || "",
        indicator: b.indicator || "",
        cognitiveLevel: b.cognitiveLevel || "C3",
        questionType: b.questionType || "PG",
        difficulty: b.difficulty || "SEDANG",
        answerKeySummary: b.answerKeySummary || "",
        linkedQuestionId: b.linkedQuestionId ? Number(b.linkedQuestionId) : null,
        alignmentScore: Number(b.alignmentScore || 0),
        alignmentNotes: b.alignmentNotes || "",
      })
      .returning();
    res.status(201).json(created);
  } catch (err: unknown) {
    console.error("Create blueprint error:", err);
    res.status(400).json({ error: "Gagal menyimpan kisi-kisi." });
  }
});

contentRouter.put("/blueprints/:id", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body;
    const [updated] = await db
      .update(blueprints)
      .set({
        title: b.title,
        gradeLevel: b.gradeLevel,
        semester: b.semester,
        questionNumber: Number(b.questionNumber || 1),
        cpText: b.cpText || "",
        tpText: b.tpText || "",
        topic: b.topic,
        indicator: b.indicator,
        cognitiveLevel: b.cognitiveLevel,
        questionType: b.questionType,
        difficulty: b.difficulty,
        answerKeySummary: b.answerKeySummary || "",
        linkedQuestionId: b.linkedQuestionId ? Number(b.linkedQuestionId) : null,
      })
      .where(eq(blueprints.id, id))
      .returning();
    res.json(updated);
  } catch {
    res.status(400).json({ error: "Gagal memperbarui kisi-kisi." });
  }
});

contentRouter.delete("/blueprints/:id", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req, res) => {
  try {
    await db.delete(blueprints).where(eq(blueprints.id, Number(req.params.id)));
    res.json({ success: true });
  } catch {
    res.status(400).json({ error: "Gagal menghapus kisi-kisi." });
  }
});

contentRouter.post("/blueprints/ai-generate", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req: AuthRequest, res) => {
  try {
    const { subjectName, gradeLevel, semester, topic, cpText, tpText, count } = req.body;
    const targetCount = Math.min(20, Math.max(1, Number(count || 5)));
    const ai = getGeminiClient();

    const prompt = `Buatlah ${targetCount} baris kisi-kisi soal asesmen untuk sekolah/madrasah Indonesia dengan detail:
- Mata Pelajaran: ${subjectName || "Umum"}
- Kelas / Fase: ${gradeLevel || "XI"}
- Semester: ${semester || "Ganjil"}
- Materi Pokok: ${topic || "Materi Inti"}
- Capaian Pembelajaran (CP): ${cpText || "Sesuai Kurikulum Merdeka"}
- Tujuan Pembelajaran (TP): ${tpText || "Peserta didik mampu menganalisis dan memecahkan masalah"}

Distribusikan variasi level kognitif (C1-C6), tingkat kesulitan (MUDAH, SEDANG, SUKAR), dan jenis soal (PG, PG_KOMPLEKS, BENAR_SALAH, MENJODOHKAN, ISIAN_SINGKAT, URAIAN).`;

    const response = await ai.models.generateContent({
      model: GEMINI_DEFAULT_MODEL,
      contents: prompt,
      config: {
        systemInstruction: "Anda adalah pakar asesmen pendidikan Kurikulum Merdeka Indonesia. Berikan output JSON terstruktur yang akurat dan bebas kesalahan format.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              questionNumber: { type: Type.INTEGER },
              cpText: { type: Type.STRING },
              tpText: { type: Type.STRING },
              topic: { type: Type.STRING },
              indicator: { type: Type.STRING },
              cognitiveLevel: { type: Type.STRING },
              questionType: { type: Type.STRING },
              difficulty: { type: Type.STRING },
              answerKeySummary: { type: Type.STRING },
            },
          },
        },
      },
    });

    const items = JSON.parse((response.text || "[]").trim());
    res.json({ items });
  } catch (err: unknown) {
    console.error("AI blueprint error:", err);
    res.status(500).json({ error: err instanceof Error ? err.message : "Gagal menghasilkan kisi-kisi AI." });
  }
});

contentRouter.post("/blueprints/:id/check-alignment", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [bp] = await db.select().from(blueprints).where(eq(blueprints.id, id)).limit(1);
    if (!bp) return res.status(404).json({ error: "Kisi-kisi tidak ditemukan." });
    if (!bp.linkedQuestionId) {
      return res.status(400).json({ error: "Kisi-kisi belum dihubungkan dengan soal di Bank Soal." });
    }

    const [q] = await db.select().from(questions).where(eq(questions.id, bp.linkedQuestionId)).limit(1);
    if (!q) return res.status(404).json({ error: "Soal terhubung tidak ditemukan." });

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: GEMINI_DEFAULT_MODEL,
      contents: `Evaluasi kesesuaian antara Kisi-Kisi dan Butir Soal berikut:
KISI-KISI:
- Indikator: ${bp.indicator}
- Level Kognitif Target: ${bp.cognitiveLevel}
- Bentuk Soal Target: ${bp.questionType}
- Materi: ${bp.topic}

SOAL AKTUAL:
- Stimulus: ${q.stimulusText}
- Pertanyaan: ${q.promptText}
- Level Kognitif Soal: ${q.cognitiveLevel}
- Bentuk Soal: ${q.questionType}

Berikan skor kesesuaian (0-100) dan catatan evaluasi singkat dalam Bahasa Indonesia.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            alignmentScore: { type: Type.INTEGER },
            alignmentNotes: { type: Type.STRING },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text || "{}").trim()) as {
      alignmentScore?: number;
      alignmentNotes?: string;
    };

    const [updated] = await db
      .update(blueprints)
      .set({
        alignmentScore: Math.min(100, Math.max(0, Number(parsed.alignmentScore || 85))),
        alignmentNotes: parsed.alignmentNotes || "Kesesuaian telah diperiksa oleh AI.",
      })
      .where(eq(blueprints.id, id))
      .returning();

    res.json(updated);
  } catch (err: unknown) {
    console.error("Alignment check error:", err);
    res.status(500).json({ error: "Gagal memeriksa kesesuaian soal dan indikator." });
  }
});

// ==================== QUESTION BANKS & QUESTIONS ====================

contentRouter.get("/question-banks", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (_req, res) => {
  try {
    const rows = await db.select().from(questionBanks).orderBy(desc(questionBanks.id));
    res.json(rows);
  } catch {
    res.status(500).json({ error: "Gagal mengambil bank soal." });
  }
});

contentRouter.post("/question-banks", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req: AuthRequest, res) => {
  try {
    const { schoolId, subjectId, name, gradeLevel, semester, topic, description } = req.body;
    if (!name || !subjectId) return res.status(400).json({ error: "Nama bank soal dan mata pelajaran wajib diisi." });
    const [created] = await db
      .insert(questionBanks)
      .values({
        schoolId: Number(schoolId || req.currentUser!.schoolId || 1),
        subjectId: Number(subjectId),
        teacherId: req.currentUser!.id,
        name,
        gradeLevel: gradeLevel || "XI",
        semester: semester || "Ganjil",
        topic: topic || "Umum",
        description: description || "",
      })
      .returning();
    res.status(201).json(created);
  } catch {
    res.status(400).json({ error: "Gagal membuat bank soal." });
  }
});

contentRouter.get("/questions", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (_req, res) => {
  try {
    const qRows = await db.select().from(questions).orderBy(desc(questions.id));
    if (qRows.length === 0) return res.json([]);
    const optRows = await db
      .select()
      .from(questionOptions)
      .where(
        inArray(
          questionOptions.questionId,
          qRows.map((q) => q.id)
        )
      )
      .orderBy(questionOptions.orderIndex);

    const optMap = new Map<number, typeof optRows>();
    for (const o of optRows) {
      const list = optMap.get(o.questionId) || [];
      list.push(o);
      optMap.set(o.questionId, list);
    }

    res.json(
      qRows.map((q) => ({
        ...q,
        options: optMap.get(q.id) || [],
      }))
    );
  } catch (err: unknown) {
    console.error("Get questions error:", err);
    res.status(500).json({ error: "Gagal mengambil daftar soal." });
  }
});

interface IncomingOption {
  optionKey: string;
  optionText: string;
  matchText?: string;
  isCorrect?: boolean;
}

contentRouter.post("/questions", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req: AuthRequest, res) => {
  try {
    const q = req.body;
    if (!q.promptText || !q.subjectId) {
      return res.status(400).json({ error: "Pertanyaan dan mata pelajaran wajib diisi." });
    }
    const code =
      q.code ||
      `SOAL-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;

    const [created] = await db
      .insert(questions)
      .values({
        bankId: q.bankId ? Number(q.bankId) : null,
        schoolId: Number(q.schoolId || req.currentUser!.schoolId || 1),
        subjectId: Number(q.subjectId),
        teacherId: req.currentUser!.id,
        blueprintId: q.blueprintId ? Number(q.blueprintId) : null,
        code,
        gradeLevel: q.gradeLevel || "XI",
        semester: q.semester || "Ganjil",
        topic: q.topic || "Umum",
        questionType: q.questionType || "PG",
        stimulusText: q.stimulusText || "",
        promptText: q.promptText,
        imageUrl: q.imageUrl || "",
        cognitiveLevel: q.cognitiveLevel || "C3",
        difficulty: q.difficulty || "SEDANG",
        weight: Number(q.weight || 1),
        answerKey: q.answerKey ?? "",
        explanation: q.explanation || "",
        indicatorText: q.indicatorText || "",
        isHots: Boolean(q.isHots),
        isLiteracyNumeracy: Boolean(q.isLiteracyNumeracy),
        aiQualityNote: q.aiQualityNote || "",
      })
      .returning();

    const opts = (q.options || []) as IncomingOption[];
    const savedOptions = [];
    for (let i = 0; i < opts.length; i++) {
      const opt = opts[i];
      const [optRow] = await db
        .insert(questionOptions)
        .values({
          questionId: created.id,
          optionKey: opt.optionKey || String.fromCharCode(65 + i),
          optionText: opt.optionText || "",
          matchText: opt.matchText || "",
          isCorrect: Boolean(opt.isCorrect),
          orderIndex: i,
        })
        .returning();
      savedOptions.push(optRow);
    }

    if (created.blueprintId) {
      await db
        .update(blueprints)
        .set({ linkedQuestionId: created.id })
        .where(eq(blueprints.id, created.blueprintId));
    }

    res.status(201).json({ ...created, options: savedOptions });
  } catch (err: unknown) {
    console.error("Create question error:", err);
    res.status(400).json({ error: "Gagal menyimpan soal ke bank soal." });
  }
});

contentRouter.put("/questions/:id", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const [existing] = await db.select().from(questions).where(eq(questions.id, id)).limit(1);
    if (!existing) return res.status(404).json({ error: "Soal tidak ditemukan." });

    const q = req.body;
    const [updated] = await db
      .update(questions)
      .set({
        bankId: q.bankId ? Number(q.bankId) : existing.bankId,
        subjectId: q.subjectId ? Number(q.subjectId) : existing.subjectId,
        gradeLevel: q.gradeLevel ?? existing.gradeLevel,
        semester: q.semester ?? existing.semester,
        topic: q.topic ?? existing.topic,
        questionType: q.questionType ?? existing.questionType,
        stimulusText: q.stimulusText ?? existing.stimulusText,
        promptText: q.promptText ?? existing.promptText,
        imageUrl: q.imageUrl ?? existing.imageUrl,
        cognitiveLevel: q.cognitiveLevel ?? existing.cognitiveLevel,
        difficulty: q.difficulty ?? existing.difficulty,
        weight: q.weight !== undefined ? Number(q.weight) : existing.weight,
        answerKey: q.answerKey !== undefined ? q.answerKey : existing.answerKey,
        explanation: q.explanation ?? existing.explanation,
        indicatorText: q.indicatorText ?? existing.indicatorText,
        isHots: q.isHots !== undefined ? Boolean(q.isHots) : existing.isHots,
        isLiteracyNumeracy:
          q.isLiteracyNumeracy !== undefined ? Boolean(q.isLiteracyNumeracy) : existing.isLiteracyNumeracy,
        isArchived: q.isArchived !== undefined ? Boolean(q.isArchived) : existing.isArchived,
        updatedAt: new Date(),
      })
      .where(eq(questions.id, id))
      .returning();

    if (Array.isArray(q.options)) {
      await db.delete(questionOptions).where(eq(questionOptions.questionId, id));
      for (let i = 0; i < q.options.length; i++) {
        const opt = q.options[i] as IncomingOption;
        await db.insert(questionOptions).values({
          questionId: id,
          optionKey: opt.optionKey || String.fromCharCode(65 + i),
          optionText: opt.optionText || "",
          matchText: opt.matchText || "",
          isCorrect: Boolean(opt.isCorrect),
          orderIndex: i,
        });
      }
    }

    // Audit log if answer key changed
    if (JSON.stringify(existing.answerKey) !== JSON.stringify(updated.answerKey)) {
      await db.insert(auditLogs).values({
        actorId: req.currentUser!.id,
        actorName: req.currentUser!.fullName,
        action: "UPDATE_ANSWER_KEY",
        entityType: "question",
        entityId: id,
        oldValue: existing.answerKey,
        newValue: updated.answerKey,
        reason: "Perubahan kunci jawaban butir soal",
      });
    }

    const opts = await db
      .select()
      .from(questionOptions)
      .where(eq(questionOptions.questionId, id))
      .orderBy(questionOptions.orderIndex);

    res.json({ ...updated, options: opts });
  } catch (err: unknown) {
    console.error("Update question error:", err);
    res.status(400).json({ error: "Gagal memperbarui soal." });
  }
});

contentRouter.post("/questions/:id/duplicate", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const [orig] = await db.select().from(questions).where(eq(questions.id, id)).limit(1);
    if (!orig) return res.status(404).json({ error: "Soal tidak ditemukan." });
    const origOpts = await db
      .select()
      .from(questionOptions)
      .where(eq(questionOptions.questionId, id))
      .orderBy(questionOptions.orderIndex);

    const [dup] = await db
      .insert(questions)
      .values({
        bankId: orig.bankId,
        schoolId: orig.schoolId,
        subjectId: orig.subjectId,
        teacherId: req.currentUser!.id,
        code: `${orig.code}-COPY-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
        gradeLevel: orig.gradeLevel,
        semester: orig.semester,
        topic: orig.topic,
        questionType: orig.questionType,
        stimulusText: orig.stimulusText,
        promptText: `${orig.promptText} (Salinan)`,
        imageUrl: orig.imageUrl,
        cognitiveLevel: orig.cognitiveLevel,
        difficulty: orig.difficulty,
        weight: orig.weight,
        answerKey: orig.answerKey,
        explanation: orig.explanation,
        indicatorText: orig.indicatorText,
        isHots: orig.isHots,
        isLiteracyNumeracy: orig.isLiteracyNumeracy,
      })
      .returning();

    const dupOpts = [];
    for (const o of origOpts) {
      const [createdOpt] = await db
        .insert(questionOptions)
        .values({
          questionId: dup.id,
          optionKey: o.optionKey,
          optionText: o.optionText,
          matchText: o.matchText,
          isCorrect: o.isCorrect,
          orderIndex: o.orderIndex,
        })
        .returning();
      dupOpts.push(createdOpt);
    }

    res.status(201).json({ ...dup, options: dupOpts });
  } catch {
    res.status(400).json({ error: "Gagal menduplikasi soal." });
  }
});

contentRouter.delete("/questions/:id", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req, res) => {
  try {
    await db.delete(questions).where(eq(questions.id, Number(req.params.id)));
    res.json({ success: true });
  } catch {
    res.status(400).json({ error: "Gagal menghapus soal." });
  }
});

// ==================== AI QUESTION GENERATOR & CHECKERS ====================

contentRouter.post("/ai/generate-questions", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req, res) => {
  try {
    const {
      educationLevel,
      gradeLevel,
      subjectId,
      subjectName,
      semester,
      topic,
      tpText,
      cpText,
      indicatorText,
      cognitiveLevel,
      difficulty,
      count,
      questionType,
      isHots,
      isLiteracyNumeracy,
    } = req.body;

    const targetCount = Math.min(10, Math.max(1, Number(count || 3)));
    const ai = getGeminiClient();

    // Fetch existing prompts in subject for duplicate detection context
    const existing = subjectId
      ? await db
          .select({ promptText: questions.promptText })
          .from(questions)
          .where(eq(questions.subjectId, Number(subjectId)))
          .limit(15)
      : [];

    const existingSnippets = existing.map((e, i) => `${i + 1}. ${e.promptText.slice(0, 120)}`).join("\n");

    const prompt = `Buatlah ${targetCount} butir soal CBT berkualitas tinggi dalam Bahasa Indonesia sesuai Kurikulum Merdeka dengan spesifikasi:
- Jenjang Pendidikan: ${educationLevel || "SMA/MA"}
- Fase / Kelas: ${gradeLevel || "XI"}
- Mata Pelajaran: ${subjectName || "Umum"}
- Semester: ${semester || "Ganjil"}
- Materi Pokok: ${topic || "Materi Inti"}
- Capaian Pembelajaran (CP): ${cpText || "-"}
- Tujuan Pembelajaran (TP): ${tpText || "-"}
- Indikator Soal: ${indicatorText || "Menyesuaikan materi pokok"}
- Level Kognitif Taksonomi Bloom: ${cognitiveLevel || "C4"}
- Tingkat Kesulitan: ${difficulty || "SEDANG"}
- Jenis Soal Wajib: ${questionType || "PG"} (pilihan valid: PG, PG_KOMPLEKS, BENAR_SALAH, MENJODOHKAN, ISIAN_SINGKAT, URAIAN)
- Karakteristik Khusus: ${isHots ? "HOTS (Higher Order Thinking Skills), berbasis stimulus kontekstual." : ""} ${isLiteracyNumeracy ? "Literasi & Numerasi." : ""}

Aturan per Jenis Soal:
1. PG: berikan 4-5 opsi (optionKey: A, B, C, D, E), tepat 1 opsi isCorrect=true, answerKeyString = huruf kunci (mis. "C"), pengecoh logis dan homogen.
2. PG_KOMPLEKS: berikan 4-5 opsi (A-E), 2 atau 3 opsi isCorrect=true, answerKeyString = daftar huruf dipisah koma (mis. "A,C").
3. BENAR_SALAH: berikan 2 opsi (BENAR dan SALAH), answerKeyString = "BENAR" atau "SALAH".
4. MENJODOHKAN: berikan 3-4 pasang (optionKey: "1","2","3", optionText: premis kiri, matchText: pasangan kanan yang benar, isCorrect: true). answerKeyString = JSON string pasangan {"1":"...", "2":"..."}.
5. ISIAN_SINGKAT: options = [], answerKeyString = variasi jawaban benar dipisah tanda "|" (mis. "42|empat puluh dua").
6. URAIAN: options = [], answerKeyString = rubrik dan kunci jawaban uraian lengkap.

Hindari ambiguitas dan jangan menduplikasi soal yang sudah ada berikut:
${existingSnippets || "(belum ada soal existing)"}`;

    const response = await ai.models.generateContent({
      model: GEMINI_DEFAULT_MODEL,
      contents: prompt,
      config: {
        systemInstruction:
          "Anda adalah AI Engineer & Pakar Penyusun Soal CBT Nasional. Hasilkan soal bebas ambiguitas, pengecoh realistis, kunci akurat, pembahasan lengkap, serta kisi-kisi otomatis.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              questionType: { type: Type.STRING },
              stimulusText: { type: Type.STRING },
              promptText: { type: Type.STRING },
              cognitiveLevel: { type: Type.STRING },
              difficulty: { type: Type.STRING },
              indicatorText: { type: Type.STRING },
              answerKeyString: { type: Type.STRING },
              explanation: { type: Type.STRING },
              aiQualityNote: { type: Type.STRING },
              isHots: { type: Type.BOOLEAN },
              isLiteracyNumeracy: { type: Type.BOOLEAN },
              options: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    optionKey: { type: Type.STRING },
                    optionText: { type: Type.STRING },
                    matchText: { type: Type.STRING },
                    isCorrect: { type: Type.BOOLEAN },
                  },
                },
              },
            },
          },
        },
      },
    });

    const rawGenerated = JSON.parse((response.text || "[]").trim()) as Array<{
      questionType: string;
      stimulusText: string;
      promptText: string;
      cognitiveLevel: string;
      difficulty: string;
      indicatorText: string;
      answerKeyString: string;
      explanation: string;
      aiQualityNote: string;
      isHots: boolean;
      isLiteracyNumeracy: boolean;
      options: IncomingOption[];
    }>;

    // Normalize answerKey for storage
    const normalized = rawGenerated.map((item) => {
      let answerKey: unknown = item.answerKeyString;
      if (item.questionType === "PG_KOMPLEKS") {
        answerKey = item.answerKeyString
          .split(",")
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean);
      } else if (item.questionType === "ISIAN_SINGKAT") {
        answerKey = item.answerKeyString
          .split("|")
          .map((s) => s.trim())
          .filter(Boolean);
      } else if (item.questionType === "MENJODOHKAN") {
        const pairObj: Record<string, string> = {};
        for (const opt of item.options || []) {
          pairObj[opt.optionKey] = opt.matchText || "";
        }
        answerKey = pairObj;
      }

      // Simple local similarity duplicate flag
      const isPotentialDuplicate = existing.some((ex) => {
        const a = ex.promptText.toLowerCase().slice(0, 45);
        const b = item.promptText.toLowerCase().slice(0, 45);
        return a.length > 15 && b.includes(a);
      });

      return {
        ...item,
        answerKey,
        isPotentialDuplicate,
      };
    });

    res.json({ questions: normalized });
  } catch (err: unknown) {
    console.error("AI generate questions error:", err);
    res.status(500).json({ error: err instanceof Error ? err.message : "Gagal membuat soal dengan AI." });
  }
});

contentRouter.post("/ai/grade-essay", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req, res) => {
  try {
    const { promptText, rubricKey, studentAnswer, maxWeight } = req.body;
    const ai = getGeminiClient();
    const weight = Number(maxWeight || 10);

    const response = await ai.models.generateContent({
      model: GEMINI_DEFAULT_MODEL,
      contents: `Bantu guru menilai jawaban uraian siswa secara objektif.
Pertanyaan: ${promptText}
Kunci/Rubrik Jawaban: ${rubricKey}
Jawaban Siswa: ${studentAnswer || "(kosong)"}
Bobot Maksimal: ${weight}

Berikan saran skor (0 hingga ${weight}) dan alasan/umpan balik konstruktif dalam Bahasa Indonesia.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggestedScore: { type: Type.NUMBER },
            feedback: { type: Type.STRING },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text || "{}").trim()) as {
      suggestedScore?: number;
      feedback?: string;
    };
    res.json({
      suggestedScore: Math.min(weight, Math.max(0, Number(parsed.suggestedScore ?? 0))),
      feedback: parsed.feedback || "Periksa kesesuaian langkah jawaban dengan rubrik.",
    });
  } catch (err: unknown) {
    console.error("AI grade essay error:", err);
    res.status(500).json({ error: "Gagal menjalankan asisten penilaian AI." });
  }
});

// ==================== IMPORT WORD, EXCEL, GOOGLE FORMS ====================

contentRouter.post("/import/docx", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req, res) => {
  try {
    const { fileBase64 } = req.body as { fileBase64?: string };
    if (!fileBase64) return res.status(400).json({ error: "File Word (.docx) wajib diunggah." });

    const cleanBase64 = fileBase64.includes(",") ? fileBase64.split(",")[1] : fileBase64;
    const buffer = Buffer.from(cleanBase64, "base64");
    if (buffer.byteLength > 5 * 1024 * 1024) {
      return res.status(413).json({ error: "Ukuran file Word maksimal 5 MB." });
    }

    // Extract HTML (preserving embedded base64 images if present) & raw text
    const htmlRes = await mammoth.convertToHtml({ buffer });
    const rawRes = await mammoth.extractRawText({ buffer });

    const lines = rawRes.value
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    // Extract embedded image data URIs in order
    const imgMatches = Array.from(htmlRes.value.matchAll(/<img[^>]+src="(data:image\/[^"]+)"/g)).map(
      (m) => m[1]
    );

    interface ParsedItem {
      number: string;
      promptText: string;
      options: IncomingOption[];
      answerKey: string;
      explanation: string;
      imageUrl: string;
      questionType: string;
      warnings: string[];
    }

    const parsed: ParsedItem[] = [];
    const errors: string[] = [];
    let current: ParsedItem | null = null;

    for (const line of lines) {
      const qMatch = line.match(/^(\d+)[.)]\s+(.+)/);
      const optMatch = line.match(/^([A-E])[.)]\s+(.+)/i);
      const keyMatch = line.match(/^(?:KUNCI|JAWABAN|KEY)\s*[:=-]\s*(.+)/i);
      const expMatch = line.match(/^(?:PEMBAHASAN|PENJELASAN|EXPLANATION)\s*[:=-]\s*(.+)/i);

      if (qMatch) {
        if (current) parsed.push(current);
        current = {
          number: qMatch[1],
          promptText: qMatch[2],
          options: [],
          answerKey: "",
          explanation: "",
          imageUrl: "",
          questionType: "PG",
          warnings: [],
        };
      } else if (optMatch && current) {
        current.options.push({
          optionKey: optMatch[1].toUpperCase(),
          optionText: optMatch[2],
          isCorrect: false,
        });
      } else if (keyMatch && current) {
        current.answerKey = keyMatch[1].trim().toUpperCase();
      } else if (expMatch && current) {
        current.explanation = expMatch[1].trim();
      } else if (current && current.options.length === 0 && !current.answerKey) {
        current.promptText += " " + line;
      }
    }
    if (current) parsed.push(current);

    if (parsed.length === 0) {
      errors.push(
        "Tidak ditemukan format nomor soal (contoh: '1. Pertanyaan...'). Pastikan setiap soal diawali angka dan titik."
      );
    }

    parsed.forEach((item, idx) => {
      if (imgMatches[idx]) item.imageUrl = imgMatches[idx];
      if (item.options.length === 0) {
        item.questionType = item.answerKey ? "ISIAN_SINGKAT" : "URAIAN";
      } else {
        for (const o of item.options) {
          if (o.optionKey === item.answerKey) o.isCorrect = true;
        }
        if (!item.answerKey) {
          item.warnings.push(`Soal #${item.number}: Kunci jawaban belum ditemukan (tambahkan 'KUNCI: A').`);
        }
      }
    });

    res.json({
      questions: parsed,
      errors,
      imageCount: imgMatches.length,
    });
  } catch (err: unknown) {
    console.error("DOCX import error:", err);
    res.status(400).json({ error: "Gagal membaca file .docx. Pastikan file adalah dokumen Word yang valid." });
  }
});

contentRouter.post("/import/excel", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req, res) => {
  try {
    const { fileBase64 } = req.body as { fileBase64?: string };
    if (!fileBase64) return res.status(400).json({ error: "File Excel/CSV wajib diunggah." });

    const cleanBase64 = fileBase64.includes(",") ? fileBase64.split(",")[1] : fileBase64;
    const buffer = Buffer.from(cleanBase64, "base64");
    if (buffer.byteLength > 5 * 1024 * 1024) {
      return res.status(413).json({ error: "Ukuran file Excel/CSV maksimal 5 MB." });
    }
    const workbook = XLSX.read(buffer, { type: "buffer", cellFormula: false, cellHTML: false });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: "" });
    const rows = rawRows.slice(0, 1000).map((row) => {
      const safeRow = Object.create(null) as Record<string, unknown>;
      for (const [k, v] of Object.entries(row)) {
        if (k !== "__proto__" && k !== "constructor" && k !== "prototype") {
          safeRow[k] = v;
        }
      }
      return safeRow;
    });

    const parsed = [];
    const errors: string[] = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const promptText = String(r["Pertanyaan"] || r["Soal"] || r["promptText"] || "").trim();
      if (!promptText) {
        errors.push(`Baris ${i + 2}: Kolom 'Pertanyaan' kosong.`);
        continue;
      }

      const qType = String(r["Jenis"] || r["Jenis Soal"] || r["questionType"] || "PG").trim().toUpperCase();
      const rawKey = String(r["Kunci"] || r["Kunci Jawaban"] || r["answerKey"] || "").trim();
      const options: IncomingOption[] = [];

      for (const k of ["A", "B", "C", "D", "E"]) {
        const val = String(r[`Opsi ${k}`] || r[k] || r[`Pilihan ${k}`] || "").trim();
        if (val) {
          const keys = rawKey.toUpperCase().split(",").map((x) => x.trim());
          options.push({
            optionKey: k,
            optionText: val,
            isCorrect: keys.includes(k),
          });
        }
      }

      parsed.push({
        number: String(i + 1),
        promptText,
        stimulusText: String(r["Stimulus"] || "").trim(),
        questionType: options.length > 0 ? qType : rawKey ? "ISIAN_SINGKAT" : "URAIAN",
        options,
        answerKey: qType === "PG_KOMPLEKS" ? rawKey.split(",").map((s) => s.trim().toUpperCase()) : rawKey.toUpperCase(),
        cognitiveLevel: String(r["Level Kognitif"] || r["Kognitif"] || "C3").trim().toUpperCase(),
        difficulty: String(r["Kesulitan"] || "SEDANG").trim().toUpperCase(),
        indicatorText: String(r["Indikator"] || "").trim(),
        topic: String(r["Materi"] || "Umum").trim(),
        explanation: String(r["Pembahasan"] || "").trim(),
        warnings: !rawKey && options.length > 0 ? [`Baris ${i + 2}: Kunci jawaban kosong.`] : [],
      });
    }

    res.json({ questions: parsed, errors });
  } catch (err: unknown) {
    console.error("Excel import error:", err);
    res.status(400).json({ error: "Gagal membaca file Excel/CSV." });
  }
});

contentRouter.get("/import/excel-template", requireAuth, (_req, res) => {
  const sample = [
    {
      Pertanyaan: "Berapakah hasil dari turunan pertama f(x) = 3x^2 + 5x - 2?",
      Stimulus: "Diberikan sebuah fungsi kuadrat sederhana.",
      Jenis: "PG",
      "Opsi A": "3x + 5",
      "Opsi B": "6x + 5",
      "Opsi C": "6x - 2",
      "Opsi D": "3x^2 + 5",
      "Opsi E": "6x",
      Kunci: "B",
      "Level Kognitif": "C2",
      Kesulitan: "MUDAH",
      Materi: "Turunan Aljabar",
      Indikator: "Menentukan turunan pertama fungsi kuadrat",
      Pembahasan: "Turunan 3x^2 adalah 6x, turunan 5x adalah 5, turunan konstanta -2 adalah 0.",
    },
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sample);
  XLSX.utils.book_append_sheet(wb, ws, "Template_Soal_CBT");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

  res.setHeader("Content-Disposition", 'attachment; filename="Template_Import_Soal_SMART_CBT_PRO.xlsx"');
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.send(buf);
});

contentRouter.post("/import/google-forms", requireAuth, requireRole("SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"), async (req, res) => {
  try {
    const { mode, formUrl, accessToken, appsScriptJson } = req.body as {
      mode: "API" | "URL" | "APPS_SCRIPT";
      formUrl?: string;
      accessToken?: string;
      appsScriptJson?: string;
    };

    const parsedQuestions: Array<{
      number: string;
      promptText: string;
      questionType: string;
      options: IncomingOption[];
      answerKey: string;
      warnings: string[];
    }> = [];

    if (mode === "APPS_SCRIPT") {
      if (!appsScriptJson) return res.status(400).json({ error: "Tempelkan JSON hasil ekspor Google Apps Script." });
      const data = JSON.parse(appsScriptJson) as Array<{
        title?: string;
        type?: string;
        choices?: string[];
        correctAnswers?: string[];
      }>;
      if (!Array.isArray(data)) return res.status(400).json({ error: "Format JSON Apps Script harus berupa array." });

      data.forEach((item, idx) => {
        const choices = item.choices || [];
        const correctSet = new Set((item.correctAnswers || []).map((c) => c.trim()));
        const options = choices.map((c, j) => ({
          optionKey: String.fromCharCode(65 + j),
          optionText: c,
          isCorrect: correctSet.has(c),
        }));
        const matchedKeys = options.filter((o) => o.isCorrect).map((o) => o.optionKey);
        parsedQuestions.push({
          number: String(idx + 1),
          promptText: item.title || `Pertanyaan #${idx + 1}`,
          questionType:
            options.length === 0
              ? "URAIAN"
              : matchedKeys.length > 1
              ? "PG_KOMPLEKS"
              : "PG",
          options,
          answerKey: matchedKeys.join(","),
          warnings: matchedKeys.length === 0 && options.length > 0 ? ["Kunci jawaban belum disetel di kuis Google Forms."] : [],
        });
      });

      return res.json({ questions: parsedQuestions, errors: [] });
    }

    if (mode === "API") {
      if (!formUrl || !accessToken) {
        return res.status(400).json({ error: "Form ID/URL dan Google OAuth Access Token wajib diisi." });
      }
      const idMatch = formUrl.match(/\/d\/([a-zA-Z0-9_-]+)/) || [null, formUrl.trim()];
      const formId = idMatch[1];
      if (!formId || !/^[a-zA-Z0-9_-]+$/.test(formId)) {
        return res.status(400).json({ error: "ID Google Form tidak valid." });
      }

      const apiRes = await fetch(`https://forms.googleapis.com/v1/forms/${encodeURIComponent(formId)}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!apiRes.ok) {
        const errText = await apiRes.text();
        return res.status(apiRes.status).json({ error: `Google Forms API error: ${errText}` });
      }
      const formDoc = (await apiRes.json()) as {
        items?: Array<{
          title?: string;
          questionItem?: {
            question?: {
              choiceQuestion?: { type?: string; options?: Array<{ value: string }> };
              grading?: { correctAnswers?: { answers?: Array<{ value: string }> } };
            };
          };
        }>;
      };

      (formDoc.items || []).forEach((item, idx) => {
        const q = item.questionItem?.question;
        if (!q) return;
        const choices = q.choiceQuestion?.options?.map((o) => o.value) || [];
        const correctVals = new Set(q.grading?.correctAnswers?.answers?.map((a) => a.value) || []);
        const options = choices.map((c, j) => ({
          optionKey: String.fromCharCode(65 + j),
          optionText: c,
          isCorrect: correctVals.has(c),
        }));
        const matchedKeys = options.filter((o) => o.isCorrect).map((o) => o.optionKey);
        parsedQuestions.push({
          number: String(idx + 1),
          promptText: item.title || `Soal #${idx + 1}`,
          questionType: options.length === 0 ? "URAIAN" : matchedKeys.length > 1 ? "PG_KOMPLEKS" : "PG",
          options,
          answerKey: matchedKeys.join(","),
          warnings: matchedKeys.length === 0 && options.length > 0 ? ["Kunci tidak ditemukan pada metadata kuis."] : [],
        });
      });

      return res.json({ questions: parsedQuestions, errors: [] });
    }

    // URL Mode (Strict SSRF allowlist: docs.google.com only)
    if (!formUrl) return res.status(400).json({ error: "URL Google Form wajib diisi." });
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(formUrl.trim());
    } catch {
      return res.status(400).json({ error: "URL tidak valid." });
    }
    if (
      parsedUrl.protocol !== "https:" ||
      parsedUrl.hostname !== "docs.google.com" ||
      !parsedUrl.pathname.startsWith("/forms/")
    ) {
      return res.status(400).json({ error: "Hanya URL https://docs.google.com/forms/... yang diizinkan." });
    }

    const htmlRes = await fetch(parsedUrl.toString(), {
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    if (!htmlRes.ok) {
      return res.status(400).json({ error: "Tidak dapat mengakses Google Form. Pastikan akses formulir bersifat publik atau gunakan mode Apps Script." });
    }
    const html = await htmlRes.text();
    const match = html.match(/var FB_PUBLIC_LOAD_DATA_\s*=\s*(\[[\s\S]*?\]);\s*<\/script>/);
    if (!match) {
      return res.status(400).json({ error: "Struktur pertanyaan tidak dapat dibaca otomatis. Gunakan metode Google Apps Script JSON atau Google Forms API." });
    }

    const data = JSON.parse(match[1]) as unknown[];
    const items = ((data[1] as unknown[])?.[1] as unknown[][]) || [];
    items.forEach((rawItem, idx) => {
      if (!Array.isArray(rawItem) || !rawItem[1]) return;
      const title = String(rawItem[1]);
      const metaArr = Array.isArray(rawItem[4]) ? (rawItem[4] as unknown[][]) : [];
      const rawChoices = Array.isArray(metaArr[0]?.[1]) ? (metaArr[0][1] as unknown[][]) : [];
      const options: IncomingOption[] = rawChoices.map((c, j) => ({
        optionKey: String.fromCharCode(65 + j),
        optionText: String(c[0] || ""),
        isCorrect: false,
      }));
      parsedQuestions.push({
        number: String(idx + 1),
        promptText: title,
        questionType: options.length > 0 ? "PG" : "URAIAN",
        options,
        answerKey: "",
        warnings: options.length > 0 ? ["Mode URL publik tidak menyertakan kunci jawaban rahasia; silakan pilih kunci di preview."] : [],
      });
    });

    return res.json({ questions: parsedQuestions, errors: [] });
  } catch (err: unknown) {
    console.error("Google Forms import error:", err);
    res.status(400).json({ error: "Gagal mengimpor Google Forms. Periksa format input Anda." });
  }
});
