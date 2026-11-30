// src/pages/SettingsPage.tsx
import React, { useEffect, useState } from "react";
import { Save, CheckCircle2, History, BookOpen } from "lucide-react";
import { apiFetch } from "../lib/api.ts";

interface SettingRow {
  id: number;
  key: string;
  value: string;
  category: string;
}

interface AuditRow {
  id: number;
  actorName: string;
  action: string;
  entityType: string;
  entityId: number | null;
  reason: string;
  createdAt: string;
}

export const SettingsPage: React.FC = () => {
  const [items, setItems] = useState<SettingRow[]>([]);
  const [audits, setAudits] = useState<AuditRow[]>([]);
  const [savedMsg, setSavedMsg] = useState("");

  const load = async () => {
    const [s, a] = await Promise.all([
      apiFetch<SettingRow[]>("/api/settings"),
      apiFetch<AuditRow[]>("/api/audit-logs"),
    ]);
    setItems(s);
    setAudits(a);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated = await apiFetch<SettingRow[]>("/api/settings", {
      method: "PUT",
      body: JSON.stringify({ items }),
    });
    setItems(updated);
    setSavedMsg("Konfigurasi aplikasi berhasil disimpan dan dicatat ke Audit Log.");
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Pengaturan Aplikasi & Log Audit
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Kelola parameter sistem ujian, kebijakan keamanan anti-kecurangan, dan pantau riwayat audit perubahan nilai serta kunci jawaban.
        </p>
      </div>

      {savedMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{savedMsg}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <h3 className="font-display font-semibold text-base">Konfigurasi Sistem</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item, idx) => (
            <div key={item.key}>
              <label className="block text-xs font-mono text-slate-500 mb-1">
                {item.key} ({item.category})
              </label>
              <input
                value={item.value}
                onChange={(e) => {
                  const val = e.target.value;
                  setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, value: val } : it)));
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
              />
            </div>
          ))}
        </div>
        <div className="flex justify-end">
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-sky-600 text-white text-sm font-medium flex items-center gap-2">
            <Save className="w-4 h-4" />
            <span>Simpan Konfigurasi</span>
          </button>
        </div>
      </form>

      {/* Audit Log */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <History className="w-4 h-4 text-sky-600" />
          <h3 className="font-display font-semibold text-base">Audit Log Perubahan Nilai & Kunci Jawaban</h3>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
          {audits.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">Belum ada catatan audit perubahan sensitif.</div>
          ) : (
            audits.map((a) => (
              <div key={a.id} className="px-5 py-3 flex items-center justify-between gap-4 text-xs">
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white">{a.actorName}</span>
                  {" · "}
                  <span className="font-mono text-sky-700 dark:text-sky-400">{a.action}</span>
                  <p className="text-slate-500 mt-0.5">{a.reason}</p>
                </div>
                <span className="font-mono text-slate-400 shrink-0">
                  {new Date(a.createdAt).toLocaleString("id-ID")}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Documentation Summary */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-2 font-display font-semibold text-sm text-slate-900 dark:text-white">
          <BookOpen className="w-4 h-4 text-sky-600" />
          <span>Dokumentasi Operasional & Keamanan Sekolah</span>
        </div>
        <p>
          1. Kunci jawaban dan validasi skor diproses 100% di server PostgreSQL sehingga tidak pernah dikirim ke browser siswa selama ujian berlangsung.
        </p>
        <p>
          2. Token AI (<code className="font-mono">GEMINI_API_KEY</code>) dan kredensial database (<code className="font-mono">SQL_*</code>) disimpan aman di environment server.
        </p>
        <p>
          3. Jalankan <code className="font-mono">npm run build</code> dan <code className="font-mono">npm start</code> untuk deployment produksi di server sekolah atau cloud.
        </p>
      </div>
    </div>
  );
};
