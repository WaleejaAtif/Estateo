import { useAuth } from "../../hooks/useAuth";
import Loader from "../../components/common/Loader";
import ManageUsers from "./ManageUsers";
import SuperAdminUsers from "./SuperAdminUsers";

export default function AdminUsers() {
  const { user, loading } = useAuth();

  if (loading) {
    return <Loader text="Loading users..." />;
  }

  return user?.role === "super_admin" ? <SuperAdminUsers /> : <ManageUsers />;
}
