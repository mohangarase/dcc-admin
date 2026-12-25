import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { StudentsPage } from './pages/StudentsPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { QuizzesPage } from './pages/QuizzesPage';
import { QuizQuestionsPage } from './pages/QuizQuestionsPage';
import { ResultsPage } from './pages/ResultsPage';
import { StudyMaterialsPage } from './pages/StudyMaterialsPage';
import { AnnouncementsPage } from './pages/AnnouncementsPage';
import { TypingPage } from './pages/TypingPage';
import { LiveClassroomPage } from './pages/LiveClassroomPage';
import { VideosPage } from './pages/VideosPage';
import { SupportSettingsPage } from './pages/SupportSettingsPage';
import { CoursesPage } from './pages/CoursesPage';
import { BatchesPage } from './pages/BatchesPage';
import { AdmissionsPage } from './pages/AdmissionsPage';

function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route index element={<DashboardPage />} />
              <Route path="students" element={<StudentsPage />} />
              <Route path="courses" element={<CoursesPage />} />
              <Route path="batches" element={<BatchesPage />} />
              <Route path="admissions" element={<AdmissionsPage />} />
              <Route path="categories" element={<CategoriesPage />} />
              <Route path="quizzes" element={<QuizzesPage />} />
              <Route path="quizzes/:quizId/questions" element={<QuizQuestionsPage />} />
              <Route path="typing" element={<TypingPage />} />
              <Route path="live-classroom" element={<LiveClassroomPage />} />
              <Route path="results" element={<ResultsPage />} />
              <Route path="materials" element={<StudyMaterialsPage />} />
              <Route path="videos" element={<VideosPage />} />
              <Route path="announcements" element={<AnnouncementsPage />} />
              <Route path="contact-settings" element={<SupportSettingsPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
