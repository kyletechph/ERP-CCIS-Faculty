import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./AuthProvider";
import { Spinner } from "../shared/components/ui";
import type { Role } from "../shared/types";

export const homeFor = (role: Role) => (role === "secretary" ? "/secretary" : "/faculty");

export function ProtectedRoute({ role }: { role: Role }) {
  const { session, profile, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Spinner />;
  if (!session) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (!profile) return <Navigate to="/login" replace />;
  if (profile.must_change_password) return <Navigate to="/change-password" replace />;
  if (profile.role !== role) return <Navigate to={homeFor(profile.role)} replace />;
  return <Outlet />;
}
