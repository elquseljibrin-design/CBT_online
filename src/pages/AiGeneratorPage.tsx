// src/pages/AiGeneratorPage.tsx
import React, { useEffect, useState } from "react";
import { Sparkles, CheckCircle2, Trash2, Save, AlertTriangle } from "lucide-react";
import { apiFetch } from "../lib/api.ts";
import {
  CognitiveLevel,
  DifficultyLevel,
  QuestionBank,
  QuestionOption,
  QUESTION_TYPE_LABELS,
  QuestionType,
  Subject,
} from "../types.ts";

interface GeneratedQuestionDraft {
  questionType: QuestionType;
  stimulusText: string;
  promptText: string;
  cognitiveLevel: CognitiveLevel;
  difficulty: DifficultyLevel;
  indicatorText: string;
  answerKey: unknown;
  answerKeyString: string;
  explanation: string;
  aiQualityNote: string;
  isHots: boolean;
  isLiteracyNumeracy: boolean;
  isPotentialDuplicate?: boolean;
  options: QuestionOption[];
  saved?: boolean;
}

export const AiGeneratorPage: React.FC = () => {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [banks, setBanks] = useState<QuestionBank[]>([]);
  const [drafts, setDrafts] = useState<GeneratedQuestionDraft[]>([]);
  const [loading, setLoading] = useState(false);
  const [savingAll, setSavingAll] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [params, setParams] = useState({
    educationLevel: "SMA / MA",
    gradeLevel: "XI (Fase F)",
    subjectId: "",
    bankId: "",
    semester: "Ganjil",
    topic: "Turunan Fungsi Aljabar & Optimasi",
    cpText: "Peserta didik mampu memodelkan masalah optimasi menggunakan konsep turunan fungsi aljabar.",
    tpText: "Menyelesaikan masalah kontekstual nilai maksimum/minimum menggunakan turunan pertama.",
    indicatorText: "Disajikan permasalahan kontekstual luas atau volume maksimum, siswa dapat menentukan solusi optimal.",
    cognitiveLevel: "C4" as CognitiveLevel,
    difficulty: "SEDANG" as DifficultyLevel,
    count: 3,
    questionType: "PG" as QuestionType,
    isHots: true,
    isLiteracyNumeracy: true,
    createBlueprint: true,
  });

  useEffect(() => {
    Promise.all([
      apiFetch<Subject[]>("/api/subjects"),
      apiFetch<QuestionBank[]>("/api/question-banks"),
    ])
      .then(([s, b]) => {
        setSubjects(s);
        setBanks(b);
        if (s.length > 0) setParams((p) => ({ ...p, subjectId: String(s[0].id) }));
        if (b.length > 0) setParams((p) => ({ ...p, bankId: String(b[0].id) }));
      })
      .catch(() => {});
  }, []);

  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setLoading(true);
    try {
      const subjectName = subjectMap.get(Number(params.subjectId)) || "Umum";
      const res = await apiFetch<{ questions: GeneratedQuestionDraft[] }>("/api/ai/generate-questions", {
        method: "POST",
        body: JSON.stringify({ ...params, subjectName }),
      });
      setDrafts(res.questions || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal menghasilkan soal AI.");
    } finally {
      setLoading(false);
    }
  };

  const updateDraft = (idx: number, patch: Partial<GeneratedQuestionDraft>) => {
    setDrafts((prev) => prev.map((d, i) => (i === idx ? { ...d, ...patch } : d)));
  };

  const saveDraft = async (idx: number) => {
    const d = drafts[idx];
    if (!d || d.saved) return;
    let blueprintId: number | null = null;

    if (params.createBlueprint) {
      const bp = await apiFetch<{ id: number }>("/api/blueprints", {
        method: "POST",
        body: JSON.stringify({
          subjectId: Number(params.subjectId),
          title: `Kisi-Kisi AI — ${params.topic}`,
          gradeLevel: params.gradeLevel,
          semester: params.semester,
          questionNumber: idx + 1,
          cpText: params.cpText,
          tpText: params.tpText,
          topic: params.topic,
          indicator: d.indicatorText || params.indicatorText,
          cognitiveLevel: d.cognitiveLevel,
          questionType: d.questionType,
          difficulty: d.difficulty,
          answerKeySummary: typeof d.answerKey === "string" ? d.answerKey : JSON.stringify(d.answerKey),
          alignmentScore: 95,
          alignmentNotes: "Dihubungkan otomatis dari Generator Soal AI.",
        }),
      });
      blueprintId = bp.id;
    }

    await apiFetch("/api/questions", {
      method: "POST",
      body: JSON.stringify({
        bankId: params.bankId ? Number(params.bankId) : null,
        subjectId: Number(params.subjectId),
        blueprintId,
        gradeLevel: params.gradeLevel,
        semester: params.semester,
        topic: params.topic,
        questionType: d.questionType,
        stimulusText: d.stimulusText,
        promptText: d.promptText,
        cognitiveLevel: d.cognitiveLevel,
        difficulty: d.difficulty,
        weight: d.questionType === "URAIAN" ? 20 : 10,
        answerKey: d.answerKey,
        explanation: d.explanation,
        indicatorText: d.indicatorText,
        isHots: d.isHots,
        isLiteracyNumeracy: d.isLiteracyNumeracy,
        aiQualityNote: d.aiQualityNote,
        options: d.options,
      }),
    });

    updateDraft(idx, { saved: true });
  };

  const handleSaveAll = async () => {
    setSavingAll(true);
    try {
      for (let i = 0; i < drafts.length; i++) {
        if (!drafts[i].saved) await saveDraft(i);
      }
      setSuccessMsg("Semua soal terpilih berhasil disimpan ke Bank Soal dan Kisi-Kisi.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan beberapa soal.");
    } finally {
      setSavingAll(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Generator Soal Otomatis Berbasis AI
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Hasilkan butir soal tervalidasi, pengecoh realistis, kunci jawaban, pembahasan, serta kisi-kisi otomatis sesuai Kurikulum Merdeka.
        </p>
      </div>

      <form onSubmit={handleGenerate} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Jenjang Pendidikan</label>
            <select value={params.educationLevel} onChange={(e) => setParams({ ...params, educationLevel: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
              {["SD / MI", "SMP / MTs", "SMA / MA", "SMK"].map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Fase / Kelas</label>
            <input value={params.gradeLevel} onChange={(e) => setParams({ ...params, gradeLevel: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Mata Pelajaran</label>
            <select value={params.subjectId} onChange={(e) => setParams({ ...params, subjectId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Simpan ke Bank Soal</label>
            <select value={params.bankId} onChange={(e) => setParams({ ...params, bankId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
              <option value="">Bank Soal Umum</option>
              {banks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Semester</label>
            <select value={params.semester} onChange={(e) => setParams({ ...params, semester: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Jenis Soal</label>
            <select value={params.questionType} onChange={(e) => setParams({ ...params, questionType: e.target.value as QuestionType })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
              {Object.entries(QUESTION_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Level Kognitif (C1–C6)</label>
            <select value={params.cognitiveLevel} onChange={(e) => setParams({ ...params, cognitiveLevel: e.target.value as CognitiveLevel })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
              {["C1", "C2", "C3", "C4", "C5", "C6"].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Kesulitan</label>
              <select value={params.difficulty} onChange={(e) => setParams({ ...params, difficulty: e.target.value as DifficultyLevel })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
                <option value="MUDAH">Mudah</option>
                <option value="SEDANG">Sedang</option>
                <option value="SUKAR">Sukar</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Jumlah</label>
              <input type="number" min={1} max={10} value={params.count} onChange={(e) => setParams({ ...params, count: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Materi Pokok</label>
            <input required value={params.topic} onChange={(e) => setParams({ ...params, topic: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Indikator Soal</label>
            <input value={params.indicatorText} onChange={(e) => setParams({ ...params, indicatorText: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Capaian Pembelajaran (CP)</label>
            <textarea rows={2} value={params.cpText} onChange={(e) => setParams({ ...params, cpText: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Tujuan Pembelajaran (TP)</label>
            <textarea rows={2} value={params.tpText} onChange={(e) => setParams({ ...params, tpText: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-5 text-xs text-slate-700 dark:text-slate-300">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={params.isHots} onChange={(e) => setParams({ ...params, isHots: e.target.checked })} />
              <span>Soal HOTS</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={params.isLiteracyNumeracy} onChange={(e) => setParams({ ...params, isLiteracyNumeracy: e.target.checked })} />
              <span>Literasi & Numerasi</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={params.createBlueprint} onChange={(e) => setParams({ ...params, createBlueprint: e.target.checked })} />
              <span>Buat Kisi-Kisi Otomatis Saat Disimpan</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 rounded-lg bg-[#0B1F3A] hover:bg-[#14335D] dark:bg-sky-600 dark:hover:bg-sky-500 text-white text-sm font-medium flex items-center gap-2 disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4" />
            <span>{loading ? "AI Sedang Menyusun Soal..." : "Buat Soal dengan AI"}</span>
          </button>
        </div>
      </form>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Draft Results Preview & Editor */}
      {drafts.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Pratinjau & Edit Hasil AI ({drafts.length} Soal)
            </h3>
            <button
              onClick={handleSaveAll}
              disabled={savingAll}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>{savingAll ? "Menyimpan..." : "Simpan Semua ke Bank Soal"}</span>
            </button>
          </div>

          {drafts.map((d, idx) => (
            <div key={idx} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">Soal #{idx + 1}</span>
                  {" · "}
                  <span>{QUESTION_TYPE_LABELS[d.questionType]}</span>
                  {" · "}
                  <span className="font-mono">{d.cognitiveLevel}</span>
                  {" · "}
                  <span>{d.difficulty}</span>
                  {d.isHots && " · HOTS"}
                  {d.isLiteracyNumeracy && " · Literasi-Numerasi"}
                </div>

                <div className="flex items-center gap-2">
                  {d.isPotentialDuplicate && (
                    <span className="text-xs text-amber-600 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Mirip soal existing</span>
                    </span>
                  )}
                  {d.saved ? (
                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Tersimpan</span>
                    </span>
                  ) : (
                    <button
                      onClick={() => saveDraft(idx)}
                      className="px-3 py-1.5 rounded-lg bg-[#0B1F3A] dark:bg-sky-600 text-white text-xs font-medium"
                    >
                      Simpan Soal Ini
                    </button>
                  )}
                  <button
                    onClick={() => setDrafts((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                    aria-label="Hapus draf"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs text-slate-500">Stimulus / Konteks</label>
                <textarea
                  rows={2}
                  value={d.stimulusText}
                  onChange={(e) => updateDraft(idx, { stimulusText: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                />
                <label className="block text-xs text-slate-500">Pertanyaan</label>
                <textarea
                  rows={2}
                  value={d.promptText}
                  onChange={(e) => updateDraft(idx, { promptText: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm font-medium"
                />
              </div>

              {d.options.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {d.options.map((o, oIdx) => (
                    <div key={oIdx} className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold w-6 text-center">{o.optionKey}</span>
                      <input
                        value={o.optionText}
                        onChange={(e) => {
                          const nextOpts = [...d.options];
                          nextOpts[oIdx] = { ...o, optionText: e.target.value };
                          updateDraft(idx, { options: nextOpts });
                        }}
                        className="flex-1 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                      />
                      {d.questionType === "MENJODOHKAN" && (
                        <input
                          value={o.matchText || ""}
                          onChange={(e) => {
                            const nextOpts = [...d.options];
                            nextOpts[oIdx] = { ...o, matchText: e.target.value };
                            updateDraft(idx, { options: nextOpts });
                          }}
                          className="flex-1 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                          placeholder="Pasangan"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Kunci Jawaban: </span>
                  <span className="font-mono text-emerald-700 dark:text-emerald-400">
                    {typeof d.answerKey === "string" ? d.answerKey : JSON.stringify(d.answerKey)}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Catatan Kualitas AI: </span>
                  <span className="text-slate-500">{d.aiQualityNote}</span>
                </div>
                <div className="md:col-span-2">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Pembahasan: </span>
                  <span className="text-slate-600 dark:text-slate-400">{d.explanation}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
