import { useCallback, useEffect, useRef, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import Button from "../../components/common/Button";
import Pagination from "../../components/common/Pagination";
import adminService from "../../services/adminService";

const PAGE_SIZE = 10;

const displayDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
};

const isUserActive = (status) => status !== "suspended";
const displayStatus = (status) => (isUserActive(status) ? "Active" : "Suspended");

export default function ManageUsers() {
  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [toggleTarget, setToggleTarget] = useState(null);
  const requestId = useRef(0);

  const loadUsers = useCallback(async () => {
    const activeRequest = ++requestId.current;
    setLoading(true);
    setError("");

    try {
      const response = await adminService.getUsers({
        page,
        limit: PAGE_SIZE,
        role: roleFilter === "all" ? undefined : roleFilter,
        search: searchQuery,
      });

      if (!response?.success) {
        throw new Error(response?.message || "Unable to load users.");
      }

      if (activeRequest === requestId.current) {
        setUsers(Array.isArray(response.users) ? response.users : []);
        setTotalPages(Math.max(1, response.pagination?.totalPages || 1));
      }
    } catch (loadError) {
      if (activeRequest === requestId.current) {
        setError(
          loadError?.data?.message || loadError?.message || "Unable to load users."
        );
      }
    } finally {
      if (activeRequest === requestId.current) {
        setLoading(false);
      }
    }
  }, [page, roleFilter, searchQuery]);

  useEffect(() => {
    loadUsers();
    return () => {
      requestId.current += 1;
    };
  }, [loadUsers]);

  const handleConfirmStatusToggle = async () => {
    if (!toggleTarget || saving) return;

    const nextStatus = isUserActive(toggleTarget.accountStatus)
      ? "suspended"
      : "active";
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await adminService.updateUserStatus(
        toggleTarget._id,
        nextStatus
      );
      if (!response?.success) {
        throw new Error(response?.message || "Unable to update user status.");
      }

      setUsers((previous) =>
        previous.map((user) =>
          user._id === toggleTarget._id
            ? { ...user, accountStatus: response.user?.accountStatus || nextStatus }
            : user
        )
      );
      setSuccess(response.message || "User status updated.");
      setToggleTarget(null);
    } catch (actionError) {
      setError(
        actionError?.data?.message ||
          actionError?.message ||
          "Unable to update user status."
      );
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: "name",
      label: "User",
      render: (row) => (
        <div>
          <div className="tn-admin-cell-title">{row.name || "—"}</div>
          <div className="tn-admin-cell-sub">{row.email || "—"}</div>
        </div>
      ),
    },
    {
      key: "role",
      label: "Role",
      render: (row) => (
        <span className="tn-admin-role-pill">{row.role || "—"}</span>
      ),
    },
    { key: "phone", label: "Phone" },
    { key: "city", label: "City" },
    {
      key: "createdAt",
      label: "Registered",
      render: (row) => displayDate(row.createdAt),
    },
    {
      key: "accountStatus",
      label: "Status",
      render: (row) => <StatusBadge status={displayStatus(row.accountStatus)} />,
    },
    {
      key: "actions",
      label: "Action",
      align: "right",
      render: (row) => (
        <Button
          variant={isUserActive(row.accountStatus) ? "danger" : "outline"}
          size="sm"
          onClick={() => setToggleTarget(row)}
        >
          {isUserActive(row.accountStatus) ? "Suspend" : "Activate"}
        </Button>
      ),
    },
  ];

  return (
    <div className="tn-admin-page">
      <DashboardHeader
        breadcrumb="Admin Control Panel"
        title="Manage Users"
        subtitle="Filter accounts by role, search users, and update account status."
        actions={
          <Button variant="outline" size="sm" onClick={loadUsers}>
            Refresh
          </Button>
        }
      />

      {error && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {error}
        </div>
      )}
      {success && (
        <div className="tn-form-alert tn-form-alert--success" role="status">
          {success}
        </div>
      )}

      <div className="tn-admin-toolbar">
        <div className="tn-admin-filter-bar">
          {["all", "buyer", "seller", "admin", "agent"].map((role) => (
            <button
              key={role}
              type="button"
              className={`tn-admin-filter-btn ${
                roleFilter === role ? "is-active" : ""
              }`}
              onClick={() => {
                setPage(1);
                setRoleFilter(role);
              }}
            >
              {role === "all"
                ? "All Roles"
                : role.charAt(0).toUpperCase() + role.slice(1)}
            </button>
          ))}
        </div>

        <input
          type="search"
          className="tn-admin-search-input"
          placeholder="Search by name, email, phone or city..."
          value={searchQuery}
          onChange={(event) => {
            setPage(1);
            setSearchQuery(event.target.value);
          }}
          aria-label="Search users"
        />
      </div>

      <DataTable
        columns={columns}
        data={users}
        loading={loading}
        emptyTitle="No Matching Users"
        emptyDescription="Try clearing your search filter or switching role tabs."
      />

      <Pagination
        currentPage={page}
        totalPages={totalPages}
        onPageChange={setPage}
      />

      <ConfirmDialog
        isOpen={Boolean(toggleTarget)}
        onClose={() => {
          if (!saving) setToggleTarget(null);
        }}
        onConfirm={handleConfirmStatusToggle}
        loading={saving}
        title={
          isUserActive(toggleTarget?.accountStatus)
            ? "Suspend User"
            : "Activate User"
        }
        message={`Change account status for "${toggleTarget?.name || "this user"}" to ${
          isUserActive(toggleTarget?.accountStatus) ? "Suspended" : "Active"
        }?`}
        confirmText={
          isUserActive(toggleTarget?.accountStatus) ? "Suspend" : "Activate"
        }
        variant={isUserActive(toggleTarget?.accountStatus) ? "danger" : "primary"}
      />
    </div>
  );
}
