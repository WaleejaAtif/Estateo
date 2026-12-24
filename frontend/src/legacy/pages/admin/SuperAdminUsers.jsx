import { useCallback, useEffect, useRef, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import Button from "../../components/common/Button";
import Pagination from "../../components/common/Pagination";
import Modal from "../../components/common/Modal";
import Input from "../../components/common/Input";
import Select from "../../components/common/Select";
import Loader from "../../components/common/Loader";
import adminService from "../../services/adminService";
import { useAuth } from "../../hooks/useAuth";

const PAGE_SIZE = 10;
const ROLE_OPTIONS = [
  { value: "all", label: "All Roles" },
  { value: "buyer", label: "Buyers" },
  { value: "seller", label: "Sellers" },
  { value: "agent", label: "Agents" },
  { value: "admin", label: "Admins" },
  { value: "super_admin", label: "Super Admins" },
];
const MANAGEABLE_ROLES = [
  { value: "buyer", label: "Buyer" },
  { value: "seller", label: "Seller" },
  { value: "admin", label: "Admin" },
];
const AGENT_TYPE_OPTIONS = [
  { value: "sale", label: "Sale Agent" },
  { value: "rent", label: "Rental Agent" },
  { value: "both", label: "Both" },
];
const AGENT_STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "verified", label: "Verified" },
  { value: "pending_verification", label: "Pending Verification" },
  { value: "suspended", label: "Suspended" },
  { value: "rejected", label: "Rejected" },
];
const AGENT_AVAILABILITY_OPTIONS = [
  { value: "available", label: "Available" },
  { value: "busy", label: "Busy" },
  { value: "away", label: "Away" },
];
const AGENT_OPTIONAL_FIELDS = [
  "cnic",
  "agencyName",
  "commissionPercent",
  "operatingAreas",
  "officeLabel",
  "officeLocation",
  "badgeTitle",
  "desk",
  "languages",
  "specialties",
  "rating",
  "isVerified",
  "listingCount",
  "advisoryCount",
];

const displayDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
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
const displayStatus = (status) => (isUserActive(status) ? "Active" : "Suspended");
const roleLabel = (role) =>
  role === "super_admin" ? "Super Admin" : role ? role[0].toUpperCase() + role.slice(1) : "—";

const emptyForm = {
  name: "",
  email: "",
  phone: "",
  city: "",
  role: "buyer",
  password: "",
};

const emptyAgentForm = {
  name: "",
  email: "",
  phone: "",
  whatsapp: "",
  agentType: "sale",
  city: "",
  position: "Real Estate Agent",
  experience: "0",
  bio: "",
  status: "active",
  availability: "available",
};

const agentToForm = (agent) => ({
  name: agent?.name || "",
  email: agent?.email || "",
  phone: agent?.phone || "",
  whatsapp: agent?.whatsapp || "",
  agentType: agent?.agentType || "sale",
  city: agent?.city || "",
  position: agent?.position || "Real Estate Agent",
  experience: agent?.experience ?? "0",
  bio: agent?.bio || "",
  status: agent?.status || "active",
  availability: agent?.availability || "available",
});

export default function SuperAdminUsers() {
  const { user: currentUser } = useAuth();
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
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [agentModalOpen, setAgentModalOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState(null);
  const [agentForm, setAgentForm] = useState(emptyAgentForm);
  const [agentImage, setAgentImage] = useState(null);
  const [agentImageError, setAgentImageError] = useState("");
  const [agentFieldErrors, setAgentFieldErrors] = useState({});
  const [agentFormError, setAgentFormError] = useState("");
  const requestId = useRef(0);
  const isAgentMode = roleFilter === "agent";

  const loadUsers = useCallback(async () => {
    const activeRequest = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const response = isAgentMode
        ? await adminService.getAgents({
            page,
            limit: PAGE_SIZE,
            search: searchQuery,
          })
        : await adminService.getUsers({
            page,
            limit: PAGE_SIZE,
            role: roleFilter,
            search: searchQuery,
          });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load users.");
      }
      if (activeRequest !== requestId.current) return;
      setUsers(
        Array.isArray(isAgentMode ? response.agents : response.users)
          ? (isAgentMode ? response.agents : response.users)
          : []
      );
      setTotalPages(Math.max(1, response.pagination?.totalPages || 1));
    } catch (loadError) {
      if (activeRequest !== requestId.current) return;
      setError(loadError?.data?.message || loadError?.message || "Unable to load users.");
    } finally {
      if (activeRequest === requestId.current) setLoading(false);
    }
  }, [page, roleFilter, searchQuery, isAgentMode]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const openCreate = () => {
    setEditingUser(null);
    setForm(emptyForm);
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (user) => {
    setEditingUser(user);
    setForm({
      name: user.name || "",
      email: user.email || "",
      phone: user.phone || "",
      city: user.city || "",
      role: ["buyer", "seller", "admin"].includes(user.role) ? user.role : "buyer",
      password: "",
    });
    setFormError("");
    setModalOpen(true);
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
    if (formError) setFormError("");
  };

  const handleSaveUser = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    setFormError("");

    const payload = {
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim(),
      city: form.city.trim(),
      role: form.role,
    };
    if (form.password) payload.password = form.password;

    try {
      const response = editingUser
        ? await adminService.updateSuperUser(editingUser._id, payload)
        : await adminService.createSuperUser({ ...payload, password: form.password });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to save user.");
      }
      setSuccess(response.message || "User saved.");
      setModalOpen(false);
      await loadUsers();
    } catch (saveError) {
      setFormError(saveError?.data?.message || saveError?.message || "Unable to save user.");
    } finally {
      setSaving(false);
    }
  };

  const openCreateAgent = () => {
    setEditingAgent(null);
    setAgentForm(emptyAgentForm);
    setAgentImage(null);
    setAgentImageError("");
    setAgentFieldErrors({});
    setAgentFormError("");
    setAgentModalOpen(true);
  };

  const openEditAgent = (agent) => {
    setEditingAgent(agent);
    setAgentForm(agentToForm(agent));
    setAgentImage(null);
    setAgentImageError("");
    setAgentFieldErrors({});
    setAgentFormError("");
    setAgentModalOpen(true);
  };

  const handleAgentFormChange = (event) => {
    const { name, value } = event.target;
    setAgentForm((previous) => ({ ...previous, [name]: value }));
    if (agentFormError) setAgentFormError("");
  };

  const handleAgentImageChange = (event) => {
    const file = event.target.files?.[0] || null;
    setAgentImageError("");
    setAgentImage(null);
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setAgentImageError("Only JPG and PNG images are allowed.");
      event.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setAgentImageError("Profile image must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }
    setAgentImage(file);
  };

  const appendAgentField = (payload, key, value) => {
    if (value === undefined || value === null || value === "") return;
    payload.append(key, Array.isArray(value) ? value.join(", ") : String(value));
  };

  const buildAgentPayload = () => {
    const payload = new FormData();
    payload.append("name", agentForm.name.trim());
    payload.append("email", agentForm.email.trim().toLowerCase());
    payload.append("phone", agentForm.phone.trim());
    payload.append("whatsapp", agentForm.whatsapp.trim());
    payload.append("agentType", agentForm.agentType);
    payload.append("city", agentForm.city.trim());
    payload.append("position", agentForm.position.trim() || "Real Estate Agent");
    payload.append("experience", agentForm.experience.trim() || "0");
    payload.append("bio", agentForm.bio.trim());
    payload.append("status", agentForm.status);
    payload.append("availability", agentForm.availability);

    if (editingAgent) {
      AGENT_OPTIONAL_FIELDS.forEach((field) =>
        appendAgentField(payload, field, editingAgent[field])
      );
    }
    if (agentImage) payload.append("profileImage", agentImage);
    return payload;
  };

  const validateAgentForm = () => {
    const errors = {};
    if (agentForm.name.trim().length < 2) errors.name = "Name is required.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(agentForm.email.trim())) {
      errors.email = "Enter a valid email address.";
    }
    if (agentForm.phone.trim().length < 7) errors.phone = "Enter a valid phone number.";
    if (!agentForm.city.trim()) errors.city = "City is required.";
    if (!editingAgent && !agentImage) {
      setAgentImageError("Please select a profile image.");
    }
    return errors;
  };

  const handleSaveAgent = async (event) => {
    event.preventDefault();
    const errors = validateAgentForm();
    setAgentFieldErrors(errors);
    if (Object.keys(errors).length > 0 || (!editingAgent && !agentImage)) return;

    setSaving(true);
    setError("");
    setSuccess("");
    setAgentFormError("");
    try {
      const payload = buildAgentPayload();
      const response = editingAgent
        ? await adminService.updateAgent(editingAgent._id, payload)
        : await adminService.createAgent(payload);
      if (!response?.success) {
        const validationErrors = response?.data?.errors;
        if (validationErrors && typeof validationErrors === "object") {
          setAgentFieldErrors(validationErrors);
        }
        throw new Error(response?.message || "Unable to save agent.");
      }
      setSuccess(response.message || "Agent saved.");
      setAgentModalOpen(false);
      await loadUsers();
    } catch (saveError) {
      setAgentFormError(
        saveError?.data?.message || saveError?.message || "Unable to save agent."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleStatusToggle = async () => {
    if (!toggleTarget || saving) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      if (isAgentMode) {
        const nextStatus = toggleTarget.status === "active" ? "inactive" : "active";
        const response = await adminService.updateAgentStatus(toggleTarget._id, nextStatus);
        if (!response?.success) {
          throw new Error(response?.message || "Unable to update agent status.");
        }
        setUsers((previous) =>
          previous.map((agent) =>
            agent._id === toggleTarget._id
              ? { ...agent, status: response.agent?.status || nextStatus }
              : agent
          )
        );
        setSuccess(response.message || "Agent status updated.");
      } else {
        const nextStatus = isUserActive(toggleTarget.accountStatus) ? "suspended" : "active";
        const response = await adminService.updateUserStatus(toggleTarget._id, nextStatus);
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
      }
      setToggleTarget(null);
    } catch (statusError) {
      setError(statusError?.data?.message || statusError?.message || "Unable to update status.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteTarget || saving) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const response = isAgentMode
        ? await adminService.removeAgent(deleteTarget._id)
        : await adminService.deleteSuperUser(deleteTarget._id);
      if (!response?.success) {
        throw new Error(response?.message || "Unable to delete.");
      }
      setUsers((previous) => previous.filter((row) => row._id !== deleteTarget._id));
      setSuccess(response.message || (isAgentMode ? "Agent deleted." : "User deleted."));
      setDeleteTarget(null);
    } catch (deleteError) {
      setError(deleteError?.data?.message || deleteError?.message || "Unable to delete user.");
      setDeleteTarget(null);
    } finally {
      setSaving(false);
    }
  };

  const userColumns = [
    {
      key: "name",
      label: "User",
      render: (row) => (
        <div>
          <div className="tn-admin-cell-title">
            {row.name || "—"}
            {row._id === currentUser?._id && <span className="tn-admin-cell-sub"> (you)</span>}
          </div>
          <div className="tn-admin-cell-sub">{row.email || "—"}</div>
        </div>
      ),
    },
    { key: "phone", label: "Phone", render: (row) => row.phone || "—" },
    { key: "city", label: "City", render: (row) => row.city || "—" },
    { key: "role", label: "Role", render: (row) => roleLabel(row.role) },
    {
      key: "accountStatus",
      label: "Status",
      render: (row) => <StatusBadge status={displayStatus(row.accountStatus)} />,
    },
    { key: "lastLoginAt", label: "Last Login", render: (row) => displayDateTime(row.lastLoginAt) },
    { key: "createdAt", label: "Joined", render: (row) => displayDate(row.createdAt) },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => {
        const manageable = ["buyer", "seller", "admin"].includes(row.role);
        return (
          <div className="tn-admin-row-actions">
            {row.role === "agent" && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSearchQuery(row.email || "");
                  setRoleFilter("agent");
                  setPage(1);
                }}
              >
                Manage Agent
              </Button>
            )}
            {manageable && (
              <>
                <Button variant="secondary" size="sm" onClick={() => openEdit(row)}>
                  Edit
                </Button>
                {row._id !== currentUser?._id && (
                  <Button variant="danger" size="sm" onClick={() => setDeleteTarget(row)}>
                    Delete
                  </Button>
                )}
              </>
            )}
            {row._id !== currentUser?._id && (
              <Button
                variant={isUserActive(row.accountStatus) ? "danger" : "outline"}
                size="sm"
                onClick={() => setToggleTarget(row)}
              >
                {isUserActive(row.accountStatus) ? "Suspend" : "Activate"}
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  const agentColumns = [
    {
      key: "name",
      label: "Agent",
      render: (row) => (
        <div>
          <div className="tn-admin-cell-title">{row.name || "—"}</div>
          <div className="tn-admin-cell-sub">{row.email || "—"}</div>
        </div>
      ),
    },
    { key: "phone", label: "Phone", render: (row) => row.phone || "—" },
    { key: "city", label: "City", render: (row) => row.city || "—" },
    {
      key: "agentType",
      label: "Type",
      render: (row) =>
        row.agentType === "both"
          ? "Sale + Rent"
          : row.agentType === "rent"
            ? "Rental"
            : "Sale",
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status || "inactive"} />,
    },
    { key: "createdAt", label: "Joined", render: (row) => displayDate(row.createdAt) },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <div className="tn-admin-row-actions">
          <Button variant="secondary" size="sm" onClick={() => openEditAgent(row)}>
            Edit
          </Button>
          <Button
            variant={row.status === "active" ? "danger" : "outline"}
            size="sm"
            onClick={() => setToggleTarget(row)}
          >
            {row.status === "active" ? "Deactivate" : "Activate"}
          </Button>
          <Button variant="danger" size="sm" onClick={() => setDeleteTarget(row)}>
            Delete
          </Button>
        </div>
      ),
    },
  ];

  const columns = isAgentMode ? agentColumns : userColumns;

  return (
    <div className="tn-admin-page">
      <DashboardHeader
        breadcrumb="Super Admin Control Panel"
        title="Manage Users"
        subtitle={
          isAgentMode
            ? "Create, update, activate, and delete agent profiles."
            : "Create, update, suspend, and delete buyer, seller, and admin accounts."
        }
        actions={
          <Button
            variant="primary"
            size="sm"
            onClick={isAgentMode ? openCreateAgent : openCreate}
          >
            {isAgentMode ? "Add Agent" : "Add User"}
          </Button>
        }
      />

      <div className="tn-admin-toolbar">
        <div className="tn-admin-filter-bar">
          {ROLE_OPTIONS.map((role) => (
            <button
              key={role.value}
              type="button"
              className={`tn-admin-filter-btn ${
                roleFilter === role.value ? "is-active" : ""
              }`}
              onClick={() => {
                setPage(1);
                setRoleFilter(role.value);
              }}
            >
              {role.label}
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

      {loading ? (
        <Loader text={isAgentMode ? "Loading agents..." : "Loading users..."} />
      ) : (
        <DataTable
          columns={columns}
          data={users}
          loading={loading}
          emptyTitle={isAgentMode ? "No Agents Found" : "No Users Found"}
          emptyDescription={
            isAgentMode
              ? "Try changing the filters or add a new agent."
              : "Try changing the filters or add a new user."
          }
        />
      )}
      <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />

      <Modal
        isOpen={agentModalOpen}
        onClose={() => !saving && setAgentModalOpen(false)}
        title={editingAgent ? "Edit Agent" : "Add Agent"}
        subtitle={
          editingAgent
            ? "Update agent profile details."
            : "Create a new agent profile and login account."
        }
        closeOnBackdrop={!saving}
      >
        <form className="tn-form" onSubmit={handleSaveAgent} noValidate>
          {agentFormError && (
            <div className="tn-form-alert tn-form-alert--error" role="alert">
              {agentFormError}
            </div>
          )}
          <Input
            label="Full Name"
            name="name"
            value={agentForm.name}
            onChange={handleAgentFormChange}
            error={agentFieldErrors.name}
            required
          />
          <div className="tn-form-grid-2">
            <Input
              label="Email"
              type="email"
              name="email"
              value={agentForm.email}
              onChange={handleAgentFormChange}
              error={agentFieldErrors.email}
              required
            />
            <Input
              label="Phone"
              name="phone"
              value={agentForm.phone}
              onChange={handleAgentFormChange}
              error={agentFieldErrors.phone}
              required
            />
          </div>
          <div className="tn-form-grid-2">
            <Input
              label="WhatsApp"
              name="whatsapp"
              value={agentForm.whatsapp}
              onChange={handleAgentFormChange}
              error={agentFieldErrors.whatsapp}
            />
            <Input
              label="City"
              name="city"
              value={agentForm.city}
              onChange={handleAgentFormChange}
              error={agentFieldErrors.city}
              required
            />
          </div>
          <div className="tn-form-grid-2">
            <Select
              label="Agent Type"
              name="agentType"
              options={AGENT_TYPE_OPTIONS}
              value={agentForm.agentType}
              onChange={handleAgentFormChange}
              error={agentFieldErrors.agentType}
              required
            />
            <Select
              label="Status"
              name="status"
              options={AGENT_STATUS_OPTIONS}
              value={agentForm.status}
              onChange={handleAgentFormChange}
              error={agentFieldErrors.status}
              required
            />
          </div>
          <div className="tn-form-grid-2">
            <Input
              label="Position"
              name="position"
              value={agentForm.position}
              onChange={handleAgentFormChange}
              error={agentFieldErrors.position}
            />
            <Input
              label="Experience (years)"
              type="number"
              name="experience"
              value={agentForm.experience}
              onChange={handleAgentFormChange}
              error={agentFieldErrors.experience}
            />
          </div>
          <Select
            label="Availability"
            name="availability"
            options={AGENT_AVAILABILITY_OPTIONS}
            value={agentForm.availability}
            onChange={handleAgentFormChange}
            error={agentFieldErrors.availability}
          />
          <div className="tn-form-field">
            <label className="tn-label" htmlFor="agent-profile-image">
              Profile Image {editingAgent ? "(optional)" : ""}
            </label>
            <input
              id="agent-profile-image"
              type="file"
              accept=".jpg,.jpeg,.png,image/jpeg,image/png"
              onChange={handleAgentImageChange}
              className="tn-input"
            />
            <span className="tn-field-helper">
              JPG or PNG only. Maximum 5 MB.
              {editingAgent ? " Leave empty to keep the current image." : ""}
            </span>
            {agentImageError && (
              <span className="tn-field-error" role="alert">
                {agentImageError}
              </span>
            )}
          </div>
          <div className="tn-form-field">
            <label className="tn-label" htmlFor="agent-bio">
              Bio
            </label>
            <textarea
              id="agent-bio"
              name="bio"
              className="tn-input"
              rows="3"
              value={agentForm.bio}
              onChange={handleAgentFormChange}
            />
          </div>
          <div className="tn-form-actions">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAgentModalOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              {editingAgent ? "Save Changes" : "Create Agent"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={modalOpen && !isAgentMode}
        onClose={() => !saving && setModalOpen(false)}
        title={editingUser ? "Edit User" : "Add User"}
        subtitle={editingUser ? "Update account details." : "Create a buyer, seller, or admin account."}
        closeOnBackdrop={!saving}
      >
        <form className="tn-form" onSubmit={handleSaveUser} noValidate>
          {formError && (
            <div className="tn-form-alert tn-form-alert--error" role="alert">
              {formError}
            </div>
          )}
          <Input label="Full Name" name="name" value={form.name} onChange={handleFormChange} required />
          <div className="tn-form-grid-2">
            <Input label="Email" type="email" name="email" value={form.email} onChange={handleFormChange} required />
            <Input label="Phone" name="phone" value={form.phone} onChange={handleFormChange} required />
          </div>
          <div className="tn-form-grid-2">
            <Input label="City" name="city" value={form.city} onChange={handleFormChange} />
            <Select label="Role" name="role" options={MANAGEABLE_ROLES} value={form.role} onChange={handleFormChange} required />
          </div>
          <Input
            label={editingUser ? "New Password (optional)" : "Password"}
            type="password"
            name="password"
            value={form.password}
            onChange={handleFormChange}
            helperText="Minimum 8 characters with a letter and number."
            required={!editingUser}
          />
          <div className="tn-form-actions">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              {editingUser ? "Save Changes" : "Create User"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(toggleTarget)}
        onClose={() => !saving && setToggleTarget(null)}
        onConfirm={handleStatusToggle}
        loading={saving}
        title={
          isAgentMode
            ? toggleTarget?.status === "active"
              ? "Deactivate Agent"
              : "Activate Agent"
            : isUserActive(toggleTarget?.accountStatus)
              ? "Suspend User"
              : "Activate User"
        }
        message={
          isAgentMode
            ? `Change status for "${toggleTarget?.name || "this agent"}" to ${
                toggleTarget?.status === "active" ? "Inactive" : "Active"
              }?`
            : `Change account status for "${toggleTarget?.name || "this user"}" to ${
                isUserActive(toggleTarget?.accountStatus) ? "Suspended" : "Active"
              }?`
        }
        confirmText={
          isAgentMode
            ? toggleTarget?.status === "active"
              ? "Deactivate"
              : "Activate"
            : isUserActive(toggleTarget?.accountStatus)
              ? "Suspend"
              : "Activate"
        }
        variant={
          isAgentMode
            ? toggleTarget?.status === "active"
              ? "danger"
              : "primary"
            : isUserActive(toggleTarget?.accountStatus)
              ? "danger"
              : "primary"
        }
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => !saving && setDeleteTarget(null)}
        onConfirm={handleDeleteUser}
        loading={saving}
        title={isAgentMode ? "Delete Agent" : "Delete User"}
        message={`Delete "${deleteTarget?.name || (isAgentMode ? "this agent" : "this user")}"? This cannot be undone.`}
        confirmText="Delete"
        variant="danger"
      />
    </div>
  );
}
