// src/components/Layout.tsx
import React, { useState } from "react";
import {
  LayoutDashboard,
  Building2,
  Users,
  Layers,
  BookOpen,
  Sparkles,
  FileUp,
  ClipboardList,
  Database,
  CalendarClock,
  MonitorCheck,
  ShieldAlert,
  BarChart3,
  Settings,
  LogOut,
  Moon,
  Sun,
  Menu,
  X,
  GraduationCap,
} from "lucide-react";
import { AppPage, ROLE_LABELS, UserProfile, UserRole } from "../types.ts";

interface NavItem {
  id: AppPage;
  label: string;
  icon: React.FC<{ className?: string }>;
  roles: UserRole[];
  section: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU", "SISWA"], section: "Utama" },
  { id: "student-cbt", label: "Ujian Online (CBT)", icon: MonitorCheck, roles: ["SISWA", "GURU", "ADMIN_SEKOLAH", "SUPER_ADMIN"], section: "Utama" },

  { id: "schools", label: "Data Sekolah", icon: Building2, roles: ["SUPER_ADMIN", "ADMIN_SEKOLAH"], section: "Akademik & Data" },
  { id: "users", label: "Manajemen Pengguna", icon: Users, roles: ["SUPER_ADMIN", "ADMIN_SEKOLAH"], section: "Akademik & Data" },
  { id: "classes", label: "Data Kelas", icon: Layers, roles: ["SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"], section: "Akademik & Data" },
  { id: "subjects", label: "Mata Pelajaran & CP", icon: BookOpen, roles: ["SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"], section: "Akademik & Data" },

  { id: "blueprints", label: "Kisi-Kisi Soal", icon: ClipboardList, roles: ["SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"], section: "Asesmen & Soal" },
  { id: "ai-generator", label: "Generator Soal AI", icon: Sparkles, roles: ["SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"], section: "Asesmen & Soal" },
  { id: "import-questions", label: "Import Soal", icon: FileUp, roles: ["SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"], section: "Asesmen & Soal" },
  { id: "question-bank", label: "Bank Soal Digital", icon: Database, roles: ["SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"], section: "Asesmen & Soal" },

  { id: "exam-builder", label: "Jadwal & Ujian CBT", icon: CalendarClock, roles: ["SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"], section: "Pelaksanaan & Hasil" },
  { id: "proctor", label: "Pengawasan Ujian", icon: ShieldAlert, roles: ["SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"], section: "Pelaksanaan & Hasil" },
  { id: "results", label: "Hasil & Analisis Nilai", icon: BarChart3, roles: ["SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU"], section: "Pelaksanaan & Hasil" },
  { id: "settings", label: "Pengaturan & Audit", icon: Settings, roles: ["SUPER_ADMIN", "ADMIN_SEKOLAH"], section: "Sistem" },
];

export const Layout: React.FC<{
  user: UserProfile;
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  onLogout: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  children: React.ReactNode;
}> = ({ user, activePage, onNavigate, onLogout, darkMode, onToggleDarkMode, children }) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const sections = Array.from(new Set(visibleItems.map((i) => i.section)));
  const currentItem = NAV_ITEMS.find((i) => i.id === activePage);

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-[#0B1F3A] text-slate-100">
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-sky-500 flex items-center justify-center text-white shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          <span className="font-display font-bold text-base tracking-tight whitespace-nowrap text-white">
            SMART CBT PRO
          </span>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-white/10"
          aria-label="Tutup menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {sections.map((section) => (
          <div key={section}>
            <div className="px-3 mb-2 text-[11px] font-semibold tracking-wider text-slate-400">
              {section}
            </div>
            <div className="space-y-1">
              {visibleItems
                .filter((i) => i.section === section)
                .map((item) => {
                  const Icon = item.icon;
                  const active = activePage === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        onNavigate(item.id);
                        setMobileOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                        active
                          ? "bg-sky-500 text-white"
                          : "text-slate-300 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-white/10 space-y-3">
        <div className="px-2">
          <p className="text-sm font-semibold text-white truncate">{user.fullName}</p>
          <p className="text-xs text-sky-300 truncate">{ROLE_LABELS[user.role]}</p>
        </div>
        <button
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-white/10 hover:bg-red-600/90 text-slate-100 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Keluar Akun</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[270px] h-full shadow-2xl">
            <SidebarContent />
          </div>
          <div className="flex-1 bg-slate-950/60" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 px-4 lg:px-8 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              aria-label="Buka navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 dark:text-slate-500 hidden sm:inline whitespace-nowrap">
                SMART CBT PRO
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <h1 className="font-display font-semibold text-slate-900 dark:text-slate-100 truncate">
                {currentItem?.label || "Dashboard"}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={onToggleDarkMode}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title={darkMode ? "Beralih ke Mode Terang" : "Beralih ke Mode Gelap"}
              aria-label="Ganti tema"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 pl-2 border-l border-slate-200 dark:border-slate-800">
              <span className="font-medium text-slate-900 dark:text-slate-100">{user.fullName}</span>
              <span aria-hidden="true">·</span>
              <span>{ROLE_LABELS[user.role]}</span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
