// src/pages/ResultsAnalysisPage.tsx
import React, { useEffect, useState } from "react";
import {
  FileSpreadsheet,
  FileDown,
  FileText,
  Sparkles,
  CheckCircle2,
  ClipboardCheck,
  X,
} from "lucide-react";
import { apiFetch } from "../lib/api.ts";
import {
  exportExamResultsToCsv,
  exportExamResultsToExcel,
  exportExamResultsToPdf,
} from "../lib/exportUtils.ts";
import { Exam } from "../types.ts";
import { CleanBarChart, MasteryDonut } from "../components/Charts.tsx";

interface ExamResultsResponse {
  exam: Exam;
  summary: {
    totalParticipants: number;
    avgScore: number;
    maxScore: number;
    minScore: number;
    passCount: number;
    failCount: number;
    passRate: number;
  };
  results: Array<{
    id: number;
    sessionId: number;
    studentId: number;
    studentName: string;
    username: string;
    nisn: string;
    rawScore: number;
    maxScore: number;
    finalScore: number;
    isPassed: boolean;
    correctCount: number;
    incorrectCount: number;
    pendingManualCount: number;
    remedialStatus: string;
    violationCount: number;
  }>;
  itemAnalysis: Array<{
    number: number;
    questionId: number;
    code: string;
    promptSnippet: string;
    questionType: string;
    cognitiveLevel: string;
    correctCount: number;
    incorrectCount: number;
    totalAnswered: number;
    difficultyIndex: number;
    difficultyCategory: string;
    discriminationIndex: number | null;
  }>;
  recommendations: string[];
}

interface ReviewItem {
  number: number;
  answerId: number | null;
  questionId: number;
  code: string;
  questionType: string;
  promptText: string;
  answerKey: unknown;
  maxWeight: number;
  studentAnswer: unknown;
  isCorrect: boolean | null;
  scoreEarned: number;
  teacherFeedback: string;
  aiSuggestedScore: number | null;
  aiSuggestedFeedback: string;
}

export const ResultsAnalysisPage: React.FC<{ initialExamId?: number | null }> = ({ initialExamId }) => {
  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<number | null>(initialExamId || null);
  const [data, setData] = useState<ExamResultsResponse | null>(null);

  const [reviewSessionId, setReviewSessionId] = useState<number | null>(null);
  const [reviewStudentName, setReviewStudentName] = useState("");
  const [reviewItems, setReviewItems] = useState<ReviewItem[]>([]);
  const [aiGradingId, setAiGradingId] = useState<number | null>(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    apiFetch<Exam[]>("/api/exams").then((list) => {
      setExams(list);
      if (!selectedExamId && list.length > 0) {
        setSelectedExamId(list[0].id);
      }
    });
  }, []);

  const loadResults = async (examId: number) => {
    const res = await apiFetch<ExamResultsResponse>(`/api/results/exam/${examId}`);
    setData(res);
  };

  useEffect(() => {
    if (selectedExamId) {
      loadResults(selectedExamId).catch(() => {});
    }
  }, [selectedExamId]);

  const openReview = async (sessionId: number, studentName: string) => {
    const res = await apiFetch<{ studentName: string; items: ReviewItem[] }>(
      `/api/results/session/${sessionId}/review`
    );
    setReviewSessionId(sessionId);
    setReviewStudentName(studentName || res.studentName);
    setReviewItems(res.items);
  };

  const handleAiAssistEssay = async (item: ReviewItem) => {
    if (!item.answerId) return;
    setAiGradingId(item.answerId);
    try {
      const aiRes = await apiFetch<{ suggestedScore: number; feedback: string }>("/api/ai/grade-essay", {
        method: "POST",
        body: JSON.stringify({
          promptText: item.promptText,
          rubricKey: typeof item.answerKey === "string" ? item.answerKey : JSON.stringify(item.answerKey),
          studentAnswer: String(item.studentAnswer || ""),
          maxWeight: item.maxWeight,
        }),
      });
      setReviewItems((prev) =>
        prev.map((ri) =>
          ri.answerId === item.answerId
            ? {
                ...ri,
                scoreEarned: aiRes.suggestedScore,
                teacherFeedback: aiRes.feedback,
                aiSuggestedScore: aiRes.suggestedScore,
                aiSuggestedFeedback: aiRes.feedback,
              }
            : ri
        )
      );
    } finally {
      setAiGradingId(null);
    }
  };

  const handleSaveManualGrade = async (item: ReviewItem) => {
    if (!item.answerId) return;
    await apiFetch(`/api/results/answer/${item.answerId}/grade`, {
      method: "POST",
      body: JSON.stringify({
        scoreEarned: item.scoreEarned,
        teacherFeedback: item.teacherFeedback,
        aiSuggestedScore: item.aiSuggestedScore,
        aiSuggestedFeedback: item.aiSuggestedFeedback,
      }),
    });
    setMsg(`Nilai soal #${item.number} (${reviewStudentName}) berhasil diverifikasi dan disimpan.`);
    if (selectedExamId) loadResults(selectedExamId);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Hasil Ujian, Koreksi & Analisis Butir Soal
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Rekap nilai kelas, koreksi uraian dengan verifikasi guru, analisis kesukaran & daya pembeda, serta ekspor laporan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedExamId || ""}
            onChange={(e) => setSelectedExamId(Number(e.target.value))}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          >
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>{ex.title}</option>
            ))}
          </select>

          {data && (
            <>
              <button
                type="button"
                disabled={data.results.length === 0}
                onClick={() => {
                  exportExamResultsToCsv(data.exam.title, data.results);
                  setMsg(`Laporan CSV "${data.exam.title}" berhasil diunduh untuk arsip luring.`);
                }}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                <FileText className="w-3.5 h-3.5 text-sky-600" />
                <span>Ekspor CSV</span>
              </button>
              <button
                type="button"
                disabled={data.results.length === 0}
                onClick={() => {
                  exportExamResultsToExcel(data.exam.title, data.results);
                  setMsg(`Laporan Excel "${data.exam.title}" berhasil diunduh.`);
                }}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                <span>Ekspor Excel</span>
              </button>
              <button
                type="button"
                disabled={data.results.length === 0}
                onClick={() => {
                  exportExamResultsToPdf(
                    data.exam.title,
                    data.summary,
                    data.results,
                    data.itemAnalysis,
                    data.exam.passingScore
                  );
                  setMsg(`Laporan PDF "${data.exam.title}" berhasil diunduh untuk arsip luring.`);
                }}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                <FileDown className="w-3.5 h-3.5 text-red-600" />
                <span>Ekspor PDF</span>
              </button>
            </>
          )}
        </div>
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      {data && (
        <>
          {/* Summary KPI Row */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: "Total Peserta", val: data.summary.totalParticipants },
              { label: "Nilai Rata-Rata", val: data.summary.avgScore },
              { label: "Nilai Tertinggi", val: data.summary.maxScore },
              { label: "Nilai Terendah", val: data.summary.minScore },
              { label: "Ketuntasan (KKM)", val: `${data.summary.passRate}%` },
            ].map((k) => (
              <div key={k.label} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <div className="text-xs text-slate-500">{k.label}</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                  {k.val}
                </div>
              </div>
            ))}
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8">
              <CleanBarChart
                title="Ketepatan Jawaban per Nomor Soal (%)"
                subtitle="Indeks kemudahan tiap butir soal (persentase peserta menjawab benar)"
                unit="%"
                data={data.itemAnalysis.map((i) => ({
                  label: `No.${i.number}`,
                  value: Math.round(i.difficultyIndex * 100),
                }))}
              />
            </div>
            <div className="lg:col-span-4">
              <MasteryDonut
                title="Rekap Ketuntasan Kelas"
                passRate={data.summary.passRate}
                passCount={data.summary.passCount}
                failCount={data.summary.failCount}
              />
            </div>
          </div>

          {/* Recommendations */}
          {data.recommendations.length > 0 && (
            <div className="rounded-xl border border-sky-200 dark:border-sky-900 bg-sky-50/40 dark:bg-sky-950/20 p-4 space-y-1.5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Rekomendasi Tindak Lanjut Pembelajaran
              </h3>
              <ul className="list-disc list-inside text-xs text-slate-700 dark:text-slate-300 space-y-1">
                {data.recommendations.map((rec, i) => (
                  <li key={i}>{rec}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Student Results Table */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="font-display font-semibold text-base">Daftar Nilai & Koreksi Peserta</h3>
            </div>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-5 py-3">Nama Siswa</th>
                  <th className="px-5 py-3">Skor Mentah</th>
                  <th className="px-5 py-3">Nilai Akhir</th>
                  <th className="px-5 py-3">Benar / Salah</th>
                  <th className="px-5 py-3">Status & Remedial</th>
                  <th className="px-5 py-3 text-right">Koreksi / Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.results.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                      Belum ada peserta yang mengumpulkan ujian ini.
                    </td>
                  </tr>
                ) : (
                  data.results.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-slate-900 dark:text-slate-100">{r.studentName}</div>
                        <div className="text-xs font-mono text-slate-500">NISN: {r.nisn || "-"}</div>
                      </td>
                      <td className="px-5 py-3.5 font-mono tabular-nums text-xs">
                        {r.rawScore} / {r.maxScore}
                      </td>
                      <td className="px-5 py-3.5 font-mono tabular-nums font-bold text-base">
                        {r.finalScore}
                      </td>
                      <td className="px-5 py-3.5 text-xs font-mono tabular-nums">
                        {r.correctCount} benar · {r.incorrectCount} salah
                        {r.pendingManualCount > 0 && (
                          <div className="text-amber-600">{r.pendingManualCount} uraian belum dinilai</div>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <span className={`font-semibold ${r.isPassed ? "text-emerald-700 dark:text-emerald-400" : "text-red-600"}`}>
                          {r.isPassed ? "● Tuntas" : "▲ Remedial"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          onClick={() => openReview(r.sessionId, r.studentName)}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5 text-sky-600" />
                          <span>Periksa Jawaban</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Item Analysis Table */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display font-semibold text-base">Analisis Butir Soal (Kesukaran & Daya Pembeda)</h3>
            </div>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3">No</th>
                  <th className="px-4 py-3">Kode & Cuplikan Soal</th>
                  <th className="px-4 py-3">Benar</th>
                  <th className="px-4 py-3">Salah</th>
                  <th className="px-4 py-3">Indeks Kesukaran (p)</th>
                  <th className="px-4 py-3">Daya Pembeda (D)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.itemAnalysis.map((item) => (
                  <tr key={item.questionId}>
                    <td className="px-4 py-3 font-mono font-semibold">{item.number}</td>
                    <td className="px-4 py-3">
                      <div className="text-xs font-mono text-sky-700 dark:text-sky-400">
                        {item.code} · {item.questionType} · {item.cognitiveLevel}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{item.promptSnippet}...</p>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                      {item.correctCount}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-red-600">
                      {item.incorrectCount}
                    </td>
                    <td className="px-4 py-3 text-xs font-mono tabular-nums">
                      {item.difficultyIndex} ({item.difficultyCategory})
                    </td>
                    <td className="px-4 py-3 text-xs font-mono tabular-nums">
                      {item.discriminationIndex !== null ? item.discriminationIndex : "Data < 2"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Essay & Answer Review Modal */}
      {reviewSessionId && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="font-display font-bold text-lg">Pemeriksaan Jawaban — {reviewStudentName}</h3>
                <p className="text-xs text-slate-500">Verifikasi skor uraian manual atau gunakan saran AI lalu simpan.</p>
              </div>
              <button onClick={() => setReviewSessionId(null)}><X className="w-5 h-5" /></button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              {reviewItems.map((item) => (
                <div key={item.questionId} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5 text-sm">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      No. {item.number} · {item.code} ({item.questionType})
                    </span>
                    <span className="font-mono">Skor: {item.scoreEarned} / {item.maxWeight}</span>
                  </div>
                  <p className="font-medium text-slate-900 dark:text-slate-100">{item.promptText}</p>
                  <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-800/60 text-xs space-y-1">
                    <div>
                      <span className="font-semibold">Jawaban Siswa: </span>
                      <span>
                        {typeof item.studentAnswer === "string"
                          ? item.studentAnswer || "(kosong)"
                          : JSON.stringify(item.studentAnswer)}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold">Kunci/Rubrik: </span>
                      <span className="text-emerald-700 dark:text-emerald-400">
                        {typeof item.answerKey === "string" ? item.answerKey : JSON.stringify(item.answerKey)}
                      </span>
                    </div>
                  </div>

                  {item.answerId && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
                      <label className="text-xs text-slate-500">Skor Guru:</label>
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        max={item.maxWeight}
                        value={item.scoreEarned}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setReviewItems((prev) =>
                            prev.map((ri) => (ri.answerId === item.answerId ? { ...ri, scoreEarned: val } : ri))
                          );
                        }}
                        className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono text-xs"
                      />
                      <input
                        placeholder="Catatan guru untuk siswa..."
                        value={item.teacherFeedback}
                        onChange={(e) => {
                          const val = e.target.value;
                          setReviewItems((prev) =>
                            prev.map((ri) => (ri.answerId === item.answerId ? { ...ri, teacherFeedback: val } : ri))
                          );
                        }}
                        className="flex-1 min-w-[180px] px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
                      />
                      {item.questionType === "URAIAN" && (
                        <button
                          type="button"
                          onClick={() => handleAiAssistEssay(item)}
                          disabled={aiGradingId === item.answerId}
                          className="px-2.5 py-1 rounded bg-sky-600 text-white text-xs inline-flex items-center gap-1"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>{aiGradingId === item.answerId ? "Menilai..." : "Saran AI"}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleSaveManualGrade(item)}
                        className="px-3 py-1 rounded bg-[#0B1F3A] dark:bg-emerald-600 text-white text-xs font-medium"
                      >
                        Simpan Nilai
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
