# SMART CBT PRO

Platform Computer Based Test (CBT) berbasis AI dan sistem anti-kecurangan untuk sekolah dan madrasah.

## Fitur Utama
- **Manajemen Pengguna (4 Peran)**: Super Admin, Admin Sekolah, Guru, dan Siswa dengan login akun sekolah maupun Google Sign-In.
- **AI Question Generator & Kisi-Kisi**: Pembuatan soal otomatis (`PG`, `PG Kompleks`, `Benar/Salah`, `Menjodohkan`, `Isian Singkat`, `Uraian`), klasifikasi C1–C6 Bloom, deteksi duplikasi, validasi kesesuaian indikator, serta koreksi esai berbantuan AI.
- **Impor & Ekspor Multi-Format**: Impor soal dari Word (`.docx`), Excel/CSV (`.xlsx`/`.csv`), dan Google Forms (API / Apps Script / URL), serta ekspor soal, kartu soal, kisi-kisi, dan laporan nilai ke Word, Excel, dan PDF.
- **Mesin Ujian CBT & Anti-Kecurangan**: Token ujian, verifikasi identitas & foto awal opsional, penguncian layar penuh, deteksi pindah tab/blur/salin-tempel/klik kanan, proteksi login ganda (`sessionNonce`), penyimpanan otomatis, dan pengumpulan otomatis saat waktu habis.
- **Dashboard Pengawas Real-Time**: Pemantauan peserta melalui WebSocket dengan fitur kirim peringatan, tambah waktu dengan catatan alasan, dan akhiri sesi secara langsung.
- **Analisis Butir Soal & Hasil Ujian**: Koreksi otomatis, indeks kesukaran ($p$), daya pembeda ($D$), status ketuntasan KKM, tindak lanjut remedial, dan audit log perubahan nilai.

## Variabel Lingkungan (Environment Variables)
Konfigurasikan variabel berikut pada environment server (lihat `.env.example`):

- `GEMINI_API_KEY`: API Key server-side untuk layanan AI pembuatan soal, kisi-kisi, dan bantuan koreksi esai.
- `APP_URL`: URL publik aplikasi untuk callback dan tautan internal.
- `SQL_HOST`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD` (atau `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` untuk migrasi schema Drizzle): Kredensial koneksi PostgreSQL Cloud SQL.

## Instalasi & Menjalankan Aplikasi
1. Pasang dependensi:
   ```bash
   npm install
   ```
2. Terapkan skema database PostgreSQL menggunakan Drizzle:
   ```bash
   npx drizzle-kit push --config=src/db/drizzle.config.ts
   ```
3. Jalankan mode pengembangan (port `3000`):
   ```bash
   npm run dev
   ```
4. Build dan jalankan mode produksi:
   ```bash
   npm run build
   npm start
   ```

## Akun Demo Awal
Database akan terisi otomatis (*lazy seed*) pada permintaan API pertama dengan kata sandi standar `smartcbt2026`:
- **Super Admin**: `superadmin`
- **Admin Sekolah**: `admin.sman1`
- **Guru**: `guru.matematika` / `guru.ipa`
- **Siswa**: `siswa.andi` / `siswa.dewi` / `siswa.rizky`
- **Token Ujian Demo**: `MTK2026` (Matematika) dan `INFO26` (Informatika)
