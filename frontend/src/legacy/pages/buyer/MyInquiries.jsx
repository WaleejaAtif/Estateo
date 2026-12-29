import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import Modal from "../../components/common/Modal";
import Button from "../../components/common/Button";
import Pagination from "../../components/common/Pagination";
import { Skeleton } from "../../components/common/Skeleton";
import inquiryService from "../../services/inquiryService";

const FILTERS = ["All", "Pending", "Scheduled", "Resolved"];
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

const getLocation = (property) =>
  [property?.location?.area, property?.location?.city]
    .filter(Boolean)
    .join(", ") || "Location unavailable";

export default function MyInquiries() {
  const [inquiries, setInquiries] = useState([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedInquiry, setSelectedInquiry] = useState(null);

  const loadInquiries = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await inquiryService.getMyInquiries({
        status: statusFilter === "All" ? undefined : statusFilter.toLowerCase(),
        page,
        limit: PAGE_SIZE,
      });

      if (!response?.success) {
        throw new Error(response?.message || "Unable to load your inquiries.");
      }

      setInquiries(Array.isArray(response.inquiries) ? response.inquiries : []);
      setTotal(response.total || 0);
      setTotalPages(response.totalPages || 0);
    } catch (loadError) {
      setError(
        loadError?.data?.message ||
          loadError?.message ||
          "Unable to load your inquiries."
      );
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    loadInquiries();
  }, [loadInquiries]);

  const columns = [
    {
      key: "property",
      label: "Property",
      render: (inquiry) => (
        <div>
          <div className="tn-buyer-cell-title">
            {inquiry.property?._id ? (
              <Link to={`/properties/${inquiry.property._id}`}>
                {inquiry.property?.title || "Property details"}
              </Link>
            ) : (
              inquiry.property?.title || "Property unavailable"
            )}
          </div>
          <div className="tn-buyer-cell-sub">{getLocation(inquiry.property)}</div>
        </div>
      ),
    },
    {
      key: "inquiryType",
      label: "Request",
      render: (inquiry) => TYPE_LABELS[inquiry.inquiryType] || "General inquiry",
    },
    {
      key: "createdAt",
      label: "Date",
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
            setSelectedInquiry(inquiry);
          }}
        >
          View
        </Button>
      ),
    },
  ];

  return (
    <div className="tn-buyer-page">
      <DashboardHeader
        breadcrumb="Buyer Portal"
        title="My Inquiries"
        subtitle="Track your property questions and viewing requests."
        actions={
          <Link to="/properties">
            <Button variant="primary" size="md">
              Browse properties
            </Button>
          </Link>
        }
      />

      {error && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {error}
        </div>
      )}

      <div className="tn-buyer-filter-bar" aria-label="Filter inquiries by status">
        {FILTERS.map((filter) => (
          <button
            key={filter}
            type="button"
            className={`tn-buyer-filter-btn ${
              statusFilter === filter ? "is-active" : ""
            }`}
            aria-pressed={statusFilter === filter}
            onClick={() => {
              setStatusFilter(filter);
              setPage(1);
            }}
          >
            {filter}
          </button>
        ))}
      </div>

      <div className="tn-buyer-panel">
        <div className="tn-buyer-panel-header">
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
          emptyTitle="No inquiries found"
          emptyDescription="Inquiries sent while signed in to this buyer account will appear here."
        />
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </div>

      <Modal
        isOpen={Boolean(selectedInquiry)}
        onClose={() => setSelectedInquiry(null)}
        title={selectedInquiry?.property?.title || "Inquiry details"}
        subtitle={getLocation(selectedInquiry?.property)}
        size="md"
      >
        {selectedInquiry && (
          <div className="tn-buyer-modal-detail">
            <div className="tn-buyer-modal-row">
              <span>Request type</span>
              <strong>
                {TYPE_LABELS[selectedInquiry.inquiryType] || "General inquiry"}
              </strong>
            </div>
            <div className="tn-buyer-modal-row">
              <span>Sent</span>
              <strong>{formatDate(selectedInquiry.createdAt)}</strong>
            </div>
            <div className="tn-buyer-modal-row">
              <span>Status</span>
              <StatusBadge status={selectedInquiry.status} />
            </div>
            {selectedInquiry.seller && (
              <div className="tn-buyer-modal-row">
                <span>Seller</span>
                <strong>{selectedInquiry.seller.name}</strong>
              </div>
            )}
            {selectedInquiry.seller?.phone && (
              <div className="tn-buyer-modal-row">
                <span>Seller phone</span>
                <strong>{selectedInquiry.seller.phone}</strong>
              </div>
            )}
            {selectedInquiry.property?.assignedAgent?.status === "active" ? (
              <div className="tn-buyer-agent-contact">
                <h3>
                  Assigned{" "}
                  {selectedInquiry.property.assignedAgent.agentType === "rent"
                    ? "Rental Agent"
                    : "Sale Agent"}
                </h3>
                <strong>{selectedInquiry.property.assignedAgent.name}</strong>
                {selectedInquiry.property.assignedAgent.phone && (
                  <a
                    href={`tel:${selectedInquiry.property.assignedAgent.phone}`}
                  >
                    Call {selectedInquiry.property.assignedAgent.phone}
                  </a>
                )}
                {selectedInquiry.property.assignedAgent.whatsapp && (
                  <a
                    href={`https://wa.me/${selectedInquiry.property.assignedAgent.whatsapp.replace(/\D/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    WhatsApp
                  </a>
                )}
                {selectedInquiry.property.assignedAgent.email && (
                  <a
                    href={`mailto:${selectedInquiry.property.assignedAgent.email}`}
                  >
                    Email agent
                  </a>
                )}
              </div>
            ) : (
              <div className="tn-buyer-agent-contact">
                <h3>Property Contact</h3>
                <strong>
                  {selectedInquiry.seller?.name || "Property owner"}
                </strong>
                {selectedInquiry.seller?.phone && (
                  <a href={`tel:${selectedInquiry.seller.phone}`}>
                    Call {selectedInquiry.seller.phone}
                  </a>
                )}
                {selectedInquiry.seller?.email && (
                  <a href={`mailto:${selectedInquiry.seller.email}`}>
                    Email property owner
                  </a>
                )}
              </div>
            )}
            {selectedInquiry.property?._id && (
              <Link to={`/properties/${selectedInquiry.property._id}`}>
                View full property details
              </Link>
            )}
            <div className="tn-buyer-modal-notes">
              <span>Your message</span>
              <p>{selectedInquiry.message}</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
