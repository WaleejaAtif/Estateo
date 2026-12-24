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
import dealService from "../../services/dealService";

const PAGE_SIZE = 10;

const METHOD_LABELS = {
  bank_transfer: "Bank Transfer",
  cash: "Cash",
  card: "Card",
  easypaisa: "Easypaisa",
  jazzcash: "JazzCash",
  cheque: "Cheque",
  other: "Other",
};

const METHOD_OPTIONS = Object.entries(METHOD_LABELS).map(([value, label]) => ({
  value,
  label,
}));

const formatAmount = (amount, currency = "PKR") =>
  `${currency} ${Number(amount || 0).toLocaleString("en-US")}`;

const displayDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
};

export default function MyPayments() {
  const [payments, setPayments] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [deals, setDeals] = useState([]);
  const [dealsLoading, setDealsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState({ deal: "", amount: "", method: "bank_transfer", notes: "" });
  const requestId = useRef(0);

  const loadPayments = useCallback(async () => {
    const activeRequest = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const response = await paymentService.getMyPayments({ page, limit: PAGE_SIZE });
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
  }, [page]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const openPaymentModal = async () => {
    setModalOpen(true);
    setFormError("");
    setForm({ deal: "", amount: "", method: "bank_transfer", notes: "" });
    setDealsLoading(true);
    try {
      const response = await dealService.getMyDeals({ limit: 100 });
      const list = Array.isArray(response?.deals) ? response.deals : [];
      setDeals(list.filter((deal) => deal.buyer || deal.property));
    } catch {
      setDeals([]);
    } finally {
      setDealsLoading(false);
    }
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;
    setForm((previous) => {
      const next = { ...previous, [name]: value };
      if (name === "deal") {
        const deal = deals.find((d) => String(d._id) === value);
        const suggested = deal?.dealValue ?? deal?.property?.price;
        if (suggested) next.amount = String(suggested);
      }
      return next;
    });
    if (formError) setFormError("");
  };

  const handleCreatePayment = async (event) => {
    event.preventDefault();
    if (saving) return;
    const deal = deals.find((d) => String(d._id) === form.deal);
    const propertyId = deal?.property?._id || deal?.property;
    const amount = Number(form.amount);
    if (!deal || !propertyId) {
      setFormError("Please select a deal.");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError("Enter a valid payment amount.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const response = await paymentService.createPayment({
        deal: deal._id,
        property: propertyId,
        amount,
        method: form.method,
        notes: form.notes,
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to create payment.");
      }
      setModalOpen(false);
      setPage(1);
      await loadPayments();
    } catch (createError) {
      setFormError(
        createError?.data?.message || createError?.message || "Unable to create payment."
      );
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: "createdAt", label: "Date", render: (row) => displayDate(row.createdAt) },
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
      key: "paidAt",
      label: "Paid At",
      render: (row) => displayDate(row.paidAt),
    },
  ];

  return (
    <div className="tn-admin-page">
      <DashboardHeader
        breadcrumb="Buyer Portal"
        title="My Payments"
        subtitle="Your payment history and transaction details."
        actions={
          <Button variant="primary" size="sm" onClick={openPaymentModal}>
            Request Payment
          </Button>
        }
      />

      {error && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <Loader text="Loading payments..." />
      ) : (
        <DataTable
          columns={columns}
          data={payments}
          loading={loading}
          emptyTitle="No Payments Yet"
          emptyDescription="Your payment records will appear here once a payment is initiated."
        />
      )}
      <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />

      <Modal
        isOpen={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title="Request Payment"
        subtitle="Create a pending payment request for one of your deals. It will be confirmed after verification."
        closeOnBackdrop={!saving}
      >
        <form className="tn-form" onSubmit={handleCreatePayment} noValidate>
          {formError && (
            <div className="tn-form-alert tn-form-alert--error" role="alert">
              {formError}
            </div>
          )}
          <Select
            label="Deal"
            name="deal"
            options={[
              { value: "", label: dealsLoading ? "Loading deals..." : "Select a deal" },
              ...deals.map((deal) => ({
                value: deal._id,
                label: `${deal.property?.title || "Property"} — ${deal.status || ""}`,
              })),
            ]}
            value={form.deal}
            onChange={handleFormChange}
            required
          />
          <div className="tn-form-grid-2">
            <Input
              label="Amount (PKR)"
              type="number"
              name="amount"
              value={form.amount}
              onChange={handleFormChange}
              required
            />
            <Select
              label="Method"
              name="method"
              options={METHOD_OPTIONS}
              value={form.method}
              onChange={handleFormChange}
              required
            />
          </div>
          <div className="tn-form-field">
            <label className="tn-label" htmlFor="payment-notes">
              Notes
            </label>
            <textarea
              id="payment-notes"
              name="notes"
              className="tn-input"
              rows="3"
              value={form.notes}
              onChange={handleFormChange}
            />
          </div>
          <div className="tn-form-actions">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              Submit Request
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
