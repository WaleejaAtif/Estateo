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
import paymentAgreementService from "../../services/paymentAgreementService";
import dealService from "../../services/dealService";

const PAGE_SIZE = 10;

export const AGREEMENT_STATUS_LABELS = {
  awaiting_seller_response: "Awaiting Seller Response",
  counter_offer_received: "Counter Offer Received",
  awaiting_buyer_approval: "Awaiting Buyer Approval",
  rejected: "Rejected",
  agreed: "Agreed",
  expired: "Expired",
};

export const agreementStatusBadge = (status) => {
  const map = {
    agreed: { status: "Agreed", variant: "success" },
    rejected: { status: "Rejected", variant: "danger" },
    expired: { status: "Expired", variant: "muted" },
    awaiting_buyer_approval: { status: "Awaiting Buyer Approval", variant: "warning" },
    counter_offer_received: { status: "Counter Offer Received", variant: "warning" },
    awaiting_seller_response: { status: "Awaiting Seller Response", variant: "gold" },
  };
  const item = map[status] || { status: AGREEMENT_STATUS_LABELS[status] || status, variant: "gold" };
  return <StatusBadge status={item.status} variant={item.variant} />;
};

export const formatAmount = (amount, currency = "PKR") =>
  `${currency} ${Number(amount || 0).toLocaleString("en-US")}`;

export const displayDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
};

export const proposalSummary = (p) => {
  if (!p) return "—";
  if (p.type === "full_payment") {
    return `Full Payment — ${formatAmount(p.totalAmount)}`;
  }
  return `Installments — ${formatAmount(p.totalAmount)} (down ${formatAmount(p.downPayment)}, ${p.installmentCount} × ${formatAmount(p.installmentAmount)}, ${p.frequency}; final installment may be adjusted by up to PKR 0.01 for rounding)`;
};

const TYPE_OPTIONS = [
  { value: "full_payment", label: "Full Payment" },
  { value: "installments", label: "Installment Plan" },
];

const FREQUENCY_OPTIONS = [
  { value: "monthly", label: "Monthly" },
  { value: "biweekly", label: "Bi-weekly" },
  { value: "weekly", label: "Weekly" },
];

const EMPTY_FORM = {
  deal: "",
  type: "full_payment",
  totalAmount: "",
  downPayment: "",
  installmentCount: "",
  installmentAmount: "",
  frequency: "monthly",
  preferredDates: "",
  notes: "",
};

const formFromProposal = (proposal = {}, dealId = "") => ({
  deal: dealId,
  type: proposal.type || "full_payment",
  totalAmount: proposal.totalAmount ? String(proposal.totalAmount) : "",
  downPayment: proposal.downPayment ? String(proposal.downPayment) : "",
  installmentCount: proposal.installmentCount ? String(proposal.installmentCount) : "",
  installmentAmount: proposal.installmentAmount ? String(proposal.installmentAmount) : "",
  frequency: proposal.frequency || "monthly",
  preferredDates: Array.isArray(proposal.preferredDates) && proposal.preferredDates.length
    ? proposal.preferredDates.map((d) => new Date(d).toISOString().slice(0, 10)).join(", ")
    : "",
  notes: proposal.notes || "",
});

const buildPayload = (form) => {
  const payload = {
    type: form.type,
    totalAmount: Number(form.totalAmount),
    notes: form.notes,
  };
  if (form.type === "installments") {
    payload.downPayment = Number(form.downPayment || 0);
    payload.installmentCount = Number(form.installmentCount);
    payload.installmentAmount = Number(form.installmentAmount);
    payload.frequency = form.frequency;
    const dates = String(form.preferredDates || "")
      .split(",")
      .map((d) => d.trim())
      .filter(Boolean);
    if (dates.length) payload.preferredDates = dates;
  }
  return payload;
};

export default function BuyerPaymentAgreements() {
  const [agreements, setAgreements] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const requestId = useRef(0);

  const [proposeOpen, setProposeOpen] = useState(false);
  const [deals, setDeals] = useState([]);
  const [dealsLoading, setDealsLoading] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [respondMode, setRespondMode] = useState(null); // 'approve' | 'reject' | 'counter'
  const [respondReason, setRespondReason] = useState("");
  const [respondError, setRespondError] = useState("");

  const loadAgreements = useCallback(async () => {
    const activeRequest = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const response = await paymentAgreementService.list({ page, limit: PAGE_SIZE });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load agreements.");
      }
      if (activeRequest !== requestId.current) return;
      setAgreements(Array.isArray(response.agreements) ? response.agreements : []);
      setTotalPages(Math.max(1, response.pagination?.totalPages || 1));
    } catch (loadError) {
      if (activeRequest !== requestId.current) return;
      setError(loadError?.data?.message || loadError?.message || "Unable to load agreements.");
    } finally {
      if (activeRequest === requestId.current) setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadAgreements();
  }, [loadAgreements]);

  const openPropose = async () => {
    setProposeOpen(true);
    setForm(EMPTY_FORM);
    setFormError("");
    setDealsLoading(true);
    try {
      const response = await dealService.getMyDeals({ limit: 100 });
      const list = Array.isArray(response?.deals) ? response.deals : [];
      setDeals(
        list.filter(
          (d) =>
            d.buyer &&
            ["approved", "documentation", "completed", "negotiation"].includes(d.status)
        )
      );
    } catch {
      setDeals([]);
    } finally {
      setDealsLoading(false);
    }
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === "deal") {
        const deal = deals.find((d) => String(d._id) === value);
        const suggested = deal?.dealValue ?? deal?.property?.price;
        if (suggested && !prev.totalAmount) next.totalAmount = String(suggested);
      }
      return next;
    });
    if (formError) setFormError("");
  };

  const handlePropose = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!form.deal) {
      setFormError("Please select a deal.");
      return;
    }
    const payload = buildPayload(form);
    if (!Number.isFinite(payload.totalAmount) || payload.totalAmount <= 0) {
      setFormError("Enter a valid total amount.");
      return;
    }
    if (payload.type === "installments") {
      const financed = payload.totalAmount - (payload.downPayment || 0);
      if (financed <= 0) {
        setFormError("Down payment cannot equal or exceed the total.");
        return;
      }
      const expected = Math.round(payload.installmentAmount * payload.installmentCount * 100) / 100;
      if (Math.abs(expected - financed) > 1) {
        setFormError(
          `Installment amount × count must equal total minus down payment (${financed.toFixed(2)}).`
        );
        return;
      }
    }
    setSaving(true);
    setFormError("");
    try {
      const response = await paymentAgreementService.propose({ deal: form.deal, ...payload });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to submit proposal.");
      }
      setProposeOpen(false);
      setSuccess(response.message || "Proposal submitted.");
      setPage(1);
      await loadAgreements();
    } catch (proposeError) {
      setFormError(proposeError?.data?.message || proposeError?.message || "Unable to submit proposal.");
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (agreement) => {
    setDetailLoading(true);
    setDetail(agreement);
    setRespondMode(null);
    setRespondReason("");
    setRespondError("");
    try {
      const response = await paymentAgreementService.get(agreement._id);
      if (response?.success && response.agreement) setDetail(response.agreement);
    } catch {
      // keep list data
    } finally {
      setDetailLoading(false);
    }
  };

  const handleRespond = async (action) => {
    if (!detail || saving) return;
    setSaving(true);
    setRespondError("");
    try {
      const payload = { action, reason: respondReason };
      const response = await paymentAgreementService.buyerRespond(detail._id, payload);
      if (!response?.success) {
        throw new Error(response?.message || "Unable to submit response.");
      }
      setDetail(response.agreement);
      setRespondMode(null);
      setRespondReason("");
      setSuccess(response.message || "Response submitted.");
      await loadAgreements();
    } catch (respondErr) {
      setRespondError(respondErr?.data?.message || respondErr?.message || "Unable to submit response.");
    } finally {
      setSaving(false);
    }
  };

  const columns = [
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
      key: "seller",
      label: "Seller",
      render: (row) => row.seller?.name || "—",
    },
    {
      key: "proposal",
      label: "Current Proposal",
      render: (row) => (
        <div>
          <div className="tn-admin-cell-title">{proposalSummary(row.currentProposal)}</div>
          <div className="tn-admin-cell-sub">
            by {row.proposedByRole === "seller" ? "Seller" : "You"} • expires {displayDate(row.expiresAt)}
          </div>
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => agreementStatusBadge(row.status),
    },
    {
      key: "actions",
      label: "",
      align: "right",
      render: (row) => (
        <button type="button" className="tn-link-btn" onClick={() => openDetail(row)}>
          View
        </button>
      ),
    },
  ];

  const canRespond =
    detail &&
    ["counter_offer_received", "awaiting_buyer_approval"].includes(detail.status);

  return (
    <div className="tn-admin-page">
      <DashboardHeader
        breadcrumb="Buyer Portal"
        title="Payment Agreements"
        subtitle="Propose and negotiate payment terms with the seller before payments begin."
        actions={
          <Button variant="primary" size="sm" onClick={openPropose}>
            New Proposal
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

      {loading ? (
        <Loader text="Loading agreements..." />
      ) : (
        <DataTable
          columns={columns}
          data={agreements}
          loading={loading}
          emptyTitle="No Payment Agreements"
          emptyDescription="Submit a payment proposal for an accepted deal to start negotiation."
        />
      )}
      <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />

      {/* Propose modal */}
      <Modal
        isOpen={proposeOpen}
        onClose={() => !saving && setProposeOpen(false)}
        title="Propose Payment Terms"
        subtitle="Choose full payment or an installment plan for an accepted deal."
        closeOnBackdrop={!saving}
      >
        <form className="tn-form" onSubmit={handlePropose} noValidate>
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
                label: `${deal.property?.title || "Property"} — ${deal.status}`,
              })),
            ]}
            value={form.deal}
            onChange={handleFormChange}
            required
          />
          <Select
            label="Payment Type"
            name="type"
            options={TYPE_OPTIONS}
            value={form.type}
            onChange={handleFormChange}
            required
          />
          <Input
            label="Total Agreed Amount (PKR)"
            type="number"
            name="totalAmount"
            value={form.totalAmount}
            onChange={handleFormChange}
            required
          />
          {form.type === "installments" && (
            <>
              <div className="tn-form-grid-2">
                <Input
                  label="Down Payment (PKR)"
                  type="number"
                  name="downPayment"
                  value={form.downPayment}
                  onChange={handleFormChange}
                />
                <Input
                  label="Number of Installments"
                  type="number"
                  name="installmentCount"
                  value={form.installmentCount}
                  onChange={handleFormChange}
                  required
                />
              </div>
              <div className="tn-form-grid-2">
                <Input
                  label="Installment Amount (PKR)"
                  type="number"
                  name="installmentAmount"
                  value={form.installmentAmount}
                  onChange={handleFormChange}
                  required
                />
                <Select
                  label="Frequency"
                  name="frequency"
                  options={FREQUENCY_OPTIONS}
                  value={form.frequency}
                  onChange={handleFormChange}
                  required
                />
              </div>
              <div className="tn-form-field">
                <label className="tn-label" htmlFor="preferred-dates">
                  Preferred Payment Dates
                </label>
                <input
                  id="preferred-dates"
                  name="preferredDates"
                  className="tn-input"
                  placeholder="YYYY-MM-DD, YYYY-MM-DD, ..."
                  value={form.preferredDates}
                  onChange={handleFormChange}
                />
                <span className="tn-field-helper">
                  Optional. Comma-separated dates for each installment.
                </span>
              </div>
            </>
          )}
          <div className="tn-form-field">
            <label className="tn-label" htmlFor="proposal-notes">Notes</label>
            <textarea
              id="proposal-notes"
              name="notes"
              className="tn-input"
              rows="2"
              value={form.notes}
              onChange={handleFormChange}
            />
          </div>
          <div className="tn-form-actions">
            <Button type="button" variant="outline" onClick={() => setProposeOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              Submit Proposal
            </Button>
          </div>
        </form>
      </Modal>

      {/* Detail / respond modal */}
      <Modal
        isOpen={Boolean(detail)}
        onClose={() => !saving && setDetail(null)}
        title={detail?.property?.title || "Payment Agreement"}
        subtitle={detail ? `${detail.buyer?.name || "Buyer"} ↔ ${detail.seller?.name || "Seller"}` : ""}
        closeOnBackdrop={!saving}
      >
        {detailLoading && <Loader text="Loading details..." />}
        {detail && !detailLoading && (
          <div>
            <div className="tn-admin-modal-detail">
              <div className="tn-admin-modal-row">
                <span>Status</span>
                <strong>{agreementStatusBadge(detail.status)}</strong>
              </div>
              <div className="tn-admin-modal-row">
                <span>Current Proposal</span>
                <strong>{proposalSummary(detail.currentProposal)}</strong>
              </div>
              <div className="tn-admin-modal-row">
                <span>Proposed By</span>
                <strong>
                  {detail.proposedByRole === "seller" ? "Seller" : "Buyer"} • {displayDate(detail.updatedAt)}
                </strong>
              </div>
              <div className="tn-admin-modal-row">
                <span>Expires</span>
                <strong>{displayDate(detail.expiresAt)}</strong>
              </div>
              {detail.agreedProposal && (
                <div className="tn-admin-modal-row">
                  <span>Agreed Plan</span>
                  <strong>{proposalSummary(detail.agreedProposal)}</strong>
                </div>
              )}
            </div>

            {canRespond && respondMode === null && (
              <div className="tn-admin-row-actions" style={{ margin: "12px 0" }}>
                <Button variant="primary" size="sm" onClick={() => setRespondMode("approve")}>
                  Approve
                </Button>
                <Button variant="danger" size="sm" onClick={() => setRespondMode("reject")}>
                  Reject
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setRespondMode("counter")}>
                  Counter Propose
                </Button>
              </div>
            )}

            {canRespond && respondMode && respondMode !== "counter" && (
              <div className="tn-form" style={{ marginTop: 12 }}>
                {respondError && (
                  <div className="tn-form-alert tn-form-alert--error" role="alert">
                    {respondError}
                  </div>
                )}
                <div className="tn-form-field">
                  <label className="tn-label" htmlFor="respond-reason">
                    {respondMode === "reject" ? "Reason (required)" : "Note (optional)"}
                  </label>
                  <textarea
                    id="respond-reason"
                    className="tn-input"
                    rows="2"
                    value={respondReason}
                    onChange={(e) => setRespondReason(e.target.value)}
                  />
                </div>
                <div className="tn-form-actions">
                  <Button variant="outline" size="sm" onClick={() => setRespondMode(null)} disabled={saving}>
                    Back
                  </Button>
                  <Button
                    variant={respondMode === "reject" ? "danger" : "primary"}
                    size="sm"
                    loading={saving}
                    onClick={() => handleRespond(respondMode)}
                  >
                    {respondMode === "approve" ? "Confirm Approval" : "Confirm Rejection"}
                  </Button>
                </div>
              </div>
            )}

            {canRespond && respondMode === "counter" && (
              <CounterForm
                initial={detail.currentProposal}
                saving={saving}
                error={respondError}
                onCancel={() => setRespondMode(null)}
                onSubmit={async (payload) => {
                  setSaving(true);
                  setRespondError("");
                  try {
                    const response = await paymentAgreementService.buyerRespond(detail._id, {
                      action: "counter",
                      reason: respondReason,
                      ...payload,
                    });
                    if (!response?.success) {
                      throw new Error(response?.message || "Unable to submit counter.");
                    }
                    setDetail(response.agreement);
                    setRespondMode(null);
                    setRespondReason("");
                    setSuccess(response.message || "Counter proposal sent.");
                    await loadAgreements();
                  } catch (counterError) {
                    setRespondError(
                      counterError?.data?.message || counterError?.message || "Unable to submit counter."
                    );
                  } finally {
                    setSaving(false);
                  }
                }}
              />
            )}

            <h4 style={{ margin: "16px 0 8px" }}>Negotiation History</h4>
            <div style={{ maxHeight: 220, overflowY: "auto" }}>
              {(detail.history || []).slice().reverse().map((entry) => (
                <div key={entry._id} className="tn-admin-modal-row" style={{ alignItems: "flex-start" }}>
                  <span>
                    {entry.actorRole === "buyer" ? "Buyer" : entry.actorRole === "seller" ? "Seller" : entry.actorRole} — {entry.action}
                    {entry.reason ? `: ${entry.reason}` : ""}
                    {entry.proposal ? ` (${proposalSummary(entry.proposal)})` : ""}
                  </span>
                  <strong>{displayDate(entry.createdAt)}</strong>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

// Shared counter-proposal form used by buyer and seller.
export function CounterForm({ initial, saving, error, onCancel, onSubmit }) {
  const [form, setForm] = useState(() => formFromProposal(initial));
  const [localError, setLocalError] = useState("");

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (localError) setLocalError("");
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const payload = buildPayload(form);
    if (!Number.isFinite(payload.totalAmount) || payload.totalAmount <= 0) {
      setLocalError("Enter a valid total amount.");
      return;
    }
    if (payload.type === "installments") {
      const financed = payload.totalAmount - (payload.downPayment || 0);
      if (financed <= 0) {
        setLocalError("Down payment cannot equal or exceed the total.");
        return;
      }
      const expected = Math.round(payload.installmentAmount * payload.installmentCount * 100) / 100;
      if (Math.abs(expected - financed) > 1) {
        setLocalError(`Installment amount × count must equal total minus down payment (${financed.toFixed(2)}).`);
        return;
      }
    }
    onSubmit(payload);
  };

  return (
    <form className="tn-form" style={{ marginTop: 12 }} onSubmit={handleSubmit} noValidate>
      {(error || localError) && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {error || localError}
        </div>
      )}
      <Select
        label="Payment Type"
        name="type"
        options={TYPE_OPTIONS}
        value={form.type}
        onChange={handleChange}
        required
      />
      <Input
        label="Total Amount (PKR)"
        type="number"
        name="totalAmount"
        value={form.totalAmount}
        onChange={handleChange}
        required
      />
      {form.type === "installments" && (
        <>
          <div className="tn-form-grid-2">
            <Input label="Down Payment (PKR)" type="number" name="downPayment" value={form.downPayment} onChange={handleChange} />
            <Input label="Installments" type="number" name="installmentCount" value={form.installmentCount} onChange={handleChange} required />
          </div>
          <div className="tn-form-grid-2">
            <Input label="Installment Amount (PKR)" type="number" name="installmentAmount" value={form.installmentAmount} onChange={handleChange} required />
            <Select label="Frequency" name="frequency" options={FREQUENCY_OPTIONS} value={form.frequency} onChange={handleChange} required />
          </div>
          <div className="tn-form-field">
            <label className="tn-label" htmlFor="counter-dates">Preferred Dates</label>
            <input
              id="counter-dates"
              name="preferredDates"
              className="tn-input"
              placeholder="YYYY-MM-DD, ..."
              value={form.preferredDates}
              onChange={handleChange}
            />
          </div>
        </>
      )}
      <div className="tn-form-field">
        <label className="tn-label" htmlFor="counter-notes">Notes</label>
        <textarea id="counter-notes" name="notes" className="tn-input" rows="2" value={form.notes} onChange={handleChange} />
      </div>
      <div className="tn-form-actions">
        <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="sm" loading={saving}>
          Send Counter
        </Button>
      </div>
    </form>
  );
}
