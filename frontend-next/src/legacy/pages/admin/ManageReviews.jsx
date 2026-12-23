import { useCallback, useEffect, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import Button from "../../components/common/Button";
import reviewService from "../../services/reviewService";

const displayStatus = (status) => {
  if (!status) return "Published";
  return status.charAt(0).toUpperCase() + status.slice(1);
};

export default function ManageReviews() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [decision, setDecision] = useState(null);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await reviewService.getAll();
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load reviews.");
      }
      setReviews(Array.isArray(response.reviews) ? response.reviews : []);
    } catch (loadError) {
      setError(
        loadError?.data?.message ||
          loadError?.message ||
          "Unable to load reviews."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const handleDecision = async () => {
    if (!decision || saving) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      if (decision.action === "delete") {
        const response = await reviewService.remove(decision.review._id);
        if (!response?.success) {
          throw new Error(response?.message || "Unable to delete review.");
        }
        setReviews((previous) =>
          previous.filter((review) => review._id !== decision.review._id)
        );
        setSuccess(response.message);
      } else {
        const status = decision.action === "publish" ? "published" : "rejected";
        const response = await reviewService.moderateStatus(
          decision.review._id,
          status
        );
        if (!response?.success) {
          throw new Error(response?.message || "Unable to update review.");
        }
        setReviews((previous) =>
          previous.map((review) =>
            review._id === decision.review._id
              ? { ...review, status }
              : review
          )
        );
        setSuccess(response.message);
      }
      setDecision(null);
    } catch (actionError) {
      setError(
        actionError?.data?.message ||
          actionError?.message ||
          "Unable to update this review."
      );
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: "review",
      label: "Reviewer & Comment",
      render: (review) => (
        <div>
          <div className="tn-admin-cell-title">
            {review.user?.name || "Buyer"} ·{" "}
            {review.property?.title || "Property unavailable"}
          </div>
          <div className="tn-admin-cell-sub">{review.comment}</div>
        </div>
      ),
    },
    {
      key: "rating",
      label: "Rating",
      render: (review) => `${Number(review.rating).toFixed(1)} ★`,
    },
    {
      key: "status",
      label: "Status",
      render: (review) => <StatusBadge status={displayStatus(review.status)} />,
    },
    {
      key: "actions",
      label: "Moderation",
      align: "right",
      render: (review) => (
        <div className="tn-admin-row-actions">
          {review.status !== "published" && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setDecision({ review, action: "publish" })}
            >
              Publish
            </Button>
          )}
          {review.status !== "rejected" && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDecision({ review, action: "reject" })}
            >
              Reject
            </Button>
          )}
          <Button
            variant="danger"
            size="sm"
            onClick={() => setDecision({ review, action: "delete" })}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  const decisionTitle = {
    publish: "Publish Review",
    reject: "Reject Review",
    delete: "Delete Review",
  };
  const decisionMessage = {
    publish: "Publish this buyer review on the property page?",
    reject: "Reject this review so it is not shown publicly?",
    delete: "Permanently delete this review?",
  };

  return (
    <div className="tn-admin-page">
      <DashboardHeader
        breadcrumb="Admin Control Panel"
        title="Manage Reviews"
        subtitle="Moderate buyer reviews before they are shown publicly."
        actions={
          <Button variant="outline" size="sm" onClick={loadReviews}>
            Refresh
          </Button>
        }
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

      <DataTable
        columns={columns}
        data={reviews}
        loading={loading}
        emptyTitle="No Reviews to Moderate"
        emptyDescription="Buyer-submitted reviews will appear here."
      />

      <ConfirmDialog
        isOpen={Boolean(decision)}
        onClose={() => {
          if (!saving) setDecision(null);
        }}
        onConfirm={handleDecision}
        loading={saving}
        title={decisionTitle[decision?.action] || "Confirm Action"}
        message={decisionMessage[decision?.action] || ""}
        confirmText={decisionTitle[decision?.action] || "Confirm"}
        variant={decision?.action === "publish" ? "primary" : "danger"}
      />
    </div>
  );
}
