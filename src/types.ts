// src/types.ts
export type UserRole = "SUPER_ADMIN" | "ADMIN_SEKOLAH" | "GURU" | "SISWA";

export type QuestionType =
  | "PG"
  | "PG_KOMPLEKS"
  | "BENAR_SALAH"
  | "MENJODOHKAN"
  | "ISIAN_SINGKAT"
  | "URAIAN";

export type CognitiveLevel = "C1" | "C2" | "C3" | "C4" | "C5" | "C6";
export type DifficultyLevel = "MUDAH" | "SEDANG" | "SUKAR";

export interface UserProfile {
  id: number;
  uid: string;
  schoolId: number | null;
  username: string;
  email: string;
  fullName: string;
  role: UserRole;
  avatarUrl: string;
  isActive?: boolean;
  lastLoginAt?: string | null;
  teacher?: { id: number; nip: string; specialty: string } | null;
  student?: { id: number; classId: number | null; nisn: string; nis: string; gender: string } | null;
}

export interface School {
  id: number;
  npsn: string;
  name: string;
  level: string;
  address: string;
  phone: string;
  email: string;
  principalName: string;
  academicYear: string;
  isActive: boolean;
}

export interface SchoolClass {
  id: number;
  schoolId: number;
  name: string;
  gradeLevel: string;
  phase: string;
  academicYear: string;
  homeroomTeacherName: string;
}

export interface Subject {
  id: number;
  schoolId: number;
  code: string;
  name: string;
  gradeLevel: string;
  phase: string;
  kkm: number;
}

export interface LearningObjective {
  id: number;
  schoolId: number;
  subjectId: number;
  gradeLevel: string;
  semester: string;
  cpCode: string;
  cpText: string;
  tpText: string;
  topic: string;
}

export interface Blueprint {
  id: number;
  schoolId: number;
  subjectId: number;
  learningObjectiveId: number | null;
  title: string;
  gradeLevel: string;
  semester: string;
  questionNumber: number;
  cpText: string;
  tpText: string;
  topic: string;
  indicator: string;
  cognitiveLevel: CognitiveLevel;
  questionType: QuestionType;
  difficulty: DifficultyLevel;
  answerKeySummary: string;
  linkedQuestionId: number | null;
  alignmentScore: number;
  alignmentNotes: string;
}

export interface QuestionBank {
  id: number;
  schoolId: number;
  subjectId: number;
  name: string;
  gradeLevel: string;
  semester: string;
  topic: string;
  description: string;
  isArchived: boolean;
}

export interface QuestionOption {
  id?: number;
  optionKey: string;
  optionText: string;
  matchText?: string;
  isCorrect?: boolean;
  orderIndex?: number;
}

export interface Question {
  id: number;
  bankId: number | null;
  schoolId: number;
  subjectId: number;
  blueprintId: number | null;
  code: string;
  gradeLevel: string;
  semester: string;
  topic: string;
  questionType: QuestionType;
  stimulusText: string;
  promptText: string;
  imageUrl: string;
  cognitiveLevel: CognitiveLevel;
  difficulty: DifficultyLevel;
  weight: number;
  answerKey: unknown;
  explanation: string;
  indicatorText: string;
  isHots: boolean;
  isLiteracyNumeracy: boolean;
  aiQualityNote: string;
  isArchived: boolean;
  options: QuestionOption[];
}

export interface Exam {
  id: number;
  schoolId: number;
  subjectId: number;
  classId: number | null;
  title: string;
  description: string;
  instructions: string;
  token: string;
  durationMinutes: number;
  passingScore: number;
  maxAttempts: number;
  totalQuestions: number;
  assignedQuestionCount?: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  requireFullscreen: boolean;
  requireWebcam: boolean;
  maxViolations: number;
  violationPolicy: "WARN_ONLY" | "NOTIFY_PROCTOR" | "LOCK_SESSION";
  startTime: string;
  endTime: string;
  isResultsPublished: boolean;
  status: "DRAFT" | "SCHEDULED" | "ACTIVE" | "COMPLETED";
}

export type AppPage =
  | "dashboard"
  | "schools"
  | "users"
  | "classes"
  | "subjects"
  | "ai-generator"
  | "import-questions"
  | "blueprints"
  | "question-bank"
  | "exam-builder"
  | "student-cbt"
  | "proctor"
  | "results"
  | "settings";

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  PG: "Pilihan Ganda",
  PG_KOMPLEKS: "Pilihan Ganda Kompleks",
  BENAR_SALAH: "Benar / Salah",
  MENJODOHKAN: "Menjodohkan",
  ISIAN_SINGKAT: "Isian Singkat",
  URAIAN: "Uraian",
};

export const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN_SEKOLAH: "Admin Sekolah",
  GURU: "Guru / Pengajar",
  SISWA: "Siswa / Peserta",
};
