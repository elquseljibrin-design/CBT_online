// src/pages/QuestionBankPage.tsx
import React, { useEffect, useState } from "react";
import {
  Search,
  Plus,
  Copy,
  Archive,
  Trash2,
  Eye,
  Pencil,
  FileText,
  FileSpreadsheet,
  FileDown,
  X,
} from "lucide-react";
import { apiFetch } from "../lib/api.ts";
import {
  exportAnswerKeysToPdf,
  exportQuestionCardsToWord,
  exportQuestionsToExcel,
  exportQuestionsToWord,
} from "../lib/exportUtils.ts";
import {
  CognitiveLevel,
  DifficultyLevel,
  Question,
  QuestionBank,
  QuestionOption,
  QUESTION_TYPE_LABELS,
  QuestionType,
  Subject,
} from "../types.ts";

export const QuestionBankPage: React.FC = () => {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [banks, setBanks] = useState<QuestionBank[]>([]);

  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [cogFilter, setCogFilter] = useState("ALL");
  const [diffFilter, setDiffFilter] = useState("ALL");
  const [showArchived, setShowArchived] = useState(false);

  const [previewQ, setPreviewQ] = useState<Question | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [form, setForm] = useState({
    subjectId: "",
    bankId: "",
    gradeLevel: "XI",
    semester: "Ganjil",
    topic: "Umum",
    questionType: "PG" as QuestionType,
    stimulusText: "",
    promptText: "",
    cognitiveLevel: "C3" as CognitiveLevel,
    difficulty: "SEDANG" as DifficultyLevel,
    weight: 10,
    answerKeyText: "A",
    explanation: "",
    indicatorText: "",
    isHots: false,
    isLiteracyNumeracy: false,
    options: [
      { optionKey: "A", optionText: "", matchText: "", isCorrect: true },
      { optionKey: "B", optionText: "", matchText: "", isCorrect: false },
      { optionKey: "C", optionText: "", matchText: "", isCorrect: false },
      { optionKey: "D", optionText: "", matchText: "", isCorrect: false },
    ] as QuestionOption[],
  });

  const load = async () => {
    const [qs, subs, bks] = await Promise.all([
      apiFetch<Question[]>("/api/questions"),
      apiFetch<Subject[]>("/api/subjects"),
      apiFetch<QuestionBank[]>("/api/question-banks"),
    ]);
    setQuestions(qs);
    setSubjects(subs);
    setBanks(bks);
    if (subs.length > 0 && !form.subjectId) {
      setForm((f) => ({ ...f, subjectId: String(subs[0].id) }));
    }
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));

  const filtered = questions.filter((q) => {
    if (q.isArchived !== showArchived) return false;
    if (subjectFilter !== "ALL" && String(q.subjectId) !== subjectFilter) return false;
    if (typeFilter !== "ALL" && q.questionType !== typeFilter) return false;
    if (cogFilter !== "ALL" && q.cognitiveLevel !== cogFilter) return false;
    if (diffFilter !== "ALL" && q.difficulty !== diffFilter) return false;
    if (search.trim()) {
      const s = search.toLowerCase();
      return (
        q.promptText.toLowerCase().includes(s) ||
        q.code.toLowerCase().includes(s) ||
        q.topic.toLowerCase().includes(s)
      );
    }
    return true;
  });

  const openCreate = () => {
    setEditingId(null);
    setForm({
      subjectId: subjects[0] ? String(subjects[0].id) : "",
      bankId: banks[0] ? String(banks[0].id) : "",
      gradeLevel: "XI",
      semester: "Ganjil",
      topic: "Materi Pokok",
      questionType: "PG",
      stimulusText: "",
      promptText: "",
      cognitiveLevel: "C3",
      difficulty: "SEDANG",
      weight: 10,
      answerKeyText: "A",
      explanation: "",
      indicatorText: "",
      isHots: false,
      isLiteracyNumeracy: false,
      options: [
        { optionKey: "A", optionText: "", matchText: "", isCorrect: true },
        { optionKey: "B", optionText: "", matchText: "", isCorrect: false },
        { optionKey: "C", optionText: "", matchText: "", isCorrect: false },
        { optionKey: "D", optionText: "", matchText: "", isCorrect: false },
      ],
    });
    setEditorOpen(true);
  };

  const openEdit = (q: Question) => {
    setEditingId(q.id);
    setForm({
      subjectId: String(q.subjectId),
      bankId: q.bankId ? String(q.bankId) : "",
      gradeLevel: q.gradeLevel,
      semester: q.semester,
      topic: q.topic,
      questionType: q.questionType,
      stimulusText: q.stimulusText,
      promptText: q.promptText,
      cognitiveLevel: q.cognitiveLevel,
      difficulty: q.difficulty,
      weight: q.weight,
      answerKeyText:
        Array.isArray(q.answerKey)
          ? q.answerKey.join(",")
          : typeof q.answerKey === "object" && q.answerKey !== null
          ? JSON.stringify(q.answerKey)
          : String(q.answerKey || ""),
      explanation: q.explanation,
      indicatorText: q.indicatorText,
      isHots: q.isHots,
      isLiteracyNumeracy: q.isLiteracyNumeracy,
      options: q.options.length > 0 ? q.options : [],
    });
    setEditorOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    let parsedKey: unknown = form.answerKeyText;
    if (form.questionType === "PG_KOMPLEKS") {
      parsedKey = form.answerKeyText.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean);
    } else if (form.questionType === "ISIAN_SINGKAT") {
      parsedKey = form.answerKeyText.split("|").map((s) => s.trim()).filter(Boolean);
    } else if (form.questionType === "MENJODOHKAN") {
      const obj: Record<string, string> = {};
      form.options.forEach((o) => {
        obj[o.optionKey] = o.matchText || "";
      });
      parsedKey = obj;
    }

    const payload = {
      ...form,
      subjectId: Number(form.subjectId),
      bankId: form.bankId ? Number(form.bankId) : null,
      answerKey: parsedKey,
      options:
        form.questionType === "ISIAN_SINGKAT" || form.questionType === "URAIAN"
          ? []
          : form.options,
    };

    if (editingId) {
      await apiFetch(`/api/questions/${editingId}`, { method: "PUT", body: JSON.stringify(payload) });
    } else {
      await apiFetch("/api/questions", { method: "POST", body: JSON.stringify(payload) });
    }
    setEditorOpen(false);
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Bank Soal Digital
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Kelola seluruh butir soal terstruktur, filter taksonomi & jenis soal, serta ekspor ke Word, Excel, Kartu Soal, dan PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => exportQuestionsToWord(filtered, "Bank_Soal_SMART_CBT_PRO", true)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Word</span>
          </button>
          <button
            onClick={() => exportQuestionsToExcel(filtered)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel</span>
          </button>
          <button
            onClick={() => exportQuestionCardsToWord(filtered, "Semua_Mapel")}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Kartu Soal</span>
          </button>
          <button
            onClick={() => exportAnswerKeysToPdf(filtered, "Bank_Soal")}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Kunci PDF</span>
          </button>
          <button
            onClick={openCreate}
            className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-sky-600 text-white text-xs font-medium flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Soal Manual</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            placeholder="Cari kode, materi, atau isi soal..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
          />
        </div>
        <select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
          <option value="ALL">Semua Mapel</option>
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
          <option value="ALL">Semua Jenis Soal</option>
          {Object.entries(QUESTION_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={cogFilter} onChange={(e) => setCogFilter(e.target.value)} className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
          <option value="ALL">Semua Kognitif</option>
          {["C1", "C2", "C3", "C4", "C5", "C6"].map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <div className="flex items-center justify-between gap-2">
          <select value={diffFilter} onChange={(e) => setDiffFilter(e.target.value)} className="flex-1 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
            <option value="ALL">Semua Tingkat</option>
            <option value="MUDAH">Mudah</option>
            <option value="SEDANG">Sedang</option>
            <option value="SUKAR">Sukar</option>
          </select>
          <button
            onClick={() => setShowArchived(!showArchived)}
            className={`px-2.5 py-2 rounded-lg border text-xs ${showArchived ? "border-sky-500 text-sky-600" : "border-slate-300 dark:border-slate-700"}`}
            title="Lihat Arsip"
          >
            Arsip
          </button>
        </div>
      </div>

      {/* Questions List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="p-10 text-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-500">
            Tidak ada soal yang cocok dengan filter saat ini.
          </div>
        ) : (
          filtered.map((q) => (
            <div key={q.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div className="space-y-1.5 flex-1">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-semibold text-sky-700 dark:text-sky-400">{q.code}</span>
                  {" · "}
                  <span>{subjectMap.get(q.subjectId) || "Mapel"}</span>
                  {" · "}
                  <span>{q.topic}</span>
                  {" · "}
                  <span>{QUESTION_TYPE_LABELS[q.questionType]}</span>
                  {" · "}
                  <span className="font-mono">{q.cognitiveLevel}</span>
                  {" · "}
                  <span>{q.difficulty}</span>
                  {" · "}
                  <span>Bobot {q.weight}</span>
                </div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{q.promptText}</p>
                {q.indicatorText && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">Indikator: {q.indicatorText}</p>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button onClick={() => setPreviewQ(q)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300" title="Pratinjau">
                  <Eye className="w-4 h-4" />
                </button>
                <button onClick={() => openEdit(q)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-sky-600" title="Edit">
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={async () => {
                    await apiFetch(`/api/questions/${q.id}/duplicate`, { method: "POST" });
                    load();
                  }}
                  className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                  title="Duplikasi"
                >
                  <Copy className="w-4 h-4" />
                </button>
                <button
                  onClick={async () => {
                    await apiFetch(`/api/questions/${q.id}`, {
                      method: "PUT",
                      body: JSON.stringify({ isArchived: !q.isArchived }),
                    });
                    load();
                  }}
                  className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-amber-600"
                  title={q.isArchived ? "Pulihkan" : "Arsipkan"}
                >
                  <Archive className="w-4 h-4" />
                </button>
                <button
                  onClick={async () => {
                    await apiFetch(`/api/questions/${q.id}`, { method: "DELETE" });
                    load();
                  }}
                  className="p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600"
                  title="Hapus"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Preview Modal */}
      {previewQ && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="text-sm font-semibold">{previewQ.code} · {QUESTION_TYPE_LABELS[previewQ.questionType]}</div>
              <button onClick={() => setPreviewQ(null)}><X className="w-5 h-5" /></button>
            </div>
            {previewQ.stimulusText && (
              <p className="text-sm italic text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-lg">
                {previewQ.stimulusText}
              </p>
            )}
            <p className="text-base font-medium text-slate-900 dark:text-white">{previewQ.promptText}</p>
            {previewQ.options.length > 0 && (
              <div className="space-y-1.5 text-sm">
                {previewQ.options.map((o) => (
                  <div key={o.optionKey} className={`p-2 rounded border ${o.isCorrect ? "border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/30" : "border-slate-200 dark:border-slate-800"}`}>
                    <span className="font-mono font-bold mr-2">{o.optionKey}.</span>
                    <span>{o.optionText}</span>
                    {o.matchText && <span className="text-sky-600 ml-2">↔ {o.matchText}</span>}
                  </div>
                ))}
              </div>
            )}
            <div className="text-xs space-y-1 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div><span className="font-semibold">Kunci:</span> <span className="font-mono">{typeof previewQ.answerKey === "string" ? previewQ.answerKey : JSON.stringify(previewQ.answerKey)}</span></div>
              <div><span className="font-semibold">Pembahasan:</span> {previewQ.explanation || "-"}</div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="w-full max-w-3xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="font-display font-bold text-lg">{editingId ? "Edit Butir Soal" : "Tambah Soal Manual"}</h3>
              <button type="button" onClick={() => setEditorOpen(false)}><X className="w-5 h-5" /></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <select value={form.questionType} onChange={(e) => setForm({ ...form, questionType: e.target.value as QuestionType })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
                {Object.entries(QUESTION_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <input placeholder="Materi Pokok" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
              <select value={form.cognitiveLevel} onChange={(e) => setForm({ ...form, cognitiveLevel: e.target.value as CognitiveLevel })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
                {["C1", "C2", "C3", "C4", "C5", "C6"].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value as DifficultyLevel })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
                <option value="MUDAH">Mudah</option>
                <option value="SEDANG">Sedang</option>
                <option value="SUKAR">Sukar</option>
              </select>
              <input type="number" min={1} placeholder="Bobot" value={form.weight} onChange={(e) => setForm({ ...form, weight: Number(e.target.value) })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
            </div>

            <textarea rows={2} placeholder="Stimulus / Wacana / Konteks (Opsional)" value={form.stimulusText} onChange={(e) => setForm({ ...form, stimulusText: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
            <textarea required rows={3} placeholder="Pertanyaan Utama" value={form.promptText} onChange={(e) => setForm({ ...form, promptText: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />

            {(form.questionType === "PG" || form.questionType === "PG_KOMPLEKS" || form.questionType === "BENAR_SALAH" || form.questionType === "MENJODOHKAN") && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Opsi Jawaban</span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        options: [
                          ...form.options,
                          { optionKey: String.fromCharCode(65 + form.options.length), optionText: "", matchText: "", isCorrect: false },
                        ],
                      })
                    }
                    className="text-xs text-sky-600 hover:underline"
                  >
                    + Tambah Opsi
                  </button>
                </div>
                {form.options.map((o, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input value={o.optionKey} onChange={(e) => {
                      const next = [...form.options];
                      next[idx] = { ...o, optionKey: e.target.value };
                      setForm({ ...form, options: next });
                    }} className="w-16 px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent text-xs font-mono" />
                    <input placeholder="Teks Opsi" value={o.optionText} onChange={(e) => {
                      const next = [...form.options];
                      next[idx] = { ...o, optionText: e.target.value };
                      setForm({ ...form, options: next });
                    }} className="flex-1 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
                    {form.questionType === "MENJODOHKAN" && (
                      <input placeholder="Pasangan Benar" value={o.matchText || ""} onChange={(e) => {
                        const next = [...form.options];
                        next[idx] = { ...o, matchText: e.target.value };
                        setForm({ ...form, options: next });
                      }} className="flex-1 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">
                  Kunci Jawaban ({form.questionType === "PG_KOMPLEKS" ? "pisahkan koma: A,C" : form.questionType === "ISIAN_SINGKAT" ? "pisahkan | untuk variasi" : "kode/teks kunci"})
                </label>
                <input required value={form.answerKeyText} onChange={(e) => setForm({ ...form, answerKeyText: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Indikator Soal</label>
                <input value={form.indicatorText} onChange={(e) => setForm({ ...form, indicatorText: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
              </div>
            </div>
            <textarea rows={2} placeholder="Pembahasan Jawaban" value={form.explanation} onChange={(e) => setForm({ ...form, explanation: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditorOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm">Batal</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-sky-600 text-white text-sm font-medium">Simpan Soal</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
