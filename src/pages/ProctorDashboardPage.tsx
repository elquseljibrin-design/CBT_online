// src/pages/ProctorDashboardPage.tsx
import React, { useEffect, useState } from "react";
import { ShieldAlert, Clock, Send, OctagonX, Wifi, AlertTriangle } from "lucide-react";
import { apiFetch, createProctorWebSocket } from "../lib/api.ts";
import { Exam } from "../types.ts";

interface ProctorData {
  exam: Exam;
  summary: {
    registered: number;
    loggedIn: number;
    inProgress: number;
    completed: number;
    notStarted: number;
    connectionIssues: number;
    warned: number;
  };
  participants: Array<{
    studentId: number;
    fullName: string;
    nisn: string;
    loggedIn: boolean;
    sessionId: number | null;
    status: string;
    extraMinutes: number;
    violationCount: number;
    answeredCount: number;
    totalQuestions: number;
    ipAddress: string;
    deviceLabel: string;
    connectionIssue: boolean;
    hasInitialPhoto: boolean;
    initialPhotoData: string;
  }>;
  logs: Array<{
    id: number;
    studentName: string;
    eventType: string;
    severity: string;
    details: string;
    ipAddress: string;
    createdAt: string;
  }>;
}

export const ProctorDashboardPage: React.FC<{ initialExamId?: number | null }> = ({ initialExamId }) => {
  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<number | null>(initialExamId || null);
  const [data, setData] = useState<ProctorData | null>(null);
  const [wsLive, setWsLive] = useState(false);
  const [feedback, setFeedback] = useState("");

  const [actionModal, setActionModal] = useState<{
    type: "WARN" | "EXTRA_TIME" | "TERMINATE";
    sessionId: number;
    studentName: string;
    message: string;
    minutes: number;
    reason: string;
  } | null>(null);
  const [submittingAction, setSubmittingAction] = useState(false);

  useEffect(() => {
    apiFetch<Exam[]>("/api/exams").then((list) => {
      setExams(list);
      if (!selectedExamId && list.length > 0) {
        setSelectedExamId(list[0].id);
      }
    });
  }, []);

  const fetchProctor = async (examId: number) => {
    const res = await apiFetch<ProctorData>(`/api/proctor/exams/${examId}`);
    setData(res);
  };

  useEffect(() => {
    if (!selectedExamId) return;
    fetchProctor(selectedExamId).catch(() => {});

    const ws = createProctorWebSocket({ examId: selectedExamId });
    if (!ws) return;
    ws.onopen = () => setWsLive(true);
    ws.onclose = () => setWsLive(false);
    ws.onmessage = () => {
      fetchProctor(selectedExamId).catch(() => {});
    };

    return () => ws.close();
  }, [selectedExamId]);

  const handleWarn = (sessionId: number, name: string) => {
    setActionModal({
      type: "WARN",
      sessionId,
      studentName: name,
      message: "Harap tetap berada di layar ujian dan tidak membuka tab lain.",
      minutes: 10,
      reason: "",
    });
  };

  const handleExtraTime = (sessionId: number, name: string) => {
    setActionModal({
      type: "EXTRA_TIME",
      sessionId,
      studentName: name,
      message: "",
      minutes: 10,
      reason: "Kendala teknis jaringan peserta",
    });
  };

  const handleTerminate = (sessionId: number, name: string) => {
    setActionModal({
      type: "TERMINATE",
      sessionId,
      studentName: name,
      message: "",
      minutes: 10,
      reason: "Pelanggaran berat berulang",
    });
  };

  const submitProctorAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionModal) return;
    setSubmittingAction(true);
    try {
      if (actionModal.type === "WARN") {
        await apiFetch(`/api/proctor/sessions/${actionModal.sessionId}/warn`, {
          method: "POST",
          body: JSON.stringify({ message: actionModal.message }),
        });
        setFeedback(`Peringatan dikirim ke ${actionModal.studentName}.`);
      } else if (actionModal.type === "EXTRA_TIME") {
        await apiFetch(`/api/proctor/sessions/${actionModal.sessionId}/extra-time`, {
          method: "POST",
          body: JSON.stringify({
            minutes: Math.max(1, Number(actionModal.minutes) || 5),
            reason: actionModal.reason || "Kebijakan pengawas",
          }),
        });
        setFeedback(`+${actionModal.minutes} menit diberikan kepada ${actionModal.studentName}.`);
      } else if (actionModal.type === "TERMINATE") {
        await apiFetch(`/api/proctor/sessions/${actionModal.sessionId}/terminate`, {
          method: "POST",
          body: JSON.stringify({ reason: actionModal.reason || "Diakhiri oleh pengawas" }),
        });
        setFeedback(`Sesi ${actionModal.studentName} diakhiri oleh pengawas.`);
      }
      setActionModal(null);
      if (selectedExamId) fetchProctor(selectedExamId).catch(() => {});
    } finally {
      setSubmittingAction(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Dashboard Pengawas Ujian Real-Time
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Pantau status peserta, perangkat, log pelanggaran anti-kecurangan, dan kirim intervensi langsung.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {wsLive && (
            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>WebSocket Live</span>
            </span>
          )}
          <select
            value={selectedExamId || ""}
            onChange={(e) => setSelectedExamId(Number(e.target.value))}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          >
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>{ex.title}</option>
            ))}
          </select>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900 text-sm text-sky-800 dark:text-sky-200">
          {feedback}
        </div>
      )}

      {data && (
        <>
          {/* Real-Time Metric Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {[
              { label: "Terdaftar", val: data.summary.registered },
              { label: "Sudah Login", val: data.summary.loggedIn },
              { label: "Mengerjakan", val: data.summary.inProgress },
              { label: "Selesai", val: data.summary.completed },
              { label: "Belum Mulai", val: data.summary.notStarted },
              { label: "Kendala Koneksi", val: data.summary.connectionIssues, warn: data.summary.connectionIssues > 0 },
              { label: "Peringatan", val: data.summary.warned, warn: data.summary.warned > 0 },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <div className="text-xs text-slate-500 dark:text-slate-400">{s.label}</div>
                <div className={`text-2xl font-bold font-mono tabular-nums mt-1 ${s.warn ? "text-red-600" : "text-slate-900 dark:text-white"}`}>
                  {s.val}
                </div>
              </div>
            ))}
          </div>

          {/* Participants Table */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3 font-medium">Peserta</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Progres</th>
                  <th className="px-4 py-3 font-medium">Peringatan</th>
                  <th className="px-4 py-3 font-medium">IP & Perangkat</th>
                  <th className="px-4 py-3 font-medium text-right">Kontrol Pengawas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.participants.map((p) => (
                  <tr key={p.studentId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        {p.hasInitialPhoto && (
                          <img src={p.initialPhotoData} alt={p.fullName} className="w-8 h-8 rounded object-cover border border-slate-200" />
                        )}
                        <div>
                          <div className="font-medium text-slate-900 dark:text-slate-100">{p.fullName}</div>
                          <div className="text-xs font-mono text-slate-500">NISN: {p.nisn || "-"}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span
                        className={`font-semibold ${
                          p.status === "IN_PROGRESS"
                            ? "text-sky-600"
                            : p.status === "SUBMITTED"
                            ? "text-emerald-700 dark:text-emerald-400"
                            : p.status === "LOCKED" || p.status === "TERMINATED"
                            ? "text-red-600"
                            : "text-slate-500"
                        }`}
                      >
                        {p.status}
                      </span>
                      {p.connectionIssue && (
                        <div className="text-red-600 flex items-center gap-1 mt-0.5">
                          <Wifi className="w-3 h-3" /> Koneksi Terputus
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-xs">
                      {p.answeredCount}/{p.totalQuestions} soal
                      {p.extraMinutes > 0 && <div className="text-sky-600">+{p.extraMinutes} mnt ekstra</div>}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-xs">
                      <span className={p.violationCount > 0 ? "text-red-600 font-bold" : "text-slate-500"}>
                        {p.violationCount}x
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      <div className="font-mono">{p.ipAddress}</div>
                      <div>{p.deviceLabel}</div>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                      {p.sessionId ? (
                        <>
                          <button
                            onClick={() => handleWarn(p.sessionId!, p.fullName)}
                            className="px-2.5 py-1 rounded border border-amber-300 text-amber-700 dark:text-amber-300 text-xs inline-flex items-center gap-1"
                            title="Beri Peringatan"
                          >
                            <Send className="w-3 h-3" />
                            <span>Peringatkan</span>
                          </button>
                          <button
                            onClick={() => handleExtraTime(p.sessionId!, p.fullName)}
                            className="px-2.5 py-1 rounded border border-sky-300 text-sky-700 dark:text-sky-300 text-xs inline-flex items-center gap-1"
                            title="Tambah Waktu"
                          >
                            <Clock className="w-3 h-3" />
                            <span>+Waktu</span>
                          </button>
                          {p.status === "IN_PROGRESS" && (
                            <button
                              onClick={() => handleTerminate(p.sessionId!, p.fullName)}
                              className="px-2.5 py-1 rounded border border-red-300 text-red-700 dark:text-red-400 text-xs inline-flex items-center gap-1"
                              title="Akhiri Ujian"
                            >
                              <OctagonX className="w-3 h-3" />
                              <span>Akhiri</span>
                            </button>
                          )}
                        </>
                      ) : (
                        <span className="text-xs text-slate-400">Belum mulai</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Activity & Anti-Cheat Log */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-sky-600" />
              <h3 className="font-display font-semibold text-base">Riwayat Aktivitas & Log Anti-Kecurangan</h3>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
              {data.logs.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">Belum ada aktivitas tercatat.</div>
              ) : (
                data.logs.map((l) => (
                  <div key={l.id} className="px-5 py-3 flex items-start justify-between gap-4 text-xs">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        {l.severity !== "INFO" && <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />}
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{l.studentName}</span>
                        <span className="text-slate-400">·</span>
                        <span className="font-mono text-sky-700 dark:text-sky-400">{l.eventType}</span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300">{l.details}</p>
                    </div>
                    <span className="font-mono text-slate-400 shrink-0">
                      {new Date(l.createdAt).toLocaleTimeString("id-ID")}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}

      {actionModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={submitProctorAction}
            className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div>
              <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                {actionModal.type === "WARN"
                  ? "Kirim Peringatan Peserta"
                  : actionModal.type === "EXTRA_TIME"
                  ? "Tambah Waktu Ujian"
                  : "Akhiri Sesi Ujian"}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Peserta: <span className="font-semibold text-slate-800 dark:text-slate-200">{actionModal.studentName}</span>
              </p>
            </div>

            {actionModal.type === "WARN" && (
              <div>
                <label className="block text-xs font-medium mb-1">Pesan Peringatan</label>
                <textarea
                  rows={3}
                  required
                  value={actionModal.message}
                  onChange={(e) => setActionModal({ ...actionModal, message: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
            )}

            {actionModal.type === "EXTRA_TIME" && (
              <>
                <div>
                  <label className="block text-xs font-medium mb-1">Tambahan Waktu (menit)</label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    required
                    value={actionModal.minutes}
                    onChange={(e) => setActionModal({ ...actionModal, minutes: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Alasan Penambahan Waktu</label>
                  <input
                    type="text"
                    required
                    value={actionModal.reason}
                    onChange={(e) => setActionModal({ ...actionModal, reason: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
              </>
            )}

            {actionModal.type === "TERMINATE" && (
              <div>
                <label className="block text-xs font-medium mb-1">Alasan Penghentian Ujian</label>
                <input
                  type="text"
                  required
                  value={actionModal.reason}
                  onChange={(e) => setActionModal({ ...actionModal, reason: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submittingAction}
                className={`px-4 py-2 rounded-lg text-white text-sm font-medium disabled:opacity-50 ${
                  actionModal.type === "TERMINATE"
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-[#0B1F3A] hover:bg-[#132f57]"
                }`}
              >
                {submittingAction ? "Memproses..." : "Kirim Tindakan"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
