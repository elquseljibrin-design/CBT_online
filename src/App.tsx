// src/App.tsx
import { useEffect, useState } from "react";
import { auth } from "./lib/firebase.ts";
import { setAuthToken, setSessionNonce } from "./lib/api.ts";
import { AppPage, UserProfile } from "./types.ts";
import { Layout } from "./components/Layout.tsx";
import { LoginPage } from "./pages/LoginPage.tsx";
import { DashboardPage } from "./pages/DashboardPage.tsx";
import { ClassesPage, SchoolsPage, SubjectsPage, UsersPage } from "./pages/MasterDataPages.tsx";
import { BlueprintsPage } from "./pages/BlueprintsPage.tsx";
import { AiGeneratorPage } from "./pages/AiGeneratorPage.tsx";
import { ImportQuestionsPage } from "./pages/ImportQuestionsPage.tsx";
import { QuestionBankPage } from "./pages/QuestionBankPage.tsx";
import { ExamBuilderPage } from "./pages/ExamBuilderPage.tsx";
import { StudentCbtPage } from "./pages/StudentCbtPage.tsx";
import { ProctorDashboardPage } from "./pages/ProctorDashboardPage.tsx";
import { ResultsAnalysisPage } from "./pages/ResultsAnalysisPage.tsx";
import { SettingsPage } from "./pages/SettingsPage.tsx";

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activePage, setActivePage] = useState<AppPage>("dashboard");
  const [selectedExamId, setSelectedExamId] = useState<number | null>(null);
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add("dark");
    else root.classList.remove("dark");
  }, [darkMode]);

  const handleLoginSuccess = (loggedInUser: UserProfile) => {
    setUser(loggedInUser);
    setActivePage(loggedInUser.role === "SISWA" ? "student-cbt" : "dashboard");
  };

  const handleLogout = async () => {
    try {
      await auth.signOut();
    } catch {
      // ignore if local account
    }
    setAuthToken(null);
    setSessionNonce(null);
    setUser(null);
  };

  const navigate = (page: AppPage, examId?: number) => {
    if (examId !== undefined) setSelectedExamId(examId);
    setActivePage(page);
  };

  if (!user) {
    return (
      <LoginPage
        onSuccess={handleLoginSuccess}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
      />
    );
  }

  return (
    <Layout
      user={user}
      activePage={activePage}
      onNavigate={(page) => navigate(page)}
      onLogout={handleLogout}
      darkMode={darkMode}
      onToggleDarkMode={() => setDarkMode((d) => !d)}
    >
      {activePage === "dashboard" && <DashboardPage user={user} onNavigate={navigate} />}
      {activePage === "schools" && <SchoolsPage user={user} />}
      {activePage === "users" && <UsersPage />}
      {activePage === "classes" && <ClassesPage />}
      {activePage === "subjects" && <SubjectsPage />}
      {activePage === "blueprints" && <BlueprintsPage />}
      {activePage === "ai-generator" && <AiGeneratorPage />}
      {activePage === "import-questions" && <ImportQuestionsPage />}
      {activePage === "question-bank" && <QuestionBankPage />}
      {activePage === "exam-builder" && <ExamBuilderPage onNavigate={navigate} />}
      {activePage === "student-cbt" && <StudentCbtPage user={user} />}
      {activePage === "proctor" && <ProctorDashboardPage initialExamId={selectedExamId} />}
      {activePage === "results" && <ResultsAnalysisPage initialExamId={selectedExamId} />}
      {activePage === "settings" && <SettingsPage />}
    </Layout>
  );
}
