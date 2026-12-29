import { useCallback, useEffect, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import Modal from "../../components/common/Modal";
import Button from "../../components/common/Button";
import Select from "../../components/common/Select";
import Pagination from "../../components/common/Pagination";
import { Skeleton } from "../../components/common/Skeleton";
import inquiryService from "../../services/inquiryService";

const FILTERS = ["All", "Pending", "Scheduled", "Resolved"];
const STATUS_OPTIONS = FILTERS.slice(1).map((status) => ({
  value: status.toLowerCase(),
  label: status,
}));
const TYPE_LABELS = {
  private_tour: "Private tour",
  pricing: "Pricing",
  lease_buy: "Lease / buy",
  general: "General inquiry",
};
const PAGE_SIZE = 10;

const formatDate = (date) => {
  if (!date) return "—";
  const parsedDate = new Date(date);
  return Number.isNaN(parsedDate.getTime())
    ? "—"
    : parsedDate.toLocaleDateString("en-PK", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

export default function SellerInquiries() {
  const [inquiries, setInquiries] = useState([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedInquiry, setSelectedInquiry] = useState(null);
  const [nextStatus, setNextStatus] = useState("pending");

  const loadInquiries = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await inquiryService.getSellerInquiries({
        status: statusFilter === "All" ? undefined : statusFilter.toLowerCase(),
        page,
        limit: PAGE_SIZE,
      });

      if (!response?.success) {
        throw new Error(response?.message || "Unable to load inquiries.");
      }

      setInquiries(Array.isArray(response.inquiries) ? response.inquiries : []);
      setTotal(response.total || 0);
      setTotalPages(response.totalPages || 0);
    } catch (loadError) {
      setError(
        loadError?.data?.message ||
          loadError?.message ||
          "Unable to load inquiries."
      );
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    loadInquiries();
  }, [loadInquiries]);

  const openInquiry = (inquiry) => {
    setSelectedInquiry(inquiry);
    setNextStatus(inquiry.status);
    setError("");
    setNotice("");
  };

  const handleStatusUpdate = async () => {
    if (!selectedInquiry || nextStatus === selectedInquiry.status) return;

    setUpdating(true);
    setError("");
    setNotice("");

    try {
      const response = await inquiryService.updateStatus(
        selectedInquiry._id,
        nextStatus
      );
      if (!response?.success || !response.inquiry) {
        throw new Error(response?.message || "Unable to update inquiry status.");
      }

      setSelectedInquiry(response.inquiry);
      setNextStatus(response.inquiry.status);
      setNotice("Inquiry status updated.");
      await loadInquiries();
    } catch (updateError) {
      setError(
        updateError?.data?.message ||
          updateError?.message ||
          "Unable to update inquiry status."
      );
    } finally {
      setUpdating(false);
    }
  };

  const columns = [
    {
      key: "name",
      label: "Prospect",
      render: (inquiry) => (
        <div>
          <div className="tn-seller-cell-title">{inquiry.name}</div>
          <div className="tn-seller-cell-sub">
            {[inquiry.phone, inquiry.email].filter(Boolean).join(" · ")}
          </div>
        </div>
      ),
    },
    {
      key: "property",
      label: "Property",
      render: (inquiry) => inquiry.property?.title || "Property unavailable",
    },
    {
      key: "inquiryType",
      label: "Request",
      render: (inquiry) => TYPE_LABELS[inquiry.inquiryType] || "General inquiry",
    },
    {
      key: "createdAt",
      label: "Received",
      render: (inquiry) => formatDate(inquiry.createdAt),
    },
    {
      key: "status",
      label: "Status",
      render: (inquiry) => <StatusBadge status={inquiry.status} />,
    },
    {
      key: "actions",
      label: "Details",
      align: "right",
      render: (inquiry) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={(event) => {
            event.stopPropagation();
            openInquiry(inquiry);
          }}
        >
          Open
        </Button>
      ),
    },
  ];

  return (
    <div className="tn-seller-page">
      <DashboardHeader
        breadcrumb="Seller & Agent Portal"
        title="Client Inquiries"
        subtitle="Review buyer requests, read their messages, and update follow-up status."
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

      <div className="tn-seller-filter-bar" aria-label="Filter inquiries by status">
        {FILTERS.map((filter) => (
          <button
            key={filter}
            type="button"
            className={`tn-seller-filter-btn ${
              statusFilter === filter ? "is-active" : ""
            }`}
            aria-pressed={statusFilter === filter}
            onClick={() => {
              setStatusFilter(filter);
              setPage(1);
              setNotice("");
            }}
          >
            {filter}
          </button>
        ))}
      </div>

      <div className="tn-seller-panel">
        <div className="tn-seller-panel-header">
          <h2>
            {loading ? (
              <Skeleton className="tn-skeleton-line" style={{ width: 120, height: 18 }} />
            ) : (
              `${total} inquiries`
            )}
          </h2>
        </div>
        <DataTable
          columns={columns}
          data={inquiries}
          loading={loading}
          emptyTitle="No inquiries yet"
          emptyDescription="Buyer messages and viewing requests for your properties will appear here."
        />
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </div>

      <Modal
        isOpen={Boolean(selectedInquiry)}
        onClose={() => {
          if (!updating) setSelectedInquiry(null);
        }}
        title={selectedInquiry?.name || "Inquiry details"}
        subtitle={selectedInquiry?.property?.title || "Property inquiry"}
        size="md"
        closeOnBackdrop={!updating}
      >
        {selectedInquiry && (
          <div className="tn-seller-modal-detail">
            <div className="tn-seller-modal-row">
              <span>Phone</span>
              <strong>{selectedInquiry.phone}</strong>
            </div>
            {selectedInquiry.email && (
              <div className="tn-seller-modal-row">
                <span>Email</span>
                <strong>{selectedInquiry.email}</strong>
              </div>
            )}
            <div className="tn-seller-modal-row">
              <span>Request type</span>
              <strong>
                {TYPE_LABELS[selectedInquiry.inquiryType] || "General inquiry"}
              </strong>
            </div>
            <div className="tn-seller-modal-row">
              <span>Received</span>
              <strong>{formatDate(selectedInquiry.createdAt)}</strong>
            </div>
            <div className="tn-seller-modal-notes">
              <span>Message</span>
              <p>{selectedInquiry.message}</p>
            </div>
            <Select
              label="Inquiry status"
              name="inquiryStatus"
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
            {notice && (
              <div className="tn-form-alert tn-form-alert--success" role="status">
                {notice}
              </div>
            )}
            <Button
              type="button"
              variant="primary"
              loading={updating}
              disabled={nextStatus === selectedInquiry.status}
              onClick={handleStatusUpdate}
            >
              Save status
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
