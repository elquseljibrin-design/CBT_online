// src/pages/ImportQuestionsPage.tsx
import React, { useEffect, useState } from "react";
import { FileUp, Download, CheckCircle2, AlertTriangle, Save, FileSpreadsheet, FileText, Globe } from "lucide-react";
import { apiFetch, getAuthToken } from "../lib/api.ts";
import { QuestionBank, QuestionOption, QuestionType, Subject } from "../types.ts";

interface ImportedPreviewItem {
  number: string;
  promptText: string;
  stimulusText?: string;
  questionType: QuestionType;
  options: QuestionOption[];
  answerKey: unknown;
  explanation?: string;
  indicatorText?: string;
  cognitiveLevel?: string;
  difficulty?: string;
  topic?: string;
  imageUrl?: string;
  warnings: string[];
  saved?: boolean;
}

const APPS_SCRIPT_SNIPPET = `function exportFormQuestionsToJson() {
  var form = FormApp.getActiveForm();
  var items = form.getItems();
  var output = items.map(function(item) {
    var obj = { title: item.getTitle(), type: item.getType().toString(), choices: [], correctAnswers: [] };
    if (item.getType() === FormApp.ItemType.MULTIPLE_CHOICE) {
      var mc = item.asMultipleChoiceItem();
      mc.getChoices().forEach(function(c) {
        obj.choices.push(c.getValue());
        if (c.isCorrectAnswer()) obj.correctAnswers.push(c.getValue());
      });
    } else if (item.getType() === FormApp.ItemType.CHECKBOX) {
      var cb = item.asCheckboxItem();
      cb.getChoices().forEach(function(c) {
        obj.choices.push(c.getValue());
        if (c.isCorrectAnswer()) obj.correctAnswers.push(c.getValue());
      });
    }
    return obj;
  });
  Logger.log(JSON.stringify(output, null, 2));
}`;

export const ImportQuestionsPage: React.FC = () => {
  const [tab, setTab] = useState<"WORD" | "EXCEL" | "GOOGLE_FORMS">("WORD");
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [banks, setBanks] = useState<QuestionBank[]>([]);
  const [subjectId, setSubjectId] = useState("");
  const [bankId, setBankId] = useState("");

  const [preview, setPreview] = useState<ImportedPreviewItem[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [statusMsg, setStatusMsg] = useState("");
  const [loading, setLoading] = useState(false);

  // Google Forms state
  const [gfMode, setGfMode] = useState<"APPS_SCRIPT" | "URL" | "API">("APPS_SCRIPT");
  const [gfUrl, setGfUrl] = useState("");
  const [gfToken, setGfToken] = useState("");
  const [gfJson, setGfJson] = useState("");

  useEffect(() => {
    Promise.all([apiFetch<Subject[]>("/api/subjects"), apiFetch<QuestionBank[]>("/api/question-banks")])
      .then(([s, b]) => {
        setSubjects(s);
        setBanks(b);
        if (s.length > 0) setSubjectId(String(s[0].id));
        if (b.length > 0) setBankId(String(b[0].id));
      })
      .catch(() => {});
  }, []);

  const readFileAsBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  const handleWordUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setErrors([]);
    setStatusMsg("");
    try {
      const fileBase64 = await readFileAsBase64(file);
      const res = await apiFetch<{ questions: ImportedPreviewItem[]; errors: string[]; imageCount: number }>(
        "/api/import/docx",
        { method: "POST", body: JSON.stringify({ fileBase64 }) }
      );
      setPreview(res.questions);
      setErrors(res.errors);
      setStatusMsg(`Berhasil membaca ${res.questions.length} soal dari Word (${res.imageCount} gambar terdeteksi).`);
    } catch (err: unknown) {
      setErrors([err instanceof Error ? err.message : "Gagal membaca file .docx"]);
    } finally {
      setLoading(false);
    }
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setErrors([]);
    setStatusMsg("");
    try {
      const fileBase64 = await readFileAsBase64(file);
      const res = await apiFetch<{ questions: ImportedPreviewItem[]; errors: string[] }>("/api/import/excel", {
        method: "POST",
        body: JSON.stringify({ fileBase64 }),
      });
      setPreview(res.questions);
      setErrors(res.errors);
      setStatusMsg(`Berhasil membaca ${res.questions.length} soal dari file Excel/CSV.`);
    } catch (err: unknown) {
      setErrors([err instanceof Error ? err.message : "Gagal membaca file Excel."]);
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadTemplate = async () => {
    const token = getAuthToken();
    const res = await fetch("/api/import/excel-template", {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Template_Import_Soal_SMART_CBT_PRO.xlsx";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleGoogleFormsImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrors([]);
    setStatusMsg("");
    try {
      const res = await apiFetch<{ questions: ImportedPreviewItem[]; errors: string[] }>("/api/import/google-forms", {
        method: "POST",
        body: JSON.stringify({
          mode: gfMode,
          formUrl: gfUrl,
          accessToken: gfToken,
          appsScriptJson: gfJson,
        }),
      });
      setPreview(res.questions);
      setErrors(res.errors);
      setStatusMsg(`Berhasil mengekstrak ${res.questions.length} pertanyaan dari Google Forms.`);
    } catch (err: unknown) {
      setErrors([err instanceof Error ? err.message : "Gagal mengimpor Google Forms."]);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAllToBank = async () => {
    setLoading(true);
    try {
      let savedCount = 0;
      const nextPreview = [...preview];
      for (let i = 0; i < nextPreview.length; i++) {
        const item = nextPreview[i];
        if (item.saved) continue;
        await apiFetch("/api/questions", {
          method: "POST",
          body: JSON.stringify({
            bankId: bankId ? Number(bankId) : null,
            subjectId: Number(subjectId),
            topic: item.topic || "Hasil Import",
            questionType: item.questionType || "PG",
            stimulusText: item.stimulusText || "",
            promptText: item.promptText,
            imageUrl: item.imageUrl || "",
            cognitiveLevel: item.cognitiveLevel || "C3",
            difficulty: item.difficulty || "SEDANG",
            answerKey: item.answerKey || "",
            explanation: item.explanation || "",
            indicatorText: item.indicatorText || "",
            options: item.options,
          }),
        });
        nextPreview[i] = { ...item, saved: true };
        savedCount++;
      }
      setPreview(nextPreview);
      setStatusMsg(`${savedCount} soal berhasil disimpan ke Bank Soal Digital.`);
    } catch (err: unknown) {
      setErrors([err instanceof Error ? err.message : "Gagal menyimpan hasil import."]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Import Soal Multi-Sumber
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Impor soal dari Microsoft Word (.docx), Excel (.xlsx/.csv), atau Google Forms dengan pratinjau sebelum disimpan.
        </p>
      </div>

      {/* Target Subject & Bank */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Mata Pelajaran Tujuan</label>
          <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Bank Soal Tujuan</label>
          <select value={bankId} onChange={(e) => setBankId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
            <option value="">Bank Soal Umum</option>
            {banks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 w-fit">
        <button
          onClick={() => setTab("WORD")}
          className={`px-4 py-2 rounded-md text-xs font-medium flex items-center gap-2 ${tab === "WORD" ? "bg-white dark:bg-slate-800 shadow-sm text-slate-900 dark:text-white" : "text-slate-600 dark:text-slate-400"}`}
        >
          <FileText className="w-4 h-4" />
          <span>Import Word (.docx)</span>
        </button>
        <button
          onClick={() => setTab("EXCEL")}
          className={`px-4 py-2 rounded-md text-xs font-medium flex items-center gap-2 ${tab === "EXCEL" ? "bg-white dark:bg-slate-800 shadow-sm text-slate-900 dark:text-white" : "text-slate-600 dark:text-slate-400"}`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>Import Excel / CSV</span>
        </button>
        <button
          onClick={() => setTab("GOOGLE_FORMS")}
          className={`px-4 py-2 rounded-md text-xs font-medium flex items-center gap-2 ${tab === "GOOGLE_FORMS" ? "bg-white dark:bg-slate-800 shadow-sm text-slate-900 dark:text-white" : "text-slate-600 dark:text-slate-400"}`}
        >
          <Globe className="w-4 h-4" />
          <span>Import Google Forms</span>
        </button>
      </div>

      {/* Tab Content */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        {tab === "WORD" && (
          <div className="space-y-4">
            <div className="text-sm text-slate-600 dark:text-slate-300 space-y-1">
              <p className="font-semibold text-slate-900 dark:text-white">Format Dokumen Word (.docx) yang Didukung:</p>
              <p className="text-xs text-slate-500">
                Awali setiap pertanyaan dengan nomor (<code className="font-mono">1. Pertanyaan...</code>), pilihan jawaban (<code className="font-mono">A. ...</code> s.d. <code className="font-mono">E. ...</code>), kunci (<code className="font-mono">KUNCI: A</code>), dan opsional pembahasan (<code className="font-mono">PEMBAHASAN: ...</code>). Gambar yang tertanam di dokumen akan ikut dipertahankan.
              </p>
            </div>
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-8 cursor-pointer hover:border-sky-500 transition-colors">
              <FileUp className="w-8 h-8 text-sky-600 mb-2" />
              <span className="text-sm font-medium">Pilih File Microsoft Word (.docx)</span>
              <span className="text-xs text-slate-400 mt-1">Maksimal 20MB</span>
              <input type="file" accept=".docx" onChange={handleWordUpload} className="hidden" />
            </label>
          </div>
        )}

        {tab === "EXCEL" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm">
                <p className="font-semibold text-slate-900 dark:text-white">Import Spreadsheet (.xlsx / .csv)</p>
                <p className="text-xs text-slate-500">Unduh template standar agar kolom Pertanyaan, Opsi A–E, Kunci, Level Kognitif, dan Indikator terbaca akurat.</p>
              </div>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Download className="w-4 h-4 text-sky-600" />
                <span>Unduh Template Excel</span>
              </button>
            </div>
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-8 cursor-pointer hover:border-sky-500 transition-colors">
              <FileSpreadsheet className="w-8 h-8 text-emerald-600 mb-2" />
              <span className="text-sm font-medium">Pilih File Excel (.xlsx) atau CSV (.csv)</span>
              <input type="file" accept=".xlsx,.xls,.csv" onChange={handleExcelUpload} className="hidden" />
            </label>
          </div>
        )}

        {tab === "GOOGLE_FORMS" && (
          <form onSubmit={handleGoogleFormsImport} className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {[
                { id: "APPS_SCRIPT", label: "Google Apps Script (Kunci Jawaban Lengkap)" },
                { id: "API", label: "Google Forms API (OAuth Token)" },
                { id: "URL", label: "URL Google Form Publik" },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setGfMode(m.id as "APPS_SCRIPT" | "URL" | "API")}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${
                    gfMode === m.id ? "border-sky-500 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300" : "border-slate-200 dark:border-slate-700"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {gfMode === "APPS_SCRIPT" && (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">
                  Salin skrip di bawah ini ke Editor Skrip di Google Forms Anda (<code className="font-mono">Script Editor</code>), jalankan <code className="font-mono">exportFormQuestionsToJson</code>, lalu tempel hasil JSON-nya di bawah:
                </p>
                <pre className="p-3 rounded-lg bg-slate-950 text-slate-200 text-[11px] font-mono overflow-x-auto max-h-40">
                  {APPS_SCRIPT_SNIPPET}
                </pre>
                <textarea
                  rows={4}
                  placeholder='Tempel JSON hasil ekspor Google Apps Script di sini, contoh: [{"title":"Ibu kota Indonesia?","choices":["Jakarta","Bandung"],"correctAnswers":["Jakarta"]}]'
                  value={gfJson}
                  onChange={(e) => setGfJson(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs font-mono"
                />
              </div>
            )}

            {gfMode === "API" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input required placeholder="Google Form ID atau URL Lengkap" value={gfUrl} onChange={(e) => setGfUrl(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
                <input required placeholder="Google OAuth Access Token (scope forms.body.readonly)" value={gfToken} onChange={(e) => setGfToken(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
              </div>
            )}

            {gfMode === "URL" && (
              <input required type="url" placeholder="https://docs.google.com/forms/d/e/.../viewform" value={gfUrl} onChange={(e) => setGfUrl(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
            )}

            <button type="submit" disabled={loading} className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-sky-600 text-white text-xs font-medium">
              {loading ? "Mengimpor..." : "Ambil Pertanyaan Google Forms"}
            </button>
          </form>
        )}
      </div>

      {/* Errors & Status */}
      {errors.length > 0 && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 space-y-1 text-sm text-red-700 dark:text-red-300">
          {errors.map((err, i) => (
            <div key={i} className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{err}</span>
            </div>
          ))}
        </div>
      )}

      {statusMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Preview Before Save */}
      {preview.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Pratinjau Sebelum Disimpan ({preview.length} Soal)
            </h3>
            <button
              onClick={handleSaveAllToBank}
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>Simpan Semua ke Bank Soal</span>
            </button>
          </div>

          {preview.map((item, idx) => (
            <div key={idx} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  #{item.number} · {item.questionType}
                </span>
                {item.saved && (
                  <span className="text-emerald-700 dark:text-emerald-400 font-medium">● Tersimpan</span>
                )}
              </div>
              {item.imageUrl && (
                <img src={item.imageUrl} alt="Gambar soal" className="max-h-40 rounded-lg border border-slate-200" />
              )}
              <p className="text-sm text-slate-900 dark:text-slate-100">{item.promptText}</p>
              {item.options.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {item.options.map((o) => (
                    <div key={o.optionKey} className={o.isCorrect ? "font-semibold text-emerald-700 dark:text-emerald-400" : ""}>
                      {o.optionKey}. {o.optionText}
                    </div>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-3 text-xs pt-1">
                <label className="text-slate-500">Kunci:</label>
                <input
                  value={typeof item.answerKey === "string" ? item.answerKey : JSON.stringify(item.answerKey)}
                  onChange={(e) => {
                    const val = e.target.value.toUpperCase();
                    setPreview((prev) =>
                      prev.map((p, i) =>
                        i === idx
                          ? {
                              ...p,
                              answerKey: val,
                              options: p.options.map((o) => ({ ...o, isCorrect: o.optionKey === val })),
                            }
                          : p
                      )
                    );
                  }}
                  className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono text-xs w-32"
                />
                {item.warnings.map((w, wi) => (
                  <span key={wi} className="text-amber-600 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>{w}</span>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
