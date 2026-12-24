import { useCallback, useEffect, useRef, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import Button from "../../components/common/Button";
import Select from "../../components/common/Select";
import Modal from "../../components/common/Modal";
import Pagination from "../../components/common/Pagination";
import Loader from "../../components/common/Loader";
import paymentAgreementService from "../../services/paymentAgreementService";
import {
  agreementStatusBadge,
  proposalSummary,
  displayDate,
  CounterForm,
} from "../buyer/PaymentAgreements";

const PAGE_SIZE = 10;

const PREFERENCE_OPTIONS = [
  { value: "both", label: "Both (Full Payment & Installments)" },
  { value: "full_only", label: "Full Payment Only" },
  { value: "installments_only", label: "Installments Only" },
];

export default function SellerPaymentAgreements() {
  const [agreements, setAgreements] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const requestId = useRef(0);

  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [respondMode, setRespondMode] = useState(null); // 'accept' | 'reject' | 'counter'
  const [respondReason, setRespondReason] = useState("");
  const [respondError, setRespondError] = useState("");
  const [preference, setPreference] = useState("both");
  const [saving, setSaving] = useState(false);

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

  const openDetail = async (agreement) => {
    setDetailLoading(true);
    setDetail(agreement);
    setRespondMode(null);
    setRespondReason("");
    setRespondError("");
    setPreference(agreement.sellerPreference || "both");
    try {
      const response = await paymentAgreementService.get(agreement._id);
      if (response?.success && response.agreement) {
        setDetail(response.agreement);
        setPreference(response.agreement.sellerPreference || "both");
      }
    } catch {
      // keep list data
    } finally {
      setDetailLoading(false);
    }
  };

  const handlePreference = async () => {
    if (!detail || saving) return;
    setSaving(true);
    setRespondError("");
    try {
      const response = await paymentAgreementService.updatePreference(detail._id, preference);
      if (!response?.success) {
        throw new Error(response?.message || "Unable to update preference.");
      }
      setDetail(response.agreement);
      setSuccess(response.message || "Preference updated.");
      await loadAgreements();
    } catch (prefError) {
      setRespondError(prefError?.data?.message || prefError?.message || "Unable to update preference.");
    } finally {
      setSaving(false);
    }
  };

  const handleRespond = async (action) => {
    if (!detail || saving) return;
    setSaving(true);
    setRespondError("");
    try {
      const response = await paymentAgreementService.sellerRespond(detail._id, {
        action,
        reason: respondReason,
      });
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
      key: "buyer",
      label: "Buyer",
      render: (row) => row.buyer?.name || "—",
    },
    {
      key: "proposal",
      label: "Current Proposal",
      render: (row) => (
        <div>
          <div className="tn-admin-cell-title">{proposalSummary(row.currentProposal)}</div>
          <div className="tn-admin-cell-sub">
            by {row.proposedByRole === "seller" ? "You" : "Buyer"} • expires {displayDate(row.expiresAt)}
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

  const isOpen =
    detail &&
    ["awaiting_seller_response", "counter_offer_received", "awaiting_buyer_approval"].includes(detail.status);
  const canSellerAct = detail && detail.status === "awaiting_seller_response";

  return (
    <div className="tn-admin-page">
      <DashboardHeader
        breadcrumb="Seller Portal"
        title="Payment Agreements"
        subtitle="Review buyer payment proposals, accept, reject, or counter — and set your payment preference."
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
          emptyDescription="Buyer payment proposals for your properties will appear here."
        />
      )}
      <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />

      <Modal
        isOpen={Boolean(detail)}
        onClose={() => !saving && setDetail(null)}
        title={detail?.property?.title || "Payment Agreement"}
        subtitle={detail ? `${detail.buyer?.name || "Buyer"} ↔ ${detail.seller?.name || "You"}` : ""}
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
                  {detail.proposedByRole === "seller" ? "You" : "Buyer"} • {displayDate(detail.updatedAt)}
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

            {isOpen && (
              <div className="tn-form" style={{ marginTop: 12 }}>
                <div className="tn-form-grid-2">
                  <Select
                    label="Your Payment Preference"
                    name="preference"
                    options={PREFERENCE_OPTIONS}
                    value={preference}
                    onChange={(e) => setPreference(e.target.value)}
                  />
                  <div style={{ display: "flex", alignItems: "flex-end" }}>
                    <Button variant="secondary" size="sm" onClick={handlePreference} loading={saving}>
                      Save Preference
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {canSellerAct && respondMode === null && (
              <div className="tn-admin-row-actions" style={{ margin: "12px 0" }}>
                <Button variant="primary" size="sm" onClick={() => setRespondMode("accept")}>
                  Accept
                </Button>
                <Button variant="danger" size="sm" onClick={() => setRespondMode("reject")}>
                  Reject
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setRespondMode("counter")}>
                  Counter Propose
                </Button>
              </div>
            )}

            {canSellerAct && respondMode && respondMode !== "counter" && (
              <div className="tn-form" style={{ marginTop: 12 }}>
                {respondError && (
                  <div className="tn-form-alert tn-form-alert--error" role="alert">
                    {respondError}
                  </div>
                )}
                <div className="tn-form-field">
                  <label className="tn-label" htmlFor="seller-respond-reason">
                    {respondMode === "reject" ? "Reason (required)" : "Note (optional)"}
                  </label>
                  <textarea
                    id="seller-respond-reason"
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
                    {respondMode === "accept" ? "Confirm Acceptance" : "Confirm Rejection"}
                  </Button>
                </div>
              </div>
            )}

            {canSellerAct && respondMode === "counter" && (
              <CounterForm
                initial={detail.currentProposal}
                saving={saving}
                error={respondError}
                onCancel={() => setRespondMode(null)}
                onSubmit={async (payload) => {
                  setSaving(true);
                  setRespondError("");
                  try {
                    const response = await paymentAgreementService.sellerRespond(detail._id, {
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
