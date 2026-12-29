import { useCallback, useEffect, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import Pagination from "../../components/common/Pagination";
import Button from "../../components/common/Button";
import Modal from "../../components/common/Modal";
import Input from "../../components/common/Input";
import { ListSkeleton } from "../../components/common/Skeleton";
import adminService from "../../services/adminService";
import DealDetail from "../../components/deals/DealDetail";
import { useAuth } from "../../hooks/useAuth";

const PAGE_SIZE = 10;
const DEAL_STATUS_OPTIONS = [
  { value: "all", label: "All" },
  { value: "new_lead", label: "New Lead" },
  { value: "contacted", label: "Contacted" },
  { value: "visit_scheduled", label: "Visit Scheduled" },
  { value: "negotiation", label: "Negotiation" },
  { value: "documentation", label: "Documentation" },
  { value: "pending_approval", label: "Awaiting Approval" },
  { value: "approved", label: "Approved" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const formatDate = (value) => {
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

export default function ManageDeals() {
  const { user } = useAuth();
  const [deals, setDeals] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState("pending_approval");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [decisionTarget, setDecisionTarget] = useState(null);
  const [decisionNote, setDecisionNote] = useState("");
  const [deciding, setDeciding] = useState(false);
  const [detailDeal, setDetailDeal] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadDeals = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await adminService.getAdminDealApprovals({
        page,
        limit: PAGE_SIZE,
        status: statusFilter === "all" ? undefined : statusFilter,
        search: search.trim() || undefined,
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load deals.");
      }
      setDeals(Array.isArray(response.deals) ? response.deals : []);
      setTotalPages(Math.max(1, response.pagination?.totalPages || 1));
    } catch (loadError) {
      setError(
        loadError?.data?.message || loadError?.message || "Unable to load deals."
      );
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, search]);

  useEffect(() => {
    loadDeals();
  }, [loadDeals]);

  const handleDecision = async (decision) => {
    if (!decisionTarget || deciding) return;
    setDeciding(true);
    setError("");
    setSuccess("");
    try {
      const response = await adminService.decideDeal(
        decisionTarget._id,
        decision,
        decisionNote.trim()
      );
      if (!response?.success) {
        throw new Error(response?.message || "Unable to review deal.");
      }
      setSuccess(response.message || `Deal ${decision}.`);
      setDecisionTarget(null);
      setDecisionNote("");
      await loadDeals();
    } catch (decisionError) {
      setError(
        decisionError?.data?.message ||
          decisionError?.message ||
          "Unable to review deal."
      );
    } finally {
      setDeciding(false);
    }
  };

  const openDetail = async (deal) => {
    setDetailLoading(true);
    setError("");
    try {
      const response = await adminService.getAdminDeal(deal._id);
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load deal details.");
      }
      setDetailDeal(response.deal);
    } catch (detailError) {
      setError(
        detailError?.data?.message ||
          detailError?.message ||
          "Unable to load deal details."
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const columns = [
    {
      key: "property",
      label: "Property",
      render: (row) => (
        <div>
          <div className="tn-buyer-cell-title">
            {row.property?.title || "Property unavailable"}
          </div>
          <div className="tn-buyer-cell-sub">
            {row.property?.listingType === "rent" ? "For Rent" : "For Sale"}
          </div>
        </div>
      ),
    },
    {
      key: "agent",
      label: "Agent",
      render: (row) => (
        <div>
          <div className="tn-buyer-cell-title">
            {row.agent?.name || "Agent unavailable"}
          </div>
          <div className="tn-buyer-cell-sub">
            {row.agent?.city || ""}
          </div>
        </div>
      ),
    },
    {
      key: "customer",
      label: "Customer",
      render: (row) => row.buyer?.name || row.seller?.name || "—",
    },
    {
      key: "dealValue",
      label: "Value",
      render: (row) =>
        row.dealValue != null ? Number(row.dealValue).toLocaleString() : "—",
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status || "new_lead"} />,
    },
    {
      key: "updatedAt",
      label: "Updated",
      render: (row) => formatDate(row.updatedAt || row.createdAt),
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <div className="tn-admin-row-actions">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => openDetail(row)}
          >
            View
          </Button>
          {row.status === "pending_approval" && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setDecisionNote("");
                setDecisionTarget(row);
              }}
            >
              Review
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="tn-admin-page">
      <DashboardHeader
        breadcrumb="Admin Control Panel"
        title="Deal Approvals"
        subtitle="Review deals submitted by agents for completion."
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
          {DEAL_STATUS_OPTIONS.map((filter) => (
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
          placeholder="Search by property..."
          value={search}
          onChange={(event) => {
            setPage(1);
            setSearch(event.target.value);
          }}
          aria-label="Search deals"
        />
      </div>

      <DataTable
        columns={columns}
        data={deals}
        loading={loading}
        emptyTitle="No Deals Found"
        emptyDescription="Deals created by agents will appear here."
      />
      <Pagination
        currentPage={page}
        totalPages={totalPages}
        onPageChange={setPage}
      />

      <Modal
        isOpen={Boolean(detailDeal) || detailLoading}
        onClose={() => setDetailDeal(null)}
        title="Deal Details"
        subtitle={detailDeal?.property?.title || ""}
        closeOnBackdrop
      >
        {detailLoading || !detailDeal ? (
          <ListSkeleton count={4} />
        ) : (
          <DealDetail
            deal={detailDeal}
            role="admin"
            currentUserId={user?._id}
          />
        )}
      </Modal>

      <Modal
        isOpen={Boolean(decisionTarget)}
        onClose={() => {
          if (!deciding) setDecisionTarget(null);
        }}
        title="Review Deal"
        subtitle={
          decisionTarget?.property?.title || "Approve or reject this deal."
        }
        closeOnBackdrop={!deciding}
      >
        <div className="tn-admin-modal-detail">
          <div className="tn-admin-modal-row">
            <span>Agent</span>
            <strong>{decisionTarget?.agent?.name || "—"}</strong>
          </div>
          <div className="tn-admin-modal-row">
            <span>Customer</span>
            <strong>
              {decisionTarget?.buyer?.name ||
                decisionTarget?.seller?.name ||
                "—"}
            </strong>
          </div>
          <div className="tn-admin-modal-row">
            <span>Deal Value</span>
            <strong>
              {decisionTarget?.dealValue != null
                ? Number(decisionTarget.dealValue).toLocaleString()
                : "—"}
            </strong>
          </div>
          <div className="tn-admin-modal-row">
            <span>Notes</span>
            <strong>{decisionTarget?.notes || "—"}</strong>
          </div>
          <div className="tn-field" style={{ marginTop: 12 }}>
            <label className="tn-label" htmlFor="deal-decision-note">
              Review Note (optional)
            </label>
            <textarea
              id="deal-decision-note"
              className="tn-textarea"
              rows={3}
              maxLength={500}
              value={decisionNote}
              onChange={(event) => setDecisionNote(event.target.value)}
              placeholder="Add a note for the agent..."
            />
          </div>
          <div className="tn-admin-row-actions" style={{ marginTop: 16 }}>
            <Button
              variant="danger"
              onClick={() => handleDecision("rejected")}
              loading={deciding}
            >
              Reject Deal
            </Button>
            <Button
              variant="primary"
              onClick={() => handleDecision("approved")}
              loading={deciding}
            >
              Approve Deal
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
