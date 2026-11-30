// src/pages/BlueprintsPage.tsx
import React, { useEffect, useState } from "react";
import {
  Sparkles,
  Plus,
  Trash2,
  FileText,
  FileDown,
  CheckCircle2,
  Link2,
  ShieldCheck,
} from "lucide-react";
import { apiFetch } from "../lib/api.ts";
import { exportBlueprintsToPdf, exportBlueprintsToWord } from "../lib/exportUtils.ts";
import {
  Blueprint,
  CognitiveLevel,
  DifficultyLevel,
  Question,
  QUESTION_TYPE_LABELS,
  QuestionType,
  Subject,
} from "../types.ts";

export const BlueprintsPage: React.FC = () => {
  const [blueprints, setBlueprints] = useState<Blueprint[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [subjectFilter, setSubjectFilter] = useState<string>("ALL");
  const [aiLoading, setAiLoading] = useState(false);
  const [checkingId, setCheckingId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [aiFormOpen, setAiFormOpen] = useState(false);
  const [msg, setMsg] = useState("");

  const [form, setForm] = useState({
    subjectId: "",
    title: "Kisi-Kisi Asesmen Semester",
    gradeLevel: "XI",
    semester: "Ganjil",
    questionNumber: 1,
    cpText: "",
    tpText: "",
    topic: "",
    indicator: "",
    cognitiveLevel: "C4" as CognitiveLevel,
    questionType: "PG" as QuestionType,
    difficulty: "SEDANG" as DifficultyLevel,
    answerKeySummary: "",
    linkedQuestionId: "",
  });

  const [aiParams, setAiParams] = useState({
    subjectId: "",
    gradeLevel: "XI",
    semester: "Ganjil",
    topic: "Turunan & Aplikasi Optimasi",
    cpText: "Peserta didik mampu memodelkan laju perubahan dan optimasi menggunakan turunan fungsi.",
    tpText: "Menentukan nilai maksimum dan minimum fungsi aljabar pada masalah kontekstual.",
    count: 5,
  });

  const load = async () => {
    const [bps, subs, qs] = await Promise.all([
      apiFetch<Blueprint[]>("/api/blueprints"),
      apiFetch<Subject[]>("/api/subjects"),
      apiFetch<Question[]>("/api/questions"),
    ]);
    setBlueprints(bps);
    setSubjects(subs);
    setQuestions(qs);
    if (subs.length > 0) {
      setForm((prev) => ({ ...prev, subjectId: prev.subjectId || String(subs[0].id) }));
      setAiParams((prev) => ({ ...prev, subjectId: prev.subjectId || String(subs[0].id) }));
    }
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));
  const questionMap = new Map(questions.map((q) => [q.id, q]));

  const filtered = blueprints.filter(
    (b) => subjectFilter === "ALL" || String(b.subjectId) === subjectFilter
  );

  const linkedCount = filtered.filter((b) => Boolean(b.linkedQuestionId)).length;
  const coveragePct = filtered.length > 0 ? Math.round((linkedCount / filtered.length) * 100) : 0;

  const handleSaveManual = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/api/blueprints", { method: "POST", body: JSON.stringify(form) });
    setFormOpen(false);
    setMsg("Baris kisi-kisi berhasil disimpan.");
    load();
  };

  const handleAiGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiLoading(true);
    setMsg("");
    try {
      const subjectName = subjectMap.get(Number(aiParams.subjectId)) || "Umum";
      const res = await apiFetch<{ items: Array<Partial<Blueprint>> }>("/api/blueprints/ai-generate", {
        method: "POST",
        body: JSON.stringify({ ...aiParams, subjectName }),
      });

      for (const item of res.items) {
        await apiFetch("/api/blueprints", {
          method: "POST",
          body: JSON.stringify({
            ...item,
            subjectId: Number(aiParams.subjectId),
            gradeLevel: aiParams.gradeLevel,
            semester: aiParams.semester,
            title: `Kisi-Kisi ${subjectName}`,
          }),
        });
      }
      setAiFormOpen(false);
      setMsg(`${res.items.length} baris kisi-kisi berhasil dibuat otomatis oleh AI.`);
      load();
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : "Gagal membuat kisi-kisi AI.");
    } finally {
      setAiLoading(false);
    }
  };

  const handleCheckAlignment = async (id: number) => {
    setCheckingId(id);
    try {
      await apiFetch(`/api/blueprints/${id}/check-alignment`, { method: "POST" });
      setMsg("Pemeriksaan kesesuaian soal & indikator selesai.");
      load();
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : "Gagal memeriksa kesesuaian.");
    } finally {
      setCheckingId(null);
    }
  };

  const handleLinkQuestion = async (bp: Blueprint, questionId: string) => {
    await apiFetch(`/api/blueprints/${bp.id}`, {
      method: "PUT",
      body: JSON.stringify({ ...bp, linkedQuestionId: questionId ? Number(questionId) : null }),
    });
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Manajemen Kisi-Kisi Soal
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Susun kisi-kisi manual atau otomatis dengan AI, hubungkan ke bank soal, dan verifikasi kesesuaian indikator.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() =>
              exportBlueprintsToWord(
                filtered,
                subjectFilter === "ALL" ? "Semua_Mapel" : subjectMap.get(Number(subjectFilter)) || "Mapel"
              )
            }
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Ekspor Word</span>
          </button>
          <button
            onClick={() =>
              exportBlueprintsToPdf(
                filtered,
                subjectFilter === "ALL" ? "Semua Mapel" : subjectMap.get(Number(subjectFilter)) || "Mapel"
              )
            }
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Cetak PDF</span>
          </button>
          <button
            onClick={() => setAiFormOpen(!aiFormOpen)}
            className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Buat Kisi-Kisi AI</span>
          </button>
          <button
            onClick={() => setFormOpen(!formOpen)}
            className="px-3.5 py-2 rounded-lg bg-[#0B1F3A] dark:bg-sky-700 text-white text-xs font-medium flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Manual</span>
          </button>
        </div>
      </div>

      {/* Coverage Progress Card */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Ketercapaian Kisi-Kisi terhadap Bank Soal</p>
            <p className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {coveragePct}% ({linkedCount} dari {filtered.length} indikator terhubung ke soal)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-40 h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full bg-emerald-600 transition-all" style={{ width: `${coveragePct}%` }} />
          </div>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          >
            <option value="ALL">Semua Mata Pelajaran</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      {/* AI Blueprint Form */}
      {aiFormOpen && (
        <form onSubmit={handleAiGenerate} className="rounded-xl border border-sky-200 dark:border-sky-900 bg-sky-50/40 dark:bg-sky-950/20 p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-sky-600" />
            <span>Generator Kisi-Kisi Otomatis Berbasis AI</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <select value={aiParams.subjectId} onChange={(e) => setAiParams({ ...aiParams, subjectId: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <input placeholder="Kelas/Fase" value={aiParams.gradeLevel} onChange={(e) => setAiParams({ ...aiParams, gradeLevel: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
            <input placeholder="Materi Pokok" value={aiParams.topic} onChange={(e) => setAiParams({ ...aiParams, topic: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
            <input type="number" min={1} max={15} placeholder="Jumlah Baris" value={aiParams.count} onChange={(e) => setAiParams({ ...aiParams, count: Number(e.target.value) })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
            <textarea rows={2} placeholder="Capaian Pembelajaran (CP)" value={aiParams.cpText} onChange={(e) => setAiParams({ ...aiParams, cpText: e.target.value })} className="md:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
            <textarea rows={2} placeholder="Tujuan Pembelajaran (TP)" value={aiParams.tpText} onChange={(e) => setAiParams({ ...aiParams, tpText: e.target.value })} className="md:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAiFormOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs">Tutup</button>
            <button type="submit" disabled={aiLoading} className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium disabled:opacity-60">
              {aiLoading ? "Menyusun Kisi-Kisi..." : "Hasilkan Kisi-Kisi AI"}
            </button>
          </div>
        </form>
      )}

      {/* Manual Blueprint Form */}
      {formOpen && (
        <form onSubmit={handleSaveManual} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-1 md:grid-cols-4 gap-3">
          <select value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <input type="number" min={1} placeholder="No. Soal" value={form.questionNumber} onChange={(e) => setForm({ ...form, questionNumber: Number(e.target.value) })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
          <input required placeholder="Materi" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
          <select value={form.cognitiveLevel} onChange={(e) => setForm({ ...form, cognitiveLevel: e.target.value as CognitiveLevel })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
            {["C1", "C2", "C3", "C4", "C5", "C6"].map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={form.questionType} onChange={(e) => setForm({ ...form, questionType: e.target.value as QuestionType })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
            {Object.entries(QUESTION_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value as DifficultyLevel })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
            <option value="MUDAH">Mudah</option>
            <option value="SEDANG">Sedang</option>
            <option value="SUKAR">Sukar</option>
          </select>
          <input placeholder="Ringkasan Kunci Jawaban" value={form.answerKeySummary} onChange={(e) => setForm({ ...form, answerKeySummary: e.target.value })} className="md:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
          <input placeholder="Capaian Pembelajaran (CP)" value={form.cpText} onChange={(e) => setForm({ ...form, cpText: e.target.value })} className="md:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
          <input placeholder="Tujuan Pembelajaran (TP)" value={form.tpText} onChange={(e) => setForm({ ...form, tpText: e.target.value })} className="md:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
          <textarea required rows={2} placeholder="Indikator Soal (cth: Disajikan data..., peserta didik dapat menentukan...)" value={form.indicator} onChange={(e) => setForm({ ...form, indicator: e.target.value })} className="md:col-span-4 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
          <div className="md:col-span-4 flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-sky-600 text-white text-xs font-medium">Simpan Kisi-Kisi</button>
          </div>
        </form>
      )}

      {/* Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="px-4 py-3 font-medium">No</th>
              <th className="px-4 py-3 font-medium">Materi & Indikator</th>
              <th className="px-4 py-3 font-medium">Kognitif · Bentuk</th>
              <th className="px-4 py-3 font-medium">Hubungkan Soal</th>
              <th className="px-4 py-3 font-medium">Kesesuaian</th>
              <th className="px-4 py-3 font-medium text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((bp) => {
              const linkedQ = bp.linkedQuestionId ? questionMap.get(bp.linkedQuestionId) : null;
              return (
                <tr key={bp.id} className="align-top hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3.5 font-mono tabular-nums font-semibold">{bp.questionNumber}</td>
                  <td className="px-4 py-3.5 max-w-md">
                    <div className="text-xs text-sky-700 dark:text-sky-400 font-medium">
                      {subjectMap.get(bp.subjectId) || "Mapel"} · {bp.topic} · {bp.difficulty}
                    </div>
                    <p className="text-slate-900 dark:text-slate-100 mt-0.5">{bp.indicator}</p>
                    {bp.tpText && <p className="text-xs text-slate-500 mt-1">TP: {bp.tpText}</p>}
                  </td>
                  <td className="px-4 py-3.5 text-xs whitespace-nowrap">
                    <span className="font-mono font-semibold">{bp.cognitiveLevel}</span> ·{" "}
                    <span>{QUESTION_TYPE_LABELS[bp.questionType]}</span>
                  </td>
                  <td className="px-4 py-3.5 min-w-[200px]">
                    <div className="flex items-center gap-1.5">
                      <Link2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <select
                        value={bp.linkedQuestionId || ""}
                        onChange={(e) => handleLinkQuestion(bp, e.target.value)}
                        className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      >
                        <option value="">Belum terhubung</option>
                        {questions
                          .filter((q) => q.subjectId === bp.subjectId)
                          .map((q) => (
                            <option key={q.id} value={q.id}>
                              {q.code} — {q.promptText.slice(0, 35)}...
                            </option>
                          ))}
                      </select>
                    </div>
                    {linkedQ && (
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
                        Terhubung: {linkedQ.code}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    {bp.alignmentScore > 0 ? (
                      <div className="text-xs">
                        <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                          {bp.alignmentScore}% Sesuai
                        </span>
                        <p className="text-[11px] text-slate-500 max-w-[180px] mt-0.5">{bp.alignmentNotes}</p>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">Belum dicek</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap space-x-1">
                    {bp.linkedQuestionId && (
                      <button
                        onClick={() => handleCheckAlignment(bp.id)}
                        disabled={checkingId === bp.id}
                        className="px-2.5 py-1 rounded border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-400 text-xs hover:bg-sky-50 dark:hover:bg-sky-950/40 inline-flex items-center gap-1"
                        title="Cek Kesesuaian AI"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{checkingId === bp.id ? "Cek..." : "Validasi AI"}</span>
                      </button>
                    )}
                    <button
                      onClick={async () => {
                        await apiFetch(`/api/blueprints/${bp.id}`, { method: "DELETE" });
                        load();
                      }}
                      className="p-1.5 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
