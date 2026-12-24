import { Navigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export default function ProtectedRoute({
  children,
  roles = [],
  loginPath = "/login",
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="page-shell">Loading account...</div>;
  }

  if (!user) {
    return <Navigate to={loginPath} replace />;
  }

  if (roles.length && !roles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return children;
}
