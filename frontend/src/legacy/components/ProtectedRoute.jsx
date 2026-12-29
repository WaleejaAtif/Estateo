import { Navigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import Loader from "./common/Loader";

export default function ProtectedRoute({
  children,
  roles = [],
  loginPath = "/login",
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return <Loader label="Loading account..." />;
  }

  if (!user) {
    return <Navigate to={loginPath} replace />;
  }

  if (roles.length && !roles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return children;
}
