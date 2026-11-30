// src/pages/LoginPage.tsx
import React, { useState } from "react";
import { signInWithPopup } from "firebase/auth";
import { GraduationCap, Lock, UserCheck, AlertCircle, Moon, Sun } from "lucide-react";
import { auth, googleAuthProvider } from "../lib/firebase.ts";
import { apiFetch, setAuthToken } from "../lib/api.ts";
import { UserProfile } from "../types.ts";

interface LoginResponse {
  token: string;
  user: UserProfile;
}

const DEMO_ACCOUNTS = [
  { label: "Super Admin", identifier: "superadmin", desc: "Kelola seluruh sekolah & sistem" },
  { label: "Admin Sekolah", identifier: "admin.sman1", desc: "Kelola guru, siswa & jadwal" },
  { label: "Guru Mapel", identifier: "guru.matematika", desc: "AI soal, kisi-kisi & pengawas" },
  { label: "Siswa (Andi)", identifier: "siswa.andi", desc: "Ikuti ujian online CBT" },
];

export const LoginPage: React.FC<{
  onSuccess: (user: UserProfile) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}> = ({ onSuccess, darkMode, onToggleDarkMode }) => {
  const [identifier, setIdentifier] = useState("guru.matematika");
  const [password, setPassword] = useState("smartcbt2026");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiFetch<LoginResponse>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier, password }),
      });
      setAuthToken(res.token);
      onSuccess(res.user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal masuk ke sistem.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError("");
    setGoogleLoading(true);
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await result.user.getIdToken();
      setAuthToken(idToken);
      const res = await apiFetch<LoginResponse>("/api/auth/firebase", {
        method: "POST",
      });
      setAuthToken(res.token);
      onSuccess(res.user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Login Google dibatalkan atau gagal.");
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Left Architectural Showcase Panel */}
      <div className="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-[#0B1F3A]">
        <img
          src="/src/assets/images/login_campus_studio_1795950581310.jpg"
          alt="Ruang asesmen digital sekolah modern SMART CBT PRO"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1F3A] via-[#0B1F3A]/65 to-[#0B1F3A]/30" />

        <div className="relative z-10 flex flex-col justify-between p-12 text-white w-full">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-sky-500 flex items-center justify-center">
              <GraduationCap className="w-6 h-6 text-white" />
            </div>
            <span className="font-display font-bold text-xl tracking-tight">SMART CBT PRO</span>
          </div>

          <div className="max-w-lg space-y-4">
            <p className="text-xs font-medium tracking-wider text-sky-300">
              Platform Asesmen Sekolah & Madrasah
            </p>
            <h2 className="font-display text-3xl xl:text-4xl font-bold leading-tight text-balance">
              Ujian Online Terintegrasi AI dengan Pengawasan Real-Time
            </h2>
            <p className="text-sm text-slate-200 leading-relaxed">
              Susun kisi-kisi, hasilkan soal HOTS & literasi-numerasi otomatis, impor dari Word/Excel/Google Forms, awasi pelaksanaan ujian secara langsung, dan dapatkan analisis butir soal instan.
            </p>
            <div className="pt-4 grid grid-cols-3 gap-4 border-t border-white/15 text-xs">
              <div>
                <div className="font-mono font-bold text-lg text-white">6 Format</div>
                <div className="text-slate-300">PG hingga Uraian</div>
              </div>
              <div>
                <div className="font-mono font-bold text-lg text-white">C1–C6</div>
                <div className="text-slate-300">Taksonomi Bloom AI</div>
              </div>
              <div>
                <div className="font-mono font-bold text-lg text-white">Real-Time</div>
                <div className="text-slate-300">Anti-Kecurangan</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Login Form Panel */}
      <div className="lg:col-span-6 flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-16 relative">
        <button
          onClick={onToggleDarkMode}
          className="absolute top-6 right-6 p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Ganti tema"
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <div className="w-full max-w-md mx-auto space-y-7">
          <div>
            <div className="flex lg:hidden items-center gap-2.5 mb-5">
              <div className="w-9 h-9 rounded-lg bg-[#0B1F3A] flex items-center justify-center text-white">
                <GraduationCap className="w-5 h-5" />
              </div>
              <span className="font-display font-bold text-lg text-[#0B1F3A] dark:text-white">
                SMART CBT PRO
              </span>
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Masuk ke Portal Ujian
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Gunakan akun sekolah Anda atau akun Google yang terdaftar.
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handlePasswordLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Username atau Email Sekolah
              </label>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
                placeholder="contoh: guru.matematika atau siswa.andi"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Kata Sandi
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="Masukkan kata sandi"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-[#0B1F3A] hover:bg-[#14335D] dark:bg-sky-600 dark:hover:bg-sky-500 text-white font-medium text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              <Lock className="w-4 h-4" />
              <span>{loading ? "Memverifikasi..." : "Masuk dengan Akun Sekolah"}</span>
            </button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
            <span className="shrink mx-3 text-xs text-slate-400">atau</span>
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={googleLoading}
            className="w-full py-2.5 px-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-medium text-sm flex items-center justify-center gap-3 transition-colors"
          >
            <svg className="w-4 h-4" viewBox="0 0 48 48">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
            </svg>
            <span>{googleLoading ? "Menghubungkan Google..." : "Masuk dengan Google"}</span>
          </button>

          {/* Demo Credentials Helper for Testing All 4 Roles */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Akun Demo Pengujian (Sandi: <code className="font-mono">smartcbt2026</code>)
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.identifier}
                  type="button"
                  onClick={() => {
                    setIdentifier(acc.identifier);
                    setPassword("smartcbt2026");
                  }}
                  className={`text-left p-2.5 rounded-lg border text-xs transition-colors ${
                    identifier === acc.identifier
                      ? "border-sky-500 bg-sky-50 dark:bg-sky-950/40"
                      : "border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-900"
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                    <UserCheck className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    <span className="truncate">{acc.label}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {acc.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
