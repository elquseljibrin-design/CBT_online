// src/server/grading.ts
import { eq, inArray } from "drizzle-orm";
import { db } from "../db/index.ts";
import {
  exams,
  examQuestions,
  examResults,
  examSessions,
  questions,
  studentAnswers,
} from "../db/schema.ts";

function normalizeText(val: unknown): string {
  return String(val ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function extractAnswerValue(payload: unknown): unknown {
  if (payload && typeof payload === "object" && "value" in (payload as Record<string, unknown>)) {
    return (payload as Record<string, unknown>).value;
  }
  return payload;
}

export function evaluateQuestionAnswer(
  questionType: string,
  answerKey: unknown,
  studentPayload: unknown,
  weight: number
): { isCorrect: boolean | null; scoreEarned: number; needsManual: boolean } {
  const ans = extractAnswerValue(studentPayload);

  if (
    ans === undefined ||
    ans === null ||
    ans === "" ||
    (Array.isArray(ans) && ans.length === 0) ||
    (typeof ans === "object" && !Array.isArray(ans) && Object.keys(ans).length === 0)
  ) {
    if (questionType === "URAIAN") {
      return { isCorrect: null, scoreEarned: 0, needsManual: true };
    }
    return { isCorrect: false, scoreEarned: 0, needsManual: false };
  }

  switch (questionType) {
    case "PG":
    case "BENAR_SALAH": {
      const correct = normalizeText(answerKey);
      const student = normalizeText(ans);
      const isRight = correct !== "" && student === correct;
      return {
        isCorrect: isRight,
        scoreEarned: isRight ? weight : 0,
        needsManual: false,
      };
    }

    case "PG_KOMPLEKS": {
      const expectedList = Array.isArray(answerKey)
        ? answerKey.map((x) => normalizeText(x)).filter(Boolean)
        : String(answerKey || "")
            .split(",")
            .map((x) => normalizeText(x))
            .filter(Boolean);
      const studentList = Array.isArray(ans)
        ? ans.map((x) => normalizeText(x)).filter(Boolean)
        : [normalizeText(ans)].filter(Boolean);

      if (expectedList.length === 0) {
        return { isCorrect: false, scoreEarned: 0, needsManual: false };
      }

      const expectedSet = new Set(expectedList);
      const studentSet = new Set(studentList);
      let hits = 0;
      let wrongPicks = 0;
      for (const s of studentSet) {
        if (expectedSet.has(s)) hits++;
        else wrongPicks++;
      }

      const exact = hits === expectedSet.size && wrongPicks === 0;
      const ratio = Math.max(0, (hits - wrongPicks * 0.5) / expectedSet.size);
      return {
        isCorrect: exact,
        scoreEarned: Number((weight * ratio).toFixed(2)),
        needsManual: false,
      };
    }

    case "MENJODOHKAN": {
      const expectedPairs =
        answerKey && typeof answerKey === "object" && !Array.isArray(answerKey)
          ? (answerKey as Record<string, string>)
          : {};
      const studentPairs =
        ans && typeof ans === "object" && !Array.isArray(ans)
          ? (ans as Record<string, string>)
          : {};

      const keys = Object.keys(expectedPairs);
      if (keys.length === 0) {
        return { isCorrect: false, scoreEarned: 0, needsManual: false };
      }
      let matched = 0;
      for (const k of keys) {
        if (normalizeText(studentPairs[k]) === normalizeText(expectedPairs[k])) {
          matched++;
        }
      }
      const exact = matched === keys.length;
      return {
        isCorrect: exact,
        scoreEarned: Number(((matched / keys.length) * weight).toFixed(2)),
        needsManual: false,
      };
    }

    case "ISIAN_SINGKAT": {
      const accepted = Array.isArray(answerKey)
        ? answerKey.map((x) => normalizeText(x)).filter(Boolean)
        : String(answerKey || "")
            .split("|")
            .map((x) => normalizeText(x))
            .filter(Boolean);
      const student = normalizeText(ans);
      const isRight = accepted.includes(student);
      return {
        isCorrect: isRight,
        scoreEarned: isRight ? weight : 0,
        needsManual: false,
      };
    }

    case "URAIAN": {
      return { isCorrect: null, scoreEarned: 0, needsManual: true };
    }

    default:
      return { isCorrect: false, scoreEarned: 0, needsManual: false };
  }
}

export async function gradeExamSession(sessionId: number, publishImmediately?: boolean) {
  const [session] = await db
    .select()
    .from(examSessions)
    .where(eq(examSessions.id, sessionId))
    .limit(1);
  if (!session) throw new Error("Sesi ujian tidak ditemukan.");

  const [exam] = await db.select().from(exams).where(eq(exams.id, session.examId)).limit(1);
  if (!exam) throw new Error("Ujian tidak ditemukan.");

  const eqRows = await db
    .select()
    .from(examQuestions)
    .where(eq(examQuestions.examId, exam.id));

  const orderIds = Array.isArray(session.questionOrderJson)
    ? (session.questionOrderJson as number[])
    : eqRows.map((r) => r.questionId);

  const qIds = Array.from(new Set([...eqRows.map((r) => r.questionId), ...orderIds]));
  if (qIds.length === 0) {
    return null;
  }

  const questionRows = await db
    .select()
    .from(questions)
    .where(inArray(questions.id, qIds));
  const questionMap = new Map(questionRows.map((q) => [q.id, q]));
  const weightMap = new Map(eqRows.map((r) => [r.questionId, r.weight]));

  const answersRows = await db
    .select()
    .from(studentAnswers)
    .where(eq(studentAnswers.sessionId, sessionId));
  const answerMap = new Map(answersRows.map((a) => [a.questionId, a]));

  let rawScore = 0;
  let maxScore = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let pendingManualCount = 0;

  for (const qId of orderIds) {
    const q = questionMap.get(qId);
    if (!q) continue;
    const weight = weightMap.get(qId) ?? q.weight ?? 1;
    maxScore += weight;

    const existingAns = answerMap.get(qId);
    if (q.questionType === "URAIAN") {
      // Preserve manual score if already graded by teacher
      if (existingAns && existingAns.gradedBy) {
        rawScore += existingAns.scoreEarned;
        if (existingAns.scoreEarned >= weight * 0.6) correctCount++;
        else incorrectCount++;
      } else {
        pendingManualCount++;
      }
      continue;
    }

    const evaluation = evaluateQuestionAnswer(
      q.questionType,
      q.answerKey,
      existingAns?.answerPayload ?? { value: "" },
      weight
    );

    rawScore += evaluation.scoreEarned;
    if (evaluation.isCorrect) correctCount++;
    else incorrectCount++;

    if (existingAns) {
      await db
        .update(studentAnswers)
        .set({
          isCorrect: evaluation.isCorrect,
          scoreEarned: evaluation.scoreEarned,
          updatedAt: new Date(),
        })
        .where(eq(studentAnswers.id, existingAns.id));
    } else {
      await db.insert(studentAnswers).values({
        sessionId,
        questionId: qId,
        answerPayload: { value: "" },
        isCorrect: false,
        scoreEarned: 0,
      });
    }
  }

  const finalScore = maxScore > 0 ? Number(((rawScore / maxScore) * 100).toFixed(2)) : 0;
  const isPassed = finalScore >= exam.passingScore;
  const remedialStatus = isPassed ? "NONE" : "RECOMMENDED";
  const shouldPublish = publishImmediately ?? exam.isResultsPublished;

  const [result] = await db
    .insert(examResults)
    .values({
      examId: exam.id,
      sessionId: session.id,
      studentId: session.studentId,
      rawScore: Number(rawScore.toFixed(2)),
      maxScore: Number(maxScore.toFixed(2)),
      finalScore,
      isPassed,
      correctCount,
      incorrectCount,
      pendingManualCount,
      remedialStatus,
      publishedAt: shouldPublish ? new Date() : null,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: examResults.sessionId,
      set: {
        rawScore: Number(rawScore.toFixed(2)),
        maxScore: Number(maxScore.toFixed(2)),
        finalScore,
        isPassed,
        correctCount,
        incorrectCount,
        pendingManualCount,
        remedialStatus,
        publishedAt: shouldPublish ? new Date() : null,
        updatedAt: new Date(),
      },
    })
    .returning();

  return result;
}
