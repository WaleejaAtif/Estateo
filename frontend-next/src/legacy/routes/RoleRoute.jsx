import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Loader from "../components/common/Loader";

export default function RoleRoute({
  allowedRoles = [],
  redirectTo = "/login",
  unauthorizedTo = "/unauthorized",
  children,
}) {
  const { user, role, isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <Loader label="Verifying access..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to={redirectTo} state={{ from: location }} replace />;
  }

  const currentRole = String(role || user?.role || "").toLowerCase();
  const normalizedAllowed = allowedRoles.map((r) => String(r).toLowerCase());

  if (normalizedAllowed.length > 0 && !normalizedAllowed.includes(currentRole)) {
    return <Navigate to={unauthorizedTo} state={{ from: location }} replace />;
  }

  return children ? children : <Outlet />;
}