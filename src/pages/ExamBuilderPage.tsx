// src/pages/ExamBuilderPage.tsx
import React, { useEffect, useState } from "react";
import {
  Plus,
  Shuffle,
  CheckCircle2,
  Trash2,
  Eye,
  EyeOff,
  ListChecks,
  ShieldAlert,
  BarChart3,
  X,
} from "lucide-react";
import { apiFetch } from "../lib/api.ts";
import { AppPage, Exam, Question, SchoolClass, Subject } from "../types.ts";

export const ExamBuilderPage: React.FC<{
  onNavigate: (page: AppPage, examId?: number) => void;
}> = ({ onNavigate }) => {
  const [exams, setExams] = useState<Exam[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [pickerExam, setPickerExam] = useState<Exam | null>(null);
  const [selectedQIds, setSelectedQIds] = useState<number[]>([]);
  const [randomCount, setRandomCount] = useState(5);
  const [msg, setMsg] = useState("");

  const nowIso = new Date().toISOString().slice(0, 16);
  const nextWeekIso = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString().slice(0, 16);

  const [form, setForm] = useState({
    title: "",
    subjectId: "",
    classId: "",
    description: "",
    instructions:
      "Bacalah setiap soal dengan teliti. Dilarang membuka tab lain atau menyalin teks soal selama ujian berlangsung.",
    token: "",
    durationMinutes: 60,
    passingScore: 75,
    maxAttempts: 1,
    shuffleQuestions: true,
    shuffleOptions: true,
    requireFullscreen: true,
    requireWebcam: false,
    maxViolations: 3,
    violationPolicy: "NOTIFY_PROCTOR" as "WARN_ONLY" | "NOTIFY_PROCTOR" | "LOCK_SESSION",
    startTime: nowIso,
    endTime: nextWeekIso,
    isResultsPublished: false,
    status: "ACTIVE" as "DRAFT" | "SCHEDULED" | "ACTIVE" | "COMPLETED",
  });

  const load = async () => {
    const [ex, subs, cls, qs] = await Promise.all([
      apiFetch<Exam[]>("/api/exams"),
      apiFetch<Subject[]>("/api/subjects"),
      apiFetch<SchoolClass[]>("/api/classes"),
      apiFetch<Question[]>("/api/questions"),
    ]);
    setExams(ex);
    setSubjects(subs);
    setClasses(cls);
    setQuestions(qs.filter((q) => !q.isArchived));
    if (subs.length > 0 && !form.subjectId) {
      setForm((f) => ({ ...f, subjectId: String(subs[0].id) }));
    }
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));
  const classMap = new Map(classes.map((c) => [c.id, c.name]));

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const created = await apiFetch<Exam>("/api/exams", {
      method: "POST",
      body: JSON.stringify({
        ...form,
        subjectId: Number(form.subjectId),
        classId: form.classId ? Number(form.classId) : null,
      }),
    });
    setCreateOpen(false);
    setMsg(`Ujian "${created.title}" berhasil dibuat dengan token ${created.token}. Silakan pilih soal.`);
    await load();
    openPicker(created);
  };

  const openPicker = async (exam: Exam) => {
    setPickerExam(exam);
    const assigned = await apiFetch<Array<{ questionId: number }>>(`/api/exams/${exam.id}/questions`);
    setSelectedQIds(assigned.map((a) => a.questionId));
  };

  const handleSaveQuestions = async () => {
    if (!pickerExam) return;
    await apiFetch(`/api/exams/${pickerExam.id}/select-questions`, {
      method: "POST",
      body: JSON.stringify({ questionIds: selectedQIds }),
    });
    setMsg(`Berhasil menetapkan ${selectedQIds.length} soal pada "${pickerExam.title}".`);
    setPickerExam(null);
    load();
  };

  const handleRandomPick = async () => {
    if (!pickerExam) return;
    await apiFetch(`/api/exams/${pickerExam.id}/select-questions`, {
      method: "POST",
      body: JSON.stringify({ randomCount, subjectId: pickerExam.subjectId }),
    });
    setMsg(`Berhasil memilih ${randomCount} soal secara acak dari Bank Soal.`);
    setPickerExam(null);
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Pembuatan & Pengaturan Ujian CBT
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Konfigurasi jadwal, token ujian, durasi, KKM, pengacakan soal, kebijakan anti-kecurangan, serta publikasi nilai.
          </p>
        </div>

        <button
          onClick={() => setCreateOpen(!createOpen)}
          className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-sky-600 text-white text-sm font-medium flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          <span>Buat Ujian Baru</span>
        </button>
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      {createOpen && (
        <form onSubmit={handleCreate} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h3 className="font-display font-semibold text-base">Konfigurasi Ujian Baru</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input required placeholder="Nama Ujian (cth: PAS Matematika XI)" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
            <select value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <select value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
              <option value="">Semua Kelas</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>

            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Token Ujian (kosong = otomatis)</label>
              <input placeholder="cth: PTS2026" value={form.token} onChange={(e) => setForm({ ...form, token: e.target.value.toUpperCase() })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm font-mono uppercase" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Durasi (Menit)</label>
              <input type="number" min={5} value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Batas Nilai Lulus (KKM)</label>
              <input type="number" min={0} max={100} value={form.passingScore} onChange={(e) => setForm({ ...form, passingScore: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Maksimal Percobaan</label>
              <input type="number" min={1} max={10} value={form.maxAttempts} onChange={(e) => setForm({ ...form, maxAttempts: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Waktu Mulai</label>
              <input type="datetime-local" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Waktu Selesai</label>
              <input type="datetime-local" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Batas Peringatan Pelanggaran</label>
              <input type="number" min={1} max={10} value={form.maxViolations} onChange={(e) => setForm({ ...form, maxViolations: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Kebijakan Pelanggaran Ke-3+</label>
              <select value={form.violationPolicy} onChange={(e) => setForm({ ...form, violationPolicy: e.target.value as "WARN_ONLY" | "NOTIFY_PROCTOR" | "LOCK_SESSION" })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
                <option value="NOTIFY_PROCTOR">Laporkan ke Pengawas</option>
                <option value="WARN_ONLY">Catat & Beri Peringatan</option>
                <option value="LOCK_SESSION">Kunci Sesi Sementara</option>
              </select>
            </div>
          </div>

          <textarea rows={2} placeholder="Instruksi Ujian" value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />

          <div className="flex flex-wrap gap-5 text-xs text-slate-700 dark:text-slate-300">
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.shuffleQuestions} onChange={(e) => setForm({ ...form, shuffleQuestions: e.target.checked })} /> Acak Urutan Soal</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.shuffleOptions} onChange={(e) => setForm({ ...form, shuffleOptions: e.target.checked })} /> Acak Pilihan Jawaban</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.requireFullscreen} onChange={(e) => setForm({ ...form, requireFullscreen: e.target.checked })} /> Wajib Layar Penuh (Browser Lock)</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.requireWebcam} onChange={(e) => setForm({ ...form, requireWebcam: e.target.checked })} /> Wajib Foto Kamera Awal</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.isResultsPublished} onChange={(e) => setForm({ ...form, isResultsPublished: e.target.checked })} /> Langsung Publikasikan Nilai</label>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-sky-600 text-white text-xs font-medium">Simpan Jadwal Ujian</button>
          </div>
        </form>
      )}

      {/* Exams List */}
      <div className="space-y-3">
        {exams.map((ex) => (
          <div key={ex.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-sky-700 dark:text-sky-400">{subjectMap.get(ex.subjectId) || "Mapel"}</span>
                {" · "}
                <span>{ex.classId ? classMap.get(ex.classId) || "Kelas" : "Semua Kelas"}</span>
                {" · "}
                <span className="font-mono">Token: {ex.token}</span>
                {" · "}
                <span className="font-mono tabular-nums">{ex.durationMinutes} mnt</span>
                {" · "}
                <span className="font-mono tabular-nums">KKM {ex.passingScore}</span>
              </div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">{ex.title}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {ex.assignedQuestionCount ?? ex.totalQuestions} soal terpasang
                {" · "}
                {ex.shuffleQuestions ? "Acak Soal" : "Urut"}
                {" · "}
                {ex.requireFullscreen ? "Fullscreen Lock" : "Mode Standar"}
                {ex.requireWebcam ? " · Verifikasi Kamera" : ""}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                onClick={() => openPicker(ex)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ListChecks className="w-3.5 h-3.5 text-sky-600" />
                <span>Pilih Soal ({ex.assignedQuestionCount ?? 0})</span>
              </button>

              <button
                onClick={async () => {
                  await apiFetch(`/api/exams/${ex.id}/publish-results`, {
                    method: "POST",
                    body: JSON.stringify({ publish: !ex.isResultsPublished }),
                  });
                  load();
                }}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 ${
                  ex.isResultsPublished
                    ? "border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400"
                    : "border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                }`}
              >
                {ex.isResultsPublished ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{ex.isResultsPublished ? "Nilai Terpublikasi" : "Publikasikan Nilai"}</span>
              </button>

              <button
                onClick={() => onNavigate("proctor", ex.id)}
                className="px-3 py-1.5 rounded-lg bg-[#0B1F3A] dark:bg-sky-600 text-white text-xs font-medium flex items-center gap-1.5"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Awasi</span>
              </button>

              <button
                onClick={() => onNavigate("results", ex.id)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Analisis</span>
              </button>

              <button
                onClick={async () => {
                  await apiFetch(`/api/exams/${ex.id}`, { method: "DELETE" });
                  load();
                }}
                className="p-1.5 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                aria-label="Hapus ujian"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Question Picker Modal */}
      {pickerExam && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="font-display font-bold text-base">Pilih Soal Ujian — {pickerExam.title}</h3>
                <p className="text-xs text-slate-500">Pilih secara manual atau acak otomatis dari Bank Soal.</p>
              </div>
              <button onClick={() => setPickerExam(null)}><X className="w-5 h-5" /></button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <div className="flex items-center gap-2 text-xs">
                <span>Pilih Acak:</span>
                <input type="number" min={1} max={100} value={randomCount} onChange={(e) => setRandomCount(Number(e.target.value))} className="w-16 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
                <span>soal</span>
                <button onClick={handleRandomPick} className="px-3 py-1.5 rounded bg-sky-600 text-white font-medium flex items-center gap-1">
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Terapkan Acak</span>
                </button>
              </div>
              <span className="text-xs font-mono font-semibold text-sky-700 dark:text-sky-400">
                Terpilih: {selectedQIds.length} soal
              </span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {questions
                .filter((q) => q.subjectId === pickerExam.subjectId)
                .map((q) => {
                  const checked = selectedQIds.includes(q.id);
                  return (
                    <label
                      key={q.id}
                      className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer text-sm ${
                        checked
                          ? "border-sky-500 bg-sky-50/60 dark:bg-sky-950/30"
                          : "border-slate-200 dark:border-slate-800"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedQIds((prev) =>
                            checked ? prev.filter((id) => id !== q.id) : [...prev, q.id]
                          )
                        }
                        className="mt-1"
                      />
                      <div className="flex-1">
                        <div className="text-xs text-slate-500">
                          <span className="font-mono font-semibold">{q.code}</span> · {q.questionType} · {q.cognitiveLevel} · Bobot {q.weight}
                        </div>
                        <p className="text-slate-900 dark:text-slate-100 mt-0.5">{q.promptText}</p>
                      </div>
                    </label>
                  );
                })}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button onClick={() => setPickerExam(null)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs">Batal</button>
              <button onClick={handleSaveQuestions} className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-sky-600 text-white text-xs font-medium">
                Simpan Soal Terpilih
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
