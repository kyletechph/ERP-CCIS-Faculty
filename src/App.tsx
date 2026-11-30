import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth/AuthProvider";
import LoginPage from "./auth/LoginPage";
import ChangePassword from "./auth/ChangePassword";
import { homeFor, ProtectedRoute } from "./auth/ProtectedRoute";
import AppShell from "./shared/components/AppShell";
import AccountSettings from "./shared/components/AccountSettings";
import { Spinner } from "./shared/components/ui";
import ForgotPassword from "./public/ForgotPassword";
import NotFound from "./public/NotFound";
import Dashboard from "./faculty/Dashboard";
import MySchedule from "./faculty/MySchedule";
import AssignedClasses from "./faculty/AssignedClasses";
import Gradebook from "./faculty/Gradebook";
import AcademicCalendar from "./faculty/AcademicCalendar";
import RequestCenter from "./faculty/RequestCenter";
import Overview from "./secretary/Overview";
import FacultyDirectory from "./secretary/FacultyDirectory";
import TeachingLoads from "./secretary/TeachingLoads";
import GradeMonitoring from "./secretary/GradeMonitoring";
import AbsenceNotices from "./secretary/AbsenceNotices";
import RoleApprovals from "./secretary/RoleApprovals";

function RootRedirect() {
  const { profile, session, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!session || !profile) return <Navigate to="/login" replace />;
  return <Navigate to={homeFor(profile.role)} replace />;
}

// There is intentionally NO sign-up route. Accounts are issued by the secretary.
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/change-password" element={<ChangePassword />} />

      <Route element={<ProtectedRoute role="faculty" />}>
        <Route path="/faculty" element={<AppShell />}>
          <Route index element={<Dashboard />} />
          <Route path="schedule" element={<MySchedule />} />
          <Route path="classes" element={<AssignedClasses />} />
          <Route path="gradebook" element={<Gradebook />} />
          <Route path="calendar" element={<AcademicCalendar />} />
          <Route path="requests" element={<RequestCenter />} />
          <Route path="settings" element={<AccountSettings crumb="Faculty Portal" />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute role="secretary" />}>
        <Route path="/secretary" element={<AppShell />}>
          <Route index element={<Overview />} />
          <Route path="directory" element={<FacultyDirectory />} />
          <Route path="loads" element={<TeachingLoads />} />
          <Route path="grades" element={<GradeMonitoring />} />
          <Route path="notices" element={<AbsenceNotices />} />
          <Route path="accounts" element={<RoleApprovals />} />
          <Route path="settings" element={<AccountSettings crumb="Administration" />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
