import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth/AuthProvider";
import { homeFor, ProtectedRoute } from "./auth/ProtectedRoute";
import AppShell from "./shared/components/AppShell";
import { Spinner } from "./shared/components/ui";

const LoginPage = lazy(() => import("./auth/LoginPage"));
const ChangePassword = lazy(() => import("./auth/ChangePassword"));
const ForgotPassword = lazy(() => import("./public/ForgotPassword"));
const NotFound = lazy(() => import("./public/NotFound"));
const AccountSettings = lazy(() => import("./shared/components/AccountSettings"));

const Dashboard = lazy(() => import("./faculty/Dashboard"));
const MySchedule = lazy(() => import("./faculty/MySchedule"));
const AssignedClasses = lazy(() => import("./faculty/AssignedClasses"));
const Gradebook = lazy(() => import("./faculty/Gradebook"));
const AcademicCalendar = lazy(() => import("./faculty/AcademicCalendar"));
const RequestCenter = lazy(() => import("./faculty/RequestCenter"));

const Overview = lazy(() => import("./secretary/Overview"));
const FacultyDirectory = lazy(() => import("./secretary/FacultyDirectory"));
const TeachingLoads = lazy(() => import("./secretary/TeachingLoads"));
const GradeMonitoring = lazy(() => import("./secretary/GradeMonitoring"));
const AbsenceNotices = lazy(() => import("./secretary/AbsenceNotices"));
const CalendarManager = lazy(() => import("./secretary/CalendarManager"));
const RoleApprovals = lazy(() => import("./secretary/RoleApprovals"));

function RootRedirect() {
  const { profile, session, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!session || !profile) return <Navigate to="/login" replace />;
  return <Navigate to={homeFor(profile.role)} replace />;
}

// There is intentionally NO sign-up route. Accounts are issued by the secretary.
export default function App() {
  return (
    <Suspense fallback={<Spinner />}>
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
            <Route path="calendar" element={<CalendarManager />} />
            <Route path="accounts" element={<RoleApprovals />} />
            <Route path="settings" element={<AccountSettings crumb="Administration" />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
