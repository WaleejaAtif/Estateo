import { useCallback, useEffect, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import Select from "../../components/common/Select";
import Modal from "../../components/common/Modal";
import Loader from "../../components/common/Loader";
import paymentService from "../../services/paymentService";
import paymentPlanService from "../../services/paymentPlanService";

const METHOD_LABELS = {
  bank_transfer: "Bank Transfer",
  easypaisa: "Easypaisa",
  jazzcash: "JazzCash",
  cheque: "Cheque",
  cash: "Cash",
  other: "Other",
};

const RECEIVING_METHOD_OPTIONS = [
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "easypaisa", label: "Easypaisa" },
  { value: "jazzcash", label: "JazzCash" },
  { value: "cheque", label: "Cheque" },
];

const EMPTY_METHOD = {
  method: "bank_transfer",
  accountTitle: "",
  bankName: "",
  accountNumber: "",
  iban: "",
  walletNumber: "",
  notes: "",
};

const formatAmount = (amount, currency = "PKR") =>
  `${currency} ${Number(amount || 0).toLocaleString("en-US")}`;

const displayDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
};

export default function SellerPayments() {
  const [payments, setPayments] = useState([]);
  const [plans, setPlans] = useState([]);
  const [methods, setMethods] = useState([]);
  const [draft, setDraft] = useState(EMPTY_METHOD);
  const [editingMethodId, setEditingMethodId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewError, setReviewError] = useState("");
  const [planDetail, setPlanDetail] = useState(null);
  const [reviewAction, setReviewAction] = useState("confirm");
  const [reviewNotes, setReviewNotes] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [paymentsResponse, detailsResponse, plansResponse] = await Promise.all([
        paymentService.getSellerPayments({ page: 1, limit: 100 }),
        paymentService.getMyReceivingDetails(),
        paymentPlanService.list({ page: 1, limit: 100 }),
      ]);
      if (!paymentsResponse?.success || !detailsResponse?.success || !plansResponse?.success) {
        throw new Error("Unable to load payment information.");
      }
      setPayments(paymentsResponse.payments || []);
      setMethods(detailsResponse.methods || []);
      setPlans(plansResponse.plans || []);
    } catch (loadError) {
      setError(loadError?.data?.message || loadError?.message || "Unable to load payments.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadData();
    });
    return () => {
      active = false;
    };
  }, [loadData]);

  const saveMethods = async (nextMethods) => {
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const response = await paymentService.updateReceivingDetails(nextMethods);
      if (!response?.success) throw new Error(response?.message || "Unable to save receiving details.");
      setMethods(response.methods || []);
      setSuccess(response.message || "Receiving details saved.");
      return true;
    } catch (saveError) {
      setError(saveError?.data?.message || saveError?.message || "Unable to save receiving details.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const addMethod = async (event) => {
    event.preventDefault();
    const updatedMethods = editingMethodId
      ? methods.map((method) =>
        String(method._id) === editingMethodId ? { ...draft, _id: method._id, isActive: method.isActive } : method
      )
      : [...methods, { ...draft, isActive: true }];
    const saved = await saveMethods(updatedMethods);
    if (saved) {
      setDraft(EMPTY_METHOD);
      setEditingMethodId("");
    }
  };

  const submitReview = async (event) => {
    event.preventDefault();
    if (!reviewTarget || saving) return;
    if (reviewAction === "reject" && !reviewNotes.trim()) {
      setReviewError("Add a short reason when rejecting payment proof.");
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
      setReviewNotes("");
      setSuccess(response.message || "Payment reviewed.");
      await loadData();
    } catch (reviewError) {
      setReviewError(reviewError?.data?.message || reviewError?.message || "Unable to review payment.");
    } finally {
      setSaving(false);
    }
  };

  const planColumns = [
    { key: "property", label: "Property", render: (row) => row.property?.title || "—" },
    { key: "buyer", label: "Buyer", render: (row) => row.buyer?.name || "—" },
    { key: "totalAmount", label: "Deal Amount", render: (row) => formatAmount(row.totalAmount, row.currency) },
    { key: "paid", label: "Paid / Remaining", render: (row) => `${formatAmount(row.summary?.paidTotal, row.currency)} / ${formatAmount(row.summary?.remainingBalance, row.currency)}` },
    { key: "installments", label: "Installments", render: (row) => `${row.summary?.paidCount || 0} paid • ${row.summary?.pendingCount || 0} pending • ${row.summary?.overdueCount || 0} overdue` },
    { key: "nextDueDate", label: "Next Due", render: (row) => displayDate(row.summary?.nextDueDate) },
    {
      key: "actions",
      label: "",
      align: "right",
      render: (row) => (
        <button type="button" className="tn-link-btn" onClick={async () => {
          try {
            const response = await paymentPlanService.get(row._id);
            setPlanDetail(response?.plan || row);
          } catch (loadError) {
            setError(loadError?.data?.message || loadError?.message || "Unable to load plan details.");
          }
        }}>
          Schedule
        </button>
      ),
    },
  ];

  const columns = [
    { key: "createdAt", label: "Submitted", render: (row) => displayDate(row.createdAt) },
    {
      key: "buyer",
      label: "Buyer",
      render: (row) => (
        <div>
          <div className="tn-admin-cell-title">{row.buyer?.name || "—"}</div>
          <div className="tn-admin-cell-sub">{row.property?.title || ""}</div>
        </div>
      ),
    },
    { key: "amount", label: "Amount", render: (row) => formatAmount(row.amount, row.currency) },
    { key: "method", label: "Method", render: (row) => METHOD_LABELS[row.method] || row.method || "—" },
    { key: "transactionReference", label: "Reference", render: (row) => row.transactionReference || "—" },
    { key: "evidence", label: "Proof details", render: (row) => row.evidence || row.notes || "—" },
    { key: "status", label: "Status", render: (row) => <StatusBadge status={row.status} /> },
    {
      key: "actions",
      label: "",
      align: "right",
      render: (row) => row.status === "pending" ? (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setReviewTarget(row);
            setReviewAction("confirm");
            setReviewNotes("");
            setReviewError("");
          }}
        >
          Review
        </Button>
      ) : "—",
    },
  ];

  return (
    <div className="tn-admin-page">
      <DashboardHeader
        breadcrumb="Seller Portal"
        title="Payments"
        subtitle="Manual/demo payment proofs and your receiving details. No real payment gateway is connected."
      />

      <div className="tn-form-alert" role="note">
        Confirm a payment only after you have checked the payment outside Estateo. Buyer-submitted references are not independently verified.
      </div>
      {error && <div className="tn-form-alert tn-form-alert--error" role="alert">{error}</div>}
      {success && <div className="tn-form-alert tn-form-alert--success" role="status">{success}</div>}

      <section>
        <h3>Receiving Details</h3>
        <p>These details are shown only to buyers on your agreed payment plans.</p>
        {methods.map((method, index) => (
          <div className="tn-admin-modal-row" key={method._id || `${method.method}-${index}`}>
            <span>
              <strong>{METHOD_LABELS[method.method] || method.method}</strong>
              {" — "}
              {[method.accountTitle, method.bankName, method.accountNumber, method.iban, method.walletNumber]
                .filter(Boolean)
                .join(" • ")}
              {!method.isActive && " (inactive)"}
            </span>
            <div className="tn-admin-row-actions">
              <Button
                variant="secondary"
                size="sm"
                disabled={saving}
                onClick={() => {
                  setEditingMethodId(String(method._id));
                  setDraft({
                    method: method.method,
                    accountTitle: method.accountTitle || "",
                    bankName: method.bankName || "",
                    accountNumber: method.accountNumber || "",
                    iban: method.iban || "",
                    walletNumber: method.walletNumber || "",
                    notes: method.notes || "",
                  });
                }}
              >
                Edit
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={saving}
                onClick={() => saveMethods(methods.map((item, itemIndex) =>
                  itemIndex === index ? { ...item, isActive: !item.isActive } : item
                ))}
              >
                {method.isActive ? "Disable" : "Enable"}
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={saving}
                onClick={() => saveMethods(methods.filter((_, itemIndex) => itemIndex !== index))}
              >
                Remove
              </Button>
            </div>
          </div>
        ))}

        <form className="tn-form" onSubmit={addMethod}>
          <h4>{editingMethodId ? "Edit receiving method" : "Add receiving method"}</h4>
          <Select
            label="Method"
            name="method"
            options={RECEIVING_METHOD_OPTIONS}
            value={draft.method}
            onChange={(event) => setDraft((current) => ({ ...current, method: event.target.value }))}
          />
          {draft.method === "bank_transfer" ? (
            <>
              <div className="tn-form-grid-2">
                <Input label="Account holder" value={draft.accountTitle} onChange={(event) => setDraft((current) => ({ ...current, accountTitle: event.target.value }))} required />
                <Input label="Bank name" value={draft.bankName} onChange={(event) => setDraft((current) => ({ ...current, bankName: event.target.value }))} required />
              </div>
              <div className="tn-form-grid-2">
                <Input label="Account number" value={draft.accountNumber} onChange={(event) => setDraft((current) => ({ ...current, accountNumber: event.target.value }))} />
                <Input label="IBAN" value={draft.iban} onChange={(event) => setDraft((current) => ({ ...current, iban: event.target.value }))} />
              </div>
            </>
          ) : draft.method === "cheque" ? (
            <Input label="Payee / account holder" value={draft.accountTitle} onChange={(event) => setDraft((current) => ({ ...current, accountTitle: event.target.value }))} required />
          ) : (
            <div className="tn-form-grid-2">
              <Input label="Account holder" value={draft.accountTitle} onChange={(event) => setDraft((current) => ({ ...current, accountTitle: event.target.value }))} required />
              <Input label="Wallet number" value={draft.walletNumber} onChange={(event) => setDraft((current) => ({ ...current, walletNumber: event.target.value }))} required />
            </div>
          )}
          <Input label="Instructions (optional)" value={draft.notes} onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))} />
          <div className="tn-form-actions">
            {editingMethodId && (
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => {
                  setEditingMethodId("");
                  setDraft(EMPTY_METHOD);
                }}
              >
                Cancel Edit
              </Button>
            )}
            <Button type="submit" variant="primary" loading={saving}>
              {editingMethodId ? "Update Receiving Method" : "Save Receiving Method"}
            </Button>
          </div>
        </form>
      </section>

      <h3>Agreed Payment Plans</h3>
      {loading ? (
        <Loader text="Loading payment plans..." />
      ) : (
        <DataTable
          columns={planColumns}
          data={plans}
          emptyTitle="No Payment Plans"
          emptyDescription="Your agreed buyer payment plans will appear here."
        />
      )}

      <h3>Buyer Payment Submissions</h3>
      {loading ? (
        <Loader text="Loading payments..." />
      ) : (
        <DataTable
          columns={columns}
          data={payments}
          emptyTitle="No Submitted Payments"
          emptyDescription="Buyer payment proofs will appear here for your review."
        />
      )}

      <Modal
        isOpen={Boolean(reviewTarget)}
        onClose={() => !saving && setReviewTarget(null)}
        title="Review Manual Payment Proof"
        subtitle={reviewTarget ? `${formatAmount(reviewTarget.amount, reviewTarget.currency)} • Ref ${reviewTarget.transactionReference}` : ""}
        closeOnBackdrop={!saving}
      >
        {reviewTarget?.evidence && <p>Buyer proof: {reviewTarget.evidence}</p>}
        {reviewTarget?.notes && <p>Buyer notes: {reviewTarget.notes}</p>}
        <form className="tn-form" onSubmit={submitReview}>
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
          <div className="tn-form-field">
            <label className="tn-label" htmlFor="seller-payment-review-notes">Review notes</label>
            <textarea
              id="seller-payment-review-notes"
              className="tn-input"
              rows="3"
              value={reviewNotes}
              onChange={(event) => setReviewNotes(event.target.value)}
            />
          </div>
          <div className="tn-form-actions">
            <Button type="button" variant="outline" onClick={() => setReviewTarget(null)} disabled={saving}>Cancel</Button>
            <Button type="submit" variant="primary" loading={saving}>Submit Review</Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(planDetail)}
        onClose={() => setPlanDetail(null)}
        title={planDetail?.property?.title || "Payment Plan"}
        subtitle={planDetail ? `${planDetail.buyer?.name || "Buyer"} • Manual/demo processing` : ""}
        closeOnBackdrop
      >
        {planDetail && (
          <div>
            <div className="tn-admin-modal-detail">
              <div className="tn-admin-modal-row"><span>Total deal amount</span><strong>{formatAmount(planDetail.totalAmount, planDetail.currency)}</strong></div>
              <div className="tn-admin-modal-row"><span>Paid</span><strong>{formatAmount(planDetail.summary?.paidTotal, planDetail.currency)}</strong></div>
              <div className="tn-admin-modal-row"><span>Remaining</span><strong>{formatAmount(planDetail.summary?.remainingBalance, planDetail.currency)}</strong></div>
              <div className="tn-admin-modal-row"><span>Next due</span><strong>{displayDate(planDetail.summary?.nextDueDate)}</strong></div>
            </div>
            <h4 style={{ margin: "16px 0 8px" }}>Installments</h4>
            <table className="tn-table" style={{ width: "100%" }}>
              <thead><tr><th>Installment</th><th>Amount</th><th>Due</th><th>Status</th><th>Reference</th></tr></thead>
              <tbody>
                {(planDetail.installments || []).map((installment, index) => (
                  <tr key={installment._id || index}>
                    <td>{installment.label || `Installment ${index + 1}`}</td>
                    <td>{formatAmount(installment.amount, planDetail.currency)}</td>
                    <td>{displayDate(installment.dueDate)}</td>
                    <td>{installment.status}</td>
                    <td>{installment.transactionReference || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </div>
  );
}
