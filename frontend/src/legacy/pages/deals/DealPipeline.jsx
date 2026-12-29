import { useCallback, useEffect, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import Pagination from "../../components/common/Pagination";
import Button from "../../components/common/Button";
import Modal from "../../components/common/Modal";
import { ListSkeleton } from "../../components/common/Skeleton";
import DealDetail from "../../components/deals/DealDetail";
import dealService from "../../services/dealService";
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

export default function DealPipeline() {
  const { user } = useAuth();
  const role = user?.role === "seller" ? "seller" : "buyer";
  const [deals, setDeals] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [detailDeal, setDetailDeal] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadDeals = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await dealService.getMyDeals({
        page,
        limit: PAGE_SIZE,
        status: statusFilter === "all" ? undefined : statusFilter,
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
  }, [page, statusFilter]);

  useEffect(() => {
    loadDeals();
  }, [loadDeals]);

  const openDetail = async (deal) => {
    setDetailLoading(true);
    setError("");
    try {
      const response = await dealService.getDeal(deal._id);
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

  const refreshDetail = async () => {
    if (!detailDeal?._id) return;
    const response = await dealService.getDeal(detailDeal._id);
    if (response?.success) setDetailDeal(response.deal);
    await loadDeals();
  };

  const counterpartyLabel = (row) =>
    role === "buyer"
      ? row.agent?.name || row.seller?.name || "—"
      : row.agent?.name || row.buyer?.name || "—";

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
      key: "counterparty",
      label: role === "buyer" ? "Agent / Seller" : "Agent / Buyer",
      render: (row) => (
        <div className="tn-buyer-cell-title">{counterpartyLabel(row)}</div>
      ),
    },
    {
      key: "dealValue",
      label: "Value",
      render: (row) =>
        row.dealValue != null
          ? `PKR ${Number(row.dealValue).toLocaleString()}`
          : "—",
    },
    {
      key: "confirmations",
      label: "Confirmations",
      render: (row) => (
        <span className="tn-buyer-cell-sub">
          B{row.buyerConfirmed ? "✓" : "·"} S{row.sellerConfirmed ? "✓" : "·"}
        </span>
      ),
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
      label: "",
      align: "right",
      render: (row) => (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => openDetail(row)}
        >
          View
        </Button>
      ),
    },
  ];

  const isSeller = role === "seller";

  return (
    <div className="tn-buyer-page">
      <DashboardHeader
        breadcrumb={isSeller ? "Seller Portal" : "Buyer Portal"}
        title={isSeller ? "My Deals" : "My Deals"}
        subtitle={
          isSeller
            ? "Track deals on your properties — offers, visits, and confirmations."
            : "Track your property deals — offers, visits, and confirmations."
        }
      />

      {error && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {error}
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
      </div>

      <div className="tn-buyer-panel">
        <DataTable
          columns={columns}
          data={deals}
          loading={loading}
          emptyTitle="No Deals Yet"
          emptyDescription={
            isSeller
              ? "Deals created by agents for your properties will appear here."
              : "When an agent creates a deal for you, it will appear here."
          }
        />
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </div>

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
            role={role}
            currentUserId={user?._id}
            onChanged={refreshDetail}
            onClose={() => setDetailDeal(null)}
          />
        )}
      </Modal>
    </div>
  );
}
