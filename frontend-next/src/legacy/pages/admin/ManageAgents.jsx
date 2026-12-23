import { useCallback, useEffect, useRef, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import Select from "../../components/common/Select";
import Modal from "../../components/common/Modal";
import Pagination from "../../components/common/Pagination";
import adminService from "../../services/adminService";

const PAGE_SIZE = 10;
const MAX_PROFILE_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_PROFILE_IMAGE_TYPES = new Set(["image/jpeg", "image/png"]);
const ALLOWED_PROFILE_IMAGE_EXTENSIONS = /\.(jpe?g|png)$/i;

const EMPTY_FORM = {
  name: "",
  email: "",
  phone: "",
  whatsapp: "",
  agentType: "sale",
  cnic: "",
  agencyName: "",
  commissionPercent: "",
  operatingAreas: "",
  city: "",
  officeLabel: "",
  officeLocation: "",
  position: "",
  badgeTitle: "",
  desk: "",
  experience: "0",
  languages: "",
  specialties: "",
  rating: "",
  isVerified: false,
  listingCount: "0",
  advisoryCount: "0",
  bio: "",
  status: "active",
  availability: "available",
};

const displayDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
};

const getInitials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "AG";

const validateForm = (form) => {
  const errors = {};
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const specialties = form.specialties
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  const languages = form.languages
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  if (form.name.trim().length < 2 || form.name.trim().length > 80) {
    errors.name = "Name must be between 2 and 80 characters.";
  }
  if (!emailPattern.test(form.email.trim())) {
    errors.email = "Enter a valid email address.";
  }
  if (form.phone.trim().length < 7 || form.phone.trim().length > 30) {
    errors.phone = "Phone number must be between 7 and 30 characters.";
  }
  if (
    form.whatsapp.trim() &&
    (form.whatsapp.trim().length < 7 ||
      form.whatsapp.trim().length > 30 ||
      !/^[+\d][\d\s()-]+$/.test(form.whatsapp.trim()))
  ) {
    errors.whatsapp = "Enter a valid WhatsApp number.";
  }
  if (!["sale", "rent", "both"].includes(form.agentType)) {
    errors.agentType = "Choose Sale Agent, Rental Agent, or Both.";
  }
  if (
    form.cnic.trim() &&
    !/^(?:\d{13}|\d{5}-\d{7}-\d{1})$/.test(form.cnic.trim())
  ) {
    errors.cnic = "Enter a valid CNIC (13 digits or XXXXX-XXXXXXX-X).";
  }
  if (form.agencyName.trim().length > 120) {
    errors.agencyName = "Agency name must be 120 characters or fewer.";
  }
  if (
    form.commissionPercent.trim() &&
    (!Number.isFinite(Number(form.commissionPercent)) ||
      Number(form.commissionPercent) < 0 ||
      Number(form.commissionPercent) > 100)
  ) {
    errors.commissionPercent = "Commission must be between 0 and 100.";
  }
  const operatingAreas = form.operatingAreas
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (
    operatingAreas.length > 20 ||
    operatingAreas.some((area) => area.length > 80)
  ) {
    errors.operatingAreas =
      "Enter up to 20 operating areas, each no longer than 80 characters.";
  }
  if (!form.city.trim() || form.city.trim().length > 100) {
    errors.city = "City is required and must be at most 100 characters.";
  }
  if (form.officeLabel.trim().length > 100) {
    errors.officeLabel = "Office label must be 100 characters or fewer.";
  }
  if (form.officeLocation.trim().length > 100) {
    errors.officeLocation =
      "Office location must be 100 characters or fewer.";
  }
  if (form.position.trim().length < 2 || form.position.trim().length > 100) {
    errors.position = "Position must be between 2 and 100 characters.";
  }
  if (form.badgeTitle.trim().length > 60) {
    errors.badgeTitle = "Advisor badge must be 60 characters or fewer.";
  }
  if (form.desk.trim().length > 80) {
    errors.desk = "Desk must be 80 characters or fewer.";
  }
  if (
    !form.experience.trim() ||
    !Number.isInteger(Number(form.experience)) ||
    Number(form.experience) < 0 ||
    Number(form.experience) > 60
  ) {
    errors.experience = "Enter a whole number between 0 and 60.";
  }
  if (
    languages.length > 10 ||
    languages.some((language) => language.length > 40)
  ) {
    errors.languages =
      "Enter up to 10 languages, each no longer than 40 characters.";
  }
  if (
    specialties.length > 10 ||
    specialties.some((specialty) => specialty.length > 50)
  ) {
    errors.specialties =
      "Enter up to 10 specialties, each no longer than 50 characters.";
  }
  if (
    form.rating.trim() &&
    (!Number.isFinite(Number(form.rating)) ||
      Number(form.rating) < 0 ||
      Number(form.rating) > 5)
  ) {
    errors.rating = "Rating must be between 0 and 5.";
  }
  if (
    !Number.isInteger(Number(form.listingCount)) ||
    Number(form.listingCount) < 0 ||
    Number(form.listingCount) > 1000000
  ) {
    errors.listingCount = "Enter a whole number from 0 to 1,000,000.";
  }
  if (
    !Number.isInteger(Number(form.advisoryCount)) ||
    Number(form.advisoryCount) < 0 ||
    Number(form.advisoryCount) > 1000000
  ) {
    errors.advisoryCount = "Enter a whole number from 0 to 1,000,000.";
  }
  if (form.bio.length > 1000) {
    errors.bio = "Bio must be 1000 characters or fewer.";
  }

  return errors;
};

const formatAgentPayload = (form, profileImage) => {
  const payload = new FormData();
  payload.append("name", form.name.trim());
  payload.append("email", form.email.trim().toLowerCase());
  payload.append("phone", form.phone.trim());
  payload.append("whatsapp", form.whatsapp.trim());
  payload.append("agentType", form.agentType);
  payload.append("cnic", form.cnic.trim());
  payload.append("agencyName", form.agencyName.trim());
  payload.append("commissionPercent", form.commissionPercent.trim());
  payload.append(
    "operatingAreas",
    form.operatingAreas
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .join(",")
  );
  payload.append("city", form.city.trim());
  payload.append("officeLabel", form.officeLabel.trim());
  payload.append("officeLocation", form.officeLocation.trim());
  payload.append("position", form.position.trim());
  payload.append("badgeTitle", form.badgeTitle.trim());
  payload.append("desk", form.desk.trim());
  payload.append("experience", String(Number(form.experience)));
  payload.append(
    "languages",
    form.languages
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .join(",")
  );
  payload.append(
    "specialties",
    form.specialties
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .join(",")
  );
  payload.append("rating", form.rating.trim());
  payload.append("isVerified", String(form.isVerified));
  payload.append("listingCount", String(Number(form.listingCount)));
  payload.append("advisoryCount", String(Number(form.advisoryCount)));
  payload.append("bio", form.bio.trim());
  payload.append("status", form.status);
  payload.append("availability", form.availability);
  if (profileImage) payload.append("profileImage", profileImage);
  return payload;
};

export default function ManageAgents() {
  const [agents, setAgents] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [cityFilter, setCityFilter] = useState("");
  const [availabilityFilter, setAvailabilityFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [formMode, setFormMode] = useState("");
  const [editingAgent, setEditingAgent] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [profileImage, setProfileImage] = useState(null);
  const [profileImageError, setProfileImageError] = useState("");
  const [profileImagePreview, setProfileImagePreview] = useState("");
  const [decision, setDecision] = useState(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [viewLoading, setViewLoading] = useState(false);
  const [viewAgent, setViewAgent] = useState(null);
  const requestId = useRef(0);
  const viewRequestId = useRef(0);

  useEffect(() => {
    if (profileImage) {
      const previewUrl = URL.createObjectURL(profileImage);
      setProfileImagePreview(previewUrl);
      return () => URL.revokeObjectURL(previewUrl);
    }

    setProfileImagePreview(
      formMode === "edit" ? editingAgent?.profileImage || "" : ""
    );
    return undefined;
  }, [profileImage, editingAgent, formMode]);

  const loadAgents = useCallback(
    async (
      pageOverride = page,
      searchOverride = searchQuery,
      statusOverride = statusFilter
    ) => {
      const activeRequest = ++requestId.current;
      setLoading(true);
      setError("");

      try {
        const response = await adminService.getAgents({
          page: pageOverride,
          limit: PAGE_SIZE,
          search: searchOverride,
          status: statusOverride === "all" ? undefined : statusOverride,
          agentType: typeFilter === "all" ? undefined : typeFilter,
          city: cityFilter.trim() || undefined,
          availability:
            availabilityFilter === "all" ? undefined : availabilityFilter,
        });

        if (!response?.success) {
          throw new Error(response?.message || "Unable to load agents.");
        }

        if (activeRequest === requestId.current) {
          setAgents(Array.isArray(response.agents) ? response.agents : []);
          setTotalPages(Math.max(1, response.pagination?.totalPages || 1));
        }
      } catch (loadError) {
        if (activeRequest === requestId.current) {
          setError(
            loadError?.data?.message ||
              loadError?.message ||
              "Unable to load agents."
          );
        }
      } finally {
        if (activeRequest === requestId.current) {
          setLoading(false);
        }
      }
    },
    [
      page,
      searchQuery,
      statusFilter,
      typeFilter,
      cityFilter,
      availabilityFilter,
    ]
  );

  useEffect(() => {
    loadAgents();
    return () => {
      requestId.current += 1;
    };
  }, [loadAgents]);

  const updateFormField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: "" }));
    setFormError("");
  };

  const openCreateForm = () => {
    setEditingAgent(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setFormError("");
    setProfileImage(null);
    setProfileImageError("");
    setFormMode("create");
  };

  const openEditForm = (agent) => {
    setEditingAgent(agent);
    setForm({
      name: agent.name || "",
      email: agent.email || "",
      phone: agent.phone || "",
      whatsapp: agent.whatsapp || "",
      agentType: agent.agentType || "sale",
      cnic: agent.cnic || "",
      agencyName: agent.agencyName || "",
      commissionPercent:
        agent.commissionPercent == null ? "" : String(agent.commissionPercent),
      operatingAreas: Array.isArray(agent.operatingAreas)
        ? agent.operatingAreas.join(", ")
        : "",
      city: agent.city || "",
      officeLabel: agent.officeLabel || "",
      officeLocation: agent.officeLocation || "",
      position: agent.position || "",
      badgeTitle: agent.badgeTitle || "",
      desk: agent.desk || "",
      experience: String(agent.experience ?? 0),
      languages: Array.isArray(agent.languages)
        ? agent.languages.join(", ")
        : "",
      specialties: Array.isArray(agent.specialties)
        ? agent.specialties.join(", ")
        : "",
      rating: agent.rating == null ? "" : String(agent.rating),
      isVerified: Boolean(agent.isVerified),
      listingCount: String(agent.listingCount ?? 0),
      advisoryCount: String(agent.advisoryCount ?? 0),
      bio: agent.bio || "",
      status: agent.status || "active",
      availability: agent.availability || "available",
    });
    setFieldErrors({});
    setFormError("");
    setProfileImage(null);
    setProfileImageError("");
    setFormMode("edit");
  };

  const closeForm = () => {
    if (saving) return;
    setFormMode("");
    setEditingAgent(null);
    setFormError("");
    setFieldErrors({});
    setProfileImage(null);
    setProfileImageError("");
  };

  const handleProfileImageChange = (event) => {
    const file = event.target.files?.[0] || null;
    setProfileImageError("");
    setProfileImage(null);

    if (!file) return;

    if (
      !ALLOWED_PROFILE_IMAGE_TYPES.has(file.type) ||
      !ALLOWED_PROFILE_IMAGE_EXTENSIONS.test(file.name)
    ) {
      setProfileImageError("Only JPG, JPEG, and PNG images are allowed.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_PROFILE_IMAGE_SIZE) {
      setProfileImageError("Profile image must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }

    setProfileImage(file);
  };

  const handleSaveAgent = async (event) => {
    event.preventDefault();
    if (saving) return;

    const errors = validateForm(form);
    setFieldErrors(errors);
    const nextImageError =
      formMode === "create" && !profileImage
        ? "Please select an agent profile image."
        : "";
    setProfileImageError(nextImageError);
    if (Object.keys(errors).length > 0 || nextImageError) return;

    setSaving(true);
    setError("");
    setSuccess("");
    setFormError("");

    try {
      const payload = formatAgentPayload(form, profileImage);
      const response =
        formMode === "edit"
          ? await adminService.updateAgent(editingAgent._id, payload)
          : await adminService.createAgent(payload);

      if (!response?.success) {
        throw new Error(response?.message || "Unable to save agent.");
      }

      setSuccess(response.message || "Agent saved successfully.");
      setFormMode("");
      setEditingAgent(null);
      setSearchQuery("");
      setStatusFilter("all");
      setPage(1);
      setProfileImage(null);
      setProfileImageError("");
      await loadAgents(1, "", "all");
    } catch (saveError) {
      const validationErrors = saveError?.data?.errors;
      if (validationErrors && typeof validationErrors === "object") {
        setFieldErrors(validationErrors);
        if (validationErrors.profileImage) {
          setProfileImageError(validationErrors.profileImage);
        }
      }
      setFormError(
        saveError?.data?.message || saveError?.message || "Unable to save agent."
      );
    } finally {
      setSaving(false);
    }
  };

  const openAgentDetails = async (agent) => {
    const activeRequest = ++viewRequestId.current;
    setViewAgent(null);
    setViewOpen(true);
    setViewLoading(true);
    setError("");

    try {
      const response = await adminService.getAgent(agent._id);
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load agent details.");
      }
      if (activeRequest === viewRequestId.current) {
        setViewAgent(response.agent);
      }
    } catch (viewError) {
      if (activeRequest === viewRequestId.current) {
        setError(
          viewError?.data?.message ||
            viewError?.message ||
            "Unable to load agent details."
        );
        setViewOpen(false);
      }
    } finally {
      if (activeRequest === viewRequestId.current) {
        setViewLoading(false);
      }
    }
  };

  const handleResendInvitation = async (agent) => {
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const response = await adminService.resendAgentInvitation(agent._id);
      if (!response?.success) {
        throw new Error(response?.message || "Unable to resend invitation.");
      }
      setSuccess(response.message || "Invitation email sent.");
    } catch (inviteError) {
      setError(
        inviteError?.data?.message ||
          inviteError?.message ||
          "Unable to resend invitation."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmAction = async () => {
    if (!decision || saving) return;

    const { agent, action } = decision;
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      if (action === "delete") {
        const response = await adminService.removeAgent(agent._id);
        if (!response?.success) {
          throw new Error(response?.message || "Unable to delete agent.");
        }
        setSuccess(response.message || "Agent deleted.");
      } else {
        const nextStatus = agent.status === "active" ? "inactive" : "active";
        const response = await adminService.updateAgentStatus(
          agent._id,
          nextStatus
        );
        if (!response?.success) {
          throw new Error(response?.message || "Unable to update agent status.");
        }
        setSuccess(response.message || "Agent status updated.");
      }

      setDecision(null);
      const nextPage =
        action === "delete" && agents.length === 1 && page > 1 ? page - 1 : page;
      if (nextPage !== page) setPage(nextPage);
      await loadAgents(nextPage);
    } catch (actionError) {
      setError(
        actionError?.data?.message ||
          actionError?.message ||
          "Unable to complete this action."
      );
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: "name",
      label: "Agent",
      render: (agent) => (
        <div className="tn-admin-agent-cell">
          {agent.profileImage ? (
            <img
              className="tn-admin-agent-thumb"
              src={agent.profileImage}
              alt={`${agent.name} profile`}
            />
          ) : (
            <span className="tn-admin-agent-thumb tn-admin-agent-thumb--fallback">
              {getInitials(agent.name)}
            </span>
          )}
          <div>
            <div className="tn-admin-cell-title">
              {agent.name || "—"}
              {agent.isVerified && (
                <span className="tn-admin-agent-verified-label">
                  Estateo verified
                </span>
              )}
            </div>
            <div className="tn-admin-cell-sub">{agent.email || "—"}</div>
          </div>
        </div>
      ),
    },
    {
      key: "agentType",
      label: "Agent Type",
      render: (agent) =>
        agent.agentType === "rent"
          ? "Rental Agent"
          : agent.agentType === "both"
            ? "Both"
            : "Sale Agent",
    },
    { key: "position", label: "Position" },
    { key: "city", label: "City" },
    {
      key: "experience",
      label: "Experience",
      render: (agent) =>
        `${agent.experience} ${agent.experience === 1 ? "year" : "years"}`,
    },
    {
      key: "workload",
      label: "Workload",
      render: (agent) =>
        `${agent.assignedProperties ?? 0} assigned · ${agent.activeDeals ?? 0} active`,
    },
    {
      key: "availability",
      label: "Availability",
      render: (agent) =>
        agent.availability === "available"
          ? "Available"
          : agent.availability === "busy"
            ? "Busy"
            : "Away",
    },
    {
      key: "status",
      label: "Status",
      render: (agent) => (
        <StatusBadge
          status={agent.status === "active" ? "Active" : "Inactive"}
        />
      ),
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (agent) => (
        <div className="tn-admin-row-actions">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => openAgentDetails(agent)}
          >
            View
          </Button>
          {agent.user && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleResendInvitation(agent)}
            >
              Resend Invite
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => openEditForm(agent)}
          >
            Edit
          </Button>
          <Button
            variant={agent.status === "active" ? "danger" : "primary"}
            size="sm"
            onClick={() =>
              setDecision({
                agent,
                action: "status",
              })
            }
          >
            {agent.status === "active" ? "Deactivate" : "Activate"}
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => setDecision({ agent, action: "delete" })}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  const decisionIsDelete = decision?.action === "delete";
  const decisionIsActive = decision?.agent?.status === "active";
  const createdBy = viewAgent?.createdBy;

  return (
    <div className="tn-admin-page">
      <DashboardHeader
        breadcrumb="Admin Control Panel"
        title="Manage Agents"
        subtitle="Add agents and manage their profiles, availability, and contact details."
        actions={
          <div className="tn-admin-row-actions">
            <Button variant="outline" size="sm" onClick={loadAgents}>
              Refresh
            </Button>
            <Button variant="primary" size="sm" onClick={openCreateForm}>
              Add Agent
            </Button>
          </div>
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
          {[
            { value: "all", label: "All Agents" },
            { value: "pending_verification", label: "Pending" },
            { value: "verified", label: "Verified" },
            { value: "active", label: "Active" },
            { value: "suspended", label: "Suspended" },
            { value: "rejected", label: "Rejected" },
          ].map((filter) => (
            <button
              key={filter.value}
              type="button"
              className={`tn-admin-filter-btn ${
                statusFilter === filter.value ? "is-active" : ""
              }`}
              onClick={() => {
                setPage(1);
                setStatusFilter(filter.value);
              }}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <input
          type="search"
          className="tn-admin-search-input"
          placeholder="Search agents..."
          value={searchQuery}
          onChange={(event) => {
            setPage(1);
            setSearchQuery(event.target.value);
          }}
          aria-label="Search agents"
        />

        <select
          className="tn-select tn-admin-agent-filter-select"
          value={typeFilter}
          onChange={(event) => {
            setPage(1);
            setTypeFilter(event.target.value);
          }}
          aria-label="Filter by agent type"
        >
          <option value="all">All Types</option>
          <option value="sale">Sale Agents</option>
          <option value="rent">Rental Agents</option>
        </select>

        <input
          type="search"
          className="tn-admin-search-input"
          placeholder="Filter by city..."
          value={cityFilter}
          onChange={(event) => {
            setPage(1);
            setCityFilter(event.target.value);
          }}
          aria-label="Filter agents by city"
        />

        <select
          className="tn-select tn-admin-agent-filter-select"
          value={availabilityFilter}
          onChange={(event) => {
            setPage(1);
            setAvailabilityFilter(event.target.value);
          }}
          aria-label="Filter by availability"
        >
          <option value="all">All Availability</option>
          <option value="available">Available</option>
          <option value="busy">Busy</option>
          <option value="away">Away</option>
        </select>
      </div>

      <DataTable
        columns={columns}
        data={agents}
        loading={loading}
        emptyTitle="No Agents Found"
        emptyDescription="Add an agent or adjust your search and status filters."
        emptyActionLabel="Add Agent"
        onEmptyAction={openCreateForm}
      />

      <Pagination
        currentPage={page}
        totalPages={totalPages}
        onPageChange={setPage}
      />

      <Modal
        isOpen={Boolean(formMode)}
        onClose={closeForm}
        title={formMode === "edit" ? "Edit Agent" : "Add Agent"}
        subtitle="Agent details are saved securely in the admin system."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={closeForm} disabled={saving}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="agent-form"
              variant="primary"
              loading={saving}
            >
              {formMode === "edit" ? "Save Changes" : "Create Agent"}
            </Button>
          </>
        }
      >
        <form id="agent-form" onSubmit={handleSaveAgent} noValidate>
          {formError && (
            <div className="tn-form-alert tn-form-alert--error" role="alert">
              {formError}
            </div>
          )}
          <div className="tn-admin-agent-image-field">
            <label className="tn-label" htmlFor="agent-profile-image">
              Profile Image{formMode === "create" && (
                <span className="tn-required">*</span>
              )}
            </label>
            <input
              id="agent-profile-image"
              type="file"
              accept=".jpg,.jpeg,.png,image/jpeg,image/png"
              onChange={handleProfileImageChange}
              className="tn-input"
              aria-describedby="agent-profile-image-help"
              aria-invalid={Boolean(profileImageError)}
              required={formMode === "create"}
            />
            <span id="agent-profile-image-help" className="tn-field-helper">
              JPG, JPEG, or PNG only. Maximum file size: 5 MB.
            </span>
            {profileImageError && (
              <span className="tn-field-error" role="alert">
                {profileImageError}
              </span>
            )}
            {profileImagePreview && (
              <div className="tn-admin-agent-image-preview">
                <img
                  src={profileImagePreview}
                  alt="Agent profile preview"
                />
                <span>
                  {profileImage ? profileImage.name : "Current profile image"}
                </span>
              </div>
            )}
          </div>
          <div className="tn-form-grid-2">
            <Input
              label="Full Name"
              name="name"
              value={form.name}
              onChange={(event) => updateFormField("name", event.target.value)}
              placeholder="Agent full name"
              error={fieldErrors.name}
              required
              maxLength={80}
            />
            <Input
              label="Email Address"
              name="email"
              type="email"
              value={form.email}
              onChange={(event) => updateFormField("email", event.target.value)}
              placeholder="agent@example.com"
              error={fieldErrors.email}
              required
              maxLength={254}
            />
            <Input
              label="Phone Number"
              name="phone"
              type="tel"
              value={form.phone}
              onChange={(event) => updateFormField("phone", event.target.value)}
              placeholder="+92 300 0000000"
              error={fieldErrors.phone}
              required
              maxLength={30}
            />
            <Input
              label="WhatsApp Number"
              name="whatsapp"
              type="tel"
              value={form.whatsapp}
              onChange={(event) =>
                updateFormField("whatsapp", event.target.value)
              }
              placeholder="Leave blank to use phone number"
              error={fieldErrors.whatsapp}
              maxLength={30}
            />
            <Select
              label="Agent Type"
              name="agentType"
              value={form.agentType}
              onChange={(event) =>
                updateFormField("agentType", event.target.value)
              }
              options={[
                { value: "sale", label: "Sale Agent" },
                { value: "rent", label: "Rental Agent" },
                { value: "both", label: "Both (Sale & Rental)" },
              ]}
              error={fieldErrors.agentType}
              required
              placeholder=""
            />
            <Input
              label="CNIC"
              name="cnic"
              value={form.cnic}
              onChange={(event) => updateFormField("cnic", event.target.value)}
              placeholder="35202-1234567-1"
              error={fieldErrors.cnic}
              maxLength={15}
            />
            <Input
              label="Agency Name"
              name="agencyName"
              value={form.agencyName}
              onChange={(event) =>
                updateFormField("agencyName", event.target.value)
              }
              placeholder="Traders Nexus Realty"
              error={fieldErrors.agencyName}
              maxLength={120}
            />
            <Input
              label="Commission %"
              name="commissionPercent"
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={form.commissionPercent}
              onChange={(event) =>
                updateFormField("commissionPercent", event.target.value)
              }
              placeholder="2.5"
              error={fieldErrors.commissionPercent}
            />
            <div className={`tn-field ${fieldErrors.operatingAreas ? "has-error" : ""}`}>
              <label className="tn-label" htmlFor="agent-operating-areas">
                Operating Areas
              </label>
              <input
                id="agent-operating-areas"
                className="tn-input"
                value={form.operatingAreas}
                onChange={(event) =>
                  updateFormField("operatingAreas", event.target.value)
                }
                placeholder="E-11/3, F-10/4, Blue Area"
                maxLength={1640}
                aria-invalid={Boolean(fieldErrors.operatingAreas)}
              />
              {fieldErrors.operatingAreas ? (
                <span className="tn-field-error" role="alert">
                  {fieldErrors.operatingAreas}
                </span>
              ) : (
                <span className="tn-field-helper">
                  Separate areas with commas.
                </span>
              )}
            </div>
            <Input
              label="City"
              name="city"
              value={form.city}
              onChange={(event) => updateFormField("city", event.target.value)}
              placeholder="Islamabad"
              error={fieldErrors.city}
              required
              maxLength={100}
            />
            <Input
              label="Office / Brand Label"
              name="officeLabel"
              value={form.officeLabel}
              onChange={(event) =>
                updateFormField("officeLabel", event.target.value)
              }
              placeholder="TN · E-11/3"
              error={fieldErrors.officeLabel}
              maxLength={100}
            />
            <Input
              label="Office Location"
              name="officeLocation"
              value={form.officeLocation}
              onChange={(event) =>
                updateFormField("officeLocation", event.target.value)
              }
              placeholder="E-11/3"
              error={fieldErrors.officeLocation}
              maxLength={100}
            />
            <Input
              label="Position"
              name="position"
              value={form.position}
              onChange={(event) =>
                updateFormField("position", event.target.value)
              }
              placeholder="Senior Property Consultant"
              error={fieldErrors.position}
              required
              maxLength={100}
            />
            <Input
              label="Advisor Badge"
              name="badgeTitle"
              value={form.badgeTitle}
              onChange={(event) =>
                updateFormField("badgeTitle", event.target.value)
              }
              placeholder="Principal Advisor"
              error={fieldErrors.badgeTitle}
              maxLength={60}
            />
            <Input
              label="Desk / Team"
              name="desk"
              value={form.desk}
              onChange={(event) => updateFormField("desk", event.target.value)}
              placeholder="Project Launches Desk"
              error={fieldErrors.desk}
              maxLength={80}
            />
            <Input
              label="Years of Experience"
              name="experience"
              type="number"
              min="0"
              max="60"
              step="1"
              value={form.experience}
              onChange={(event) =>
                updateFormField("experience", event.target.value)
              }
              error={fieldErrors.experience}
              required
            />
            <div className={`tn-field ${fieldErrors.languages ? "has-error" : ""}`}>
              <label className="tn-label" htmlFor="agent-languages">
                Languages
              </label>
              <input
                id="agent-languages"
                className="tn-input"
                value={form.languages}
                onChange={(event) =>
                  updateFormField("languages", event.target.value)
                }
                placeholder="Urdu, English, Punjabi"
                maxLength={410}
                aria-invalid={Boolean(fieldErrors.languages)}
              />
              {fieldErrors.languages ? (
                <span className="tn-field-error" role="alert">
                  {fieldErrors.languages}
                </span>
              ) : (
                <span className="tn-field-helper">
                  Separate languages with commas.
                </span>
              )}
            </div>
            <Input
              label="Card Rating (optional)"
              name="rating"
              type="number"
              min="0"
              max="5"
              step="0.1"
              value={form.rating}
              onChange={(event) => updateFormField("rating", event.target.value)}
              placeholder="5.0"
              error={fieldErrors.rating}
            />
            <Input
              label="Listings"
              name="listingCount"
              type="number"
              min="0"
              max="1000000"
              step="1"
              value={form.listingCount}
              onChange={(event) =>
                updateFormField("listingCount", event.target.value)
              }
              error={fieldErrors.listingCount}
              required
            />
            <Input
              label="Advisory"
              name="advisoryCount"
              type="number"
              min="0"
              max="1000000"
              step="1"
              value={form.advisoryCount}
              onChange={(event) =>
                updateFormField("advisoryCount", event.target.value)
              }
              error={fieldErrors.advisoryCount}
              required
            />
            <Select
              label="Status"
              name="status"
              value={form.status}
              onChange={(event) => updateFormField("status", event.target.value)}
              options={[
                { value: "pending_verification", label: "Pending Verification" },
                { value: "verified", label: "Verified" },
                { value: "active", label: "Active" },
                { value: "inactive", label: "Inactive" },
                { value: "suspended", label: "Suspended" },
                { value: "rejected", label: "Rejected" },
              ]}
              error={fieldErrors.status}
              required
              placeholder=""
            />
            <Select
              label="Availability"
              name="availability"
              value={form.availability}
              onChange={(event) =>
                updateFormField("availability", event.target.value)
              }
              options={[
                { value: "available", label: "Available" },
                { value: "busy", label: "Busy" },
                { value: "away", label: "Away" },
              ]}
              error={fieldErrors.availability}
              required
              placeholder=""
            />
            <label className="tn-admin-agent-verified">
              <input
                type="checkbox"
                checked={form.isVerified}
                onChange={(event) =>
                  updateFormField("isVerified", event.target.checked)
                }
              />
              <span>Verified by Estateo</span>
            </label>
            <div className={`tn-field ${fieldErrors.specialties ? "has-error" : ""}`}>
              <label className="tn-label" htmlFor="agent-specialties">
                Expertise / Services
              </label>
              <input
                id="agent-specialties"
                className="tn-input"
                value={form.specialties}
                onChange={(event) =>
                  updateFormField("specialties", event.target.value)
                }
                placeholder="Project Launches, Investor Relations, E-11/3 Advisory"
                maxLength={510}
                aria-invalid={Boolean(fieldErrors.specialties)}
              />
              {fieldErrors.specialties ? (
                <span className="tn-field-error" role="alert">
                  {fieldErrors.specialties}
                </span>
              ) : (
                <span className="tn-field-helper">
                  Separate specialties with commas.
                </span>
              )}
            </div>
          </div>

          <div className={`tn-field ${fieldErrors.bio ? "has-error" : ""}`}>
            <label className="tn-label" htmlFor="agent-bio">
              Bio
            </label>
            <textarea
              id="agent-bio"
              className="tn-textarea"
              rows="4"
              value={form.bio}
              onChange={(event) => updateFormField("bio", event.target.value)}
              placeholder="A short professional introduction"
              maxLength={1000}
              aria-invalid={Boolean(fieldErrors.bio)}
            />
            {fieldErrors.bio && (
              <span className="tn-field-error" role="alert">
                {fieldErrors.bio}
              </span>
            )}
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={viewOpen}
        onClose={() => {
          setViewOpen(false);
          viewRequestId.current += 1;
        }}
        title="Agent Details"
        subtitle="Contact information and profile"
        size="md"
      >
        {viewLoading ? (
          <div className="tn-admin-modal-detail">Loading agent details...</div>
        ) : viewAgent ? (
          <div className="tn-admin-modal-detail">
            {viewAgent.profileImage && (
              <div className="tn-admin-agent-detail-image">
                <img
                  src={viewAgent.profileImage}
                  alt={`${viewAgent.name} profile`}
                />
              </div>
            )}
            <div className="tn-admin-modal-row">
              <span>Name</span>
              <strong>{viewAgent.name || "—"}</strong>
            </div>
            <div className="tn-admin-modal-row">
              <span>Email</span>
              <strong>{viewAgent.email || "—"}</strong>
            </div>
            <div className="tn-admin-modal-row">
              <span>Phone</span>
              <strong>{viewAgent.phone || "—"}</strong>
            </div>
            <div className="tn-admin-modal-row">
              <span>WhatsApp</span>
              <strong>{viewAgent.whatsapp || viewAgent.phone || "—"}</strong>
            </div>
            <div className="tn-admin-modal-row">
              <span>Agent Type</span>
              <strong>
                {viewAgent.agentType === "rent" ? "Rental Agent" : "Sale Agent"}
              </strong>
            </div>
            <div className="tn-admin-modal-row">
              <span>City</span>
              <strong>{viewAgent.city || "—"}</strong>
            </div>
            <div className="tn-admin-modal-row">
              <span>Office / Brand</span>
              <strong>{viewAgent.officeLabel || "—"}</strong>
            </div>
            <div className="tn-admin-modal-row">
              <span>Office Location</span>
              <strong>{viewAgent.officeLocation || "—"}</strong>
            </div>
            <div className="tn-admin-modal-row">
              <span>Position</span>
              <strong>{viewAgent.position || "—"}</strong>
            </div>
            <div className="tn-admin-modal-row">
              <span>Advisor Badge</span>
              <strong>{viewAgent.badgeTitle || "—"}</strong>
            </div>
            <div className="tn-admin-modal-row">
              <span>Desk / Team</span>
              <strong>{viewAgent.desk || "—"}</strong>
            </div>
            <div className="tn-admin-modal-row">
              <span>Experience</span>
              <strong>
                {viewAgent.experience}{" "}
                {viewAgent.experience === 1 ? "year" : "years"}
              </strong>
            </div>
            <div className="tn-admin-modal-row">
              <span>Rating</span>
              <strong>
                {viewAgent.rating == null
                  ? "—"
                  : `★ ${Number(viewAgent.rating).toFixed(1)}`}
              </strong>
            </div>
            <div className="tn-admin-modal-row">
              <span>Languages</span>
              <strong>
                {viewAgent.languages?.length
                  ? viewAgent.languages.join(", ")
                  : "—"}
              </strong>
            </div>
            <div className="tn-admin-modal-row">
              <span>Listings</span>
              <strong>{viewAgent.listingCount ?? 0}</strong>
            </div>
            <div className="tn-admin-modal-row">
              <span>Advisory</span>
              <strong>{viewAgent.advisoryCount ?? 0}</strong>
            </div>
            <div className="tn-admin-modal-row">
              <span>Status</span>
              <StatusBadge
                status={viewAgent.status === "active" ? "Active" : "Inactive"}
              />
            </div>
            <div className="tn-admin-modal-row">
              <span>Availability</span>
              <strong>
                {viewAgent.availability === "available"
                  ? "Available"
                  : viewAgent.availability === "busy"
                    ? "Busy"
                    : "Away"}
              </strong>
            </div>
            <div className="tn-admin-modal-row">
              <span>Assigned Properties</span>
              <strong>{viewAgent.assignedProperties ?? 0}</strong>
            </div>
            <div className="tn-admin-modal-row">
              <span>Active Deals</span>
              <strong>{viewAgent.activeDeals ?? 0}</strong>
            </div>
            <div className="tn-admin-modal-row">
              <span>Expertise / Services</span>
              <strong>
                {viewAgent.specialties?.length
                  ? viewAgent.specialties.join(", ")
                  : "—"}
              </strong>
            </div>
            <div className="tn-admin-modal-row">
              <span>Added by</span>
              <strong>
                {createdBy?.name || createdBy?.email || "Admin"}
              </strong>
            </div>
            <div className="tn-admin-modal-row">
              <span>Added on</span>
              <strong>{displayDate(viewAgent.createdAt)}</strong>
            </div>
            <div className="tn-admin-modal-notes">
              <span>Bio</span>
              <p>{viewAgent.bio || "No bio provided."}</p>
            </div>
          </div>
        ) : (
          <div className="tn-admin-modal-detail">No agent details available.</div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(decision)}
        onClose={() => {
          if (!saving) setDecision(null);
        }}
        onConfirm={handleConfirmAction}
        loading={saving}
        title={
          decisionIsDelete
            ? "Delete Agent"
            : decisionIsActive
              ? "Deactivate Agent"
              : "Activate Agent"
        }
        message={
          decisionIsDelete
            ? `Permanently delete "${decision?.agent?.name || "this agent"}"?`
            : `Change "${decision?.agent?.name || "this agent"}" to ${
                decisionIsActive ? "inactive" : "active"
              }?`
        }
        confirmText={
          decisionIsDelete
            ? "Delete"
            : decisionIsActive
              ? "Deactivate"
              : "Activate"
        }
        variant={decisionIsDelete || decisionIsActive ? "danger" : "primary"}
      />
    </div>
  );
}
