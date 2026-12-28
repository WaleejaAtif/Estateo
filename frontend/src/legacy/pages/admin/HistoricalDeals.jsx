import { useCallback, useEffect, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import Pagination from "../../components/common/Pagination";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import Select from "../../components/common/Select";
import Modal from "../../components/common/Modal";
import Loader from "../../components/common/Loader";
import adminService from "../../services/adminService";
import { useAuth } from "../../hooks/useAuth";

const PAGE_SIZE = 10;

const PROPERTY_TYPES = [
  { value: "", label: "All property types" },
  { value: "house", label: "House" },
  { value: "apartment", label: "Apartment" },
  { value: "villa", label: "Villa" },
  { value: "commercial", label: "Commercial" },
  { value: "plot", label: "Plot" },
  { value: "farmhouse", label: "Farmhouse" },
];

const LISTING_TYPES = [
  { value: "", label: "Sale and rent" },
  { value: "sale", label: "Sale" },
  { value: "rent", label: "Rent" },
];

const SORT_OPTIONS = [
  { value: "completedAt:desc", label: "Completion date (newest)" },
  { value: "completedAt:asc", label: "Completion date (oldest)" },
  { value: "createdAt:desc", label: "Deal created (newest)" },
  { value: "createdAt:asc", label: "Deal created (oldest)" },
  { value: "dealValue:desc", label: "Closing price (high to low)" },
  { value: "dealValue:asc", label: "Closing price (low to high)" },
];

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-PK", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

const formatAmount = (value) =>
  value == null ? "—" : `PKR ${Number(value).toLocaleString("en-PK")}`;

const completionDate = (deal) =>
  deal.reviewedAt ||
  [...(deal.history || [])].reverse().find((entry) => entry.status === "completed")?.changedAt ||
  (deal.status === "completed" ? deal.updatedAt : null);

const cancellationEntry = (deal) =>
  [...(deal.history || [])]
    .reverse()
    .find((entry) => ["cancelled", "rejected"].includes(entry.status));

const personLabel = (person) =>
  [person?.name, person?.email, person?.phone].filter(Boolean).join(" • ") || "—";

export default function HistoricalDeals() {
  const { user } = useAuth();
  const [deals, setDeals] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [propertyType, setPropertyType] = useState("");
  const [listingType, setListingType] = useState("");
  const [sort, setSort] = useState("completedAt:desc");
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [detailDeal, setDetailDeal] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadDeals = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [sortBy, order] = sort.split(":");
      const response = await adminService.getAdminDeals({
        page,
        limit: PAGE_SIZE,
        search: search.trim() || undefined,
        propertyType: propertyType || undefined,
        listingType: listingType || undefined,
        sort: sortBy,
        order,
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load completed deals.");
      }
      setDeals(Array.isArray(response.deals) ? response.deals : []);
      setTotalPages(Math.max(1, response.pagination?.totalPages || 1));
    } catch (loadError) {
      setError(loadError?.data?.message || loadError?.message || "Unable to load completed deals.");
    } finally {
      setLoading(false);
    }
  }, [page, search, propertyType, listingType, sort]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadDeals();
    });
    return () => {
      active = false;
    };
  }, [loadDeals]);

  const openDetail = async (deal) => {
    setDetailLoading(true);
    setDetailDeal(deal);
    setError("");
    try {
      const response = await adminService.getAdminDeal(deal._id);
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load deal details.");
      }
      setDetailDeal(response.deal);
    } catch (detailError) {
      setError(detailError?.data?.message || detailError?.message || "Unable to load deal details.");
    } finally {
      setDetailLoading(false);
    }
  };

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    setError("");
    setSuccess("");
    try {
      await adminService.downloadHistoricalDeals();
      setSuccess("Historical deals workbook downloaded.");
    } catch (exportError) {
      setError(exportError?.message || "Unable to download the historical deals workbook.");
    } finally {
      setExporting(false);
    }
  };

  const columns = [
    {
      key: "id",
      label: "Deal / Property ID",
      render: (row) => (
        <div>
          <div className="tn-admin-cell-title">{String(row._id)}</div>
          <div className="tn-admin-cell-sub">{String(row.property?._id || row.property || "—")}</div>
        </div>
      ),
    },
    {
      key: "property",
      label: "Property",
      render: (row) => (
        <div>
          <div className="tn-admin-cell-title">{row.property?.title || "Property unavailable"}</div>
          <div className="tn-admin-cell-sub">
            {[row.property?.propertyType, row.property?.listingType, row.property?.location?.city]
              .filter(Boolean)
              .join(" • ") || "—"}
          </div>
        </div>
      ),
    },
    {
      key: "size",
      label: "Size",
      render: (row) => row.property?.area?.value != null
        ? `${row.property.area.value} ${row.property.area.unit || ""}`.trim()
        : "—",
    },
    { key: "createdAt", label: "Created", render: (row) => formatDate(row.createdAt) },
    { key: "completedAt", label: "Completed", render: (row) => formatDate(completionDate(row)) },
    { key: "originalPrice", label: "Original Price", render: (row) => formatAmount(row.property?.price) },
    { key: "dealValue", label: "Closing Price", render: (row) => formatAmount(row.dealValue) },
    {
      key: "parties",
      label: "Buyer / Seller / Agent",
      render: (row) => (
        <div>
          <div className="tn-admin-cell-title">{row.buyer?.name || "—"} / {row.seller?.name || "—"}</div>
          <div className="tn-admin-cell-sub">Agent: {row.agent?.name || "—"}</div>
        </div>
      ),
    },
    { key: "paymentMethods", label: "Payment Method", render: (row) => row.paymentMethods || "Not recorded" },
    { key: "status", label: "Status", render: (row) => <StatusBadge status={row.status || "completed"} /> },
    {
      key: "actions",
      label: "",
      align: "right",
      render: (row) => (
        <Button variant="secondary" size="sm" onClick={() => openDetail(row)}>
          Details
        </Button>
      ),
    },
  ];

  const property = detailDeal?.property || {};
  const cancellation = detailDeal ? cancellationEntry(detailDeal) : null;

  return (
    <div className="tn-admin-page">
      <DashboardHeader
        breadcrumb="Admin Control Panel"
        title="Historical Deals"
        subtitle="Completed deals from the last two months. The original deal approval queue remains under Deal Approvals."
        actions={user?.role === "super_admin" ? (
          <Button variant="primary" size="sm" onClick={handleExport} loading={exporting}>
            Download Excel
          </Button>
        ) : null}
      />

      <div className="tn-admin-toolbar">
        <div className="tn-admin-filter-bar">
          <Select
            label="Property type"
            name="propertyType"
            options={PROPERTY_TYPES}
            value={propertyType}
            onChange={(event) => {
              setPage(1);
              setPropertyType(event.target.value);
            }}
          />
          <Select
            label="Listing type"
            name="listingType"
            options={LISTING_TYPES}
            value={listingType}
            onChange={(event) => {
              setPage(1);
              setListingType(event.target.value);
            }}
          />
          <Select
            label="Sort by"
            name="sort"
            options={SORT_OPTIONS}
            value={sort}
            onChange={(event) => setSort(event.target.value)}
          />
        </div>
        <Input
          type="search"
          name="search"
          aria-label="Search completed deals"
          placeholder="Search property, party, agent, or deal ID..."
          value={search}
          onChange={(event) => {
            setPage(1);
            setSearch(event.target.value);
          }}
        />
      </div>

      {error && <div className="tn-form-alert tn-form-alert--error" role="alert">{error}</div>}
      {success && <div className="tn-form-alert tn-form-alert--success" role="status">{success}</div>}

      {loading ? (
        <Loader text="Loading completed deals..." />
      ) : (
        <DataTable
          columns={columns}
          data={deals}
          emptyTitle="No Completed Deals"
          emptyDescription="Completed deals from the last two months will appear here."
        />
      )}
      <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />

      <Modal
        isOpen={Boolean(detailDeal)}
        onClose={() => !detailLoading && setDetailDeal(null)}
        title="Completed Deal Details"
        subtitle={detailDeal?.property?.title || ""}
        closeOnBackdrop={!detailLoading}
      >
        {detailLoading ? <Loader text="Loading deal details..." /> : detailDeal && (
          <div>
            <div className="tn-admin-modal-detail">
              <div className="tn-admin-modal-row"><span>Deal ID</span><strong>{String(detailDeal._id)}</strong></div>
              <div className="tn-admin-modal-row"><span>Property ID</span><strong>{String(property._id || detailDeal.property || "—")}</strong></div>
              <div className="tn-admin-modal-row"><span>Property Type / Listing</span><strong>{[property.propertyType, property.listingType].filter(Boolean).join(" / ") || "—"}</strong></div>
              <div className="tn-admin-modal-row"><span>Location</span><strong>{[property.location?.address, property.location?.area, property.location?.sectorBlock, property.location?.city].filter(Boolean).join(", ") || "—"}</strong></div>
              <div className="tn-admin-modal-row"><span>Property Size</span><strong>{property.area?.value != null ? `${property.area.value} ${property.area.unit || ""}` : "—"}</strong></div>
              <div className="tn-admin-modal-row"><span>Deal Created</span><strong>{formatDate(detailDeal.createdAt)}</strong></div>
              <div className="tn-admin-modal-row"><span>Deal Completed</span><strong>{formatDate(completionDate(detailDeal))}</strong></div>
              <div className="tn-admin-modal-row"><span>Original Price</span><strong>{formatAmount(property.price)}</strong></div>
              <div className="tn-admin-modal-row"><span>Final Closing Price</span><strong>{formatAmount(detailDeal.dealValue)}</strong></div>
              <div className="tn-admin-modal-row"><span>Deal Status</span><strong>{detailDeal.status || "—"}</strong></div>
              <div className="tn-admin-modal-row"><span>Payment Method</span><strong>{detailDeal.paymentMethods || "Not recorded"}</strong></div>
              <div className="tn-admin-modal-row"><span>Agent</span><strong>{personLabel(detailDeal.agent)}</strong></div>
              <div className="tn-admin-modal-row"><span>Buyer</span><strong>{personLabel(detailDeal.buyer)}</strong></div>
              <div className="tn-admin-modal-row"><span>Seller</span><strong>{personLabel(detailDeal.seller)}</strong></div>
              {(detailDeal.status === "cancelled" || detailDeal.status === "rejected") && (
                <>
                  <div className="tn-admin-modal-row"><span>Cancellation Date</span><strong>{formatDate(cancellation?.changedAt || detailDeal.reviewedAt)}</strong></div>
                  <div className="tn-admin-modal-row"><span>Cancellation / Review Reason</span><strong>{cancellation?.note || detailDeal.reviewNote || "—"}</strong></div>
                </>
              )}
              {detailDeal.notes && <div className="tn-admin-modal-row"><span>Notes</span><strong>{detailDeal.notes}</strong></div>}
              {detailDeal.negotiationDetails && <div className="tn-admin-modal-row"><span>Negotiation Details</span><strong>{detailDeal.negotiationDetails}</strong></div>}
            </div>

            <h4 style={{ margin: "16px 0 8px" }}>Offer History</h4>
            {(detailDeal.offers || []).length ? (
              <table className="tn-table" style={{ width: "100%" }}>
                <thead><tr><th>Offer</th><th>From</th><th>Status</th><th>Date</th><th>Note</th></tr></thead>
                <tbody>{detailDeal.offers.map((offer) => (
                  <tr key={offer._id}>
                    <td>{formatAmount(offer.amount)}</td>
                    <td>{offer.proposedBy?.name || offer.proposedByRole || "—"}</td>
                    <td>{offer.status || "—"}</td>
                    <td>{formatDate(offer.createdAt)}</td>
                    <td>{offer.note || "—"}</td>
                  </tr>
                ))}</tbody>
              </table>
            ) : <p>No recorded offers.</p>}

            <h4 style={{ margin: "16px 0 8px" }}>Payment Records</h4>
            {(detailDeal.paymentRecords || []).length ? (
              <table className="tn-table" style={{ width: "100%" }}>
                <thead><tr><th>Method</th><th>Amount</th><th>Status</th><th>Reference</th><th>Date</th></tr></thead>
                <tbody>{detailDeal.paymentRecords.map((payment) => (
                  <tr key={payment._id}>
                    <td>{payment.method || "—"}</td>
                    <td>{formatAmount(payment.amount)}</td>
                    <td>{payment.status || "—"}</td>
                    <td>{payment.transactionReference || "—"}</td>
                    <td>{formatDate(payment.createdAt)}</td>
                  </tr>
                ))}</tbody>
              </table>
            ) : <p>No recorded payment transactions.</p>}

            <h4 style={{ margin: "16px 0 8px" }}>Related Documents</h4>
            {(detailDeal.documents || []).length ? (
              <div>
                {detailDeal.documents.map((document) => (
                  <div className="tn-admin-modal-row" key={document._id}>
                    <a href={document.url} target="_blank" rel="noreferrer">{document.name || "Deal document"}</a>
                    <span>{formatDate(document.uploadedAt)}</span>
                  </div>
                ))}
              </div>
            ) : <p>No documents attached.</p>}

            {(detailDeal.history || []).length > 0 && (
              <>
                <h4 style={{ margin: "16px 0 8px" }}>Deal Status History</h4>
                {detailDeal.history.map((entry) => (
                  <div className="tn-admin-modal-row" key={entry._id}>
                    <span>{entry.status || "—"}{entry.note ? ` — ${entry.note}` : ""}</span>
                    <span>{formatDate(entry.changedAt)}</span>
                  </div>
                ))}
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
