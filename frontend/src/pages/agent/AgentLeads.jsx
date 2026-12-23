import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import Pagination from "../../components/common/Pagination";
import Button from "../../components/common/Button";
import agentService from "../../services/agentService";

const PAGE_SIZE = 10;
const STATUS_OPTIONS = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "scheduled", label: "Scheduled" },
  { value: "resolved", label: "Resolved" },
];

const LEAD_TYPE_OPTIONS = [
  { value: "all", label: "All Types" },
  { value: "buyer", label: "Buyer" },
  { value: "seller", label: "Seller" },
  { value: "guest", label: "Guest" },
];

const leadTypeOf = (row) => {
  if (row.inquirerRole) return row.inquirerRole;
  return row.buyer ? "buyer" : "guest";
};

const LEAD_TYPE_LABELS = { buyer: "Buyer", seller: "Seller", guest: "Guest" };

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

export default function AgentLeads() {
  const navigate = useNavigate();
  const [inquiries, setInquiries] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [status, setStatus] = useState("all");
  const [leadType, setLeadType] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState("");

  const loadInquiries = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await agentService.getInquiries({
        page,
        limit: PAGE_SIZE,
        status,
        leadType: leadType === "all" ? undefined : leadType,
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load leads.");
      }
      setInquiries(
        Array.isArray(response.inquiries) ? response.inquiries : []
      );
      setTotalPages(Math.max(1, response.pagination?.totalPages || 1));
    } catch (loadError) {
      setError(
        loadError?.data?.message || loadError?.message || "Unable to load leads."
      );
    } finally {
      setLoading(false);
    }
  }, [page, status, leadType]);

  useEffect(() => {
    loadInquiries();
  }, [loadInquiries]);

  const handleStatusChange = async (inquiry, nextStatus) => {
    if (updatingId) return;
    setUpdatingId(inquiry._id);
    setError("");
    try {
      const response = await agentService.updateInquiryStatus(
        inquiry._id,
        nextStatus
      );
      if (!response?.success) {
        throw new Error(response?.message || "Unable to update lead.");
      }
      await loadInquiries();
    } catch (updateError) {
      setError(
        updateError?.data?.message ||
          updateError?.message ||
          "Unable to update lead."
      );
    } finally {
      setUpdatingId("");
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
      key: "leadType",
      label: "Type",
      render: (row) => (
        <StatusBadge status={LEAD_TYPE_LABELS[leadTypeOf(row)] || "Guest"} />
      ),
    },
    {
      key: "customer",
      label: "Customer",
      render: (row) => (
        <div>
          <div className="tn-buyer-cell-title">
            {row.inquirer?.name || row.buyer?.name || row.name || "Guest"}
          </div>
          <div className="tn-buyer-cell-sub">
            {row.inquirer?.phone || row.buyer?.phone || row.phone || row.inquirer?.email || row.buyer?.email || row.email || "—"}
          </div>
        </div>
      ),
    },
    {
      key: "message",
      label: "Message",
      render: (row) => (
        <span className="tn-buyer-cell-sub">
          {String(row.message || "").slice(0, 90)}
          {String(row.message || "").length > 90 ? "…" : ""}
        </span>
      ),
    },
    {
      key: "createdAt",
      label: "Received",
      render: (row) => formatDate(row.createdAt),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status || "pending"} />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <div className="tn-admin-row-actions">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              navigate("/agent/visits", { state: { inquiry: row } })
            }
          >
            Schedule Visit
          </Button>
          {row.status !== "scheduled" && (
            <Button
              variant="outline"
              size="sm"
              disabled={updatingId === row._id}
              onClick={() => handleStatusChange(row, "scheduled")}
            >
              Schedule
            </Button>
          )}
          {row.status !== "resolved" && (
            <Button
              variant="primary"
              size="sm"
              disabled={updatingId === row._id}
              onClick={() => handleStatusChange(row, "resolved")}
            >
              Resolve
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="tn-buyer-page">
      <DashboardHeader
        breadcrumb="Agent Portal"
        title="Leads"
        subtitle="Inquiries received on your assigned properties — buyers, sellers, and guests."
      />

      {error && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {error}
        </div>
      )}

      <div className="tn-admin-toolbar">
        <div className="tn-admin-filter-bar">
          {STATUS_OPTIONS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              className={`tn-admin-filter-btn ${
                status === filter.value ? "is-active" : ""
              }`}
              onClick={() => {
                setPage(1);
                setStatus(filter.value);
              }}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <div className="tn-admin-filter-bar">
          {LEAD_TYPE_OPTIONS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              className={`tn-admin-filter-btn ${
                leadType === filter.value ? "is-active" : ""
              }`}
              onClick={() => {
                setPage(1);
                setLeadType(filter.value);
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
          data={inquiries}
          loading={loading}
          emptyTitle="No Leads Yet"
          emptyDescription="Inquiries on your assigned properties will appear here."
        />
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}
