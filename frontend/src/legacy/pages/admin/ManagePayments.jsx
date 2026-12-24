import { useCallback, useEffect, useRef, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import Select from "../../components/common/Select";
import Modal from "../../components/common/Modal";
import Pagination from "../../components/common/Pagination";
import Loader from "../../components/common/Loader";
import paymentService from "../../services/paymentService";

const PAGE_SIZE = 10;

const STATUS_OPTIONS = [
  { value: "all", label: "All Statuses" },
  { value: "pending", label: "Awaiting Review" },
  { value: "paid", label: "Confirmed" },
  { value: "failed", label: "Rejected" },
  { value: "refunded", label: "Refunded" },
];

const METHOD_LABELS = {
  bank_transfer: "Bank Transfer",
  cash: "Cash",
  card: "Card",
  easypaisa: "Easypaisa",
  jazzcash: "JazzCash",
  cheque: "Cheque",
  other: "Other",
};

const formatAmount = (amount, currency = "PKR") =>
  `${currency} ${Number(amount || 0).toLocaleString("en-US")}`;

const displayDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
};

export default function ManagePayments() {
  const [payments, setPayments] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewAction, setReviewAction] = useState("confirm");
  const [reviewNotes, setReviewNotes] = useState("");
  const [reviewError, setReviewError] = useState("");
  const requestId = useRef(0);

  const loadPayments = useCallback(async () => {
    const activeRequest = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const response = await paymentService.getAll({
        page,
        limit: PAGE_SIZE,
        status: statusFilter === "all" ? undefined : statusFilter,
      });
      if (!response?.success) throw new Error(response?.message || "Unable to load payments.");
      if (activeRequest !== requestId.current) return;
      setPayments(response.payments || []);
      setTotalPages(Math.max(1, response.pagination?.totalPages || 1));
    } catch (loadError) {
      if (activeRequest !== requestId.current) return;
      setError(loadError?.data?.message || loadError?.message || "Unable to load payments.");
    } finally {
      if (activeRequest === requestId.current) setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadPayments();
    });
    return () => {
      active = false;
    };
  }, [loadPayments]);

  const openReview = (payment) => {
    setReviewTarget(payment);
    setReviewAction("confirm");
    setReviewNotes("");
    setReviewError("");
  };

  const handleReview = async (event) => {
    event.preventDefault();
    if (!reviewTarget || saving) return;
    if (reviewAction === "reject" && !reviewNotes.trim()) {
      setReviewError("A rejection reason is required.");
      return;
    }
    setSaving(true);
    setError("");
    setSuccess("");
    setReviewError("");
    try {
      const response = await paymentService.reviewPayment(reviewTarget._id, {
        action: reviewAction,
        notes: reviewNotes,
      });
      if (!response?.success) throw new Error(response?.message || "Unable to review payment.");
      setReviewTarget(null);
      setSuccess(response.message || "Payment reviewed.");
      await loadPayments();
    } catch (reviewError) {
      setReviewError(reviewError?.data?.message || reviewError?.message || "Unable to review payment.");
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: "createdAt", label: "Submitted", render: (row) => displayDate(row.createdAt) },
    {
      key: "buyer",
      label: "Buyer",
      render: (row) => (
        <div>
          <div className="tn-admin-cell-title">{row.buyer?.name || "—"}</div>
          <div className="tn-admin-cell-sub">{row.buyer?.email || "—"}</div>
        </div>
      ),
    },
    {
      key: "property",
      label: "Property",
      render: (row) => (
        <div>
          <div className="tn-admin-cell-title">{row.property?.title || "—"}</div>
          <div className="tn-admin-cell-sub">{row.seller?.name || "—"}</div>
        </div>
      ),
    },
    { key: "amount", label: "Amount", render: (row) => formatAmount(row.amount, row.currency) },
    { key: "method", label: "Method", render: (row) => METHOD_LABELS[row.method] || row.method || "—" },
    { key: "transactionReference", label: "Transaction Reference", render: (row) => row.transactionReference || "—" },
    {
      key: "balance",
      label: "Paid / Remaining",
      render: (row) => {
        const total = Number(row.paymentPlan?.totalAmount) || Number(row.amount) || 0;
        const paid = (row.paymentPlan?.installments || [])
          .filter((installment) => installment.status === "paid")
          .reduce((sum, installment) => sum + (Number(installment.amount) || 0), 0);
        return `${formatAmount(paid, row.currency)} / ${formatAmount(Math.max(0, total - paid), row.currency)}`;
      },
    },
    { key: "evidence", label: "Proof details", render: (row) => row.evidence || row.notes || "—" },
    { key: "status", label: "Status", render: (row) => <StatusBadge status={row.status} /> },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => row.status === "pending" && row.paymentPlan ? (
        <Button variant="secondary" size="sm" onClick={() => openReview(row)}>Review</Button>
      ) : "—",
    },
  ];

  return (
    <div className="tn-admin-page">
      <DashboardHeader
        breadcrumb="Admin Control Panel"
        title="Payments"
        subtitle="Monitor manual/demo buyer payment proofs and review pending records. No gateway is connected."
      />
      <div className="tn-form-alert" role="note">
        References and receipt details are buyer-provided. Confirm only after independently checking the payment.
      </div>
      <div className="tn-admin-toolbar">
        <div className="tn-admin-filter-bar">
          {STATUS_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`tn-admin-filter-btn ${statusFilter === option.value ? "is-active" : ""}`}
              onClick={() => {
                setPage(1);
                setStatusFilter(option.value);
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="tn-form-alert tn-form-alert--error" role="alert">{error}</div>}
      {success && <div className="tn-form-alert tn-form-alert--success" role="status">{success}</div>}
      {loading ? (
        <Loader text="Loading payments..." />
      ) : (
        <DataTable
          columns={columns}
          data={payments}
          emptyTitle="No Payment Records"
          emptyDescription="Buyer-submitted manual payment proofs will appear here."
        />
      )}
      <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />

      <Modal
        isOpen={Boolean(reviewTarget)}
        onClose={() => !saving && setReviewTarget(null)}
        title="Review Manual Payment Proof"
        subtitle={reviewTarget ? `${formatAmount(reviewTarget.amount, reviewTarget.currency)} — ${reviewTarget.transactionReference}` : ""}
        closeOnBackdrop={!saving}
      >
        {reviewTarget?.evidence && <p>Buyer proof: {reviewTarget.evidence}</p>}
        {reviewTarget?.notes && <p>Buyer notes: {reviewTarget.notes}</p>}
        {reviewTarget?.evidence && <p>Buyer proof: {reviewTarget.evidence}</p>}
        {reviewTarget?.notes && <p>Buyer notes: {reviewTarget.notes}</p>}
        <form className="tn-form" onSubmit={handleReview}>
          {reviewError && <div className="tn-form-alert tn-form-alert--error" role="alert">{reviewError}</div>}
          <Select
            label="Decision"
            name="action"
            options={[
              { value: "confirm", label: "Confirm after checking receipt" },
              { value: "reject", label: "Reject proof" },
            ]}
            value={reviewAction}
            onChange={(event) => setReviewAction(event.target.value)}
          />
          <Input
            label="Review notes"
            name="notes"
            value={reviewNotes}
            onChange={(event) => setReviewNotes(event.target.value)}
          />
          <div className="tn-form-actions">
            <Button type="button" variant="outline" onClick={() => setReviewTarget(null)} disabled={saving}>Cancel</Button>
            <Button type="submit" variant="primary" loading={saving}>Submit Review</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
