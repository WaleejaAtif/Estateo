import { useCallback, useEffect, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import Button from "../../components/common/Button";
import Modal from "../../components/common/Modal";
import Pagination from "../../components/common/Pagination";
import Select from "../../components/common/Select";
import { Skeleton } from "../../components/common/Skeleton";
import adminService from "../../services/adminService";

const PAGE_SIZE = 10;
const FILTERS = [
  { value: "all", label: "All" },
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "resolved", label: "Resolved" },
];
const STATUS_OPTIONS = FILTERS.slice(1);
const TOPIC_LABELS = {
  private_tour: "Private tour",
  property_buying: "Buying / investment",
  project_marketing: "Property / project marketing",
  general: "General question",
};

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-PK", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
};

const preview = (value, maxLength = 90) => {
  const message = String(value || "");
  return `${message.slice(0, maxLength)}${message.length > maxLength ? "…" : ""}`;
};

export default function AdminContactMessages() {
  const [contactMessages, setContactMessages] = useState([]);
  const [agents, setAgents] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [savingAction, setSavingAction] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [activeMessage, setActiveMessage] = useState(null);
  const [nextStatus, setNextStatus] = useState("new");
  const [nextAgentId, setNextAgentId] = useState("");

  const loadMessages = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await adminService.getContactMessages({
        status: statusFilter,
        search,
        page,
        limit: PAGE_SIZE,
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load contact messages.");
      }

      setContactMessages(
        Array.isArray(response.contactMessages) ? response.contactMessages : []
      );
      setTotal(response.pagination?.total || 0);
      setTotalPages(Math.max(1, response.pagination?.totalPages || 1));
    } catch (loadError) {
      setError(
        loadError?.data?.message ||
          loadError?.message ||
          "Unable to load contact messages."
      );
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  const loadAgents = useCallback(async () => {
    try {
      const response = await adminService.getContactMessageAgents();
      if (!response?.success || !Array.isArray(response.agents)) {
        throw new Error(response?.message || "Unable to load active agents.");
      }
      setAgents(response.agents);
    } catch (loadError) {
      setError(
        loadError?.data?.message ||
          loadError?.message ||
          "Unable to load active agents."
      );
    }
  }, []);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  useEffect(() => {
    loadAgents();
  }, [loadAgents]);

  const openMessage = (contactMessage) => {
    setActiveMessage(contactMessage);
    setNextStatus(contactMessage.status);
    setNextAgentId(
      contactMessage.assignedAgent?._id ||
        contactMessage.assignedAgent ||
        ""
    );
    setError("");
    setNotice("");
  };

  const updateStatus = async () => {
    if (!activeMessage || nextStatus === activeMessage.status) return;
    setSavingAction("status");
    setError("");
    setNotice("");

    try {
      const response = await adminService.updateContactMessageStatus(
        activeMessage._id,
        nextStatus
      );
      if (!response?.success || !response.contactMessage) {
        throw new Error(response?.message || "Unable to update message status.");
      }
      setActiveMessage(response.contactMessage);
      setNextStatus(response.contactMessage.status);
      setNotice("Contact message status updated.");
      await loadMessages();
    } catch (updateError) {
      setError(
        updateError?.data?.message ||
          updateError?.message ||
          "Unable to update message status."
      );
    } finally {
      setSavingAction("");
    }
  };

  const updateAssignment = async () => {
    if (!activeMessage) return;
    const currentAgentId =
      activeMessage.assignedAgent?._id ||
      activeMessage.assignedAgent ||
      "";
    if (nextAgentId === currentAgentId) return;

    setSavingAction("assignment");
    setError("");
    setNotice("");

    try {
      const response = await adminService.assignContactMessage(
        activeMessage._id,
        nextAgentId
      );
      if (!response?.success || !response.contactMessage) {
        throw new Error(response?.message || "Unable to assign message.");
      }
      setActiveMessage(response.contactMessage);
      setNextAgentId(
        response.contactMessage.assignedAgent?._id ||
          response.contactMessage.assignedAgent ||
          ""
      );
      setNotice(response.message || "Agent assignment updated.");
      await loadMessages();
    } catch (updateError) {
      setError(
        updateError?.data?.message ||
          updateError?.message ||
          "Unable to assign message."
      );
    } finally {
      setSavingAction("");
    }
  };

  const columns = [
    {
      key: "sender",
      label: "Sender",
      render: (contactMessage) => (
        <div>
          <div className="tn-admin-cell-title">{contactMessage.name}</div>
          <div className="tn-admin-cell-sub">
            {[contactMessage.email, contactMessage.phone]
              .filter(Boolean)
              .join(" · ")}
          </div>
        </div>
      ),
    },
    {
      key: "topic",
      label: "Topic",
      render: (contactMessage) =>
        TOPIC_LABELS[contactMessage.topic] || "General question",
    },
    {
      key: "message",
      label: "Message",
      render: (contactMessage) => (
        <span className="tn-admin-cell-sub">{preview(contactMessage.message)}</span>
      ),
    },
    {
      key: "assignedAgent",
      label: "Assigned to",
      render: (contactMessage) =>
        contactMessage.assignedAgent?.name || "Unassigned",
    },
    {
      key: "createdAt",
      label: "Received",
      render: (contactMessage) => formatDate(contactMessage.createdAt),
    },
    {
      key: "status",
      label: "Status",
      render: (contactMessage) => (
        <StatusBadge status={contactMessage.status} />
      ),
    },
    {
      key: "actions",
      label: "Details",
      align: "right",
      render: (contactMessage) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => openMessage(contactMessage)}
        >
          Review
        </Button>
      ),
    },
  ];

  return (
    <div className="tn-admin-page">
      <DashboardHeader
        breadcrumb="Admin Control Panel"
        title="Contact Messages"
        subtitle="Review website inquiries, track follow-ups, and assign messages to agents."
      />

      {notice && (
        <div className="tn-form-alert tn-form-alert--success" role="status">
          {notice}
        </div>
      )}
      {error && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {error}
        </div>
      )}

      <form
        className="tn-admin-toolbar"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setSearch(searchInput.trim());
        }}
      >
        <div className="tn-admin-filter-bar" aria-label="Filter by status">
          {FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              className={`tn-admin-filter-btn ${
                statusFilter === filter.value ? "is-active" : ""
              }`}
              aria-pressed={statusFilter === filter.value}
              onClick={() => {
                setPage(1);
                setStatusFilter(filter.value);
              }}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <div className="tn-admin-toolbar">
          <input
            className="tn-admin-search-input"
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search name, email, phone, message…"
            aria-label="Search contact messages"
          />
          <Button type="submit" variant="outline" size="sm">
            Search
          </Button>
        </div>
      </form>

      <div className="tn-admin-panel">
        <div className="tn-admin-panel-header">
          <h2>
            {loading ? (
              <Skeleton className="tn-skeleton-line" style={{ width: 140, height: 18 }} />
            ) : (
              `${total} contact messages`
            )}
          </h2>
        </div>
        <DataTable
          columns={columns}
          data={contactMessages}
          loading={loading}
          emptyTitle="No contact messages found"
          emptyDescription="Website contact form submissions will appear here."
        />
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </div>

      <Modal
        isOpen={Boolean(activeMessage)}
        onClose={() => {
          if (!savingAction) setActiveMessage(null);
        }}
        title="Contact message"
        subtitle={activeMessage?.name || ""}
        size="md"
        closeOnBackdrop={!savingAction}
      >
        {activeMessage && (
          <div className="tn-admin-modal-detail">
            <div className="tn-admin-modal-row">
              <span>Email</span>
              <strong>{activeMessage.email}</strong>
            </div>
            <div className="tn-admin-modal-row">
              <span>Phone</span>
              <strong>{activeMessage.phone}</strong>
            </div>
            <div className="tn-admin-modal-row">
              <span>Topic</span>
              <strong>
                {TOPIC_LABELS[activeMessage.topic] || "General question"}
              </strong>
            </div>
            <div className="tn-admin-modal-row">
              <span>Received</span>
              <strong>{formatDate(activeMessage.createdAt)}</strong>
            </div>
            <div className="tn-admin-modal-notes">
              <span>Message</span>
              <p>{activeMessage.message}</p>
            </div>
            <Select
              label="Status"
              name="contactMessageStatus"
              value={nextStatus}
              options={STATUS_OPTIONS}
              onChange={(event) => setNextStatus(event.target.value)}
              disabled={Boolean(savingAction)}
            />
            <Button
              type="button"
              variant="primary"
              loading={savingAction === "status"}
              disabled={
                Boolean(savingAction) || nextStatus === activeMessage.status
              }
              onClick={updateStatus}
            >
              Save status
            </Button>
            <Select
              label="Assign follow-up to agent"
              name="contactMessageAgent"
              value={nextAgentId}
              options={agents.map((agent) => ({
                value: agent._id,
                label: `${agent.name} · ${agent.email}`,
              }))}
              placeholder="Unassigned"
              onChange={(event) => setNextAgentId(event.target.value)}
              disabled={Boolean(savingAction)}
            />
            <Button
              type="button"
              variant="outline"
              loading={savingAction === "assignment"}
              disabled={
                Boolean(savingAction) ||
                nextAgentId ===
                  (activeMessage.assignedAgent?._id ||
                    activeMessage.assignedAgent ||
                    "")
              }
              onClick={updateAssignment}
            >
              Save assignment
            </Button>
            {error && (
              <div className="tn-form-alert tn-form-alert--error" role="alert">
                {error}
              </div>
            )}
            {notice && (
              <div
                className="tn-form-alert tn-form-alert--success"
                role="status"
              >
                {notice}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
