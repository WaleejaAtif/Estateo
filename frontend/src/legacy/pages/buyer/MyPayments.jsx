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

const formatAmount = (amount, currency = "PKR") =>
  `${currency} ${Number(amount || 0).toLocaleString("en-US")}`;

const displayDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
};

const statusLabel = (status) => {
  if (status === "paid") return "Confirmed";
  if (status === "failed") return "Rejected";
  return status || "Pending";
};

const nextInstallmentFor = (plan) =>
  [...(plan?.installments || [])]
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
    .find((installment) => installment.status !== "paid");

const proposalText = (plan) => {
  const proposal = plan?.agreement?.agreedProposal;
  if (!proposal) return "Agreed payment schedule";
  if (proposal.type === "full_payment") {
    return `Full Payment — ${formatAmount(proposal.totalAmount, plan.currency)}`;
  }
  return `Installments — ${formatAmount(proposal.totalAmount, plan.currency)}; down payment ${formatAmount(proposal.downPayment, plan.currency)}, ${proposal.installmentCount} × ${formatAmount(proposal.installmentAmount, plan.currency)} (${proposal.frequency})`;
};

export default function MyPayments() {
  const [plans, setPlans] = useState([]);
  const [payments, setPayments] = useState([]);
  const [planPayments, setPlanPayments] = useState([]);
  const [receivingMethods, setReceivingMethods] = useState([]);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [selectedInstallment, setSelectedInstallment] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState("");
  const [modalSuccess, setModalSuccess] = useState("");
  const [form, setForm] = useState({ method: "", transactionReference: "", evidence: "", notes: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [plansResponse, paymentsResponse] = await Promise.all([
        paymentPlanService.list({ page: 1, limit: 100 }),
        paymentService.getMyPayments({ page: 1, limit: 100 }),
      ]);
      if (!plansResponse?.success || !paymentsResponse?.success) {
        throw new Error("Unable to load payment information.");
      }
      setPlans(plansResponse.plans || []);
      setPayments(paymentsResponse.payments || []);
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

  const openPlan = async (plan) => {
    setModalError("");
    setModalSuccess("");
    setSelectedPlan(plan);
    setSelectedInstallment(nextInstallmentFor(plan));
    setForm({ method: "", transactionReference: "", evidence: "", notes: "" });
    setReceivingMethods([]);
    setPlanPayments([]);
    setModalLoading(true);
    try {
      const [planResponse, receivingResponse, paymentResponse] = await Promise.all([
        paymentPlanService.get(plan._id),
        paymentService.getReceivingDetailsForPlan(plan._id),
        paymentService.getPlanPayments(plan._id),
      ]);
      const fullPlan = planResponse?.plan || plan;
      const next = nextInstallmentFor(fullPlan);
      const methods = receivingResponse?.methods || [];
      setSelectedPlan(fullPlan);
      setSelectedInstallment(next);
      setReceivingMethods(methods);
      setPlanPayments(paymentResponse?.payments || []);
      setForm((current) => ({ ...current, method: methods[0]?.method || "" }));
    } catch (loadError) {
      setModalError(loadError?.data?.message || loadError?.message || "Unable to load plan details.");
    } finally {
      setModalLoading(false);
    }
  };

  const handleSubmitProof = async (event) => {
    event.preventDefault();
    if (!selectedPlan || !selectedInstallment || saving) return;
    setSaving(true);
    setModalError("");
    setModalSuccess("");
    try {
      const response = await paymentService.createPayment({
        paymentPlan: selectedPlan._id,
        installment: selectedInstallment._id,
        method: form.method,
        transactionReference: form.transactionReference,
        evidence: form.evidence,
        notes: form.notes,
      });
      if (!response?.success) throw new Error(response?.message || "Unable to submit payment proof.");
      setModalSuccess(response.message || "Payment proof submitted.");
      await loadData();
      const refreshed = await paymentService.getPlanPayments(selectedPlan._id);
      setPlanPayments(refreshed?.payments || []);
      setSelectedInstallment(null);
    } catch (submitError) {
      setModalError(submitError?.data?.message || submitError?.message || "Unable to submit payment proof.");
    } finally {
      setSaving(false);
    }
  };

  const planColumns = [
    { key: "property", label: "Property", render: (row) => row.property?.title || "—" },
    { key: "totalAmount", label: "Agreed Amount", render: (row) => formatAmount(row.totalAmount, row.currency) },
    { key: "paidTotal", label: "Paid", render: (row) => formatAmount(row.summary?.paidTotal, row.currency) },
    { key: "remainingBalance", label: "Remaining", render: (row) => formatAmount(row.summary?.remainingBalance, row.currency) },
    {
      key: "installments",
      label: "Installments",
      render: (row) => `${row.summary?.paidCount || 0} paid • ${row.summary?.pendingCount || 0} pending • ${row.summary?.overdueCount || 0} overdue`,
    },
    { key: "nextDueDate", label: "Next Due", render: (row) => displayDate(row.summary?.nextDueDate) },
    {
      key: "actions",
      label: "",
      align: "right",
      render: (row) => (
        <button type="button" className="tn-link-btn" onClick={() => openPlan(row)}>
          View / Submit Proof
        </button>
      ),
    },
  ];

  const paymentColumns = [
    { key: "createdAt", label: "Submitted", render: (row) => displayDate(row.createdAt) },
    { key: "property", label: "Property", render: (row) => row.property?.title || "—" },
    { key: "amount", label: "Amount", render: (row) => formatAmount(row.amount, row.currency) },
    { key: "method", label: "Method", render: (row) => METHOD_LABELS[row.method] || row.method || "—" },
    { key: "transactionReference", label: "Reference", render: (row) => row.transactionReference || "—" },
    { key: "status", label: "Review", render: (row) => <StatusBadge status={statusLabel(row.status)} /> },
    { key: "reviewNotes", label: "Review Notes", render: (row) => row.reviewNotes || "—" },
  ];

  const hasPendingProof = planPayments.some(
    (payment) =>
      payment.status === "pending" &&
      String(payment.installment) === String(selectedInstallment?._id)
  );

  return (
    <div className="tn-admin-page">
      <DashboardHeader
        breadcrumb="Buyer Portal"
        title="My Payments"
        subtitle="Your mutually approved payment plan, submitted proofs, and balances."
      />
      <div className="tn-form-alert" role="note">
        Manual/demo payment processing only. Estateo does not collect money or verify bank transactions through a payment gateway.
      </div>
      {error && <div className="tn-form-alert tn-form-alert--error" role="alert">{error}</div>}
      {success && <div className="tn-form-alert tn-form-alert--success" role="status">{success}</div>}

      <h3>Agreed Payment Plans</h3>
      {loading ? (
        <Loader text="Loading payment plans..." />
      ) : (
        <DataTable
          columns={planColumns}
          data={plans}
          emptyTitle="No Agreed Payment Plans"
          emptyDescription="Your mutually approved payment plans will appear here."
        />
      )}

      <h3 style={{ marginTop: 24 }}>Transaction History</h3>
      {!loading && (
        <DataTable
          columns={paymentColumns}
          data={payments}
          emptyTitle="No Payment Proofs"
          emptyDescription="Submitted payment proofs will appear here with their review status."
        />
      )}

      <Modal
        isOpen={Boolean(selectedPlan)}
        onClose={() => !saving && setSelectedPlan(null)}
        title={selectedPlan?.property?.title || "Agreed Payment Plan"}
        subtitle={selectedPlan ? proposalText(selectedPlan) : ""}
        closeOnBackdrop={!saving}
      >
        {modalError && <div className="tn-form-alert tn-form-alert--error" role="alert">{modalError}</div>}
        {modalSuccess && <div className="tn-form-alert tn-form-alert--success" role="status">{modalSuccess}</div>}
        {modalLoading && <Loader text="Loading plan details..." />}
        {selectedPlan && !modalLoading && (
          <div>
            <div className="tn-admin-modal-detail">
              <div className="tn-admin-modal-row"><span>Total deal amount</span><strong>{formatAmount(selectedPlan.totalAmount, selectedPlan.currency)}</strong></div>
              <div className="tn-admin-modal-row"><span>Paid</span><strong>{formatAmount(selectedPlan.summary?.paidTotal, selectedPlan.currency)}</strong></div>
              <div className="tn-admin-modal-row"><span>Remaining balance</span><strong>{formatAmount(selectedPlan.summary?.remainingBalance, selectedPlan.currency)}</strong></div>
              <div className="tn-admin-modal-row"><span>Next due date</span><strong>{displayDate(selectedPlan.summary?.nextDueDate)}</strong></div>
            </div>

            <h4 style={{ margin: "16px 0 8px" }}>Installments</h4>
            <table className="tn-table" style={{ width: "100%" }}>
              <thead><tr><th>Installment</th><th>Amount</th><th>Due</th><th>Status</th></tr></thead>
              <tbody>
                {(selectedPlan.installments || []).map((installment, index) => (
                  <tr key={installment._id || index}>
                    <td>{installment.label || `Installment ${index + 1}`}</td>
                    <td>{formatAmount(installment.amount, selectedPlan.currency)}</td>
                    <td>{displayDate(installment.dueDate)}</td>
                    <td><StatusBadge status={installment.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>

            <h4 style={{ margin: "16px 0 8px" }}>Seller Receiving Details</h4>
            {receivingMethods.length ? receivingMethods.map((method) => (
              <div className="tn-admin-modal-row" key={method._id}>
                <span>
                  <strong>{METHOD_LABELS[method.method] || method.method}</strong>
                  {method.bankName ? ` • ${method.bankName}` : ""}
                  {method.accountTitle ? ` • ${method.accountTitle}` : ""}
                  {method.accountNumber ? ` • Account ${method.accountNumber}` : ""}
                  {method.iban ? ` • IBAN ${method.iban}` : ""}
                  {method.walletNumber ? ` • ${method.walletNumber}` : ""}
                  {method.notes ? ` • ${method.notes}` : ""}
                </span>
              </div>
            )) : <p>The seller has not added receiving details yet.</p>}

            <h4 style={{ margin: "16px 0 8px" }}>Payment Proof History</h4>
            {planPayments.length ? planPayments.map((payment) => (
              <div className="tn-admin-modal-row" key={payment._id}>
                <span>
                  {formatAmount(payment.amount, payment.currency)} • {payment.transactionReference} • {METHOD_LABELS[payment.method] || payment.method}
                  {payment.reviewNotes ? ` • ${payment.reviewNotes}` : ""}
                </span>
                <StatusBadge status={statusLabel(payment.status)} />
              </div>
            )) : <p>No payment proof submitted for this plan.</p>}

            {selectedInstallment && !hasPendingProof && selectedPlan.status === "active" && (
              <form className="tn-form" onSubmit={handleSubmitProof} style={{ marginTop: 16 }}>
                <h4>Submit Payment Proof</h4>
                <p>
                  Next payment: {selectedInstallment.label || "Installment"} —{" "}
                  {formatAmount(selectedInstallment.amount, selectedPlan.currency)} due {displayDate(selectedInstallment.dueDate)}.
                </p>
                {receivingMethods.length > 0 && (
                  <>
                    <Select
                      label="Payment method used"
                      name="method"
                      options={receivingMethods.map((method) => ({
                        value: method.method,
                        label: METHOD_LABELS[method.method] || method.method,
                      }))}
                      value={form.method}
                      onChange={(event) => setForm((current) => ({ ...current, method: event.target.value }))}
                      required
                    />
                    <Input
                      label="Transaction reference"
                      name="transactionReference"
                      value={form.transactionReference}
                      onChange={(event) => setForm((current) => ({ ...current, transactionReference: event.target.value }))}
                      required
                    />
                    <Input
                      label="Receipt details or evidence link (optional)"
                      name="evidence"
                      value={form.evidence}
                      onChange={(event) => setForm((current) => ({ ...current, evidence: event.target.value }))}
                    />
                    <div className="tn-form-field">
                      <label className="tn-label" htmlFor="buyer-payment-notes">Notes (optional)</label>
                      <textarea
                        id="buyer-payment-notes"
                        className="tn-input"
                        rows="3"
                        value={form.notes}
                        onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                      />
                    </div>
                    <Button type="submit" variant="primary" loading={saving}>Submit Proof for Review</Button>
                  </>
                )}
              </form>
            )}
            {hasPendingProof && <div className="tn-form-alert" role="status">Proof for the next installment is awaiting review.</div>}
          </div>
        )}
      </Modal>
    </div>
  );
}
