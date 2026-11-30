// src/server/seed.ts
import { eq } from "drizzle-orm";
import { db } from "../db/index.ts";
import {
  blueprints,
  classes,
  examActivityLogs,
  examQuestions,
  exams,
  examSessions,
  learningObjectives,
  questionBanks,
  questionOptions,
  questions,
  schools,
  settings,
  studentAnswers,
  students,
  subjects,
  teachers,
  users,
} from "../db/schema.ts";
import { hashPassword } from "./auth.ts";
import { gradeExamSession } from "./grading.ts";

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeed() {
  const existingSchools = await db.select().from(schools).limit(1);
  if (existingSchools.length > 0) return;

  const demoPasswordHash = hashPassword("smartcbt2026");

  // 1. Schools
  const [sman1] = await db
    .insert(schools)
    .values({
      npsn: "20109901",
      name: "SMA Negeri 1 Nusantara",
      level: "SMA",
      address: "Jl. Pendidikan Merdeka No. 45, Jakarta Pusat",
      phone: "(021) 555-0192",
      email: "info@sman1nusantara.sch.id",
      principalName: "Dr. Hendra Wijaya, M.Pd.",
      academicYear: "2026/2027",
      isActive: true,
    })
    .returning();

  const [man2] = await db
    .insert(schools)
    .values({
      npsn: "20109902",
      name: "MAN 2 Cendekia Madani",
      level: "MA",
      address: "Jl. Cendekia Raya No. 18, Bandung",
      phone: "(022) 720-4411",
      email: "akademik@man2cendekia.sch.id",
      principalName: "H. Ahmad Fauzi, M.Ag.",
      academicYear: "2026/2027",
      isActive: true,
    })
    .returning();

  // 2. Users (4 roles)
  const [superAdmin] = await db
    .insert(users)
    .values({
      uid: "local-superadmin-1",
      schoolId: sman1.id,
      username: "superadmin",
      email: "superadmin@smartcbt.sch.id",
      passwordHash: demoPasswordHash,
      fullName: "Nadia Kusuma, M.Kom.",
      role: "SUPER_ADMIN",
      isActive: true,
    })
    .returning();

  const [adminSekolah] = await db
    .insert(users)
    .values({
      uid: "local-admin-sman1",
      schoolId: sman1.id,
      username: "admin.sman1",
      email: "admin@sman1nusantara.sch.id",
      passwordHash: demoPasswordHash,
      fullName: "Rendra Mahendra, S.Pd.",
      role: "ADMIN_SEKOLAH",
      isActive: true,
    })
    .returning();

  const [guruMath] = await db
    .insert(users)
    .values({
      uid: "local-guru-budi",
      schoolId: sman1.id,
      username: "guru.matematika",
      email: "budi.santoso@sman1nusantara.sch.id",
      passwordHash: demoPasswordHash,
      fullName: "Budi Santoso, S.Pd., M.Si.",
      role: "GURU",
      isActive: true,
    })
    .returning();

  const [guruInfo] = await db
    .insert(users)
    .values({
      uid: "local-guru-siti",
      schoolId: sman1.id,
      username: "guru.ipa",
      email: "siti.rahma@sman1nusantara.sch.id",
      passwordHash: demoPasswordHash,
      fullName: "Siti Rahmawati, S.Kom.",
      role: "GURU",
      isActive: true,
    })
    .returning();

  const [siswaAndi] = await db
    .insert(users)
    .values({
      uid: "local-siswa-andi",
      schoolId: sman1.id,
      username: "siswa.andi",
      email: "andi.pratama@siswa.sman1nusantara.sch.id",
      passwordHash: demoPasswordHash,
      fullName: "Andi Pratama Putra",
      role: "SISWA",
      isActive: true,
    })
    .returning();

  const [siswaDewi] = await db
    .insert(users)
    .values({
      uid: "local-siswa-dewi",
      schoolId: sman1.id,
      username: "siswa.dewi",
      email: "dewi.lestari@siswa.sman1nusantara.sch.id",
      passwordHash: demoPasswordHash,
      fullName: "Dewi Lestari Anggraini",
      role: "SISWA",
      isActive: true,
    })
    .returning();

  const [siswaRizky] = await db
    .insert(users)
    .values({
      uid: "local-siswa-rizky",
      schoolId: sman1.id,
      username: "siswa.rizky",
      email: "rizky.fajar@siswa.sman1nusantara.sch.id",
      passwordHash: demoPasswordHash,
      fullName: "Rizky Fajar Nugroho",
      role: "SISWA",
      isActive: true,
    })
    .returning();

  // Teachers profiles
  await db.insert(teachers).values([
    { userId: guruMath.id, schoolId: sman1.id, nip: "198504122010011008", specialty: "Matematika Lanjut" },
    { userId: guruInfo.id, schoolId: sman1.id, nip: "199007232015022003", specialty: "Informatika & Literasi Digital" },
  ]);

  // 3. Classes
  const [xiIpa1] = await db
    .insert(classes)
    .values({
      schoolId: sman1.id,
      name: "XI IPA 1",
      gradeLevel: "XI",
      phase: "F",
      academicYear: "2026/2027",
      homeroomTeacherName: "Budi Santoso, S.Pd., M.Si.",
    })
    .returning();

  await db.insert(classes).values([
    {
      schoolId: sman1.id,
      name: "XI IPA 2",
      gradeLevel: "XI",
      phase: "F",
      academicYear: "2026/2027",
      homeroomTeacherName: "Siti Rahmawati, S.Kom.",
    },
    {
      schoolId: man2.id,
      name: "XI MA Unggulan",
      gradeLevel: "XI",
      phase: "F",
      academicYear: "2026/2027",
      homeroomTeacherName: "Drs. Wahyu Hidayat",
    },
  ]);

  // Students profiles
  await db.insert(students).values([
    { userId: siswaAndi.id, schoolId: sman1.id, classId: xiIpa1.id, nisn: "0081234501", nis: "2025001", gender: "L" },
    { userId: siswaDewi.id, schoolId: sman1.id, classId: xiIpa1.id, nisn: "0081234502", nis: "2025002", gender: "P" },
    { userId: siswaRizky.id, schoolId: sman1.id, classId: xiIpa1.id, nisn: "0081234503", nis: "2025003", gender: "L" },
  ]);

  // 4. Subjects
  const [subMath] = await db
    .insert(subjects)
    .values({
      schoolId: sman1.id,
      code: "MTK-XI",
      name: "Matematika Lanjut",
      gradeLevel: "XI",
      phase: "F",
      kkm: 75,
    })
    .returning();

  const [subInfo] = await db
    .insert(subjects)
    .values({
      schoolId: sman1.id,
      code: "INF-XI",
      name: "Informatika",
      gradeLevel: "XI",
      phase: "F",
      kkm: 78,
    })
    .returning();

  await db.insert(subjects).values({
    schoolId: sman1.id,
    code: "BIN-XI",
    name: "Bahasa Indonesia",
    gradeLevel: "XI",
    phase: "F",
    kkm: 75,
  });

  // 5. Learning Objectives (CP / TP)
  const [loMath1] = await db
    .insert(learningObjectives)
    .values({
      schoolId: sman1.id,
      subjectId: subMath.id,
      teacherId: guruMath.id,
      gradeLevel: "XI",
      semester: "Ganjil",
      cpCode: "CP-MTK-F1",
      cpText: "Peserta didik mampu memodelkan fenomena periodik dan laju perubahan menggunakan fungsi polinomial, matriks, serta turunan aljabar.",
      tpText: "Menentukan turunan pertama fungsi aljabar dan menggunakannya untuk memecahkan masalah optimasi kontekstual.",
      topic: "Turunan & Matriks",
    })
    .returning();

  const [loInfo1] = await db
    .insert(learningObjectives)
    .values({
      schoolId: sman1.id,
      subjectId: subInfo.id,
      teacherId: guruInfo.id,
      gradeLevel: "XI",
      semester: "Ganjil",
      cpCode: "CP-INF-F2",
      cpText: "Peserta didik mampu merancang algoritma efisien dan menganalisis keamanan data serta literasi digital.",
      tpText: "Menganalisis kompleksitas algoritma pencarian dan prinsip dasar kriptografi serta keamanan jaringan.",
      topic: "Algoritma & Keamanan Siber",
    })
    .returning();

  // 6. Question Banks
  const [bankMath] = await db
    .insert(questionBanks)
    .values({
      schoolId: sman1.id,
      subjectId: subMath.id,
      teacherId: guruMath.id,
      name: "Bank Soal PTS Matematika Lanjut XI",
      gradeLevel: "XI",
      semester: "Ganjil",
      topic: "Turunan, Matriks & Literasi Numerasi",
      description: "Kumpulan soal terkurasi HOTS dan literasi numerasi untuk Penilaian Tengah Semester.",
    })
    .returning();

  const [bankInfo] = await db
    .insert(questionBanks)
    .values({
      schoolId: sman1.id,
      subjectId: subInfo.id,
      teacherId: guruInfo.id,
      name: "Bank Soal Algoritma & Keamanan Data",
      gradeLevel: "XI",
      semester: "Ganjil",
      topic: "Algoritma & Keamanan Siber",
      description: "Soal latihan berpikir komputasional dan keamanan sistem.",
    })
    .returning();

  // 7. Blueprints & Questions (covering all 6 types!)
  const sampleQuestions = [
    {
      bankId: bankMath.id,
      subjectId: subMath.id,
      teacherId: guruMath.id,
      loId: loMath1.id,
      code: "MTK-XI-001",
      topic: "Turunan Fungsi Aljabar",
      questionType: "PG",
      stimulusText: "Sebuah taman sekolah berbentuk persegi panjang akan dipagari sepanjang 80 meter pada tiga sisinya, sedangkan satu sisi berbatasan langsung dengan dinding gedung sekolah.",
      promptText: "Berapakah luas maksimum taman yang dapat dibentuk oleh pagar tersebut?",
      cognitiveLevel: "C4",
      difficulty: "SEDANG",
      weight: 10,
      answerKey: "C",
      explanation: "Keliling pagar 2x + y = 80 => y = 80 - 2x. Luas L(x) = x(80 - 2x) = 80x - 2x^2. L'(x) = 80 - 4x = 0 => x = 20, y = 40. Luas maks = 20 * 40 = 800 m^2.",
      indicatorText: "Menentukan nilai maksimum masalah optimasi kontekstual menggunakan turunan pertama.",
      isHots: true,
      isLiteracyNumeracy: true,
      options: [
        { key: "A", text: "400 m²", isCorrect: false },
        { key: "B", text: "600 m²", isCorrect: false },
        { key: "C", text: "800 m²", isCorrect: true },
        { key: "D", text: "1.200 m²", isCorrect: false },
        { key: "E", text: "1.600 m²", isCorrect: false },
      ],
    },
    {
      bankId: bankMath.id,
      subjectId: subMath.id,
      teacherId: guruMath.id,
      loId: loMath1.id,
      code: "MTK-XI-002",
      topic: "Matriks & Determinan",
      questionType: "PG_KOMPLEKS",
      stimulusText: "Diketahui matriks A = [[3, 2], [4, 3]] dan matriks B = [[2, 1], [5, 3]].",
      promptText: "Pilihlah DUA pernyataan yang benar mengenai sifat kedua matriks tersebut!",
      cognitiveLevel: "C4",
      difficulty: "SEDANG",
      weight: 15,
      answerKey: ["A", "D"],
      explanation: "det(A) = 9 - 8 = 1 dan det(B) = 6 - 5 = 1, sehingga keduanya memiliki invers. det(A x B) = det(A)*det(B) = 1.",
      indicatorText: "Menganalisis sifat determinan dan invers matriks ordo 2x2.",
      isHots: true,
      isLiteracyNumeracy: false,
      options: [
        { key: "A", text: "Determinan matriks A sama dengan determinan matriks B", isCorrect: true },
        { key: "B", text: "Matriks A adalah matriks singular", isCorrect: false },
        { key: "C", text: "Hasil A + B memiliki determinan 2", isCorrect: false },
        { key: "D", text: "Kedua matriks memiliki invers dengan elemen bilangan bulat", isCorrect: true },
        { key: "E", text: "Matriks A x B sama dengan B x A", isCorrect: false },
      ],
    },
    {
      bankId: bankMath.id,
      subjectId: subMath.id,
      teacherId: guruMath.id,
      loId: loMath1.id,
      code: "MTK-XI-003",
      topic: "Turunan Fungsi",
      questionType: "BENAR_SALAH",
      stimulusText: "Fungsi biaya produksi harian sebuah UMKM dinyatakan sebagai C(x) = x² - 12x + 50 (dalam ratusan ribu rupiah), dengan x adalah jumlah unit produksi.",
      promptText: "Pernyataan: Biaya produksi minimum tercapai saat UMKM memproduksi tepat 6 unit barang.",
      cognitiveLevel: "C3",
      difficulty: "MUDAH",
      weight: 10,
      answerKey: "BENAR",
      explanation: "C'(x) = 2x - 12 = 0 => x = 6. Karena C''(x) = 2 > 0, maka x = 6 adalah titik minimum.",
      indicatorText: "Menentukan validitas pernyataan titik stasioner minimum fungsi kuadrat.",
      isHots: false,
      isLiteracyNumeracy: true,
      options: [
        { key: "BENAR", text: "BENAR", isCorrect: true },
        { key: "SALAH", text: "SALAH", isCorrect: false },
      ],
    },
    {
      bankId: bankMath.id,
      subjectId: subMath.id,
      teacherId: guruMath.id,
      loId: loMath1.id,
      code: "MTK-XI-004",
      topic: "Turunan Dasar",
      questionType: "MENJODOHKAN",
      stimulusText: "Pasangkan fungsi f(x) di sebelah kiri dengan turunan pertamanya f'(x) di sebelah kanan.",
      promptText: "Jodohkan setiap fungsi dengan turunan pertamanya yang tepat:",
      cognitiveLevel: "C2",
      difficulty: "MUDAH",
      weight: 15,
      answerKey: {
        "1": "3x² + 4",
        "2": "10x - 5",
        "3": "4x³ - 2x",
      },
      explanation: "Gunakan aturan pangkat d/dx (x^n) = n*x^(n-1).",
      indicatorText: "Menentukan turunan pertama fungsi polinomial sederhana.",
      isHots: false,
      isLiteracyNumeracy: false,
      options: [
        { key: "1", text: "f(x) = x³ + 4x - 7", matchText: "3x² + 4", isCorrect: true },
        { key: "2", text: "f(x) = 5x² - 5x + 1", matchText: "10x - 5", isCorrect: true },
        { key: "3", text: "f(x) = x⁴ - x² + 9", matchText: "4x³ - 2x", isCorrect: true },
      ],
    },
    {
      bankId: bankMath.id,
      subjectId: subMath.id,
      teacherId: guruMath.id,
      loId: loMath1.id,
      code: "MTK-XI-005",
      topic: "Laju Perubahan",
      questionType: "ISIAN_SINGKAT",
      stimulusText: "Posisi sebuah benda yang bergerak lurus dinyatakan dengan s(t) = 2t³ - 3t² + 5t (dalam meter, t dalam detik).",
      promptText: "Berapakah kecepatan sesaat benda pada detik ke-2 (dalam m/s)? Tulis angkanya saja.",
      cognitiveLevel: "C3",
      difficulty: "SEDANG",
      weight: 10,
      answerKey: ["17", "17 m/s"],
      explanation: "v(t) = s'(t) = 6t² - 6t + 5. Untuk t = 2: v(2) = 6(4) - 6(2) + 5 = 24 - 12 + 5 = 17 m/s.",
      indicatorText: "Menghitung kecepatan sesaat menggunakan turunan pertama fungsi jarak.",
      isHots: false,
      isLiteracyNumeracy: true,
      options: [],
    },
    {
      bankId: bankMath.id,
      subjectId: subMath.id,
      teacherId: guruMath.id,
      loId: loMath1.id,
      code: "MTK-XI-006",
      topic: "Aplikasi Turunan HOTS",
      questionType: "URAIAN",
      stimulusText: "Seorang pengrajin akan membuat kotak tanpa tutup dari selembar karton persegi berukuran 24 cm x 24 cm dengan memotong persegi kecil berukuran x cm di setiap sudutnya lalu melipat sisinya.",
      promptText: "Tuliskan model fungsi volume kotak V(x), tentukan nilai x agar volume kotak maksimum, dan hitung volume maksimumnya beserta langkah penyelesaiannya!",
      cognitiveLevel: "C6",
      difficulty: "SUKAR",
      weight: 20,
      answerKey: "V(x) = x(24-2x)^2 = 4x^3 - 96x^2 + 576x. V'(x) = 12x^2 - 192x + 576 = 0 => x^2 - 16x + 48 = 0 => (x-4)(x-12)=0. Karena 2x < 24, maka x = 4 cm. V(4) = 4 * 16^2 = 1024 cm^3.",
      explanation: "Langkah 1: Model V(x)=x(24-2x)^2. Langkah 2: V'(x)=0 menghasilkan x=4. Langkah 3: Substitusi V(4)=1024 cm^3.",
      indicatorText: "Merancang model matematika dan memecahkan masalah volume maksimum bangun ruang.",
      isHots: true,
      isLiteracyNumeracy: true,
      options: [],
    },
    {
      bankId: bankInfo.id,
      subjectId: subInfo.id,
      teacherId: guruInfo.id,
      loId: loInfo1.id,
      code: "INF-XI-001",
      topic: "Algoritma Pencarian",
      questionType: "PG",
      stimulusText: "Sebuah sistem perpustakaan digital menyimpan 1.024 judul buku yang sudah terurut berdasarkan kode ISBN.",
      promptText: "Jika menggunakan algoritma Binary Search, berapakah jumlah perbandingan maksimum yang diperlukan untuk menemukan satu buku?",
      cognitiveLevel: "C3",
      difficulty: "MUDAH",
      weight: 25,
      answerKey: "B",
      explanation: "Kompleksitas Binary Search adalah O(log2 N). log2(1024) = 10, sehingga maksimum sekitar 10–11 langkah.",
      indicatorText: "Menghitung kompleksitas langkah algoritma pencarian biner.",
      isHots: false,
      isLiteracyNumeracy: true,
      options: [
        { key: "A", text: "5 langkah", isCorrect: false },
        { key: "B", text: "10 langkah", isCorrect: true },
        { key: "C", text: "512 langkah", isCorrect: false },
        { key: "D", text: "1.024 langkah", isCorrect: false },
      ],
    },
    {
      bankId: bankInfo.id,
      subjectId: subInfo.id,
      teacherId: guruInfo.id,
      loId: loInfo1.id,
      code: "INF-XI-002",
      topic: "Keamanan Siber",
      questionType: "PG_KOMPLEKS",
      stimulusText: "Sekolah mengimplementasikan sistem ujian online yang harus menjaga kerahasiaan kunci jawaban dan integritas nilai siswa.",
      promptText: "Manakah DUA praktik keamanan aplikasi web yang paling tepat diterapkan pada sistem ujian online?",
      cognitiveLevel: "C5",
      difficulty: "SEDANG",
      weight: 25,
      answerKey: ["A", "C"],
      explanation: "Kunci jawaban tidak boleh dikirim ke browser sebelum ujian selesai & validasi skor wajib dilakukan di server.",
      indicatorText: "Mengevaluasi kontrol keamanan aplikasi berbasis web pada arsitektur client-server.",
      isHots: true,
      isLiteracyNumeracy: false,
      options: [
        { key: "A", text: "Menyimpan kunci jawaban hanya di server dan melakukan koreksi di backend", isCorrect: true },
        { key: "B", text: "Mengirim seluruh kunci jawaban ke browser agar koreksi cepat", isCorrect: false },
        { key: "C", text: "Menerapkan Role-Based Access Control (RBAC) dan audit log perubahan nilai", isCorrect: true },
        { key: "D", text: "Menonaktifkan HTTPS pada jaringan sekolah", isCorrect: false },
      ],
    },
    {
      bankId: bankInfo.id,
      subjectId: subInfo.id,
      teacherId: guruInfo.id,
      loId: loInfo1.id,
      code: "INF-XI-003",
      topic: "Struktur Data",
      questionType: "BENAR_SALAH",
      stimulusText: "Struktur data Stack (tumpukan) bekerja berdasarkan prinsip LIFO (Last In, First Out), seperti tumpukan piring.",
      promptText: "Pernyataan: Elemen yang pertama kali dimasukkan ke dalam Stack adalah elemen yang pertama kali keluar saat operasi Pop dilakukan.",
      cognitiveLevel: "C2",
      difficulty: "MUDAH",
      weight: 25,
      answerKey: "SALAH",
      explanation: "LIFO berarti yang terakhir masuk adalah yang pertama keluar; First In First Out adalah sifat Queue.",
      indicatorText: "Membedakan mekanisme operasi Stack (LIFO) dan Queue (FIFO).",
      isHots: false,
      isLiteracyNumeracy: false,
      options: [
        { key: "BENAR", text: "BENAR", isCorrect: false },
        { key: "SALAH", text: "SALAH", isCorrect: true },
      ],
    },
    {
      bankId: bankInfo.id,
      subjectId: subInfo.id,
      teacherId: guruInfo.id,
      loId: loInfo1.id,
      code: "INF-XI-004",
      topic: "Kriptografi & Hashing",
      questionType: "ISIAN_SINGKAT",
      stimulusText: "Untuk menyimpan kata sandi pengguna secara aman di database, digunakan fungsi satu arah dengan tambahan nilai acak unik per pengguna.",
      promptText: "Apa istilah untuk nilai acak unik yang ditambahkan sebelum proses hashing password?",
      cognitiveLevel: "C1",
      difficulty: "MUDAH",
      weight: 25,
      answerKey: ["salt", "salting"],
      explanation: "Salt adalah string acak yang ditambahkan ke password sebelum hashing untuk mencegah serangan rainbow table.",
      indicatorText: "Mengidentifikasi konsep pengamanan penyimpanan password pada database.",
      isHots: false,
      isLiteracyNumeracy: false,
      options: [],
    },
  ];

  const insertedMathQuestionIds: { id: number; weight: number }[] = [];
  const insertedInfoQuestionIds: { id: number; weight: number }[] = [];

  for (let i = 0; i < sampleQuestions.length; i++) {
    const sq = sampleQuestions[i];
    const [bp] = await db
      .insert(blueprints)
      .values({
        schoolId: sman1.id,
        subjectId: sq.subjectId,
        learningObjectiveId: sq.loId,
        teacherId: sq.teacherId,
        title: sq.subjectId === subMath.id ? "Kisi-Kisi PTS Matematika Lanjut XI" : "Kisi-Kisi Informatika XI",
        gradeLevel: "XI",
        semester: "Ganjil",
        questionNumber: i + 1,
        cpText: sq.subjectId === subMath.id
          ? "Memodelkan laju perubahan dan optimasi menggunakan turunan & matriks"
          : "Merancang algoritma efisien dan keamanan data digital",
        tpText: sq.indicatorText,
        topic: sq.topic,
        indicator: sq.indicatorText,
        cognitiveLevel: sq.cognitiveLevel,
        questionType: sq.questionType,
        difficulty: sq.difficulty,
        answerKeySummary: typeof sq.answerKey === "string" ? sq.answerKey : JSON.stringify(sq.answerKey),
        alignmentScore: 95,
        alignmentNotes: "Sesuai dengan indikator soal dan level kognitif.",
      })
      .returning();

    const [qRow] = await db
      .insert(questions)
      .values({
        bankId: sq.bankId,
        schoolId: sman1.id,
        subjectId: sq.subjectId,
        teacherId: sq.teacherId,
        blueprintId: bp.id,
        code: sq.code,
        gradeLevel: "XI",
        semester: "Ganjil",
        topic: sq.topic,
        questionType: sq.questionType,
        stimulusText: sq.stimulusText,
        promptText: sq.promptText,
        cognitiveLevel: sq.cognitiveLevel,
        difficulty: sq.difficulty,
        weight: sq.weight,
        answerKey: sq.answerKey,
        explanation: sq.explanation,
        indicatorText: sq.indicatorText,
        isHots: sq.isHots,
        isLiteracyNumeracy: sq.isLiteracyNumeracy,
        aiQualityNote: "Tervalidasi bebas ambiguitas",
      })
      .returning();

    await db.update(blueprints).set({ linkedQuestionId: qRow.id }).where(eq(blueprints.id, bp.id));

    for (let j = 0; j < sq.options.length; j++) {
      const opt = sq.options[j] as { key: string; text: string; matchText?: string; isCorrect: boolean };
      await db.insert(questionOptions).values({
        questionId: qRow.id,
        optionKey: opt.key,
        optionText: opt.text,
        matchText: opt.matchText || "",
        isCorrect: opt.isCorrect,
        orderIndex: j,
      });
    }

    if (sq.subjectId === subMath.id) {
      insertedMathQuestionIds.push({ id: qRow.id, weight: sq.weight });
    } else {
      insertedInfoQuestionIds.push({ id: qRow.id, weight: sq.weight });
    }
  }

  // 8. Exams
  const now = new Date();
  const startWindow = new Date(now.getTime() - 1000 * 60 * 60 * 24);
  const endWindow = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 14);

  const [examMath] = await db
    .insert(exams)
    .values({
      schoolId: sman1.id,
      subjectId: subMath.id,
      teacherId: guruMath.id,
      classId: xiIpa1.id,
      title: "PTS Matematika Lanjut — Kelas XI IPA",
      description: "Penilaian Tengah Semester Ganjil berbasis HOTS & Literasi Numerasi (6 Format Soal).",
      instructions:
        "1. Pastikan Anda berada di ruangan yang tenang.\n2. Ujian menggunakan mode layar penuh (Fullscreen Lock).\n3. Jawaban tersimpan otomatis setiap kali Anda memilih atau mengetik.\n4. Dilarang berpindah tab atau menyalin teks soal.",
      token: "MTK2026",
      durationMinutes: 60,
      passingScore: 75,
      maxAttempts: 2,
      totalQuestions: insertedMathQuestionIds.length,
      shuffleQuestions: false,
      shuffleOptions: false,
      requireFullscreen: true,
      requireWebcam: false,
      maxViolations: 3,
      violationPolicy: "NOTIFY_PROCTOR",
      startTime: startWindow,
      endTime: endWindow,
      isResultsPublished: false,
      status: "ACTIVE",
    })
    .returning();

  for (let idx = 0; idx < insertedMathQuestionIds.length; idx++) {
    await db.insert(examQuestions).values({
      examId: examMath.id,
      questionId: insertedMathQuestionIds[idx].id,
      orderIndex: idx,
      weight: insertedMathQuestionIds[idx].weight,
    });
  }

  const [examInfo] = await db
    .insert(exams)
    .values({
      schoolId: sman1.id,
      subjectId: subInfo.id,
      teacherId: guruInfo.id,
      classId: xiIpa1.id,
      title: "Uji Kompetensi Informatika & Keamanan Siber",
      description: "Evaluasi algoritma pencarian, struktur data, dan kriptografi dasar.",
      instructions: "Kerjakan seluruh soal dengan jujur. Nilai akan langsung dipublikasikan setelah pengumpulan.",
      token: "INFO26",
      durationMinutes: 45,
      passingScore: 78,
      maxAttempts: 2,
      totalQuestions: insertedInfoQuestionIds.length,
      shuffleQuestions: true,
      shuffleOptions: true,
      requireFullscreen: true,
      requireWebcam: false,
      maxViolations: 3,
      violationPolicy: "WARN_ONLY",
      startTime: startWindow,
      endTime: endWindow,
      isResultsPublished: true,
      status: "ACTIVE",
    })
    .returning();

  for (let idx = 0; idx < insertedInfoQuestionIds.length; idx++) {
    await db.insert(examQuestions).values({
      examId: examInfo.id,
      questionId: insertedInfoQuestionIds[idx].id,
      orderIndex: idx,
      weight: insertedInfoQuestionIds[idx].weight,
    });
  }

  // 9. Demo Completed Sessions & Activity Logs (for Dewi & Rizky so analytics + proctor dashboards have real data)
  const infoQOrder = insertedInfoQuestionIds.map((q) => q.id);
  const [dewiInfoSession] = await db
    .insert(examSessions)
    .values({
      examId: examInfo.id,
      studentId: siswaDewi.id,
      attemptNumber: 1,
      status: "SUBMITTED",
      startedAt: new Date(now.getTime() - 1000 * 60 * 35),
      submittedAt: new Date(now.getTime() - 1000 * 60 * 12),
      questionOrderJson: infoQOrder,
      optionOrderJson: {},
      violationCount: 0,
      ipAddress: "10.24.18.42",
      userAgent: "Chrome 131 / Windows 11",
      deviceLabel: "Desktop Windows",
      sessionNonce: "demo-dewi-info-1",
    })
    .returning();

  await db.insert(studentAnswers).values([
    { sessionId: dewiInfoSession.id, questionId: infoQOrder[0], answerPayload: { value: "B" }, timeSpentSeconds: 45 },
    { sessionId: dewiInfoSession.id, questionId: infoQOrder[1], answerPayload: { value: ["A", "C"] }, timeSpentSeconds: 62 },
    { sessionId: dewiInfoSession.id, questionId: infoQOrder[2], answerPayload: { value: "SALAH" }, timeSpentSeconds: 28 },
    { sessionId: dewiInfoSession.id, questionId: infoQOrder[3], answerPayload: { value: "salt" }, timeSpentSeconds: 34 },
  ]);
  await gradeExamSession(dewiInfoSession.id, true);

  const [rizkyInfoSession] = await db
    .insert(examSessions)
    .values({
      examId: examInfo.id,
      studentId: siswaRizky.id,
      attemptNumber: 1,
      status: "SUBMITTED",
      startedAt: new Date(now.getTime() - 1000 * 60 * 40),
      submittedAt: new Date(now.getTime() - 1000 * 60 * 15),
      questionOrderJson: infoQOrder,
      optionOrderJson: {},
      violationCount: 2,
      ipAddress: "10.24.18.89",
      userAgent: "Safari / iPadOS 18",
      deviceLabel: "Tablet iPad",
      sessionNonce: "demo-rizky-info-1",
    })
    .returning();

  await db.insert(studentAnswers).values([
    { sessionId: rizkyInfoSession.id, questionId: infoQOrder[0], answerPayload: { value: "B" }, timeSpentSeconds: 50 },
    { sessionId: rizkyInfoSession.id, questionId: infoQOrder[1], answerPayload: { value: ["A", "B"] }, timeSpentSeconds: 70 },
    { sessionId: rizkyInfoSession.id, questionId: infoQOrder[2], answerPayload: { value: "BENAR" }, timeSpentSeconds: 25 },
    { sessionId: rizkyInfoSession.id, questionId: infoQOrder[3], answerPayload: { value: "salt" }, timeSpentSeconds: 30 },
  ]);
  await gradeExamSession(rizkyInfoSession.id, true);

  // Also seed Dewi's submitted Math session (pending essay review!)
  const mathQOrder = insertedMathQuestionIds.map((q) => q.id);
  const [dewiMathSession] = await db
    .insert(examSessions)
    .values({
      examId: examMath.id,
      studentId: siswaDewi.id,
      attemptNumber: 1,
      status: "SUBMITTED",
      startedAt: new Date(now.getTime() - 1000 * 60 * 90),
      submittedAt: new Date(now.getTime() - 1000 * 60 * 42),
      questionOrderJson: mathQOrder,
      optionOrderJson: {},
      violationCount: 1,
      ipAddress: "10.24.18.42",
      userAgent: "Chrome 131 / Windows 11",
      deviceLabel: "Desktop Windows",
      sessionNonce: "demo-dewi-math-1",
    })
    .returning();

  await db.insert(studentAnswers).values([
    { sessionId: dewiMathSession.id, questionId: mathQOrder[0], answerPayload: { value: "C" }, timeSpentSeconds: 95 },
    { sessionId: dewiMathSession.id, questionId: mathQOrder[1], answerPayload: { value: ["A", "D"] }, timeSpentSeconds: 110 },
    { sessionId: dewiMathSession.id, questionId: mathQOrder[2], answerPayload: { value: "BENAR" }, timeSpentSeconds: 40 },
    {
      sessionId: dewiMathSession.id,
      questionId: mathQOrder[3],
      answerPayload: { value: { "1": "3x² + 4", "2": "10x - 5", "3": "4x³ - 2x" } },
      timeSpentSeconds: 85,
    },
    { sessionId: dewiMathSession.id, questionId: mathQOrder[4], answerPayload: { value: "17" }, timeSpentSeconds: 65 },
    {
      sessionId: dewiMathSession.id,
      questionId: mathQOrder[5],
      answerPayload: {
        value:
          "V(x) = x(24 - 2x)^2 = 4x^3 - 96x^2 + 576x. Turunan V'(x) = 12x^2 - 192x + 576 = 0, sehingga x = 4 cm. Volume maksimum = 4 * (16)^2 = 1024 cm^3.",
      },
      timeSpentSeconds: 210,
    },
  ]);
  await gradeExamSession(dewiMathSession.id, false);

  await db.insert(examActivityLogs).values([
    {
      sessionId: rizkyInfoSession.id,
      examId: examInfo.id,
      studentId: siswaRizky.id,
      eventType: "SESSION_START",
      severity: "INFO",
      details: "Memulai ujian dari Tablet iPad",
      ipAddress: "10.24.18.89",
      userAgent: "Safari / iPadOS 18",
    },
    {
      sessionId: rizkyInfoSession.id,
      examId: examInfo.id,
      studentId: siswaRizky.id,
      eventType: "TAB_SWITCH",
      severity: "WARNING",
      details: "Peringatan 1: Terdeteksi berpindah tab browser selama 4 detik.",
      ipAddress: "10.24.18.89",
      userAgent: "Safari / iPadOS 18",
    },
    {
      sessionId: rizkyInfoSession.id,
      examId: examInfo.id,
      studentId: siswaRizky.id,
      eventType: "FULLSCREEN_EXIT",
      severity: "WARNING",
      details: "Peringatan 2: Keluar dari mode layar penuh.",
      ipAddress: "10.24.18.89",
      userAgent: "Safari / iPadOS 18",
    },
    {
      sessionId: dewiMathSession.id,
      examId: examMath.id,
      studentId: siswaDewi.id,
      eventType: "WINDOW_BLUR",
      severity: "WARNING",
      details: "Peringatan 1: Jendela browser kehilangan fokus sementara.",
      ipAddress: "10.24.18.42",
      userAgent: "Chrome 131 / Windows 11",
    },
  ]);

  // 10. Default Settings
  await db.insert(settings).values([
    { key: "app_name", value: "SMART CBT PRO", category: "GENERAL", updatedBy: superAdmin.id },
    { key: "default_kkm", value: "75", category: "EXAM", updatedBy: superAdmin.id },
    { key: "anti_cheat_default_max_violations", value: "3", category: "SECURITY", updatedBy: superAdmin.id },
    { key: "allow_student_self_review", value: "true", category: "EXAM", updatedBy: superAdmin.id },
    { key: "ai_model_name", value: "gemini-4-hydrogen", category: "AI", updatedBy: superAdmin.id },
  ]);
}
