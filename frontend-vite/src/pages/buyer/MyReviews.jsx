import { useCallback, useEffect, useMemo, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import Modal from "../../components/common/Modal";
import Select from "../../components/common/Select";
import Button from "../../components/common/Button";
import reviewService from "../../services/reviewService";
import propertyService from "../../services/propertyService";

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

const displayStatus = (status) => {
  if (!status) return "Published";
  return status.charAt(0).toUpperCase() + status.slice(1);
};

const getPropertyId = (property) => {
  const id = property?._id ?? property?.id;
  return typeof id === "string" && /^[a-f\d]{24}$/i.test(id) ? id : "";
};

export default function MyReviews() {
  const [reviews, setReviews] = useState([]);
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [propertyId, setPropertyId] = useState("");
  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await reviewService.getMyReviews();
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load your reviews.");
      }
      setReviews(Array.isArray(response.reviews) ? response.reviews : []);
    } catch (loadError) {
      setError(
        loadError?.data?.message ||
          loadError?.message ||
          "Unable to load your reviews."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const loadProperties = useCallback(async () => {
    try {
      const response = await propertyService.getAll({
        page: 1,
        limit: 50,
        sortBy: "newest",
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load properties.");
      }
      setProperties(
        Array.isArray(response.properties) ? response.properties : []
      );
    } catch (loadError) {
      setError(
        loadError?.data?.message ||
          loadError?.message ||
          "Unable to load properties for review."
      );
    }
  }, []);

  useEffect(() => {
    loadReviews();
    loadProperties();
  }, [loadProperties, loadReviews]);

  const reviewedPropertyIds = useMemo(
    () =>
      new Set(
        reviews
          .map((review) => getPropertyId(review.property))
          .filter(Boolean)
      ),
    [reviews]
  );
  const reviewableProperties = useMemo(
    () =>
      properties.filter(
        (property) =>
          getPropertyId(property) &&
          !reviewedPropertyIds.has(getPropertyId(property))
      ),
    [properties, reviewedPropertyIds]
  );
  const propertyOptions = reviewableProperties.map((property) => {
    const propertyId = getPropertyId(property);
    return {
      value: propertyId,
      label: `${property.title} · ${property.location?.area || ""} ${
        property.location?.city || ""
      }`.trim(),
    };
  });

  const handleCreateReview = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!getPropertyId({ _id: propertyId })) {
      setError("Choose a valid approved property to review.");
      return;
    }
    if (comment.trim().length < 3) {
      setError("Please enter a review with at least 3 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await reviewService.create({
        propertyId,
        rating: Number(rating),
        comment: comment.trim(),
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to submit your review.");
      }

      setSuccess(response.message || "Review submitted for moderation.");
      setReviewOpen(false);
      setPropertyId("");
      setRating("5");
      setComment("");
      await loadReviews();
    } catch (submitError) {
      setError(
        submitError?.data?.message ||
          submitError?.message ||
          "Unable to submit your review."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;

    setDeleting(true);
    setError("");
    setSuccess("");
    try {
      const response = await reviewService.remove(deleteTarget._id);
      if (!response?.success) {
        throw new Error(response?.message || "Unable to delete your review.");
      }
      setReviews((previous) =>
        previous.filter((review) => review._id !== deleteTarget._id)
      );
      setSuccess(response.message);
      setDeleteTarget(null);
    } catch (deleteError) {
      setError(
        deleteError?.data?.message ||
          deleteError?.message ||
          "Unable to delete your review."
      );
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: "property",
      label: "Property & Review",
      render: (review) => (
        <div>
          <div className="tn-buyer-cell-title">
            {review.property?.title || "Property unavailable"}
          </div>
          <div className="tn-buyer-cell-sub">{review.comment}</div>
        </div>
      ),
    },
    {
      key: "rating",
      label: "Rating",
      render: (review) => `${Number(review.rating).toFixed(1)} ★`,
    },
    {
      key: "createdAt",
      label: "Date",
      render: (review) => formatDate(review.createdAt),
    },
    {
      key: "status",
      label: "Status",
      render: (review) => <StatusBadge status={displayStatus(review.status)} />,
    },
    {
      key: "actions",
      label: "Action",
      align: "right",
      render: (review) => (
        <Button
          variant="danger"
          size="sm"
          onClick={() => setDeleteTarget(review)}
        >
          Delete
        </Button>
      ),
    },
  ];

  return (
    <div className="tn-buyer-page">
      <DashboardHeader
        breadcrumb="Buyer Portal"
        title="My Reviews"
        subtitle="Manage feedback you have submitted about approved properties."
        actions={
          <Button
            variant="primary"
            size="md"
            disabled={reviewableProperties.length === 0}
            onClick={() => setReviewOpen(true)}
          >
            Write a Review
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
        emptyTitle="No Reviews Submitted"
        emptyDescription="Choose an approved property and submit feedback to see it here."
        emptyActionLabel={reviewableProperties.length ? "Write a Review" : ""}
        onEmptyAction={() => setReviewOpen(true)}
      />

      <Modal
        isOpen={reviewOpen}
        onClose={() => {
          if (!submitting) setReviewOpen(false);
        }}
        title="Write a Property Review"
        subtitle="Your review will be visible publicly after admin moderation."
        size="md"
        closeOnBackdrop={!submitting}
      >
        <form className="tn-form" onSubmit={handleCreateReview} noValidate>
          <Select
            label="Property"
            name="propertyId"
            options={propertyOptions}
            value={propertyId}
            onChange={(event) => setPropertyId(event.target.value)}
            placeholder="Choose a property"
            required
          />
          <Select
            label="Rating"
            name="rating"
            options={[5, 4, 3, 2, 1].map((value) => ({
              value: String(value),
              label: `${value} star${value === 1 ? "" : "s"}`,
            }))}
            value={rating}
            onChange={(event) => setRating(event.target.value)}
            placeholder=""
            required
          />
          <div className="tn-field">
            <label htmlFor="buyer-review-comment" className="tn-label">
              Your Review
            </label>
            <textarea
              id="buyer-review-comment"
              className="tn-textarea"
              rows={4}
              maxLength={1000}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              placeholder="Share your experience with this property..."
              required
            />
          </div>
          {error && (
            <div className="tn-form-alert tn-form-alert--error" role="alert">
              {error}
            </div>
          )}
          <Button
            type="submit"
            variant="primary"
            size="md"
            loading={submitting}
            disabled={reviewableProperties.length === 0}
          >
            Submit Review
          </Button>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Review"
        message={`Remove your review for "${deleteTarget?.property?.title || "this property"}"?`}
        confirmText="Delete"
        variant="danger"
      />
    </div>
  );
}
