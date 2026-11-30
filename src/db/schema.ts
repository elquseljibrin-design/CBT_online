// src/db/schema.ts
import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  real,
  jsonb,
} from "drizzle-orm/pg-core";

// 1. schools
export const schools = pgTable("schools", {
  id: serial("id").primaryKey(),
  npsn: text("npsn").notNull().unique(),
  name: text("name").notNull(),
  level: text("level").notNull().default("SMA"), // SD, SMP, SMA, SMK, MI, MTs, MA
  address: text("address").notNull().default(""),
  phone: text("phone").notNull().default(""),
  email: text("email").notNull().default(""),
  principalName: text("principal_name").notNull().default(""),
  academicYear: text("academic_year").notNull().default("2026/2027"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 2. users
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull().unique(),
  schoolId: integer("school_id").references(() => schools.id, { onDelete: "set null" }),
  username: text("username").notNull().unique(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull().default(""),
  fullName: text("full_name").notNull(),
  role: text("role").notNull().default("SISWA"), // SUPER_ADMIN | ADMIN_SEKOLAH | GURU | SISWA
  avatarUrl: text("avatar_url").notNull().default(""),
  isActive: boolean("is_active").notNull().default(true),
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 3. teachers
export const teachers = pgTable("teachers", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull()
    .unique(),
  schoolId: integer("school_id")
    .references(() => schools.id, { onDelete: "cascade" })
    .notNull(),
  nip: text("nip").notNull().default(""),
  specialty: text("specialty").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 4. classes
export const classes = pgTable("classes", {
  id: serial("id").primaryKey(),
  schoolId: integer("school_id")
    .references(() => schools.id, { onDelete: "cascade" })
    .notNull(),
  name: text("name").notNull(),
  gradeLevel: text("grade_level").notNull().default("XI"),
  phase: text("phase").notNull().default("F"),
  academicYear: text("academic_year").notNull().default("2026/2027"),
  homeroomTeacherName: text("homeroom_teacher_name").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 5. students
export const students = pgTable("students", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull()
    .unique(),
  schoolId: integer("school_id")
    .references(() => schools.id, { onDelete: "cascade" })
    .notNull(),
  classId: integer("class_id").references(() => classes.id, { onDelete: "set null" }),
  nisn: text("nisn").notNull().default(""),
  nis: text("nis").notNull().default(""),
  gender: text("gender").notNull().default("L"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 6. subjects
export const subjects = pgTable("subjects", {
  id: serial("id").primaryKey(),
  schoolId: integer("school_id")
    .references(() => schools.id, { onDelete: "cascade" })
    .notNull(),
  code: text("code").notNull(),
  name: text("name").notNull(),
  gradeLevel: text("grade_level").notNull().default("XI"),
  phase: text("phase").notNull().default("F"),
  kkm: integer("kkm").notNull().default(75),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 7. learning_objectives (Capaian & Tujuan Pembelajaran)
export const learningObjectives = pgTable("learning_objectives", {
  id: serial("id").primaryKey(),
  schoolId: integer("school_id")
    .references(() => schools.id, { onDelete: "cascade" })
    .notNull(),
  subjectId: integer("subject_id")
    .references(() => subjects.id, { onDelete: "cascade" })
    .notNull(),
  teacherId: integer("teacher_id").references(() => users.id, { onDelete: "set null" }),
  gradeLevel: text("grade_level").notNull().default("XI"),
  semester: text("semester").notNull().default("Ganjil"),
  cpCode: text("cp_code").notNull().default("CP-1"),
  cpText: text("cp_text").notNull(),
  tpText: text("tp_text").notNull(),
  topic: text("topic").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 8. blueprints (Kisi-Kisi Soal)
export const blueprints = pgTable("blueprints", {
  id: serial("id").primaryKey(),
  schoolId: integer("school_id")
    .references(() => schools.id, { onDelete: "cascade" })
    .notNull(),
  subjectId: integer("subject_id")
    .references(() => subjects.id, { onDelete: "cascade" })
    .notNull(),
  learningObjectiveId: integer("learning_objective_id").references(() => learningObjectives.id, {
    onDelete: "set null",
  }),
  teacherId: integer("teacher_id").references(() => users.id, { onDelete: "set null" }),
  title: text("title").notNull().default("Kisi-Kisi Asesmen"),
  gradeLevel: text("grade_level").notNull().default("XI"),
  semester: text("semester").notNull().default("Ganjil"),
  questionNumber: integer("question_number").notNull().default(1),
  cpText: text("cp_text").notNull().default(""),
  tpText: text("tp_text").notNull().default(""),
  topic: text("topic").notNull(),
  indicator: text("indicator").notNull(),
  cognitiveLevel: text("cognitive_level").notNull().default("C4"), // C1..C6
  questionType: text("question_type").notNull().default("PG"),
  difficulty: text("difficulty").notNull().default("SEDANG"), // MUDAH | SEDANG | SUKAR
  answerKeySummary: text("answer_key_summary").notNull().default(""),
  linkedQuestionId: integer("linked_question_id"),
  alignmentScore: integer("alignment_score").notNull().default(0),
  alignmentNotes: text("alignment_notes").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 9. question_banks
export const questionBanks = pgTable("question_banks", {
  id: serial("id").primaryKey(),
  schoolId: integer("school_id")
    .references(() => schools.id, { onDelete: "cascade" })
    .notNull(),
  subjectId: integer("subject_id")
    .references(() => subjects.id, { onDelete: "cascade" })
    .notNull(),
  teacherId: integer("teacher_id").references(() => users.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  gradeLevel: text("grade_level").notNull().default("XI"),
  semester: text("semester").notNull().default("Ganjil"),
  topic: text("topic").notNull().default("Umum"),
  description: text("description").notNull().default(""),
  isArchived: boolean("is_archived").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 10. questions
export const questions = pgTable("questions", {
  id: serial("id").primaryKey(),
  bankId: integer("bank_id").references(() => questionBanks.id, { onDelete: "set null" }),
  schoolId: integer("school_id")
    .references(() => schools.id, { onDelete: "cascade" })
    .notNull(),
  subjectId: integer("subject_id")
    .references(() => subjects.id, { onDelete: "cascade" })
    .notNull(),
  teacherId: integer("teacher_id").references(() => users.id, { onDelete: "set null" }),
  blueprintId: integer("blueprint_id").references(() => blueprints.id, { onDelete: "set null" }),
  code: text("code").notNull().unique(),
  gradeLevel: text("grade_level").notNull().default("XI"),
  semester: text("semester").notNull().default("Ganjil"),
  topic: text("topic").notNull().default("Umum"),
  questionType: text("question_type").notNull().default("PG"), // PG | PG_KOMPLEKS | BENAR_SALAH | MENJODOHKAN | ISIAN_SINGKAT | URAIAN
  stimulusText: text("stimulus_text").notNull().default(""),
  promptText: text("prompt_text").notNull(),
  imageUrl: text("image_url").notNull().default(""),
  cognitiveLevel: text("cognitive_level").notNull().default("C3"), // C1..C6
  difficulty: text("difficulty").notNull().default("SEDANG"), // MUDAH | SEDANG | SUKAR
  weight: real("weight").notNull().default(1),
  answerKey: jsonb("answer_key").notNull(), // string | string[] | Record<string,string>
  explanation: text("explanation").notNull().default(""),
  indicatorText: text("indicator_text").notNull().default(""),
  isHots: boolean("is_hots").notNull().default(false),
  isLiteracyNumeracy: boolean("is_literacy_numeracy").notNull().default(false),
  aiQualityNote: text("ai_quality_note").notNull().default(""),
  isArchived: boolean("is_archived").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// 11. question_options
export const questionOptions = pgTable("question_options", {
  id: serial("id").primaryKey(),
  questionId: integer("question_id")
    .references(() => questions.id, { onDelete: "cascade" })
    .notNull(),
  optionKey: text("option_key").notNull(), // A, B, C, D, E or pair key
  optionText: text("option_text").notNull(),
  matchText: text("match_text").notNull().default(""), // for MENJODOHKAN
  isCorrect: boolean("is_correct").notNull().default(false),
  orderIndex: integer("order_index").notNull().default(0),
});

// 12. exams
export const exams = pgTable("exams", {
  id: serial("id").primaryKey(),
  schoolId: integer("school_id")
    .references(() => schools.id, { onDelete: "cascade" })
    .notNull(),
  subjectId: integer("subject_id")
    .references(() => subjects.id, { onDelete: "cascade" })
    .notNull(),
  teacherId: integer("teacher_id").references(() => users.id, { onDelete: "set null" }),
  classId: integer("class_id").references(() => classes.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  instructions: text("instructions")
    .notNull()
    .default(
      "Bacalah setiap soal dengan teliti. Pastikan koneksi internet stabil dan tetap berada pada mode layar penuh selama ujian berlangsung."
    ),
  token: text("token").notNull(),
  durationMinutes: integer("duration_minutes").notNull().default(90),
  passingScore: integer("passing_score").notNull().default(75),
  maxAttempts: integer("max_attempts").notNull().default(1),
  totalQuestions: integer("total_questions").notNull().default(10),
  shuffleQuestions: boolean("shuffle_questions").notNull().default(true),
  shuffleOptions: boolean("shuffle_options").notNull().default(true),
  requireFullscreen: boolean("require_fullscreen").notNull().default(true),
  requireWebcam: boolean("require_webcam").notNull().default(false),
  maxViolations: integer("max_violations").notNull().default(3),
  violationPolicy: text("violation_policy").notNull().default("NOTIFY_PROCTOR"), // WARN_ONLY | NOTIFY_PROCTOR | LOCK_SESSION
  startTime: timestamp("start_time").notNull(),
  endTime: timestamp("end_time").notNull(),
  publishResultsAt: timestamp("publish_results_at"),
  isResultsPublished: boolean("is_results_published").notNull().default(false),
  status: text("status").notNull().default("ACTIVE"), // DRAFT | SCHEDULED | ACTIVE | COMPLETED
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 13. exam_questions
export const examQuestions = pgTable("exam_questions", {
  id: serial("id").primaryKey(),
  examId: integer("exam_id")
    .references(() => exams.id, { onDelete: "cascade" })
    .notNull(),
  questionId: integer("question_id")
    .references(() => questions.id, { onDelete: "cascade" })
    .notNull(),
  orderIndex: integer("order_index").notNull().default(0),
  weight: real("weight").notNull().default(1),
});

// 14. exam_sessions
export const examSessions = pgTable("exam_sessions", {
  id: serial("id").primaryKey(),
  examId: integer("exam_id")
    .references(() => exams.id, { onDelete: "cascade" })
    .notNull(),
  studentId: integer("student_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  attemptNumber: integer("attempt_number").notNull().default(1),
  status: text("status").notNull().default("IN_PROGRESS"), // NOT_STARTED | IN_PROGRESS | SUBMITTED | TERMINATED | LOCKED
  startedAt: timestamp("started_at").defaultNow().notNull(),
  submittedAt: timestamp("submitted_at"),
  extraMinutes: integer("extra_minutes").notNull().default(0),
  extraTimeReason: text("extra_time_reason").notNull().default(""),
  questionOrderJson: jsonb("question_order_json").notNull().default([]),
  optionOrderJson: jsonb("option_order_json").notNull().default({}),
  violationCount: integer("violation_count").notNull().default(0),
  ipAddress: text("ip_address").notNull().default(""),
  userAgent: text("user_agent").notNull().default(""),
  deviceLabel: text("device_label").notNull().default(""),
  sessionNonce: text("session_nonce").notNull().default(""),
  initialPhotoData: text("initial_photo_data").notNull().default(""),
  lastHeartbeatAt: timestamp("last_heartbeat_at").defaultNow(),
  currentQuestionIndex: integer("current_question_index").notNull().default(0),
});

// 15. student_answers
export const studentAnswers = pgTable("student_answers", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id")
    .references(() => examSessions.id, { onDelete: "cascade" })
    .notNull(),
  questionId: integer("question_id")
    .references(() => questions.id, { onDelete: "cascade" })
    .notNull(),
  answerPayload: jsonb("answer_payload").notNull().default({}),
  isFlagged: boolean("is_flagged").notNull().default(false),
  timeSpentSeconds: integer("time_spent_seconds").notNull().default(0),
  isCorrect: boolean("is_correct"),
  scoreEarned: real("score_earned").notNull().default(0),
  teacherFeedback: text("teacher_feedback").notNull().default(""),
  aiSuggestedScore: real("ai_suggested_score"),
  aiSuggestedFeedback: text("ai_suggested_feedback").notNull().default(""),
  gradedBy: integer("graded_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// 16. exam_activity_logs
export const examActivityLogs = pgTable("exam_activity_logs", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id")
    .references(() => examSessions.id, { onDelete: "cascade" })
    .notNull(),
  examId: integer("exam_id")
    .references(() => exams.id, { onDelete: "cascade" })
    .notNull(),
  studentId: integer("student_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  eventType: text("event_type").notNull(),
  severity: text("severity").notNull().default("INFO"), // INFO | WARNING | CRITICAL
  details: text("details").notNull().default(""),
  ipAddress: text("ip_address").notNull().default(""),
  userAgent: text("user_agent").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 17. exam_results
export const examResults = pgTable("exam_results", {
  id: serial("id").primaryKey(),
  examId: integer("exam_id")
    .references(() => exams.id, { onDelete: "cascade" })
    .notNull(),
  sessionId: integer("session_id")
    .references(() => examSessions.id, { onDelete: "cascade" })
    .notNull()
    .unique(),
  studentId: integer("student_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  rawScore: real("raw_score").notNull().default(0),
  maxScore: real("max_score").notNull().default(100),
  finalScore: real("final_score").notNull().default(0),
  isPassed: boolean("is_passed").notNull().default(false),
  correctCount: integer("correct_count").notNull().default(0),
  incorrectCount: integer("incorrect_count").notNull().default(0),
  pendingManualCount: integer("pending_manual_count").notNull().default(0),
  remedialStatus: text("remedial_status").notNull().default("NONE"), // NONE | RECOMMENDED | COMPLETED
  publishedAt: timestamp("published_at"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// 18. settings
export const settings = pgTable("settings", {
  id: serial("id").primaryKey(),
  schoolId: integer("school_id").references(() => schools.id, { onDelete: "cascade" }),
  key: text("key").notNull().unique(),
  value: text("value").notNull().default(""),
  category: text("category").notNull().default("GENERAL"),
  updatedBy: integer("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// 19. audit_logs (for score overrides and answer key updates)
export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  actorId: integer("actor_id").references(() => users.id, { onDelete: "set null" }),
  actorName: text("actor_name").notNull().default("System"),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: integer("entity_id"),
  oldValue: jsonb("old_value"),
  newValue: jsonb("new_value"),
  reason: text("reason").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
