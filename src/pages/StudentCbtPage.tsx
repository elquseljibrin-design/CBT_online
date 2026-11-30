// src/pages/StudentCbtPage.tsx
import React, { useEffect, useRef, useState } from "react";
import {
  ShieldAlert,
  Clock,
  Flag,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Camera,
  Maximize2,
  AlertTriangle,
  Send,
  Lock,
} from "lucide-react";
import { apiFetch, createProctorWebSocket, setSessionNonce } from "../lib/api.ts";
import { QuestionType, QUESTION_TYPE_LABELS, UserProfile } from "../types.ts";

interface AvailableExam {
  id: number;
  title: string;
  description: string;
  instructions: string;
  durationMinutes: number;
  passingScore: number;
  maxAttempts: number;
  totalQuestions: number;
  requireFullscreen: boolean;
  requireWebcam: boolean;
  maxViolations: number;
  status: string;
  isResultsPublished: boolean;
  attemptsUsed: number;
  activeSessionId: number | null;
  activeSessionStatus: string | null;
  latestResult: {
    finalScore: number;
    isPassed: boolean;
    correctCount: number;
    incorrectCount: number;
  } | null;
}

interface CbtQuestion {
  index: number;
  id: number;
  code: string;
  questionType: QuestionType;
  stimulusText: string;
  promptText: string;
  imageUrl: string;
  options: Array<{ optionKey: string; optionText: string }>;
  matchChoices: string[];
  savedAnswer: unknown;
  isFlagged: boolean;
  timeSpentSeconds: number;
}

interface CbtSessionPayload {
  session: {
    id: number;
    examId: number;
    status: string;
    extraMinutes: number;
    violationCount: number;
    currentQuestionIndex: number;
    remainingSeconds: number;
  };
  exam: {
    id: number;
    title: string;
    instructions: string;
    durationMinutes: number;
    requireFullscreen: boolean;
    requireWebcam: boolean;
    maxViolations: number;
    violationPolicy: string;
  };
  questions: CbtQuestion[];
}

export const StudentCbtPage: React.FC<{ user: UserProfile }> = ({ user }) => {
  const [available, setAvailable] = useState<AvailableExam[]>([]);
  const [myResults, setMyResults] = useState<Array<{ id: number; examTitle: string; finalScore: number; isPassed: boolean; correctCount: number; incorrectCount: number; passingScore: number }>>([]);
  const [loading, setLoading] = useState(true);

  // Entry verification modal
  const [selectedExam, setSelectedExam] = useState<AvailableExam | null>(null);
  const [tokenInput, setTokenInput] = useState("");
  const [identityConfirmed, setIdentityConfirmed] = useState(false);
  const [cameraConsent, setCameraConsent] = useState(false);
  const [photoData, setPhotoData] = useState("");
  const [entryError, setEntryError] = useState("");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Active CBT Workspace state
  const [activeSession, setActiveSession] = useState<CbtSessionPayload | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, unknown>>({});
  const [flagged, setFlagged] = useState<Record<number, boolean>>({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [saveState, setSaveState] = useState("Tersimpan otomatis");
  const [warningBanner, setWarningBanner] = useState<string>("");
  const [violationCount, setViolationCount] = useState(0);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [submitReceipt, setSubmitReceipt] = useState<{
    submitted: boolean;
    isResultsPublished: boolean;
    result: { finalScore: number; isPassed: boolean; correctCount: number; incorrectCount: number } | null;
  } | null>(null);

  const questionStartRef = useRef<number>(Date.now());
  const timeSpentMapRef = useRef<Record<number, number>>({});
  const autoSubmittedRef = useRef(false);

  const loadList = async () => {
    setLoading(true);
    try {
      const [avail, res] = await Promise.all([
        apiFetch<AvailableExam[]>("/api/cbt/available"),
        apiFetch<typeof myResults>("/api/results/student/my-results"),
      ]);
      setAvailable(avail);
      setMyResults(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadList().catch(() => {});
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const enableCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraConsent(true);
    } catch {
      setEntryError("Izin kamera ditolak atau perangkat tidak memiliki kamera.");
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 240;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0, 320, 240);
      setPhotoData(canvas.toDataURL("image/jpeg", 0.7));
    }
  };

  const enterFullscreen = async () => {
    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // ignore if browser blocks programmatic fullscreen
    }
  };

  const handleStartExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExam) return;
    setEntryError("");

    if (!identityConfirmed) {
      setEntryError("Harap centang verifikasi identitas peserta sebelum memulai.");
      return;
    }

    try {
      const startRes = await apiFetch<{ sessionId: number; sessionNonce: string }>("/api/cbt/start", {
        method: "POST",
        body: JSON.stringify({
          examId: selectedExam.id,
          token: tokenInput,
          initialPhotoData: photoData,
        }),
      });
      setSessionNonce(startRes.sessionNonce);
      stopCamera();

      if (selectedExam.requireFullscreen) {
        await enterFullscreen();
      }

      const payload = await apiFetch<CbtSessionPayload>(`/api/cbt/session/${startRes.sessionId}`);
      const initialAnswers: Record<number, unknown> = {};
      const initialFlags: Record<number, boolean> = {};
      for (const q of payload.questions) {
        if (q.savedAnswer !== null && q.savedAnswer !== undefined && q.savedAnswer !== "") {
          initialAnswers[q.id] = q.savedAnswer;
        }
        if (q.isFlagged) initialFlags[q.id] = true;
        timeSpentMapRef.current[q.id] = q.timeSpentSeconds || 0;
      }

      setActiveSession(payload);
      setAnswers(initialAnswers);
      setFlagged(initialFlags);
      setCurrentIdx(payload.session.currentQuestionIndex || 0);
      setTimeLeft(payload.session.remainingSeconds);
      setViolationCount(payload.session.violationCount);
      setSelectedExam(null);
      setSubmitReceipt(null);
      autoSubmittedRef.current = false;
      questionStartRef.current = Date.now();
    } catch (err: unknown) {
      setEntryError(err instanceof Error ? err.message : "Gagal memulai ujian.");
    }
  };

  // Countdown Timer + Auto-submit
  useEffect(() => {
    if (!activeSession) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          if (!autoSubmittedRef.current) {
            autoSubmittedRef.current = true;
            handleSubmitExam(true);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [activeSession?.session.id]);

  // Real-time WebSocket listener for Proctor Warnings, Extra Time, or Terminate
  useEffect(() => {
    if (!activeSession) return;
    const ws = createProctorWebSocket({
      examId: activeSession.exam.id,
      sessionId: activeSession.session.id,
    });
    if (!ws) return;

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg.type === "proctor:command") {
          const p = msg.payload;
          if (p.action === "WARN") {
            setWarningBanner(`PESAN PENGAWAS: ${p.message}`);
          } else if (p.action === "EXTRA_TIME") {
            setTimeLeft((prev) => prev + Number(p.addedMinutes || 0) * 60);
            setWarningBanner(`Pengawas menambahkan waktu +${p.addedMinutes} menit (${p.reason || "Kebijakan pengawas"}).`);
          } else if (p.action === "TERMINATE") {
            setWarningBanner(p.reason || "Sesi ujian diakhiri oleh pengawas.");
            handleSubmitExam(true);
          }
        }
      } catch {
        // ignore
      }
    };

    return () => ws.close();
  }, [activeSession?.session.id]);

  // Anti-Cheating Layer: Fullscreen exit, Tab switch, Window blur, Copy/Context menu block, Offline/Online
  useEffect(() => {
    if (!activeSession) return;
    const sessionId = activeSession.session.id;

    const reportActivity = async (eventType: string, details: string) => {
      try {
        const res = await apiFetch<{ violationCount: number; status: string; policyMessage: string }>(
          `/api/cbt/session/${sessionId}/activity`,
          {
            method: "POST",
            body: JSON.stringify({ eventType, details }),
          }
        );
        setViolationCount(res.violationCount);
        if (res.policyMessage) setWarningBanner(res.policyMessage);
        if (res.status === "LOCKED") {
          setActiveSession(null);
          setEntryError("Sesi ujian dikunci sementara oleh kebijakan anti-kecurangan. Hubungi pengawas.");
        }
      } catch {
        // ignore transient errors
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        reportActivity("TAB_SWITCH", "Siswa berpindah tab atau meminimalkan jendela browser.");
      }
    };

    const onWindowBlur = () => {
      reportActivity("WINDOW_BLUR", "Jendela browser kehilangan fokus.");
    };

    const onFullscreenChange = () => {
      if (activeSession.exam.requireFullscreen && !document.fullscreenElement) {
        reportActivity("FULLSCREEN_EXIT", "Siswa keluar dari mode layar penuh (Fullscreen).");
      }
    };

    const onCopy = (e: ClipboardEvent) => {
      e.preventDefault();
      reportActivity("COPY_ATTEMPT", "Percobaan menyalin teks soal.");
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      reportActivity("RIGHT_CLICK", "Percobaan klik kanan pada halaman ujian.");
    };

    const onOffline = () => {
      setSaveState("Koneksi terputus (jawaban akan disinkronkan)");
      reportActivity("CONNECTION_LOST", "Koneksi internet peserta terputus.");
    };

    const onOnline = () => {
      setSaveState("Koneksi pulih");
      reportActivity("CONNECTION_RESTORED", "Koneksi internet peserta pulih.");
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("blur", onWindowBlur);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("copy", onCopy);
    document.addEventListener("contextmenu", onContextMenu);
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);

    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("blur", onWindowBlur);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("contextmenu", onContextMenu);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, [activeSession?.session.id]);

  const persistAnswer = async (qId: number, answerVal: unknown, isFlagVal: boolean, nextIndex?: number) => {
    if (!activeSession) return;
    const elapsed = Math.round((Date.now() - questionStartRef.current) / 1000);
    timeSpentMapRef.current[qId] = (timeSpentMapRef.current[qId] || 0) + elapsed;
    questionStartRef.current = Date.now();

    setSaveState("Menyimpan...");
    try {
      await apiFetch(`/api/cbt/session/${activeSession.session.id}/answer`, {
        method: "POST",
        body: JSON.stringify({
          questionId: qId,
          answer: answerVal,
          isFlagged: isFlagVal,
          timeSpentSeconds: timeSpentMapRef.current[qId],
          currentQuestionIndex: nextIndex ?? currentIdx,
        }),
      });
      setSaveState(`Tersimpan (${new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" })})`);
    } catch (err: unknown) {
      setSaveState(err instanceof Error ? err.message : "Gagal menyimpan otomatis");
    }
  };

  const handleAnswerChange = (qId: number, val: unknown) => {
    setAnswers((prev) => ({ ...prev, [qId]: val }));
    persistAnswer(qId, val, Boolean(flagged[qId]));
  };

  const handleToggleFlag = (qId: number) => {
    const nextFlag = !flagged[qId];
    setFlagged((prev) => ({ ...prev, [qId]: nextFlag }));
    persistAnswer(qId, answers[qId] ?? "", nextFlag);
  };

  const handleNavigateQuestion = (nextIdx: number) => {
    if (!activeSession) return;
    const currQ = activeSession.questions[currentIdx];
    if (currQ) {
      persistAnswer(currQ.id, answers[currQ.id] ?? "", Boolean(flagged[currQ.id]), nextIdx);
    }
    setCurrentIdx(nextIdx);
  };

  const handleSubmitExam = async (autoSubmitted = false) => {
    if (!activeSession) return;
    try {
      const currQ = activeSession.questions[currentIdx];
      if (currQ) {
        await persistAnswer(currQ.id, answers[currQ.id] ?? "", Boolean(flagged[currQ.id]));
      }
      const receipt = await apiFetch<typeof submitReceipt>(
        `/api/cbt/session/${activeSession.session.id}/submit`,
        {
          method: "POST",
          body: JSON.stringify({ autoSubmitted }),
        }
      );
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      setActiveSession(null);
      setConfirmSubmitOpen(false);
      setSubmitReceipt(receipt);
      loadList();
    } catch (err: unknown) {
      setWarningBanner(err instanceof Error ? err.message : "Gagal mengumpulkan ujian.");
    }
  };

  const formatTimer = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
  };

  // ==================== RENDER ACTIVE CBT EXAM WORKSPACE ====================
  if (activeSession) {
    const q = activeSession.questions[currentIdx];
    const answeredCount = activeSession.questions.filter((item) => {
      const a = answers[item.id];
      return a !== undefined && a !== null && a !== "" && !(Array.isArray(a) && a.length === 0);
    }).length;

    return (
      <div className="space-y-4 select-none">
        {/* Top Exam Status Bar */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#0B1F3A] text-white p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-sky-300">{user.fullName} · {saveState}</p>
            <h2 className="font-display font-bold text-base sm:text-lg">{activeSession.exam.title}</h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {activeSession.exam.requireFullscreen && !document.fullscreenElement && (
              <button
                onClick={enterFullscreen}
                className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold flex items-center gap-1.5"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Masuk Layar Penuh</span>
              </button>
            )}
            <div className="px-3 py-1.5 rounded-lg bg-white/10 text-xs font-mono tabular-nums">
              Peringatan: {violationCount}/{activeSession.exam.maxViolations}
            </div>
            <div className={`px-4 py-1.5 rounded-lg font-mono tabular-nums font-bold text-base flex items-center gap-2 ${timeLeft < 300 ? "bg-red-600" : "bg-sky-600"}`}>
              <Clock className="w-4 h-4" />
              <span>{formatTimer(timeLeft)}</span>
            </div>
          </div>
        </div>

        {warningBanner && (
          <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-sm text-red-800 dark:text-red-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{warningBanner}</span>
            </div>
            <button onClick={() => setWarningBanner("")} className="text-xs underline shrink-0">Tutup</button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Question Stage */}
          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
            {q && (
              <>
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-bold text-slate-900 dark:text-white text-sm">
                      Soal No. {currentIdx + 1}
                    </span>
                    {" dari "}
                    <span className="font-mono">{activeSession.questions.length}</span>
                    {" · "}
                    <span>{QUESTION_TYPE_LABELS[q.questionType]}</span>
                  </div>

                  <button
                    onClick={() => handleToggleFlag(q.id)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 ${
                      flagged[q.id]
                        ? "border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>{flagged[q.id] ? "Ditandai Ragu-Ragu" : "Tandai Ragu-Ragu"}</span>
                  </button>
                </div>

                {q.stimulusText && (
                  <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                    {q.stimulusText}
                  </div>
                )}

                {q.imageUrl && (
                  <img src={q.imageUrl} alt="Ilustrasi soal" className="max-h-64 rounded-lg border border-slate-200 dark:border-slate-700" />
                )}

                <p className="text-base font-medium text-slate-900 dark:text-white leading-relaxed">
                  {q.promptText}
                </p>

                {/* Question Type Inputs */}
                {(q.questionType === "PG" || q.questionType === "BENAR_SALAH") && (
                  <div className="space-y-2.5">
                    {q.options.map((o) => {
                      const picked = answers[q.id] === o.optionKey;
                      return (
                        <button
                          key={o.optionKey}
                          type="button"
                          onClick={() => handleAnswerChange(q.id, o.optionKey)}
                          className={`w-full text-left p-3.5 rounded-xl border text-sm flex items-start gap-3 transition-colors ${
                            picked
                              ? "border-sky-600 bg-sky-50 dark:bg-sky-950/40 text-slate-900 dark:text-white"
                              : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                          }`}
                        >
                          <span
                            className={`w-7 h-7 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0 ${
                              picked ? "bg-sky-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                            }`}
                          >
                            {o.optionKey}
                          </span>
                          <span className="pt-0.5">{o.optionText}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {q.questionType === "PG_KOMPLEKS" && (
                  <div className="space-y-2.5">
                    <p className="text-xs text-sky-600 dark:text-sky-400">Pilih lebih dari satu jawaban yang benar:</p>
                    {q.options.map((o) => {
                      const currentArr = Array.isArray(answers[q.id]) ? (answers[q.id] as string[]) : [];
                      const checked = currentArr.includes(o.optionKey);
                      return (
                        <button
                          key={o.optionKey}
                          type="button"
                          onClick={() => {
                            const next = checked
                              ? currentArr.filter((k) => k !== o.optionKey)
                              : [...currentArr, o.optionKey];
                            handleAnswerChange(q.id, next);
                          }}
                          className={`w-full text-left p-3.5 rounded-xl border text-sm flex items-start gap-3 ${
                            checked
                              ? "border-sky-600 bg-sky-50 dark:bg-sky-950/40"
                              : "border-slate-200 dark:border-slate-800"
                          }`}
                        >
                          <input type="checkbox" checked={checked} readOnly className="mt-1" />
                          <span className="font-mono font-bold">{o.optionKey}.</span>
                          <span>{o.optionText}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {q.questionType === "MENJODOHKAN" && (
                  <div className="space-y-3">
                    {q.options.map((o) => {
                      const pairMap =
                        answers[q.id] && typeof answers[q.id] === "object"
                          ? (answers[q.id] as Record<string, string>)
                          : {};
                      return (
                        <div key={o.optionKey} className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                          <div className="text-sm font-medium">
                            <span className="font-mono mr-2 text-sky-600">{o.optionKey}.</span>
                            {o.optionText}
                          </div>
                          <select
                            value={pairMap[o.optionKey] || ""}
                            onChange={(e) => {
                              const next = { ...pairMap, [o.optionKey]: e.target.value };
                              handleAnswerChange(q.id, next);
                            }}
                            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                          >
                            <option value="">-- Pilih Pasangan --</option>
                            {q.matchChoices.map((mc, mIdx) => (
                              <option key={mIdx} value={mc}>{mc}</option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                )}

                {q.questionType === "ISIAN_SINGKAT" && (
                  <div>
                    <label className="block text-xs text-slate-500 mb-1.5">Jawaban Singkat Anda</label>
                    <input
                      type="text"
                      value={String(answers[q.id] ?? "")}
                      onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                      placeholder="Ketik jawaban singkat Anda di sini..."
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                )}

                {q.questionType === "URAIAN" && (
                  <div>
                    <label className="block text-xs text-slate-500 mb-1.5">Jawaban Uraian Lengkap</label>
                    <textarea
                      rows={5}
                      value={String(answers[q.id] ?? "")}
                      onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                      placeholder="Tuliskan langkah penyelesaian dan jawaban lengkap Anda..."
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                )}

                {/* Navigation Buttons */}
                <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
                  <button
                    disabled={currentIdx === 0}
                    onClick={() => handleNavigateQuestion(currentIdx - 1)}
                    className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium flex items-center gap-1.5 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Sebelumnya</span>
                  </button>

                  {currentIdx < activeSession.questions.length - 1 ? (
                    <button
                      onClick={() => handleNavigateQuestion(currentIdx + 1)}
                      className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-sky-600 text-white text-sm font-medium flex items-center gap-1.5"
                    >
                      <span>Berikutnya</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      onClick={() => setConfirmSubmitOpen(true)}
                      className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium flex items-center gap-1.5"
                    >
                      <Send className="w-4 h-4" />
                      <span>Selesai Ujian</span>
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Right Question Palette */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-semibold text-sm">Navigasi Nomor Soal</h3>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {answeredCount}/{activeSession.questions.length} terjawab
                </span>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {activeSession.questions.map((item, idx) => {
                  const ans = answers[item.id];
                  const isAnswered = ans !== undefined && ans !== null && ans !== "" && !(Array.isArray(ans) && ans.length === 0);
                  const isFlag = flagged[item.id];
                  const isCurrent = idx === currentIdx;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleNavigateQuestion(idx)}
                      className={`h-10 rounded-lg font-mono text-xs font-semibold border transition-colors ${
                        isCurrent
                          ? "ring-2 ring-sky-500 border-sky-600 bg-[#0B1F3A] text-white"
                          : isFlag
                          ? "bg-amber-100 dark:bg-amber-950/60 border-amber-400 text-amber-800 dark:text-amber-300"
                          : isAnswered
                          ? "bg-emerald-100 dark:bg-emerald-950/50 border-emerald-400 text-emerald-800 dark:text-emerald-300"
                          : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 space-y-1">
                <div className="flex justify-between"><span>Hijau: Terjawab</span><span>Kuning: Ragu-ragu</span></div>
                <button
                  onClick={() => setConfirmSubmitOpen(true)}
                  className="w-full mt-3 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  <span>Kumpulkan Ujian</span>
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs text-slate-500 dark:text-slate-400 space-y-1.5">
              <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-sky-600" />
                <span>Sistem Pengawasan Aktif</span>
              </div>
              <p>
                Perpindahan tab, keluar mode layar penuh, klik kanan, dan penyalinan teks tercatat otomatis ke server pengawas. Catatan transparansi: pembatasan browser tidak dapat memblokir perangkat kedua secara fisik, sehingga pengawas memantau sesi secara langsung.
              </p>
            </div>
          </div>
        </div>

        {/* Confirm Finish Modal */}
        {confirmSubmitOpen && (
          <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                Konfirmasi Selesai Ujian
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Anda telah menjawab <strong className="font-mono">{answeredCount}</strong> dari{" "}
                <strong className="font-mono">{activeSession.questions.length}</strong> soal. Setelah dikumpulkan, jawaban tidak dapat diubah lagi.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => setConfirmSubmitOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm"
                >
                  Kembali Mengerjakan
                </button>
                <button
                  onClick={() => handleSubmitExam(false)}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium"
                >
                  Ya, Kumpulkan Sekarang
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== STUDENT EXAM LIST & RESULTS VIEW ====================
  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Ruang Ujian Online (CBT Siswa)
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Pilih jadwal ujian aktif, masukkan token ujian dari pengawas, dan periksa nilai yang telah dipublikasikan.
        </p>
      </div>

      {entryError && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{entryError}</span>
        </div>
      )}

      {submitReceipt && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 p-5 space-y-2">
          <div className="flex items-center gap-2 font-semibold text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="w-5 h-5" />
            <span>Ujian Berhasil Dikumpulkan!</span>
          </div>
          {submitReceipt.isResultsPublished && submitReceipt.result ? (
            <p className="text-sm text-slate-700 dark:text-slate-200">
              Nilai Akhir Anda: <strong className="font-mono text-lg">{submitReceipt.result.finalScore}</strong>{" "}
              ({submitReceipt.result.isPassed ? "Tuntas KKM" : "Belum Tuntas"} · Benar {submitReceipt.result.correctCount}, Salah {submitReceipt.result.incorrectCount})
            </p>
          ) : (
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Jawaban Anda telah tersimpan aman di server. Nilai akan muncul setelah guru selesai memeriksa uraian dan mempublikasikan hasil.
            </p>
          )}
        </div>
      )}

      {loading ? (
        <div className="h-40 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {available.map((ex) => {
            const canResume = Boolean(ex.activeSessionId && ex.activeSessionStatus === "IN_PROGRESS");
            const exhausted = ex.attemptsUsed >= ex.maxAttempts && !canResume;
            return (
              <div key={ex.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono tabular-nums">{ex.durationMinutes} menit</span>
                    {" · "}
                    <span className="font-mono tabular-nums">{ex.totalQuestions} soal</span>
                    {" · "}
                    <span>Percobaan {ex.attemptsUsed}/{ex.maxAttempts}</span>
                  </div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">{ex.title}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{ex.description || ex.instructions}</p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                  {ex.latestResult ? (
                    <span className={`text-xs font-semibold font-mono ${ex.latestResult.isPassed ? "text-emerald-700 dark:text-emerald-400" : "text-red-600"}`}>
                      Nilai: {ex.latestResult.finalScore} ({ex.latestResult.isPassed ? "Tuntas" : "Remedial"})
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">
                      {ex.requireFullscreen ? "Browser Lock Aktif" : "Mode Standar"}
                    </span>
                  )}

                  <button
                    disabled={exhausted}
                    onClick={() => {
                      setSelectedExam(ex);
                      setTokenInput("");
                      setIdentityConfirmed(false);
                      setEntryError("");
                      setPhotoData("");
                    }}
                    className="px-4 py-2 rounded-lg bg-[#0B1F3A] hover:bg-[#14335D] dark:bg-sky-600 text-white text-xs font-medium disabled:opacity-40 flex items-center gap-1.5"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>{canResume ? "Lanjutkan Ujian" : exhausted ? "Selesai" : "Mulai Ujian"}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Published Student Results */}
      {myResults.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="font-display font-semibold text-base">Riwayat Nilai Terpublikasi</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500">
                <tr>
                  <th className="px-5 py-3">Nama Ujian</th>
                  <th className="px-5 py-3">Nilai Akhir</th>
                  <th className="px-5 py-3">Benar / Salah</th>
                  <th className="px-5 py-3">Status Ketuntasan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {myResults.map((r) => (
                  <tr key={r.id}>
                    <td className="px-5 py-3 font-medium">{r.examTitle}</td>
                    <td className="px-5 py-3 font-mono font-bold text-base">{r.finalScore}</td>
                    <td className="px-5 py-3 font-mono text-xs">{r.correctCount} benar · {r.incorrectCount} salah</td>
                    <td className="px-5 py-3">
                      <span className={`text-xs font-semibold ${r.isPassed ? "text-emerald-700 dark:text-emerald-400" : "text-red-600"}`}>
                        {r.isPassed ? "● Tuntas" : "▲ Perlu Remedial"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Token & Identity Verification Modal */}
      {selectedExam && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <form onSubmit={handleStartExam} className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              Verifikasi Mulai Ujian
            </h3>
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs space-y-1">
              <div className="font-semibold text-sm text-slate-900 dark:text-white">{selectedExam.title}</div>
              <div className="text-slate-500">Durasi {selectedExam.durationMinutes} menit · {selectedExam.totalQuestions} soal</div>
              <p className="pt-1 text-slate-600 dark:text-slate-300 whitespace-pre-line">{selectedExam.instructions}</p>
            </div>

            {entryError && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
                {entryError}
              </div>
            )}

            {!selectedExam.activeSessionId && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Token Ujian (Demo: <code className="font-mono">MTK2026</code> / <code className="font-mono">INFO26</code>)
                </label>
                <input
                  required
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value.toUpperCase())}
                  placeholder="Masukkan token 6 karakter"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-mono uppercase text-sm"
                />
              </div>
            )}

            {selectedExam.requireWebcam && (
              <div className="space-y-2 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="flex items-center gap-1.5"><Camera className="w-4 h-4 text-sky-600" /> Verifikasi Foto Awal (Dengan Persetujuan)</span>
                  {!cameraConsent && (
                    <button type="button" onClick={enableCamera} className="text-sky-600 underline">Aktifkan Kamera</button>
                  )}
                </div>
                {cameraConsent && !photoData && (
                  <div className="space-y-2">
                    <video ref={videoRef} autoPlay playsInline muted className="w-full max-h-40 rounded bg-black object-cover" />
                    <button type="button" onClick={capturePhoto} className="px-3 py-1.5 rounded bg-sky-600 text-white text-xs">
                      Ambil Foto Verifikasi
                    </button>
                  </div>
                )}
                {photoData && (
                  <img src={photoData} alt="Foto verifikasi" className="w-32 rounded border border-emerald-500" />
                )}
              </div>
            )}

            <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input type="checkbox" checked={identityConfirmed} onChange={(e) => setIdentityConfirmed(e.target.checked)} className="mt-0.5" />
              <span>
                Saya <strong>{user.fullName}</strong> menyatakan siap mengikuti ujian secara jujur serta menyetujui pencatatan aktivitas browser selama ujian berlangsung.
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setSelectedExam(null);
                }}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs"
              >
                Batal
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-sky-600 text-white text-xs font-medium">
                {selectedExam.activeSessionId ? "Lanjutkan Sesi" : "Mulai Kerjakan"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
