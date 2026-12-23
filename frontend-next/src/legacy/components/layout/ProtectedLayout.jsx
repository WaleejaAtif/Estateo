import { Navigate, Outlet, useLocation } from "react-router-dom";

export default function ProtectedLayout({ allowedRoles = [] }) {
  const location = useLocation();

  // Replace with useAuth() once AuthContext is wired up
  const token = localStorage.getItem("tn_token");
  let user = null;
  try {
    user = JSON.parse(localStorage.getItem("tn_user") || "null");
  } catch {
    user = null;
  }

  if (!token) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (
    allowedRoles.length > 0 &&
    user?.role &&
    !allowedRoles.includes(user.role.toLowerCase())
  ) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <Outlet />;
}