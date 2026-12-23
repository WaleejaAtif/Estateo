import { Navigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
export default function RoleBasedRoute({ children, allowedRoles = [] }) { const { user, loading } = useAuth(); if (loading) return <p>Loading...</p>; return user && allowedRoles.includes(user.role) ? children : <Navigate to="/" replace />; }
