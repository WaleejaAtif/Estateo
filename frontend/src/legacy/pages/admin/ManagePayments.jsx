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
  { value: "pending", label: "Pending" },
  { value: "paid", label: "Paid" },
  { value: "failed", label: "Failed" },
  { value: "refunded", label: "Refunded" },
];

const NEXT_STATUS_OPTIONS = [
  { value: "paid", label: "Mark as Paid" },
  { value: "failed", label: "Mark as Failed" },
  { value: "refunded", label: "Mark as Refunded" },
  { value: "pending", label: "Mark as Pending" },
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
  const [statusTarget, setStatusTarget] = useState(null);
  const [statusForm, setStatusForm] = useState({ status: "paid", transactionReference: "", notes: "" });
  const [statusError, setStatusError] = useState("");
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
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load payments.");
      }
      if (activeRequest !== requestId.current) return;
      setPayments(Array.isArray(response.payments) ? response.payments : []);
      setTotalPages(Math.max(1, response.pagination?.totalPages || 1));
    } catch (loadError) {
      if (activeRequest !== requestId.current) return;
      setError(loadError?.data?.message || loadError?.message || "Unable to load payments.");
    } finally {
      if (activeRequest === requestId.current) setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const openStatusModal = (payment) => {
    setStatusTarget(payment);
    setStatusForm({ status: "paid", transactionReference: "", notes: "" });
    setStatusError("");
  };

  const handleStatusFormChange = (event) => {
    const { name, value } = event.target;
    setStatusForm((previous) => ({ ...previous, [name]: value }));
    if (statusError) setStatusError("");
  };

  const handleStatusUpdate = async (event) => {
    event.preventDefault();
    if (!statusTarget || saving) return;
    if (statusForm.status === "paid" && !statusForm.transactionReference.trim()) {
      setStatusError("Transaction reference is required to mark a payment as paid.");
      return;
    }
    setSaving(true);
    setError("");
    setSuccess("");
    setStatusError("");
    try {
      const response = await paymentService.updateStatus(statusTarget._id, {
        status: statusForm.status,
        transactionReference: statusForm.transactionReference,
        notes: statusForm.notes,
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to update payment.");
      }
      setPayments((previous) =>
        previous.map((payment) =>
          payment._id === statusTarget._id ? response.payment : payment
        )
      );
      setSuccess(response.message || "Payment updated.");
      setStatusTarget(null);
    } catch (updateError) {
      setStatusError(
        updateError?.data?.message || updateError?.message || "Unable to update payment."
      );
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: "createdAt",
      label: "Date",
      render: (row) => displayDate(row.createdAt),
    },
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
          <div className="tn-admin-cell-sub">{row.property?.location?.city || ""}</div>
        </div>
      ),
    },
    {
      key: "amount",
      label: "Amount",
      render: (row) => formatAmount(row.amount, row.currency),
    },
    {
      key: "method",
      label: "Method",
      render: (row) => METHOD_LABELS[row.method] || row.method || "—",
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status || "pending"} />,
    },
    {
      key: "transactionReference",
      label: "Reference",
      render: (row) => row.transactionReference || "—",
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <Button variant="secondary" size="sm" onClick={() => openStatusModal(row)}>
          Update
        </Button>
      ),
    },
  ];

  return (
    <div className="tn-admin-page">
      <DashboardHeader
        breadcrumb="Admin Control Panel"
        title="Payments"
        subtitle="Monitor and confirm payment records. Payments are only marked paid with a transaction reference."
      />

      <div className="tn-admin-toolbar">
        <div className="tn-admin-filter-bar">
          {STATUS_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`tn-admin-filter-btn ${
                statusFilter === option.value ? "is-active" : ""
              }`}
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

      {loading ? (
        <Loader text="Loading payments..." />
      ) : (
        <DataTable
          columns={columns}
          data={payments}
          loading={loading}
          emptyTitle="No Payments Found"
          emptyDescription="Payment records will appear here once buyers initiate payments."
        />
      )}
      <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />

      <Modal
        isOpen={Boolean(statusTarget)}
        onClose={() => !saving && setStatusTarget(null)}
        title="Update Payment Status"
        subtitle={statusTarget ? `${formatAmount(statusTarget.amount, statusTarget.currency)} — ${statusTarget.buyer?.name || "Buyer"}` : ""}
        closeOnBackdrop={!saving}
      >
        <form className="tn-form" onSubmit={handleStatusUpdate} noValidate>
          {statusError && (
            <div className="tn-form-alert tn-form-alert--error" role="alert">
              {statusError}
            </div>
          )}
          <Select
            label="Status"
            name="status"
            options={NEXT_STATUS_OPTIONS}
            value={statusForm.status}
            onChange={handleStatusFormChange}
            required
          />
          <Input
            label="Transaction Reference"
            name="transactionReference"
            value={statusForm.transactionReference}
            onChange={handleStatusFormChange}
            helperText="Required when marking as Paid. Use the bank/gateway reference."
          />
          <div className="tn-form-field">
            <label className="tn-label" htmlFor="payment-notes">
              Notes
            </label>
            <textarea
              id="payment-notes"
              name="notes"
              className="tn-input"
              rows="3"
              value={statusForm.notes}
              onChange={handleStatusFormChange}
            />
          </div>
          <div className="tn-form-actions">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStatusTarget(null)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              Save Status
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
