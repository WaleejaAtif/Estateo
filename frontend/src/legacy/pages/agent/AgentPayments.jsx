import { useCallback, useEffect, useRef, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import Modal from "../../components/common/Modal";
import Pagination from "../../components/common/Pagination";
import Loader from "../../components/common/Loader";
import paymentPlanService from "../../services/paymentPlanService";
import paymentService from "../../services/paymentService";

const PAGE_SIZE = 10;

const formatAmount = (amount, currency = "PKR") =>
  `${currency} ${Number(amount || 0).toLocaleString("en-US")}`;

const displayDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
};

const installmentBadge = (status) => {
  const map = {
    paid: { status: "Paid", variant: "success" },
    pending: { status: "Pending", variant: "gold" },
    overdue: { status: "Overdue", variant: "danger" },
    failed: { status: "Failed", variant: "danger" },
    refunded: { status: "Refunded", variant: "muted" },
  };
  const item = map[status] || { status: status || "Pending", variant: "gold" };
  return <StatusBadge status={item.status} variant={item.variant} />;
};

export default function AgentPayments() {
  const [plans, setPlans] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [detail, setDetail] = useState(null);
  const [detailPayments, setDetailPayments] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const requestId = useRef(0);

  const loadPlans = useCallback(async () => {
    const activeRequest = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const response = await paymentPlanService.list({ page, limit: PAGE_SIZE });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load payment plans.");
      }
      if (activeRequest !== requestId.current) return;
      setPlans(Array.isArray(response.plans) ? response.plans : []);
      setTotalPages(Math.max(1, response.pagination?.totalPages || 1));
    } catch (loadError) {
      if (activeRequest !== requestId.current) return;
      setError(loadError?.data?.message || loadError?.message || "Unable to load payment plans.");
    } finally {
      if (activeRequest === requestId.current) setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadPlans();
    });
    return () => {
      active = false;
    };
  }, [loadPlans]);

  const openDetail = async (plan) => {
    setDetailLoading(true);
    setDetail(plan);
    setDetailPayments([]);
    try {
      const [planResponse, paymentsResponse] = await Promise.all([
        paymentPlanService.get(plan._id),
        paymentService.getPlanPayments(plan._id),
      ]);
      if (planResponse?.success && planResponse.plan) setDetail(planResponse.plan);
      setDetailPayments(paymentsResponse?.payments || []);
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
    {
      key: "buyer",
      label: "Buyer",
      render: (row) => row.buyer?.name || "—",
    },
    {
      key: "seller",
      label: "Seller",
      render: (row) => row.seller?.name || "—",
    },
    {
      key: "totalAmount",
      label: "Deal Amount",
      render: (row) => formatAmount(row.totalAmount, row.currency),
    },
    {
      key: "paidTotal",
      label: "Paid / Remaining",
      render: (row) =>
        `${formatAmount(row.summary?.paidTotal, row.currency)} / ${formatAmount(row.summary?.remainingBalance, row.currency)}`,
    },
    {
      key: "installments",
      label: "Installments",
      render: (row) =>
        `${row.summary?.paidCount || 0}/${row.summary?.installmentCount || 0} paid`,
    },
    {
      key: "nextDueDate",
      label: "Next Due",
      render: (row) => displayDate(row.summary?.nextDueDate),
    },
    {
      key: "completionPercent",
      label: "Progress",
      render: (row) => `${row.summary?.completionPercent || 0}%`,
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status || "active"} />,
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
      <DashboardHeader
        breadcrumb="Agent Portal"
        title="Payment Monitoring"
        subtitle="Read-only manual/demo payment status for your assigned properties. No gateway is connected."
      />
      <div className="tn-form-alert" role="note">
        Buyer-submitted payment references are proof only; payment status changes after seller/admin review.
      </div>

      {error && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <Loader text="Loading payment plans..." />
      ) : (
        <DataTable
          columns={columns}
          data={plans}
          loading={loading}
          emptyTitle="No Payment Plans"
          emptyDescription="Payment plans for your assigned properties will appear here."
        />
      )}
      <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />

      <Modal
        isOpen={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.property?.title || "Payment Plan"}
        subtitle={`${detail?.buyer?.name || "Buyer"} → ${detail?.seller?.name || "Seller"}`}
        closeOnBackdrop
      >
        {detailLoading && <Loader text="Loading details..." />}
        {detail && !detailLoading && (
          <div>
            <div className="tn-admin-modal-detail">
              <div className="tn-admin-modal-row">
                <span>Total Amount</span>
                <strong>{formatAmount(detail.totalAmount, detail.currency)}</strong>
              </div>
              <div className="tn-admin-modal-row">
                <span>Paid</span>
                <strong>{formatAmount(detail.summary?.paidTotal, detail.currency)}</strong>
              </div>
              <div className="tn-admin-modal-row">
                <span>Remaining</span>
                <strong>{formatAmount(detail.summary?.remainingBalance, detail.currency)}</strong>
              </div>
              <div className="tn-admin-modal-row">
                <span>Completion</span>
                <strong>{detail.summary?.completionPercent || 0}%</strong>
              </div>
              <div className="tn-admin-modal-row">
                <span>Next Due Date</span>
                <strong>{displayDate(detail.summary?.nextDueDate)}</strong>
              </div>
              <div className="tn-admin-modal-row">
                <span>Seller Payout</span>
                <strong>
                  {detail.sellerPayout?.status || "pending"} —{" "}
                  {formatAmount(detail.sellerPayout?.amount, detail.currency)}
                </strong>
              </div>
            </div>

            <h4 style={{ margin: "16px 0 8px" }}>Installments</h4>
            <table className="tn-table" style={{ width: "100%" }}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Label</th>
                  <th>Amount</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th>Paid At</th>
                  <th>Reference</th>
                </tr>
              </thead>
              <tbody>
                {(detail.installments || []).map((inst, index) => (
                  <tr key={inst._id || index}>
                    <td>{index + 1}</td>
                    <td>{inst.label || `Installment ${index + 1}`}</td>
                    <td>{formatAmount(inst.amount, detail.currency)}</td>
                    <td>{displayDate(inst.dueDate)}</td>
                    <td>{installmentBadge(inst.status)}</td>
                    <td>{displayDate(inst.paidAt)}</td>
                    <td>{inst.transactionReference || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <h4 style={{ margin: "16px 0 8px" }}>Submitted Payment Proofs</h4>
            {detailPayments.length ? (
              <table className="tn-table" style={{ width: "100%" }}>
                <thead>
                  <tr><th>Submitted</th><th>Amount</th><th>Reference</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {detailPayments.map((payment) => (
                    <tr key={payment._id}>
                      <td>{displayDate(payment.createdAt)}</td>
                      <td>{formatAmount(payment.amount, payment.currency)}</td>
                      <td>{payment.transactionReference || "—"}</td>
                      <td><StatusBadge status={payment.status === "paid" ? "Confirmed" : payment.status === "failed" ? "Rejected" : payment.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p>No buyer payment proof submissions.</p>}
          </div>
        )}
      </Modal>
    </div>
  );
}
