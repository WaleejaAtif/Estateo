import { useState, useMemo, useCallback, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import Button from "../../components/common/Button";
import propertyService from "../../services/propertyService";
import { formatListingType } from "../../utils/formatListingType";

const STATUS_TABS = ["All", "Approved", "Pending", "Rejected", "Draft"];

function formatPrice(price, currency = "PKR") {
  if (!price && price !== 0) return "—";
  return `${currency} ${Number(price).toLocaleString("en-US")}`;
}

export default function MyProperties() {
  const navigate = useNavigate();
  const location = useLocation();
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState(
    location.state?.successMessage || ""
  );
  const [statusFilter, setStatusFilter] = useState("All");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [submittingId, setSubmittingId] = useState(null);

  const loadProperties = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const response = await propertyService.getMyProperties();
      if (!response?.success) {
        throw new Error(response?.message || "Failed to load your properties.");
      }
      setProperties(
        Array.isArray(response.properties) ? response.properties : []
      );
    } catch (error) {
      setErrorMsg(
        error?.data?.message ||
          error?.message ||
          "Unable to load your properties."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProperties();
  }, [loadProperties]);

  const visibleProperties = useMemo(() => {
    if (statusFilter === "All") return properties;
    return properties.filter(
      (item) =>
        item.status?.toLowerCase() === statusFilter.toLowerCase()
    );
  }, [properties, statusFilter]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    setDeletingId(deleteTarget._id);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const response = await propertyService.remove(deleteTarget._id);
      if (!response?.success) {
        throw new Error(response?.message || "Failed to delete property.");
      }

      setProperties((previous) =>
        previous.filter((item) => item._id !== deleteTarget._id)
      );
      setSuccessMsg(response.message);
      setDeleteTarget(null);
    } catch (error) {
      setDeleteTarget(null);
      setErrorMsg(
        error?.data?.message ||
          error?.message ||
          "Unable to delete property."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleSubmitForApproval = async (property) => {
    setSubmittingId(property._id);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const response = await propertyService.submitForApproval(property._id);
      if (!response?.success) {
        throw new Error(response?.message || "Failed to submit property.");
      }

      setProperties((previous) =>
        previous.map((item) =>
          item._id === property._id
            ? { ...item, status: response.property?.status || "pending" }
            : item
        )
      );
      setSuccessMsg(response.message);
    } catch (error) {
      setErrorMsg(
        error?.data?.message ||
          error?.message ||
          "Unable to submit property for approval."
      );
    } finally {
      setSubmittingId(null);
    }
  };

  const columns = [
    {
      key: "title",
      label: "Property",
      render: (row) => (
        <div>
          <div className="tn-seller-cell-title">{row.title}</div>
          <div className="tn-seller-cell-sub">
            {[
              row.location?.area,
              row.location?.city,
            ]
              .filter(Boolean)
              .join(", ") || "Location unavailable"}{" "}
            · {row.propertyType} · {formatListingType(row.listingType)}
          </div>
        </div>
      ),
    },
    {
      key: "price",
      label: "Price",
      render: (row) =>
        `${formatPrice(row.price, row.currency)}${row.listingType === "rent" ? " / month" : ""}`,
    },
    {
      key: "assignedAgent",
      label: "Assigned Agent",
      render: (row) =>
        row.assignedAgent ? (
          <div className="tn-seller-property-agent">
            {row.assignedAgent.profileImage ? (
              <img src={row.assignedAgent.profileImage} alt="" />
            ) : (
              <span aria-hidden="true">
                {(row.assignedAgent.name || "A").slice(0, 1).toUpperCase()}
              </span>
            )}
            <div>
              <strong>{row.assignedAgent.name}</strong>
              <small>
                {row.listingType === "rent" ? "Rental Agent" : "Sale Agent"}
              </small>
            </div>
          </div>
        ) : (
          <span className="tn-seller-cell-sub">Awaiting assignment</span>
        ),
    },
    { key: "inquiries", label: "Leads", align: "center" },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <div className="tn-seller-row-actions">
          <Button
            variant="outline"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/seller/edit-property/${row._id}`);
            }}
          >
            Edit
          </Button>
          {["draft", "rejected"].includes(row.status?.toLowerCase()) && (
            <Button
              variant="primary"
              size="sm"
              loading={submittingId === row._id}
              onClick={(e) => {
                e.stopPropagation();
                handleSubmitForApproval(row);
              }}
            >
              Submit for Review
            </Button>
          )}
          <Button
            variant="danger"
            size="sm"
            disabled={deletingId === row._id}
            onClick={(e) => {
              e.stopPropagation();
              setDeleteTarget(row);
            }}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="tn-seller-page">
      <DashboardHeader
        breadcrumb="Seller & Agent Portal"
        title="My Properties"
        subtitle="View, edit, or remove your submitted property listings."
        actions={
          <Link to="/seller/add-property">
            <Button variant="primary" size="md">
              + Add Property
            </Button>
          </Link>
        }
      />

      {successMsg && (
        <div className="tn-form-alert tn-form-alert--success" role="status">
          {successMsg}
        </div>
      )}
      {errorMsg && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {errorMsg}
        </div>
      )}

      <div className="tn-seller-filter-bar">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            className={`tn-seller-filter-btn ${
              statusFilter === tab ? "is-active" : ""
            }`}
            onClick={() => setStatusFilter(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      <DataTable
        columns={columns}
        data={visibleProperties}
        loading={loading}
        emptyTitle="No Properties Found"
        emptyDescription="No listings match the selected filter."
        emptyActionLabel="Add New Property"
        onEmptyAction={() => navigate("/seller/add-property")}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Property Listing"
        message={`Are you sure you want to permanently remove "${deleteTarget?.title || "this listing"}"?`}
        confirmText="Delete Listing"
        variant="danger"
        loading={Boolean(deletingId)}
      />
    </div>
  );
}