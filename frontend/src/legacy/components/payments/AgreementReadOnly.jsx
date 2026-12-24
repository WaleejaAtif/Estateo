import { useCallback, useEffect, useRef, useState } from "react";
import DashboardHeader from "../dashboard/DashboardHeader";
import DataTable from "../dashboard/DataTable";
import Modal from "../common/Modal";
import Pagination from "../common/Pagination";
import Loader from "../common/Loader";
import paymentAgreementService from "../../services/paymentAgreementService";
import {
  agreementStatusBadge,
  proposalSummary,
  displayDate,
} from "../../pages/buyer/PaymentAgreements";

const PAGE_SIZE = 10;

export default function AgreementReadOnly({ breadcrumb, title, subtitle }) {
  const [agreements, setAgreements] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const requestId = useRef(0);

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
    try {
      const response = await paymentAgreementService.get(agreement._id);
      if (response?.success && response.agreement) setDetail(response.agreement);
    } catch {
      // keep list data
    } finally {
      setDetailLoading(false);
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
    { key: "buyer", label: "Buyer", render: (row) => row.buyer?.name || "—" },
    { key: "seller", label: "Seller", render: (row) => row.seller?.name || "—" },
    {
      key: "agent",
      label: "Agent",
      render: (row) => row.agent?.name || "—",
    },
    {
      key: "proposal",
      label: "Proposal",
      render: (row) => proposalSummary(row.currentProposal),
    },
    {
      key: "agreed",
      label: "Agreed Plan",
      render: (row) => (row.agreedProposal ? proposalSummary(row.agreedProposal) : "—"),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => agreementStatusBadge(row.status),
    },
    {
      key: "expiresAt",
      label: "Expires",
      render: (row) => displayDate(row.expiresAt),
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

  return (
    <div className="tn-admin-page">
      <DashboardHeader breadcrumb={breadcrumb} title={title} subtitle={subtitle} />

      {error && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {error}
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
          emptyDescription="Payment agreements will appear here once buyers and sellers negotiate."
        />
      )}
      <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />

      <Modal
        isOpen={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.property?.title || "Payment Agreement"}
        subtitle={detail ? `${detail.buyer?.name || "Buyer"} ↔ ${detail.seller?.name || "Seller"}` : ""}
        closeOnBackdrop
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
                <span>Agreed Plan</span>
                <strong>{detail.agreedProposal ? proposalSummary(detail.agreedProposal) : "—"}</strong>
              </div>
              <div className="tn-admin-modal-row">
                <span>Seller Preference</span>
                <strong>{(detail.sellerPreference || "both").replace("_", " ")}</strong>
              </div>
              <div className="tn-admin-modal-row">
                <span>Expires</span>
                <strong>{displayDate(detail.expiresAt)}</strong>
              </div>
            </div>

            <h4 style={{ margin: "16px 0 8px" }}>Negotiation History</h4>
            <div style={{ maxHeight: 260, overflowY: "auto" }}>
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
