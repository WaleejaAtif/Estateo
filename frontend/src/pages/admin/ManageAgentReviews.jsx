import { useCallback, useEffect, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import Pagination from "../../components/common/Pagination";
import Button from "../../components/common/Button";
import adminService from "../../services/adminService";

const PAGE_SIZE = 10;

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

const renderStars = (rating) =>
  `${"★".repeat(Number(rating) || 0)}${"☆".repeat(5 - (Number(rating) || 0))}`;

export default function ManageAgentReviews() {
  const [reviews, setReviews] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [hiddenFilter, setHiddenFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [moderatingId, setModeratingId] = useState("");

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await adminService.getAgentReviews({
        page,
        limit: PAGE_SIZE,
        hidden: hiddenFilter || undefined,
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load reviews.");
      }
      setReviews(Array.isArray(response.reviews) ? response.reviews : []);
      setTotalPages(Math.max(1, response.pagination?.totalPages || 1));
    } catch (loadError) {
      setError(
        loadError?.data?.message || loadError?.message || "Unable to load reviews."
      );
    } finally {
      setLoading(false);
    }
  }, [page, hiddenFilter]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const handleModerate = async (review) => {
    if (moderatingId) return;
    setModeratingId(review._id);
    setError("");
    setSuccess("");
    try {
      const response = await adminService.moderateAgentReview(
        review._id,
        !review.hidden
      );
      if (!response?.success) {
        throw new Error(response?.message || "Unable to moderate review.");
      }
      setSuccess(response.message || "Review updated.");
      await loadReviews();
    } catch (moderateError) {
      setError(
        moderateError?.data?.message ||
          moderateError?.message ||
          "Unable to moderate review."
      );
    } finally {
      setModeratingId("");
    }
  };

  const columns = [
    {
      key: "agent",
      label: "Agent",
      render: (row) => (
        <div>
          <div className="tn-buyer-cell-title">
            {row.agent?.name || "Agent unavailable"}
          </div>
          <div className="tn-buyer-cell-sub">{row.agent?.city || ""}</div>
        </div>
      ),
    },
    {
      key: "user",
      label: "Reviewer",
      render: (row) => row.user?.name || row.user?.email || "—",
    },
    {
      key: "rating",
      label: "Rating",
      render: (row) => (
        <span aria-label={`${row.rating} out of 5 stars`}>
          {renderStars(row.rating)}
        </span>
      ),
    },
    {
      key: "comment",
      label: "Comment",
      render: (row) => (
        <span className="tn-buyer-cell-sub">
          {String(row.comment || "").slice(0, 90)}
          {String(row.comment || "").length > 90 ? "…" : ""}
        </span>
      ),
    },
    {
      key: "createdAt",
      label: "Date",
      render: (row) => formatDate(row.createdAt),
    },
    {
      key: "hidden",
      label: "Status",
      render: (row) =>
        row.hidden ? <StatusBadge status="Hidden" /> : <StatusBadge status="Visible" />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <Button
          variant={row.hidden ? "primary" : "danger"}
          size="sm"
          disabled={moderatingId === row._id}
          onClick={() => handleModerate(row)}
        >
          {row.hidden ? "Restore" : "Hide"}
        </Button>
      ),
    },
  ];

  return (
    <div className="tn-admin-page">
      <DashboardHeader
        breadcrumb="Admin Control Panel"
        title="Agent Reviews"
        subtitle="Moderate customer reviews submitted for agents."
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

      <div className="tn-admin-toolbar">
        <div className="tn-admin-filter-bar">
          {[
            { value: "", label: "All Reviews" },
            { value: "false", label: "Visible" },
            { value: "true", label: "Hidden" },
          ].map((filter) => (
            <button
              key={filter.value}
              type="button"
              className={`tn-admin-filter-btn ${
                hiddenFilter === filter.value ? "is-active" : ""
              }`}
              onClick={() => {
                setPage(1);
                setHiddenFilter(filter.value);
              }}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      <DataTable
        columns={columns}
        data={reviews}
        loading={loading}
        emptyTitle="No Agent Reviews"
        emptyDescription="Customer reviews for agents will appear here."
      />
      <Pagination
        currentPage={page}
        totalPages={totalPages}
        onPageChange={setPage}
      />
    </div>
  );
}
