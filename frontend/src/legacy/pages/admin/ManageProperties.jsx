import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import Button from "../../components/common/Button";
import propertyService from "../../services/propertyService";
import { useAuth } from "../../hooks/useAuth";
import { formatListingType } from "../../utils/formatListingType";
import { API_BASE_URL } from "../../services/api";
import { VERIFICATION_DOCUMENT_LABELS } from "../../utils/verificationDocuments";

const STATUS_TABS = [
  "All",
  "Pending",
  "Approved",
  "Rejected",
  "Suspended",
  "Draft",
];
const LISTING_TABS = [
  { value: "all", label: "All Listings" },
  { value: "sale", label: "For Sale" },
  { value: "rent", label: "For Rent" },
];

const formatPrice = (price) =>
  `PKR ${Number(price || 0).toLocaleString("en-PK")}`;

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

const formatLocation = (property) =>
  [property.location?.area, property.location?.city]
    .filter(Boolean)
    .join(", ") || "Location unavailable";

export default function ManageProperties() {
  const location = useLocation();
  const { user } = useAuth();
  const isSuperAdmin = user?.role === "super_admin";
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState(location.state?.successMessage || "");
  const [statusFilter, setStatusFilter] = useState("All");
  const [listingFilter, setListingFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadProperties = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const response = await propertyService.getAdminProperties({
        status: statusFilter === "All" ? "all" : statusFilter.toLowerCase(),
        listingType: listingFilter,
        search: search.trim() || undefined,
      });
      if (!response?.success) {
        throw new Error(response?.message || "Failed to load properties.");
      }
      setProperties(
        Array.isArray(response.properties) ? response.properties : []
      );
    } catch (error) {
      setErrorMsg(
        error?.data?.message || error?.message || "Unable to load properties."
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter, listingFilter, search]);

  useEffect(() => {
    const timer = setTimeout(loadProperties, 300);
    return () => clearTimeout(timer);
  }, [loadProperties]);

  const handleStatusChange = async (property, status) => {
    if (busyId) return;
    setBusyId(property._id);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const response = await propertyService.updateStatus(property._id, status);
      if (!response?.success) {
        throw new Error(response?.message || "Unable to update property.");
      }
      setProperties((previous) =>
        previous.map((row) =>
          row._id === property._id ? { ...row, status } : row
        )
      );
      setSuccessMsg(response.message || `Property marked as ${status}.`);
    } catch (error) {
      setErrorMsg(
        error?.data?.message || error?.message || "Unable to update property."
      );
    } finally {
      setBusyId("");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const response = await propertyService.remove(deleteTarget._id);
      if (!response?.success) {
        throw new Error(response?.message || "Failed to delete property.");
      }
      setProperties((previous) =>
        previous.filter((property) => property._id !== deleteTarget._id)
      );
      setSuccessMsg(response.message);
      setDeleteTarget(null);
    } catch (error) {
      setErrorMsg(
        error?.data?.message || error?.message || "Unable to delete property."
      );
    } finally {
      setDeleting(false);
    }
  };

  const renderActions = (row) => {
    const isBusy = busyId === row._id;
    const actions = [];

    if (row.status === "pending") {
      actions.push(
        <Button
          key="approve"
          variant="primary"
          size="sm"
          disabled={isBusy}
          onClick={() => handleStatusChange(row, "approved")}
        >
          Approve
        </Button>
      );
    }
    if (["approved", "suspended", "rejected", "draft"].includes(row.status)) {
      actions.push(
        <Button
          key="approve"
          variant="primary"
          size="sm"
          disabled={isBusy}
          onClick={() => handleStatusChange(row, "approved")}
        >
          {row.status === "approved" ? "Live" : "Approve"}
        </Button>
      );
    }
    if (row.status === "approved") {
      actions.push(
        <Button
          key="suspend"
          variant="outline"
          size="sm"
          disabled={isBusy}
          onClick={() => handleStatusChange(row, "suspended")}
        >
          Suspend
        </Button>
      );
    }
    if (row.status === "suspended") {
      actions.push(
        <Button
          key="restore"
          variant="outline"
          size="sm"
          disabled={isBusy}
          onClick={() => handleStatusChange(row, "approved")}
        >
          Restore
        </Button>
      );
    }
    if (!["rejected", "draft"].includes(row.status)) {
      actions.push(
        <Button
          key="reject"
          variant="danger"
          size="sm"
          disabled={isBusy}
          onClick={() => handleStatusChange(row, "rejected")}
        >
          Reject
        </Button>
      );
    }
    if (isSuperAdmin) {
      actions.push(
        <Link key="edit" to={`/admin/properties/${row._id}/edit`}>
          <Button variant="secondary" size="sm">
            Edit
          </Button>
        </Link>
      );
    }
    actions.push(
      <Button
        key="delete"
        variant="danger"
        size="sm"
        disabled={isBusy}
        onClick={() => setDeleteTarget(row)}
      >
        Delete
      </Button>
    );

    return <div className="tn-admin-row-actions">{actions}</div>;
  };

  const columns = [
    {
      key: "title",
      label: "Property",
      render: (row) => (
        <div>
          <div className="tn-admin-cell-title">{row.title}</div>
          <div className="tn-admin-cell-sub">{formatLocation(row)}</div>
        </div>
      ),
    },
    {
      key: "listingType",
      label: "Listing",
      render: (row) => formatListingType(row.listingType),
    },
    {
      key: "seller",
      label: "Seller",
      render: (row) => row.seller?.name || "Seller",
    },
    {
      key: "verificationDocuments",
      label: "Documents",
      render: (row) =>
        (row.verificationDocuments || []).length ? (
          <div className="tn-admin-document-links">
            {row.verificationDocuments.map((document) => (
              <a
                key={document.documentType}
                href={`${API_BASE_URL}/properties/${row._id}/verification-documents/${document.documentType}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                {VERIFICATION_DOCUMENT_LABELS[document.documentType] ||
                  "Verification file"}
              </a>
            ))}
          </div>
        ) : (
          "Not provided"
        ),
    },
    {
      key: "price",
      label: "Price",
      render: (row) =>
        `${formatPrice(row.price)}${row.listingType === "rent" ? " / month" : ""}`,
    },
    {
      key: "createdAt",
      label: "Created",
      render: (row) => formatDate(row.createdAt),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: renderActions,
    },
  ];

  return (
    <div className="tn-admin-page">
      <DashboardHeader
        breadcrumb="Admin Control Panel"
        title="Property Listings"
        subtitle="Browse, search, filter, and manage sale and rental properties."
        actions={
          <div className="tn-admin-row-actions">
            {isSuperAdmin && (
              <Link to="/admin/properties/new">
                <Button variant="primary" size="sm">
                  Add Property
                </Button>
              </Link>
            )}
            <Button variant="outline" size="sm" onClick={loadProperties}>
              Refresh
            </Button>
          </div>
        }
      />

      {errorMsg && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="tn-form-alert tn-form-alert--success" role="status">
          {successMsg}
        </div>
      )}

      <div className="tn-admin-toolbar">
        <div className="tn-admin-filter-bar">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              className={`tn-admin-filter-btn ${
                statusFilter === tab ? "is-active" : ""
              }`}
              onClick={() => setStatusFilter(tab)}
            >
              {tab}
            </button>
          ))}
        </div>
        <div className="tn-admin-filter-bar">
          {LISTING_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              className={`tn-admin-filter-btn ${
                listingFilter === tab.value ? "is-active" : ""
              }`}
              onClick={() => setListingFilter(tab.value)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="tn-admin-search-input"
          placeholder="Search by title or location..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Search properties"
        />
      </div>

      <DataTable
        columns={columns}
        data={properties}
        loading={loading}
        emptyTitle="No Properties Found"
        emptyDescription="No properties match the selected filters."
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Property"
        message={`Permanently delete "${deleteTarget?.title || "this property"}" from the platform?`}
        confirmText="Delete"
        variant="danger"
      />
    </div>
  );
}
