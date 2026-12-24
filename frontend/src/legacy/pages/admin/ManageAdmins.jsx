import { useCallback, useEffect, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import Button from "../../components/common/Button";
import Modal from "../../components/common/Modal";
import Input from "../../components/common/Input";
import Pagination from "../../components/common/Pagination";
import adminService from "../../services/adminService";
import { useAuth } from "../../hooks/useAuth";

const PAGE_SIZE = 10;

const displayDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-PK", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

const displayDateTime = (value) => {
  if (!value) return "Never";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-PK", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
};

const isUserActive = (status) => status !== "suspended";

const invitationStatus = (invitation) => {
  if (invitation.usedAt) return "Accepted";
  if (new Date(invitation.expiresAt) < new Date()) return "Expired";
  return "Pending";
};

export default function ManageAdmins() {
  const { user: currentUser } = useAuth();
  const [admins, setAdmins] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [invitationsLoading, setInvitationsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [toggleTarget, setToggleTarget] = useState(null);
  const [inviteAction, setInviteAction] = useState(null); // { type: 'resend'|'cancel', invitation }
  const [inviteActionLoading, setInviteActionLoading] = useState(false);
  const [activityLogs, setActivityLogs] = useState([]);
  const [activityLoading, setActivityLoading] = useState(true);
  const [activityPage, setActivityPage] = useState(1);
  const [activityTotalPages, setActivityTotalPages] = useState(1);
  const [activityFilter, setActivityFilter] = useState("all");

  const loadAdmins = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await adminService.getUsers({
        page,
        limit: PAGE_SIZE,
        role: "admin",
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load admins.");
      }
      setAdmins(Array.isArray(response.users) ? response.users : []);
      setTotalPages(Math.max(1, response.pagination?.totalPages || 1));
    } catch (loadError) {
      setError(
        loadError?.data?.message || loadError?.message || "Unable to load admins."
      );
    } finally {
      setLoading(false);
    }
  }, [page]);

  const loadInvitations = useCallback(async () => {
    setInvitationsLoading(true);
    try {
      const response = await adminService.getAdminInvitations();
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load invitations.");
      }
      setInvitations(Array.isArray(response.invitations) ? response.invitations : []);
    } catch {
      // invitations are supplementary; admins table still works
    } finally {
      setInvitationsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdmins();
  }, [loadAdmins]);

  const loadActivity = useCallback(async () => {
    setActivityLoading(true);
    try {
      const response = await adminService.getAdminActivityLogs({
        page: activityPage,
        limit: 10,
        action: activityFilter === "all" ? undefined : activityFilter,
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load activity.");
      }
      setActivityLogs(Array.isArray(response.logs) ? response.logs : []);
      setActivityTotalPages(Math.max(1, response.pagination?.totalPages || 1));
    } catch {
      setActivityLogs([]);
    } finally {
      setActivityLoading(false);
    }
  }, [activityPage, activityFilter]);

  useEffect(() => {
    loadInvitations();
  }, [loadInvitations]);

  useEffect(() => {
    loadActivity();
  }, [loadActivity]);

  const handleInvite = async (event) => {
    event.preventDefault();
    const email = inviteEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setInviteError("Enter a valid email address.");
      return;
    }
    setSaving(true);
    setInviteError("");
    setError("");
    setSuccess("");
    try {
      const response = await adminService.createAdminInvitation(email);
      if (!response?.success) {
        throw new Error(response?.message || "Unable to send invitation.");
      }
      setSuccess(response.message || "Invitation sent.");
      setInviteOpen(false);
      setInviteEmail("");
      await loadInvitations();
      await loadActivity();
    } catch (inviteErr) {
      setInviteError(
        inviteErr?.data?.message || inviteErr?.message || "Unable to send invitation."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleInviteAction = async () => {
    if (!inviteAction || inviteActionLoading) return;
    const { type, invitation } = inviteAction;
    setInviteActionLoading(true);
    setError("");
    setSuccess("");
    try {
      const response =
        type === "resend"
          ? await adminService.resendAdminInvitation(invitation._id)
          : await adminService.cancelAdminInvitation(invitation._id);
      if (!response?.success) {
        throw new Error(response?.message || "Unable to update invitation.");
      }
      setSuccess(response.message || "Invitation updated.");
      setInviteAction(null);
      await loadInvitations();
      await loadActivity();
    } catch (actionError) {
      setError(
        actionError?.data?.message ||
          actionError?.message ||
          "Unable to update invitation."
      );
    } finally {
      setInviteActionLoading(false);
    }
  };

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
        throw new Error(response?.message || "Unable to update admin status.");
      }
      setAdmins((previous) =>
        previous.map((admin) =>
          admin._id === toggleTarget._id
            ? { ...admin, accountStatus: response.user?.accountStatus || nextStatus }
            : admin
        )
      );
      setSuccess(response.message || "Admin status updated.");
      setToggleTarget(null);
      await loadActivity();
    } catch (actionError) {
      setError(
        actionError?.data?.message ||
          actionError?.message ||
          "Unable to update admin status."
      );
    } finally {
      setSaving(false);
    }
  };

  const adminColumns = [
    {
      key: "name",
      label: "Admin",
      render: (row) => (
        <div>
          <div className="tn-admin-cell-title">
            {row.name || "—"}
            {row._id === currentUser?._id && (
              <span className="tn-admin-cell-sub"> (you)</span>
            )}
          </div>
          <div className="tn-admin-cell-sub">{row.email || "—"}</div>
        </div>
      ),
    },
    {
      key: "accountStatus",
      label: "Account Status",
      render: (row) => (
        <StatusBadge status={isUserActive(row.accountStatus) ? "Active" : "Suspended"} />
      ),
    },
    {
      key: "invitation",
      label: "Invitation",
      render: () => <StatusBadge status="Accepted" />,
    },
    {
      key: "lastLoginAt",
      label: "Last Login",
      render: (row) => displayDateTime(row.lastLoginAt),
    },
    {
      key: "createdAt",
      label: "Joined",
      render: (row) => displayDate(row.createdAt),
    },
    {
      key: "actions",
      label: "Action",
      align: "right",
      render: (row) =>
        row._id === currentUser?._id ? (
          "—"
        ) : (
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

  const activityColumns = [
    {
      key: "actionLabel",
      label: "Action",
      render: (row) => (
        <span className="tn-admin-role-pill">{row.actionLabel || row.action}</span>
      ),
    },
    {
      key: "actor",
      label: "By",
      render: (row) => row.actor?.name || row.actor?.email || "System",
    },
    {
      key: "target",
      label: "Target",
      render: (row) =>
        row.targetUser?.name || row.targetUser?.email || row.targetEmail || "—",
    },
    {
      key: "ipAddress",
      label: "IP",
      render: (row) => row.ipAddress || "—",
    },
    {
      key: "details",
      label: "Details",
      render: (row) => (
        <span className="tn-admin-cell-sub">{row.details || "—"}</span>
      ),
    },
    {
      key: "createdAt",
      label: "When",
      render: (row) => displayDateTime(row.createdAt),
    },
  ];

  const invitationColumns = [
    {
      key: "email",
      label: "Email",
      render: (row) => (
        <div className="tn-admin-cell-title">{row.email || "—"}</div>
      ),
    },
    {
      key: "invitedBy",
      label: "Invited By",
      render: (row) => row.invitedBy?.name || row.invitedBy?.email || "—",
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={invitationStatus(row)} />,
    },
    {
      key: "expiresAt",
      label: "Expires",
      render: (row) => displayDateTime(row.expiresAt),
    },
    {
      key: "createdAt",
      label: "Sent",
      render: (row) => displayDateTime(row.createdAt),
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) =>
        row.usedAt ? (
          "—"
        ) : (
          <div className="tn-admin-row-actions">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setInviteAction({ type: "resend", invitation: row })}
            >
              Resend
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => setInviteAction({ type: "cancel", invitation: row })}
            >
              Cancel
            </Button>
          </div>
        ),
    },
  ];

  return (
    <div className="tn-admin-page">
      <DashboardHeader
        breadcrumb="Admin Control Panel"
        title="Manage Admins"
        subtitle="Invite new administrators and review pending invitations."
        actions={
          <Button variant="primary" size="sm" onClick={() => setInviteOpen(true)}>
            Invite Admin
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

      <h3 className="tn-admin-section-title">Administrators</h3>
      <DataTable
        columns={adminColumns}
        data={admins}
        loading={loading}
        emptyTitle="No Admins Found"
        emptyDescription="Invite your first administrator to get started."
      />
      <Pagination
        currentPage={page}
        totalPages={totalPages}
        onPageChange={setPage}
      />

      <h3 className="tn-admin-section-title">Invitations</h3>
      <DataTable
        columns={invitationColumns}
        data={invitations}
        loading={invitationsLoading}
        emptyTitle="No Invitations"
        emptyDescription="Pending and past admin invitations will appear here."
      />

      <h3 className="tn-admin-section-title">Activity History</h3>
      <div className="tn-admin-filter-bar" style={{ marginBottom: "0.75rem" }}>
        {[
          { value: "all", label: "All Activity" },
          { value: "user_login", label: "Logins" },
          { value: "user_logout", label: "Logouts" },
          { value: "login_failed", label: "Failed Logins" },
        ].map((filter) => (
          <button
            key={filter.value}
            type="button"
            className={`tn-admin-filter-btn ${
              activityFilter === filter.value ? "is-active" : ""
            }`}
            onClick={() => {
              setActivityPage(1);
              setActivityFilter(filter.value);
            }}
          >
            {filter.label}
          </button>
        ))}
      </div>
      <DataTable
        columns={activityColumns}
        data={activityLogs}
        loading={activityLoading}
        emptyTitle="No Activity Yet"
        emptyDescription="Admin invitations and account changes will appear here."
      />
      <Pagination
        currentPage={activityPage}
        totalPages={activityTotalPages}
        onPageChange={setActivityPage}
      />

      <Modal
        isOpen={inviteOpen}
        onClose={() => {
          if (!saving) {
            setInviteOpen(false);
            setInviteError("");
            setInviteEmail("");
          }
        }}
        title="Invite Admin"
        subtitle="The invitee will receive an email with a secure activation link."
        closeOnBackdrop={!saving}
      >
        <form className="tn-form" onSubmit={handleInvite} noValidate>
          {inviteError && (
            <div className="tn-form-alert tn-form-alert--error" role="alert">
              {inviteError}
            </div>
          )}
          <Input
            label="Email Address"
            type="email"
            name="email"
            value={inviteEmail}
            onChange={(event) => setInviteEmail(event.target.value)}
            placeholder="admin@example.com"
            required
            disabled={saving}
          />
          <div className="tn-form-actions">
            <Button
              type="button"
              variant="outline"
              onClick={() => setInviteOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              Send Invitation
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(inviteAction)}
        onClose={() => {
          if (!inviteActionLoading) setInviteAction(null);
        }}
        onConfirm={handleInviteAction}
        loading={inviteActionLoading}
        title={
          inviteAction?.type === "resend"
            ? "Resend Invitation"
            : "Cancel Invitation"
        }
        message={
          inviteAction?.type === "resend"
            ? `Resend the admin invitation to "${inviteAction?.invitation?.email}"? A new activation link will be generated.`
            : `Cancel the pending invitation for "${inviteAction?.invitation?.email}"? The activation link will stop working.`
        }
        confirmText={inviteAction?.type === "resend" ? "Resend" : "Cancel Invitation"}
        variant={inviteAction?.type === "cancel" ? "danger" : "primary"}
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
            ? "Suspend Admin"
            : "Activate Admin"
        }
        message={`Change account status for "${toggleTarget?.name || "this admin"}" to ${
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
