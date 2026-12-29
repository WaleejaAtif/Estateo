import { Navigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import Loader from "../components/common/Loader";
export default function RoleBasedRoute({ children, allowedRoles = [] }) { const { user, loading } = useAuth(); if (loading) return <Loader label="Loading..." />; return user && allowedRoles.includes(user.role) ? children : <Navigate to="/" replace />; }
