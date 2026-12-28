import { useCallback, useEffect, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import Modal from "../../components/common/Modal";
import Pagination from "../../components/common/Pagination";
import Loader from "../../components/common/Loader";
import paymentPlanService from "../../services/paymentPlanService";
import { formatAmount, displayDate } from "../buyer/PaymentAgreements";

const PAGE_SIZE = 10;

const installmentStatus = (status) => {
  const labels = {
    paid: "Paid",
    pending: "Pending",
    overdue: "Overdue",
    failed: "Failed",
    refunded: "Refunded",
  };
  return <StatusBadge status={labels[status] || status || "Pending"} />;
};

export default function PaymentPlanOverview() {
  const [plans, setPlans] = useState([]);
  const [plan, setPlan] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState("");

  const loadPlans = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await paymentPlanService.list({ page, limit: PAGE_SIZE });
      if (!response?.success || !Array.isArray(response.plans)) {
        throw new Error(response?.message || "Unable to load payment plans.");
      }
      setPlans(response.plans);
      setTotalPages(Math.max(1, response.pagination?.totalPages || 1));
    } catch (loadError) {
      setError(
        loadError?.data?.message ||
          loadError?.message ||
          "Unable to load payment plans."
      );
    } finally {
      setLoading(false);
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

  const openPlan = async (item) => {
    setPlan(item);
    setDetailLoading(true);
    try {
      const response = await paymentPlanService.get(item._id);
      if (!response?.success || !response.plan) {
        throw new Error(response?.message || "Unable to load payment plan details.");
      }
      setPlan(response.plan);
    } catch (detailError) {
      setError(
        detailError?.data?.message ||
          detailError?.message ||
          "Unable to load payment plan details."
      );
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
      key: "total",
      label: "Total / Paid / Remaining",
      render: (row) =>
        `${formatAmount(row.totalAmount, row.currency)} / ${formatAmount(row.summary?.paidTotal, row.currency)} / ${formatAmount(row.summary?.remainingBalance, row.currency)}`,
    },
    {
      key: "progress",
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
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status || "active"} />,
    },
    {
      key: "actions",
      label: "",
      align: "right",
      render: (row) => (
        <button type="button" className="tn-link-btn" onClick={() => openPlan(row)}>
          Details
        </button>
      ),
    },
  ];

  return (
    <div className="tn-admin-page">
      <DashboardHeader
        breadcrumb="Payment Management"
        title="Payment Plans"
        subtitle="Review the agreed schedule, installment status, and payment progress for your deals."
      />
      {error && <div className="tn-form-alert tn-form-alert--error" role="alert">{error}</div>}
      {loading ? (
        <Loader text="Loading payment plans..." />
      ) : (
        <DataTable
          columns={columns}
          data={plans}
          emptyTitle="No Payment Plans"
          emptyDescription="An agreed payment plan will appear here after the buyer and seller finalize payment terms."
        />
      )}
      <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />

      <Modal
        isOpen={Boolean(plan)}
        onClose={() => !detailLoading && setPlan(null)}
        title={plan?.property?.title || "Payment Plan"}
        subtitle={`${plan?.buyer?.name || "Buyer"} → ${plan?.seller?.name || "Seller"}`}
        closeOnBackdrop={!detailLoading}
      >
        {detailLoading ? (
          <Loader text="Loading payment details..." />
        ) : plan ? (
          <div>
            <div className="tn-admin-modal-detail">
              <div className="tn-admin-modal-row">
                <span>Plan Status</span>
                <strong>{plan.status || "active"}</strong>
              </div>
              <div className="tn-admin-modal-row">
                <span>Agreed Terms</span>
                <strong>
                  {plan.agreement?.agreedProposal
                    ? `${plan.agreement.agreedProposal.type === "full_payment" ? "Full payment" : "Installments"} — ${formatAmount(plan.agreement.agreedProposal.totalAmount, plan.currency)}`
                    : formatAmount(plan.totalAmount, plan.currency)}
                </strong>
              </div>
              <div className="tn-admin-modal-row">
                <span>Paid / Remaining</span>
                <strong>
                  {formatAmount(plan.summary?.paidTotal, plan.currency)} /{" "}
                  {formatAmount(plan.summary?.remainingBalance, plan.currency)}
                </strong>
              </div>
            </div>
            <h4 style={{ margin: "16px 0 8px" }}>Installment Schedule</h4>
            {(plan.installments || []).length ? (
              <table className="tn-table" style={{ width: "100%" }}>
                <thead>
                  <tr><th>Installment</th><th>Amount</th><th>Due</th><th>Status</th><th>Reference</th></tr>
                </thead>
                <tbody>
                  {plan.installments.map((installment, index) => (
                    <tr key={installment._id || index}>
                      <td>{installment.label || `Installment ${index + 1}`}</td>
                      <td>{formatAmount(installment.amount, plan.currency)}</td>
                      <td>{displayDate(installment.dueDate)}</td>
                      <td>{installmentStatus(installment.status)}</td>
                      <td>{installment.transactionReference || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p>No installment schedule is recorded.</p>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
