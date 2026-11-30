// src/pages/MasterDataPages.tsx
import React, { useEffect, useState } from "react";
import { Plus, Trash2, Pencil, Search, CheckCircle2 } from "lucide-react";
import { apiFetch } from "../lib/api.ts";
import {
  LearningObjective,
  ROLE_LABELS,
  School,
  SchoolClass,
  Subject,
  UserProfile,
  UserRole,
} from "../types.ts";

// 1. DATA SEKOLAH
export const SchoolsPage: React.FC<{ user: UserProfile }> = ({ user }) => {
  const [schools, setSchools] = useState<School[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<School | null>(null);
  const [form, setForm] = useState({
    npsn: "",
    name: "",
    level: "SMA",
    address: "",
    phone: "",
    email: "",
    principalName: "",
    academicYear: "2026/2027",
  });
  const [msg, setMsg] = useState("");

  const load = () => apiFetch<School[]>("/api/schools").then(setSchools).catch(() => {});
  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editing) {
      await apiFetch(`/api/schools/${editing.id}`, { method: "PUT", body: JSON.stringify({ ...form, isActive: true }) });
      setMsg("Data sekolah berhasil diperbarui.");
    } else {
      await apiFetch("/api/schools", { method: "POST", body: JSON.stringify(form) });
      setMsg("Sekolah baru berhasil ditambahkan.");
    }
    setFormOpen(false);
    setEditing(null);
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">Data Sekolah & Madrasah</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">Kelola identitas institusi pendidikan, NPSN, kepala sekolah, dan tahun ajaran.</p>
        </div>
        <button
          onClick={() => {
            setEditing(null);
            setForm({ npsn: "", name: "", level: "SMA", address: "", phone: "", email: "", principalName: "", academicYear: "2026/2027" });
            setFormOpen(true);
          }}
          className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-sky-600 text-white text-sm font-medium flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Sekolah</span>
        </button>
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{msg}</span>
        </div>
      )}

      {formOpen && (
        <form onSubmit={handleSave} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          <input required placeholder="NPSN" value={form.npsn} onChange={(e) => setForm({ ...form, npsn: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
          <input required placeholder="Nama Sekolah / Madrasah" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
          <select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
            {["SD", "SMP", "SMA", "SMK", "MI", "MTs", "MA"].map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
          <input placeholder="Nama Kepala Sekolah" value={form.principalName} onChange={(e) => setForm({ ...form, principalName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
          <input placeholder="Email Sekolah" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
          <input placeholder="Tahun Ajaran (2026/2027)" value={form.academicYear} onChange={(e) => setForm({ ...form, academicYear: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
          <input placeholder="Alamat Lengkap" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="md:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
          <div className="flex items-center justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-sky-600 text-white text-sm font-medium">Simpan</button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="px-5 py-3 font-medium">NPSN</th>
              <th className="px-5 py-3 font-medium">Nama Sekolah</th>
              <th className="px-5 py-3 font-medium">Jenjang</th>
              <th className="px-5 py-3 font-medium">Kepala Sekolah</th>
              <th className="px-5 py-3 font-medium">Tahun Ajaran</th>
              <th className="px-5 py-3 font-medium text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {schools.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <td className="px-5 py-3.5 font-mono tabular-nums">{s.npsn}</td>
                <td className="px-5 py-3.5">
                  <div className="font-medium text-slate-900 dark:text-slate-100">{s.name}</div>
                  <div className="text-xs text-slate-500">{s.address}</div>
                </td>
                <td className="px-5 py-3.5">{s.level}</td>
                <td className="px-5 py-3.5">{s.principalName || "-"}</td>
                <td className="px-5 py-3.5 font-mono tabular-nums">{s.academicYear}</td>
                <td className="px-5 py-3.5 text-right space-x-2">
                  <button
                    onClick={() => {
                      setEditing(s);
                      setForm({
                        npsn: s.npsn,
                        name: s.name,
                        level: s.level,
                        address: s.address,
                        phone: s.phone,
                        email: s.email,
                        principalName: s.principalName,
                        academicYear: s.academicYear,
                      });
                      setFormOpen(true);
                    }}
                    className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-sky-600"
                    aria-label="Edit sekolah"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  {user.role === "SUPER_ADMIN" && (
                    <button
                      onClick={async () => {
                        await apiFetch(`/api/schools/${s.id}`, { method: "DELETE" });
                        load();
                      }}
                      className="p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600"
                      aria-label="Hapus sekolah"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// 2. MANAJEMEN PENGGUNA
export const UsersPage: React.FC = () => {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState({
    username: "",
    email: "",
    fullName: "",
    password: "",
    role: "SISWA" as UserRole,
    schoolId: "",
    classId: "",
    nisn: "",
    nip: "",
    specialty: "",
  });
  const [error, setError] = useState("");

  const load = async () => {
    const [u, s, c] = await Promise.all([
      apiFetch<UserProfile[]>("/api/users"),
      apiFetch<School[]>("/api/schools"),
      apiFetch<SchoolClass[]>("/api/classes"),
    ]);
    setUsers(u);
    setSchools(s);
    setClasses(c);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await apiFetch("/api/users", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          schoolId: form.schoolId ? Number(form.schoolId) : schools[0]?.id,
          classId: form.classId ? Number(form.classId) : null,
        }),
      });
      setFormOpen(false);
      setForm({ username: "", email: "", fullName: "", password: "", role: "SISWA", schoolId: "", classId: "", nisn: "", nip: "", specialty: "" });
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal menambah pengguna.");
    }
  };

  const filtered = users.filter((u) => {
    const matchesRole = roleFilter === "ALL" || u.role === roleFilter;
    const matchesSearch =
      u.fullName.toLowerCase().includes(search.toLowerCase()) ||
      u.username.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase());
    return matchesRole && matchesSearch;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">Manajemen Pengguna & Hak Akses</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">Kelola akun Super Admin, Admin Sekolah, Guru, dan Siswa peserta ujian.</p>
        </div>
        <button
          onClick={() => setFormOpen(!formOpen)}
          className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-sky-600 text-white text-sm font-medium flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Pengguna</span>
        </button>
      </div>

      {formOpen && (
        <form onSubmit={handleCreate} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input required placeholder="Nama Lengkap" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
            <input required placeholder="Username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
            <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
            <input type="password" placeholder="Kata Sandi (default: smartcbt2026)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
              <option value="SISWA">Siswa</option>
              <option value="GURU">Guru</option>
              <option value="ADMIN_SEKOLAH">Admin Sekolah</option>
              <option value="SUPER_ADMIN">Super Admin</option>
            </select>
            <select value={form.schoolId} onChange={(e) => setForm({ ...form, schoolId: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
              <option value="">Pilih Sekolah (Default)</option>
              {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            {form.role === "SISWA" && (
              <>
                <input placeholder="NISN" value={form.nisn} onChange={(e) => setForm({ ...form, nisn: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
                <select value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
                  <option value="">Pilih Kelas</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </>
            )}
            {form.role === "GURU" && (
              <>
                <input placeholder="NIP" value={form.nip} onChange={(e) => setForm({ ...form, nip: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
                <input placeholder="Bidang Studi" value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
              </>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-sky-600 text-white text-sm font-medium">Simpan Akun</button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            placeholder="Cari nama, username, atau email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
          {["ALL", "SUPER_ADMIN", "ADMIN_SEKOLAH", "GURU", "SISWA"].map((r) => (
            <button
              key={r}
              onClick={() => setRoleFilter(r)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                roleFilter === r ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm" : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {r === "ALL" ? "Semua" : ROLE_LABELS[r as UserRole]}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="px-5 py-3 font-medium">Nama Lengkap</th>
              <th className="px-5 py-3 font-medium">Username & Email</th>
              <th className="px-5 py-3 font-medium">Peran</th>
              <th className="px-5 py-3 font-medium">Identitas Akademik</th>
              <th className="px-5 py-3 font-medium text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <td className="px-5 py-3.5 font-medium text-slate-900 dark:text-slate-100">{u.fullName}</td>
                <td className="px-5 py-3.5">
                  <div className="font-mono text-xs text-slate-800 dark:text-slate-200">{u.username}</div>
                  <div className="text-xs text-slate-500">{u.email}</div>
                </td>
                <td className="px-5 py-3.5 text-xs font-medium text-sky-700 dark:text-sky-400">{ROLE_LABELS[u.role]}</td>
                <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-400">
                  {u.student?.nisn ? `NISN: ${u.student.nisn}` : u.teacher?.nip ? `NIP: ${u.teacher.nip}` : "Akun Sistem"}
                </td>
                <td className="px-5 py-3.5 text-right">
                  <button
                    onClick={async () => {
                      await apiFetch(`/api/users/${u.id}`, { method: "DELETE" });
                      load();
                    }}
                    className="p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600"
                    aria-label="Hapus pengguna"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// 3. DATA KELAS & ROMBEL
export const ClassesPage: React.FC = () => {
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [form, setForm] = useState({ name: "", gradeLevel: "XI", phase: "F", academicYear: "2026/2027", homeroomTeacherName: "" });

  const load = () => apiFetch<SchoolClass[]>("/api/classes").then(setClasses).catch(() => {});
  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/api/classes", { method: "POST", body: JSON.stringify(form) });
    setForm({ name: "", gradeLevel: "XI", phase: "F", academicYear: "2026/2027", homeroomTeacherName: "" });
    load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">Data Kelas & Rombongan Belajar</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">Atur rombongan belajar, tingkat kelas, fase Kurikulum Merdeka, dan wali kelas.</p>
      </div>

      <form onSubmit={handleAdd} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-5 gap-3">
        <input required placeholder="Nama Kelas (cth: XI IPA 3)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
        <input placeholder="Tingkat (X/XI/XII)" value={form.gradeLevel} onChange={(e) => setForm({ ...form, gradeLevel: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
        <input placeholder="Fase (A-F)" value={form.phase} onChange={(e) => setForm({ ...form, phase: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
        <input placeholder="Wali Kelas" value={form.homeroomTeacherName} onChange={(e) => setForm({ ...form, homeroomTeacherName: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
        <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-sky-600 text-white text-sm font-medium flex items-center justify-center gap-1.5">
          <Plus className="w-4 h-4" />
          <span>Tambah Kelas</span>
        </button>
      </form>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="px-5 py-3 font-medium">Nama Kelas</th>
              <th className="px-5 py-3 font-medium">Tingkat</th>
              <th className="px-5 py-3 font-medium">Fase</th>
              <th className="px-5 py-3 font-medium">Wali Kelas</th>
              <th className="px-5 py-3 font-medium">Tahun Ajaran</th>
              <th className="px-5 py-3 font-medium text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {classes.map((c) => (
              <tr key={c.id}>
                <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">{c.name}</td>
                <td className="px-5 py-3">{c.gradeLevel}</td>
                <td className="px-5 py-3">Fase {c.phase}</td>
                <td className="px-5 py-3">{c.homeroomTeacherName || "-"}</td>
                <td className="px-5 py-3 font-mono tabular-nums">{c.academicYear}</td>
                <td className="px-5 py-3 text-right">
                  <button onClick={async () => { await apiFetch(`/api/classes/${c.id}`, { method: "DELETE" }); load(); }} className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// 4. DATA MATA PELAJARAN & CAPAIAN PEMBELAJARAN (CP/TP)
export const SubjectsPage: React.FC = () => {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [objectives, setObjectives] = useState<LearningObjective[]>([]);
  const [subForm, setSubForm] = useState({ code: "", name: "", gradeLevel: "XI", phase: "F", kkm: 75 });
  const [loForm, setLoForm] = useState({ subjectId: "", gradeLevel: "XI", semester: "Ganjil", cpCode: "CP-1", topic: "", cpText: "", tpText: "" });

  const load = async () => {
    const [s, l] = await Promise.all([
      apiFetch<Subject[]>("/api/subjects"),
      apiFetch<LearningObjective[]>("/api/learning-objectives"),
    ]);
    setSubjects(s);
    setObjectives(l);
    if (s.length > 0 && !loForm.subjectId) {
      setLoForm((prev) => ({ ...prev, subjectId: String(s[0].id) }));
    }
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const addSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/api/subjects", { method: "POST", body: JSON.stringify(subForm) });
    setSubForm({ code: "", name: "", gradeLevel: "XI", phase: "F", kkm: 75 });
    load();
  };

  const addObjective = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/api/learning-objectives", { method: "POST", body: JSON.stringify(loForm) });
    setLoForm({ ...loForm, topic: "", cpText: "", tpText: "" });
    load();
  };

  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">Mata Pelajaran & Capaian Pembelajaran</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">Kelola daftar mata pelajaran, KKM, serta CP/TP sebagai dasar penyusunan kisi-kisi dan soal AI.</p>
      </div>

      <form onSubmit={addSubject} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-5 gap-3">
        <input required placeholder="Kode (MTK-XI)" value={subForm.code} onChange={(e) => setSubForm({ ...subForm, code: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
        <input required placeholder="Nama Mata Pelajaran" value={subForm.name} onChange={(e) => setSubForm({ ...subForm, name: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
        <input type="number" placeholder="KKM" value={subForm.kkm} onChange={(e) => setSubForm({ ...subForm, kkm: Number(e.target.value) })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
        <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-sky-600 text-white text-sm font-medium">Tambah Mapel</button>
      </form>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="px-5 py-3 font-medium">Kode</th>
              <th className="px-5 py-3 font-medium">Mata Pelajaran</th>
              <th className="px-5 py-3 font-medium">Kelas / Fase</th>
              <th className="px-5 py-3 font-medium">KKM</th>
              <th className="px-5 py-3 font-medium text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {subjects.map((s) => (
              <tr key={s.id}>
                <td className="px-5 py-3 font-mono">{s.code}</td>
                <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">{s.name}</td>
                <td className="px-5 py-3">Kelas {s.gradeLevel} · Fase {s.phase}</td>
                <td className="px-5 py-3 font-mono tabular-nums">{s.kkm}</td>
                <td className="px-5 py-3 text-right">
                  <button onClick={async () => { await apiFetch(`/api/subjects/${s.id}`, { method: "DELETE" }); load(); }} className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* CP / TP Section */}
      <div className="space-y-4">
        <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Capaian & Tujuan Pembelajaran (CP / TP)</h3>
        <form onSubmit={addObjective} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
          <select value={loForm.subjectId} onChange={(e) => setLoForm({ ...loForm, subjectId: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <input required placeholder="Materi Pokok" value={loForm.topic} onChange={(e) => setLoForm({ ...loForm, topic: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
          <textarea required rows={2} placeholder="Capaian Pembelajaran (CP)" value={loForm.cpText} onChange={(e) => setLoForm({ ...loForm, cpText: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
          <textarea required rows={2} placeholder="Tujuan Pembelajaran (TP)" value={loForm.tpText} onChange={(e) => setLoForm({ ...loForm, tpText: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm" />
          <div className="md:col-span-2 flex justify-end">
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] dark:bg-sky-600 text-white text-sm font-medium">Simpan CP / TP</button>
          </div>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {objectives.map((lo) => (
            <div key={lo.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
              <div className="text-xs text-sky-700 dark:text-sky-400 font-medium">
                {subjectMap.get(lo.subjectId) || "Mapel"} · {lo.topic} · Semester {lo.semester}
              </div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{lo.tpText}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">CP: {lo.cpText}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
