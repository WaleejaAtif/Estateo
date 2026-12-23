import { useCallback, useEffect, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import Button from "../../components/common/Button";
import propertyService from "../../services/propertyService";
import { formatListingType } from "../../utils/formatListingType";
import { API_BASE_URL } from "../../services/api";
import { VERIFICATION_DOCUMENT_LABELS } from "../../utils/verificationDocuments";

const formatPrice = (price) => `PKR ${Number(price || 0).toLocaleString("en-PK")}`;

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

export default function PendingProperties() {
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [decision, setDecision] = useState(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const response = await propertyService.getPendingProperties();
      if (!response?.success) {
        throw new Error(response?.message || "Failed to load pending properties.");
      }
      setQueue(Array.isArray(response.properties) ? response.properties : []);
    } catch (error) {
      setErrorMsg(
        error?.data?.message ||
          error?.message ||
          "Unable to load pending properties."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const handleConfirmDecision = async () => {
    if (!decision?.item || saving) return;

    setSaving(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const action =
        decision.action === "approve"
          ? propertyService.approve
          : propertyService.reject;
      const response = await action(decision.item._id);
      if (!response?.success) {
        throw new Error(response?.message || "Property review failed.");
      }

      setQueue((previous) =>
        previous.filter((item) => item._id !== decision.item._id)
      );
      setSuccessMsg(response.message);
      setDecision(null);
    } catch (error) {
      setErrorMsg(
        error?.data?.message ||
          error?.message ||
          "Unable to update property status."
      );
    } finally {
      setSaving(false);
    }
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
      label: "Submitted By",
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
      label: "Submitted",
      render: (row) => formatDate(row.createdAt),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "actions",
      label: "Moderation",
      align: "right",
      render: (row) => (
        <div className="tn-admin-row-actions">
          <Button
            variant="primary"
            size="sm"
            onClick={() => setDecision({ item: row, action: "approve" })}
          >
            Approve
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => setDecision({ item: row, action: "reject" })}
          >
            Reject
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="tn-admin-page">
      <DashboardHeader
        breadcrumb="Admin Control Panel"
        title="Pending Property Approvals"
        subtitle="Review seller-submitted properties. Approved listings become visible to buyers."
        actions={
          <Button variant="outline" size="sm" onClick={loadQueue}>
            Refresh
          </Button>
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

      <DataTable
        columns={columns}
        data={queue}
        loading={loading}
        emptyTitle="Approval Queue Clear"
        emptyDescription="There are no pending properties waiting for approval right now."
      />

      <ConfirmDialog
        isOpen={Boolean(decision)}
        onClose={() => setDecision(null)}
        onConfirm={handleConfirmDecision}
        loading={saving}
        title={
          decision?.action === "approve"
            ? "Approve Property Listing"
            : "Reject Property Listing"
        }
        message={
          decision?.action === "approve"
            ? `Approve "${decision?.item?.title}" and publish it to public listings?`
            : `Reject "${decision?.item?.title}"? The seller can edit it and resubmit for review.`
        }
        confirmText={decision?.action === "approve" ? "Approve" : "Reject"}
        variant={decision?.action === "approve" ? "primary" : "danger"}
      />
    </div>
  );
}
