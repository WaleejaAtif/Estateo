import { useCallback, useEffect, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import Button from "../../components/common/Button";
import Modal from "../../components/common/Modal";
import Pagination from "../../components/common/Pagination";
import Select from "../../components/common/Select";
import { Skeleton } from "../../components/common/Skeleton";
import agentService from "../../services/agentService";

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

const preview = (value, maxLength = 100) => {
  const message = String(value || "");
  return `${message.slice(0, maxLength)}${message.length > maxLength ? "…" : ""}`;
};

export default function AgentContactMessages() {
  const [contactMessages, setContactMessages] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");
  const [activeMessage, setActiveMessage] = useState(null);
  const [nextStatus, setNextStatus] = useState("new");

  const loadMessages = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await agentService.getContactMessages({
        status: statusFilter,
        search,
        page,
        limit: PAGE_SIZE,
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load assigned messages.");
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
          "Unable to load assigned messages."
      );
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  const updateStatus = async () => {
    if (!activeMessage || nextStatus === activeMessage.status || updating) return;
    setUpdating(true);
    setError("");

    try {
      const response = await agentService.updateContactMessageStatus(
        activeMessage._id,
        nextStatus
      );
      if (!response?.success || !response.contactMessage) {
        throw new Error(response?.message || "Unable to update message status.");
      }
      setActiveMessage(response.contactMessage);
      setNextStatus(response.contactMessage.status);
      await loadMessages();
    } catch (updateError) {
      setError(
        updateError?.data?.message ||
          updateError?.message ||
          "Unable to update message status."
      );
    } finally {
      setUpdating(false);
    }
  };

  const columns = [
    {
      key: "sender",
      label: "Sender",
      render: (contactMessage) => (
        <div>
          <div className="tn-buyer-cell-title">{contactMessage.name}</div>
          <div className="tn-buyer-cell-sub">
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
        <span className="tn-buyer-cell-sub">{preview(contactMessage.message)}</span>
      ),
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
          onClick={() => {
            setActiveMessage(contactMessage);
            setNextStatus(contactMessage.status);
            setError("");
          }}
        >
          Review
        </Button>
      ),
    },
  ];

  return (
    <div className="tn-buyer-page">
      <DashboardHeader
        breadcrumb="Agent Portal"
        title="Contact Messages"
        subtitle="Manage contact-form inquiries assigned to you."
      />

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

      <div className="tn-buyer-panel">
        <div className="tn-buyer-panel-header">
          <h2>
            {loading ? (
              <Skeleton className="tn-skeleton-line" style={{ width: 140, height: 18 }} />
            ) : (
              `${total} assigned messages`
            )}
          </h2>
        </div>
        <DataTable
          columns={columns}
          data={contactMessages}
          loading={loading}
          emptyTitle="No assigned contact messages"
          emptyDescription="Messages assigned to you by an administrator will appear here."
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
          if (!updating) setActiveMessage(null);
        }}
        title="Contact message"
        subtitle={activeMessage?.name || ""}
        size="md"
        closeOnBackdrop={!updating}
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
              name="assignedContactStatus"
              value={nextStatus}
              options={STATUS_OPTIONS}
              onChange={(event) => setNextStatus(event.target.value)}
              disabled={updating}
            />
            {error && (
              <div className="tn-form-alert tn-form-alert--error" role="alert">
                {error}
              </div>
            )}
            <Button
              type="button"
              variant="primary"
              loading={updating}
              disabled={nextStatus === activeMessage.status}
              onClick={updateStatus}
            >
              Save status
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
