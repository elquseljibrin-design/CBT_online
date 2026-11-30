// src/pages/DashboardPage.tsx
import React, { useEffect, useState } from "react";
import {
  BookOpen,
  CalendarClock,
  Database,
  GraduationCap,
  ShieldAlert,
  Sparkles,
  Users,
  ArrowRight,
  MonitorCheck,
} from "lucide-react";
import { apiFetch } from "../lib/api.ts";
import { AppPage, Exam, QUESTION_TYPE_LABELS, QuestionType, UserProfile } from "../types.ts";
import { CleanBarChart, MasteryDonut } from "../components/Charts.tsx";

interface DashboardData {
  stats: {
    totalSchools: number;
    totalUsers: number;
    totalTeachers: number;
    totalStudents: number;
    totalClasses: number;
    totalSubjects: number;
    totalBanks: number;
    totalQuestions: number;
    hotsQuestions: number;
    activeExams: number;
    totalExams: number;
    activeSessions: number;
    completedSessions: number;
    avgScore: number;
    passRate: number;
  };
  cognitiveDistribution: Array<{ level: string; count: number }>;
  questionTypeDistribution: Array<{ type: string; count: number }>;
  recentExams: Exam[];
}

export const DashboardPage: React.FC<{
  user: UserProfile;
  onNavigate: (page: AppPage) => void;
}> = ({ user, onNavigate }) => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<DashboardData>("/api/dashboard")
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Gagal memuat data"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
        <div className="h-64 rounded-xl bg-slate-200 dark:bg-slate-800" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-sm text-red-700 dark:text-red-300">
        {error || "Data dashboard tidak tersedia."}
      </div>
    );
  }

  const { stats } = data;
  const isStudent = user.role === "SISWA";

  const kpiCards = isStudent
    ? [
        { label: "Ujian Aktif", value: stats.activeExams, meta: "Siap dikerjakan", icon: CalendarClock },
        { label: "Sesi Selesai", value: stats.completedSessions, meta: "Tercatat di sistem", icon: MonitorCheck },
        { label: "Rata-Rata Nilai", value: stats.avgScore, meta: "Skala 0–100", icon: GraduationCap },
        { label: "Ketuntasan KKM", value: `${stats.passRate}%`, meta: "Target ≥ 75", icon: BookOpen },
      ]
    : [
        { label: "Total Butir Soal", value: stats.totalQuestions, meta: `${stats.hotsQuestions} soal HOTS`, icon: Database },
        { label: "Ujian Aktif", value: stats.activeExams, meta: `${stats.totalExams} total jadwal`, icon: CalendarClock },
        { label: "Peserta & Guru", value: stats.totalStudents + stats.totalTeachers, meta: `${stats.totalStudents} siswa · ${stats.totalTeachers} guru`, icon: Users },
        { label: "Rata-Rata Nilai", value: stats.avgScore, meta: `${stats.passRate}% tuntas KKM`, icon: GraduationCap },
      ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-sky-600 dark:text-sky-400">
            Ringkasan Operasional Asesmen
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-1">
            Selamat datang, {user.fullName}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isStudent
              ? "Periksa jadwal ujian aktif Anda, gunakan token dari pengawas, dan pantau hasil yang telah dipublikasikan."
              : "Kelola kisi-kisi, buat soal berbasis AI, jadwalkan ujian CBT, dan awasi pelaksanaan secara real-time."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isStudent ? (
            <button
              onClick={() => onNavigate("student-cbt")}
              className="px-4 py-2.5 rounded-lg bg-[#0B1F3A] hover:bg-[#14335D] dark:bg-sky-600 dark:hover:bg-sky-500 text-white text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <MonitorCheck className="w-4 h-4" />
              <span>Buka Ruang Ujian</span>
            </button>
          ) : (
            <>
              <button
                onClick={() => onNavigate("ai-generator")}
                className="px-4 py-2.5 rounded-lg bg-[#0B1F3A] hover:bg-[#14335D] dark:bg-sky-600 dark:hover:bg-sky-500 text-white text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                <span>Buat Soal AI</span>
              </button>
              <button
                onClick={() => onNavigate("proctor")}
                className="px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <ShieldAlert className="w-4 h-4 text-sky-600" />
                <span>Pengawasan Live</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-start justify-between gap-3"
            >
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{card.label}</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1.5">
                  {card.value}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{card.meta}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[#0B1F3A] dark:text-sky-400">
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Row (Teacher / Admin) */}
      {!isStudent && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5">
            <CleanBarChart
              title="Sebaran Level Kognitif (C1–C6)"
              subtitle="Distribusi butir soal di Bank Soal Digital"
              data={data.cognitiveDistribution.map((d) => ({ label: d.level, value: d.count }))}
            />
          </div>
          <div className="lg:col-span-4">
            <CleanBarChart
              title="Variasi Bentuk Soal"
              subtitle="Komposisi 6 format asesmen CBT"
              accentColor="#0B1F3A"
              data={data.questionTypeDistribution.map((d) => ({
                label: QUESTION_TYPE_LABELS[d.type as QuestionType]?.split(" ")[0] || d.type,
                value: d.count,
              }))}
            />
          </div>
          <div className="lg:col-span-3">
            <MasteryDonut
              title="Ketuntasan Belajar"
              passRate={stats.passRate}
              passCount={Math.round((stats.passRate / 100) * Math.max(1, stats.completedSessions))}
              failCount={Math.max(0, stats.completedSessions - Math.round((stats.passRate / 100) * stats.completedSessions))}
            />
          </div>
        </div>
      )}

      {/* Recent Exams Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Jadwal Ujian Terbaru
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Daftar ujian CBT aktif dan terjadwal di lingkungan sekolah
            </p>
          </div>
          <button
            onClick={() => onNavigate(isStudent ? "student-cbt" : "exam-builder")}
            className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1 whitespace-nowrap"
          >
            <span>Lihat Semua</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-5 py-3 font-medium">Nama Ujian</th>
                <th className="px-5 py-3 font-medium">Durasi</th>
                <th className="px-5 py-3 font-medium">KKM</th>
                <th className="px-5 py-3 font-medium">Status</th>
                {!isStudent && <th className="px-5 py-3 font-medium">Token</th>}
                <th className="px-5 py-3 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.recentExams.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-500 dark:text-slate-400">
                    Belum ada jadwal ujian. Buat ujian pertama pada menu Jadwal & Ujian CBT.
                  </td>
                </tr>
              ) : (
                data.recentExams.map((exam) => (
                  <tr key={exam.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{exam.title}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {exam.totalQuestions} soal · Batas pelanggaran {exam.maxViolations}x
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {exam.durationMinutes} mnt
                    </td>
                    <td className="px-5 py-3.5 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {exam.passingScore}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`text-xs font-medium ${
                          exam.status === "ACTIVE"
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-slate-600 dark:text-slate-400"
                        }`}
                      >
                        {exam.status === "ACTIVE" ? "● Aktif" : exam.status}
                      </span>
                    </td>
                    {!isStudent && (
                      <td className="px-5 py-3.5 font-mono tabular-nums font-semibold text-sky-700 dark:text-sky-400">
                        {exam.token}
                      </td>
                    )}
                    <td className="px-5 py-3.5 text-right">
                      <button
                        onClick={() => onNavigate(isStudent ? "student-cbt" : "proctor")}
                        className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap"
                      >
                        {isStudent ? "Buka CBT" : "Pantau"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
