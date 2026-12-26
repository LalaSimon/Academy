import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { Role } from '@academy/shared';
import { AuthInitializer } from '@/components/AuthInitializer';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { VerifyEmailPage } from '@/pages/auth/VerifyEmailPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { ParentSetupPage } from '@/pages/parent/ParentSetupPage';
import { TodayPage } from '@/pages/admin/TodayPage';
import { TeachersPage } from '@/pages/admin/TeachersPage';
import { StudentsPage } from '@/pages/admin/StudentsPage';
import { GroupsPage } from '@/pages/admin/GroupsPage';
import { GroupDetailPage } from '@/pages/admin/GroupDetailPage';
import { ClassesPage } from '@/pages/admin/ClassesPage';
import { ParentProfilePage } from '@/pages/admin/ParentProfilePage';
import { StudentProfilePage } from '@/pages/admin/StudentProfilePage';
import { TeacherProfilePage } from '@/pages/admin/TeacherProfilePage';
import MaterialsPage from '@/pages/admin/MaterialsPage';
import { PaymentsPage } from '@/pages/admin/PaymentsPage';
import { AdminLayout } from '@/layouts/AdminLayout';
import { StudentLayout } from '@/layouts/StudentLayout';
import { ParentLayout } from '@/layouts/ParentLayout';
import { TeacherLayout } from '@/layouts/TeacherLayout';
import { TeacherDashboardPage } from '@/pages/teacher/TeacherDashboardPage';
import { TeacherClassesPage } from '@/pages/teacher/TeacherClassesPage';
import { TeacherStatsPage } from '@/pages/teacher/TeacherStatsPage';
import { TeacherGroupsPage } from '@/pages/teacher/TeacherGroupsPage';
import { TeacherGroupDetailPage } from '@/pages/teacher/TeacherGroupDetailPage';
import ParentDashboardPage from '@/pages/parent/ParentDashboardPage';
import { ParentChildPage, ParentChildRedirect } from '@/pages/parent/ParentChildPage';
import { PrivateRoute } from '@/router/PrivateRoute';
import StudentDashboardPage from '@/pages/student/StudentDashboardPage';
import StudentClassesPage from '@/pages/student/StudentClassesPage';
import StudentMaterialsPage from '@/pages/student/StudentMaterialsPage';
import StudentPaymentsPage from '@/pages/student/StudentPaymentsPage';
import LandingPage from '@/pages/LandingPage';
import PrivacyPage from '@/pages/legal/PrivacyPage';
import TermsPage from '@/pages/legal/TermsPage';

function App() {
  return (
    <BrowserRouter>
      <Toaster position="top-right" richColors />
      <AuthInitializer>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/regulamin" element={<TermsPage />} />
          <Route path="/polityka-prywatnosci" element={<PrivacyPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/parent/setup" element={<ParentSetupPage />} />

          <Route element={<PrivateRoute allowedRoles={[Role.ADMIN]} />}>
            <Route element={<AdminLayout />}>
              <Route path="/admin" element={<TodayPage />} />
              <Route path="/admin/teachers" element={<TeachersPage />} />
              <Route path="/admin/students" element={<StudentsPage />} />
              <Route path="/admin/groups" element={<GroupsPage />} />
              <Route path="/admin/groups/:id" element={<GroupDetailPage />} />
              <Route path="/admin/classes" element={<ClassesPage />} />
              <Route path="/admin/teachers/:teacherId" element={<TeacherProfilePage />} />
              <Route path="/admin/students/parents/:parentId" element={<ParentProfilePage />} />
              <Route path="/admin/students/:studentId" element={<StudentProfilePage />} />
              <Route path="/admin/attendance" element={<Navigate to="/admin/classes?widok=obecnosc" replace />} />
              <Route path="/admin/materials" element={<MaterialsPage />} />
              <Route path="/admin/payments" element={<PaymentsPage />} />
            </Route>
          </Route>

          <Route element={<PrivateRoute allowedRoles={[Role.ADMIN, Role.TEACHER]} />}>
            <Route element={<TeacherLayout />}>
              <Route path="/teacher" element={<Navigate to="/teacher/dashboard" replace />} />
              <Route path="/teacher/dashboard" element={<TeacherDashboardPage />} />
              <Route path="/teacher/classes" element={<TeacherClassesPage />} />
              <Route path="/teacher/groups" element={<TeacherGroupsPage />} />
              <Route path="/teacher/groups/:groupId" element={<TeacherGroupDetailPage />} />
              <Route path="/teacher/stats" element={<TeacherStatsPage />} />
            </Route>
          </Route>

          <Route element={<PrivateRoute allowedRoles={[Role.STUDENT]} />}>
            <Route element={<StudentLayout />}>
              <Route path="/student" element={<Navigate to="/student/dashboard" replace />} />
              <Route path="/student/dashboard" element={<StudentDashboardPage />} />
              <Route path="/student/classes" element={<StudentClassesPage />} />
              <Route path="/student/attendance" element={<Navigate to="/student/classes?widok=obecnosc" replace />} />
              <Route path="/student/groups" element={<Navigate to="/student/dashboard" replace />} />
              <Route path="/student/materials" element={<StudentMaterialsPage />} />
              <Route path="/student/payments" element={<StudentPaymentsPage />} />
            </Route>
          </Route>

          <Route element={<PrivateRoute allowedRoles={[Role.PARENT]} />}>
            <Route element={<ParentLayout />}>
              <Route path="/parent" element={<Navigate to="/parent/dashboard" replace />} />
              <Route path="/parent/dashboard" element={<ParentDashboardPage />} />
              <Route path="/parent/children/:childId" element={<ParentChildPage />} />
              <Route path="/parent/children/:childId/:section" element={<ParentChildRedirect />} />
            </Route>
          </Route>

          <Route path="/unauthorized" element={<div className="p-6">Brak dostępu</div>} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </AuthInitializer>
    </BrowserRouter>
  );
}

export default App;
