import { useRef, useState } from "react";
import Button from "../common/Button";
import Input from "../common/Input";
import StatusBadge from "../dashboard/StatusBadge";
import DatePicker from "../common/DatePicker";
import dealService from "../../services/dealService";
import visitService from "../../services/visitService";

const FINAL_STATUSES = ["approved", "completed", "cancelled"];

const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-PK", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
};

const offerStatusLabel = (status) =>
  ({ pending: "Pending", accepted: "Accepted", rejected: "Rejected", countered: "Countered" })[status] || status;

const proposerName = (offer) =>
  offer.proposedBy?.name ||
  offer.proposedByName ||
  ({ buyer: "Buyer", seller: "Seller", agent: "Agent" })[offer.proposedByRole] ||
  "Unknown";

export default function DealDetail({ deal, role, currentUserId, onChanged, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [offerForm, setOfferForm] = useState({ amount: "", note: "" });
  const [counterFor, setCounterFor] = useState(null);
  const [counterForm, setCounterForm] = useState({ amount: "", note: "" });
  const [visitForm, setVisitForm] = useState({ scheduledAt: "", notes: "" });
  const [visitSent, setVisitSent] = useState(false);
  const fileInputRef = useRef(null);

  if (!deal) return null;

  const isFinal = FINAL_STATUSES.includes(deal.status);
  const canAct = ["buyer", "seller", "agent"].includes(role) && !isFinal;
  const myConfirmed =
    (role === "buyer" && deal.buyerConfirmed) ||
    (role === "seller" && deal.sellerConfirmed);
  const bothConfirmed = deal.buyerConfirmed && deal.sellerConfirmed;
  const pendingOffers = (deal.offers || []).filter((o) => o.status === "pending");
  const propertyId = deal.property?._id || deal.property;

  const run = async (fn, successMessage) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await fn();
      if (successMessage) setSuccess(successMessage);
      if (onChanged) await onChanged();
    } catch (err) {
      setError(err?.data?.message || err?.message || "Action failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitOffer = (event) => {
    event.preventDefault();
    const amount = Number(offerForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a valid offer amount.");
      return;
    }
    run(async () => {
      await dealService.submitOffer(deal._id, {
        amount,
        note: offerForm.note.trim(),
      });
      setOfferForm({ amount: "", note: "" });
    }, "Offer submitted.");
  };

  const handleRespond = (offer, action, extra = {}) =>
    run(async () => {
      await dealService.respondToOffer(deal._id, offer._id, {
        action,
        note: extra.note || "",
        counterAmount: extra.counterAmount,
      });
      setCounterFor(null);
      setCounterForm({ amount: "", note: "" });
    }, action === "accept" ? "Offer accepted." : action === "reject" ? "Offer rejected." : "Counter offer sent.");

  const handleConfirm = () =>
    run(async () => {
      await dealService.confirmTerms(deal._id);
    }, "Terms confirmed.");

  const handleVisitRequest = (event) => {
    event.preventDefault();
    if (!visitForm.scheduledAt) {
      setError("Pick a date and time for the visit.");
      return;
    }
    run(async () => {
      await visitService.requestVisit({
        propertyId,
        scheduledAt: visitForm.scheduledAt,
        notes: visitForm.notes.trim(),
      });
      setVisitSent(true);
      setVisitForm({ scheduledAt: "", notes: "" });
    }, "Visit request sent to the agent.");
  };

  const handleUpload = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    run(async () => {
      await dealService.uploadDocument(deal._id, file);
    }, "Document uploaded.");
  };

  const handleDeleteDocument = (doc) =>
    run(async () => {
      await dealService.deleteDocument(deal._id, doc._id);
    }, "Document removed.");

  const canRespondTo = (offer) =>
    canAct &&
    offer.status === "pending" &&
    !isOwnOffer(offer);

  const isOwnOffer = (offer) => {
    const proposerId = offer.proposedBy?._id || offer.proposedBy;
    return Boolean(proposerId && currentUserId && String(proposerId) === String(currentUserId));
  };

  return (
    <div className="tn-deal-detail">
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

      <div className="tn-admin-modal-detail">
        <div className="tn-admin-modal-row">
          <span>Property</span>
          <strong>{deal.property?.title || "—"}</strong>
        </div>
        <div className="tn-admin-modal-row">
          <span>Status</span>
          <StatusBadge status={deal.status || "new_lead"} />
        </div>
        <div className="tn-admin-modal-row">
          <span>Deal Value</span>
          <strong>
            {deal.dealValue != null
              ? `PKR ${Number(deal.dealValue).toLocaleString()}`
              : "—"}
          </strong>
        </div>
        <div className="tn-admin-modal-row">
          <span>Agent</span>
          <strong>{deal.agent?.name || "—"}</strong>
        </div>
        <div className="tn-admin-modal-row">
          <span>Buyer</span>
          <strong>
            {deal.buyer?.name || "—"}{" "}
            {deal.buyerConfirmed ? "(confirmed)" : ""}
          </strong>
        </div>
        <div className="tn-admin-modal-row">
          <span>Seller</span>
          <strong>
            {deal.seller?.name || "—"}{" "}
            {deal.sellerConfirmed ? "(confirmed)" : ""}
          </strong>
        </div>
        {deal.negotiationDetails && (
          <div className="tn-admin-modal-row">
            <span>Negotiation</span>
            <strong>{deal.negotiationDetails}</strong>
          </div>
        )}
        {deal.notes && (
          <div className="tn-admin-modal-row">
            <span>Notes</span>
            <strong>{deal.notes}</strong>
          </div>
        )}
      </div>

      {canAct && !isFinal && (
        <div className="tn-deal-actions">
          {!myConfirmed && (deal.dealValue != null || deal.offers?.length > 0) && (
            <Button
              variant="primary"
              size="sm"
              onClick={handleConfirm}
              loading={busy}
            >
              Confirm Deal Terms
            </Button>
          )}
          {bothConfirmed && role === "agent" && deal.status !== "pending_approval" && (
            <span className="tn-buyer-cell-sub">
              Both parties confirmed — submit for admin approval from the deals table.
            </span>
          )}
        </div>
      )}

      {role === "buyer" && canAct && !visitSent && (
        <form className="tn-form tn-deal-visit-form" onSubmit={handleVisitRequest}>
          <h4 className="tn-deal-section-title">Request a Property Visit</h4>
          <DatePicker
            label="Visit Date & Time"
            value={visitForm.scheduledAt}
            onChange={(value) =>
              setVisitForm((c) => ({ ...c, scheduledAt: value }))
            }
            mode="datetime"
            required
          />
          <div className="tn-field">
            <label className="tn-label" htmlFor="visit-notes">
              Notes (optional)
            </label>
            <textarea
              id="visit-notes"
              className="tn-textarea"
              rows={2}
              maxLength={500}
              value={visitForm.notes}
              onChange={(e) =>
                setVisitForm((c) => ({ ...c, notes: e.target.value }))
              }
              placeholder="Any instructions for the agent..."
            />
          </div>
          <Button type="submit" variant="secondary" size="sm" loading={busy}>
            Request Visit
          </Button>
        </form>
      )}
      {role === "buyer" && visitSent && (
        <p className="tn-buyer-cell-sub">Visit request sent — track it under My Visits.</p>
      )}

      <div className="tn-deal-section">
        <h4 className="tn-deal-section-title">Offers & Negotiation</h4>
        {(deal.offers || []).length === 0 ? (
          <p className="tn-buyer-cell-sub">No offers yet.</p>
        ) : (
          <ul className="tn-deal-offers">
            {[...deal.offers].reverse().map((offer) => (
              <li key={offer._id} className="tn-deal-offer">
                <div className="tn-deal-offer-main">
                  <strong>PKR {Number(offer.amount).toLocaleString()}</strong>
                  <span className="tn-buyer-cell-sub">
                    {proposerName(offer)} · {offerStatusLabel(offer.status)} ·{" "}
                    {formatDateTime(offer.createdAt)}
                  </span>
                  {offer.note && (
                    <span className="tn-buyer-cell-sub">{offer.note}</span>
                  )}
                </div>
                {canRespondTo(offer) && counterFor !== offer._id && (
                  <div className="tn-admin-row-actions">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={busy}
                      onClick={() => handleRespond(offer, "accept")}
                    >
                      Accept
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busy}
                      onClick={() => setCounterFor(offer._id)}
                    >
                      Counter
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={busy}
                      onClick={() => handleRespond(offer, "reject")}
                    >
                      Reject
                    </Button>
                  </div>
                )}
                {canRespondTo(offer) && counterFor === offer._id && (
                  <form
                    className="tn-form tn-deal-counter"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const amount = Number(counterForm.amount);
                      if (!Number.isFinite(amount) || amount <= 0) {
                        setError("Enter a valid counter amount.");
                        return;
                      }
                      handleRespond(offer, "counter", {
                        counterAmount: amount,
                        note: counterForm.note.trim(),
                      });
                    }}
                  >
                    <Input
                      label="Counter Amount"
                      type="number"
                      min="0"
                      value={counterForm.amount}
                      onChange={(e) =>
                        setCounterForm((c) => ({ ...c, amount: e.target.value }))
                      }
                      required
                    />
                    <Input
                      label="Note (optional)"
                      value={counterForm.note}
                      onChange={(e) =>
                        setCounterForm((c) => ({ ...c, note: e.target.value }))
                      }
                    />
                    <div className="tn-admin-row-actions">
                      <Button type="submit" variant="primary" size="sm" loading={busy}>
                        Send Counter
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setCounterFor(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}

        {canAct && !isFinal && (
          <form className="tn-form tn-deal-offer-form" onSubmit={handleSubmitOffer}>
            <Input
              label="Make an Offer"
              type="number"
              min="0"
              value={offerForm.amount}
              onChange={(e) =>
                setOfferForm((c) => ({ ...c, amount: e.target.value }))
              }
              placeholder="e.g. 8500000"
              required
            />
            <Input
              label="Note (optional)"
              value={offerForm.note}
              onChange={(e) =>
                setOfferForm((c) => ({ ...c, note: e.target.value }))
              }
              placeholder="Terms, conditions..."
            />
            <Button type="submit" variant="secondary" size="sm" loading={busy}>
              Submit Offer
            </Button>
          </form>
        )}
      </div>

      <div className="tn-deal-section">
        <div className="tn-deal-section-head">
          <h4 className="tn-deal-section-title">Documents</h4>
          {canAct && !isFinal && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                hidden
                onChange={handleUpload}
              />
              <Button
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
              >
                Upload Document
              </Button>
            </>
          )}
        </div>
        {(deal.documents || []).length === 0 ? (
          <p className="tn-buyer-cell-sub">No documents uploaded.</p>
        ) : (
          <ul className="tn-deal-docs">
            {deal.documents.map((doc) => (
              <li key={doc._id} className="tn-deal-doc">
                <a href={doc.url} target="_blank" rel="noreferrer">
                  {doc.name}
                </a>
                <span className="tn-buyer-cell-sub">
                  {doc.uploadedBy?.name || "—"} · {formatDateTime(doc.uploadedAt)}
                </span>
                {canAct &&
                  !isFinal &&
                  (role === "agent" ||
                    String(doc.uploadedBy?._id || doc.uploadedBy) === String(currentUserId)) && (
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={busy}
                      onClick={() => handleDeleteDocument(doc)}
                    >
                      Remove
                    </Button>
                  )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {(deal.history || []).length > 0 && (
        <div className="tn-deal-section">
          <h4 className="tn-deal-section-title">History</h4>
          <ul className="tn-deal-history">
            {[...deal.history].reverse().map((entry, index) => (
              <li key={index} className="tn-deal-history-item">
                <span className="tn-buyer-cell-sub">{formatDateTime(entry.changedAt)}</span>
                <span>
                  {entry.note || `Status: ${entry.status}`}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
