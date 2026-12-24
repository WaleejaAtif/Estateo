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
import paymentPlanService from "../../services/paymentPlanService";
import adminService from "../../services/adminService";

const PAGE_SIZE = 10;

const PLAN_STATUS_OPTIONS = [
  { value: "all", label: "All Plans" },
  { value: "active", label: "Active" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const FREQUENCY_OPTIONS = [
  { value: "monthly", label: "Monthly" },
  { value: "biweekly", label: "Bi-weekly" },
  { value: "weekly", label: "Weekly" },
];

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

export default function ManagePaymentPlans() {
  const [plans, setPlans] = useState([]);
  const [summary, setSummary] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const requestId = useRef(0);

  const [createOpen, setCreateOpen] = useState(false);
  const [deals, setDeals] = useState([]);
  const [dealsLoading, setDealsLoading] = useState(false);
  const [createForm, setCreateForm] = useState({
    deal: "",
    totalAmount: "",
    installmentCount: "4",
    frequency: "monthly",
    startDate: "",
  });
  const [createError, setCreateError] = useState("");
  const [saving, setSaving] = useState(false);

  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [verifyTarget, setVerifyTarget] = useState(null);
  const [verifyForm, setVerifyForm] = useState({ transactionReference: "", evidence: "", notes: "" });
  const [verifyError, setVerifyError] = useState("");
  const [statusTarget, setStatusTarget] = useState(null);
  const [statusForm, setStatusForm] = useState({ status: "failed", notes: "" });
  const [statusError, setStatusError] = useState("");
  const [payoutOpen, setPayoutOpen] = useState(false);
  const [payoutForm, setPayoutForm] = useState({ status: "processing", transactionReference: "", amount: "", notes: "" });
  const [payoutError, setPayoutError] = useState("");
  const [exporting, setExporting] = useState(false);

  const loadPlans = useCallback(async () => {
    const activeRequest = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const response = await paymentPlanService.list({
        page,
        limit: PAGE_SIZE,
        status: statusFilter === "all" ? undefined : statusFilter,
      });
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
  }, [page, statusFilter]);

  const loadSummary = useCallback(async () => {
    try {
      const response = await paymentPlanService.getReportSummary();
      if (response?.success) setSummary(response.summary);
    } catch {
      // summary is optional
    }
  }, []);

  useEffect(() => {
    loadPlans();
    loadSummary();
  }, [loadPlans, loadSummary]);

  const openCreate = async () => {
    setCreateOpen(true);
    setCreateError("");
    setCreateForm({ deal: "", totalAmount: "", installmentCount: "4", frequency: "monthly", startDate: "" });
    setDealsLoading(true);
    try {
      const response = await adminService.getAdminDeals({ limit: 100 });
      const list = Array.isArray(response?.deals) ? response.deals : [];
      setDeals(list.filter((d) => d.buyer && ["approved", "completed", "documentation", "negotiation"].includes(d.status)));
    } catch {
      setDeals([]);
    } finally {
      setDealsLoading(false);
    }
  };

  const handleCreateForm = (event) => {
    const { name, value } = event.target;
    setCreateForm((prev) => ({ ...prev, [name]: value }));
    if (createError) setCreateError("");
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!createForm.deal) {
      setCreateError("Please select a deal.");
      return;
    }
    const count = Number(createForm.installmentCount);
    if (!Number.isInteger(count) || count < 1 || count > 60) {
      setCreateError("Installment count must be between 1 and 60.");
      return;
    }
    setSaving(true);
    setCreateError("");
    try {
      const payload = {
        deal: createForm.deal,
        installmentCount: count,
        frequency: createForm.frequency,
      };
      if (createForm.totalAmount) payload.totalAmount = Number(createForm.totalAmount);
      if (createForm.startDate) payload.startDate = createForm.startDate;
      const response = await paymentPlanService.create(payload);
      if (!response?.success) {
        throw new Error(response?.message || "Unable to create payment plan.");
      }
      setCreateOpen(false);
      setSuccess(response.message || "Payment plan created.");
      await Promise.all([loadPlans(), loadSummary()]);
    } catch (createErr) {
      setCreateError(createErr?.data?.message || createErr?.message || "Unable to create payment plan.");
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (plan) => {
    setDetailLoading(true);
    setDetail(plan);
    try {
      const response = await paymentPlanService.get(plan._id);
      if (response?.success && response.plan) setDetail(response.plan);
    } catch {
      // keep list data
    } finally {
      setDetailLoading(false);
    }
  };

  const handleVerify = async (event) => {
    event.preventDefault();
    if (!verifyTarget || saving) return;
    if (!verifyForm.transactionReference.trim()) {
      setVerifyError("Transaction reference is required to verify payment.");
      return;
    }
    setSaving(true);
    setVerifyError("");
    try {
      const response = await paymentPlanService.verifyInstallment(detail._id, verifyTarget._id, {
        transactionReference: verifyForm.transactionReference,
        evidence: verifyForm.evidence,
        notes: verifyForm.notes,
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to verify installment.");
      }
      setDetail(response.plan);
      setVerifyTarget(null);
      setSuccess(response.message || "Installment verified.");
      await Promise.all([loadPlans(), loadSummary()]);
    } catch (verifyErr) {
      setVerifyError(verifyErr?.data?.message || verifyErr?.message || "Unable to verify installment.");
    } finally {
      setSaving(false);
    }
  };

  const handleInstallmentStatus = async (event) => {
    event.preventDefault();
    if (!statusTarget || saving) return;
    setSaving(true);
    setStatusError("");
    try {
      const response = await paymentPlanService.updateInstallmentStatus(detail._id, statusTarget._id, {
        status: statusForm.status,
        notes: statusForm.notes,
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to update installment.");
      }
      setDetail(response.plan);
      setStatusTarget(null);
      setSuccess(response.message || "Installment updated.");
      await Promise.all([loadPlans(), loadSummary()]);
    } catch (statusErr) {
      setStatusError(statusErr?.data?.message || statusErr?.message || "Unable to update installment.");
    } finally {
      setSaving(false);
    }
  };

  const handlePayout = async (event) => {
    event.preventDefault();
    if (!detail || saving) return;
    if (payoutForm.status === "paid" && !payoutForm.transactionReference.trim()) {
      setPayoutError("Transaction reference is required to mark payout as paid.");
      return;
    }
    setSaving(true);
    setPayoutError("");
    try {
      const payload = {
        status: payoutForm.status,
        transactionReference: payoutForm.transactionReference,
        notes: payoutForm.notes,
      };
      if (payoutForm.amount) payload.amount = Number(payoutForm.amount);
      const response = await paymentPlanService.updatePayout(detail._id, payload);
      if (!response?.success) {
        throw new Error(response?.message || "Unable to update payout.");
      }
      setDetail(response.plan);
      setPayoutOpen(false);
      setSuccess(response.message || "Payout updated.");
      await Promise.all([loadPlans(), loadSummary()]);
    } catch (payoutErr) {
      setPayoutError(payoutErr?.data?.message || payoutErr?.message || "Unable to update payout.");
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    setError("");
    try {
      await paymentPlanService.exportCsv({
        status: statusFilter === "all" ? undefined : statusFilter,
      });
    } catch (exportErr) {
      setError(exportErr?.message || "Export failed.");
    } finally {
      setExporting(false);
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
      render: (row) => (
        <div>
          <div className="tn-admin-cell-title">{row.buyer?.name || "—"}</div>
          <div className="tn-admin-cell-sub">{row.buyer?.email || ""}</div>
        </div>
      ),
    },
    {
      key: "seller",
      label: "Seller",
      render: (row) => row.seller?.name || "—",
    },
    {
      key: "agent",
      label: "Agent",
      render: (row) => row.agent?.name || "—",
    },
    {
      key: "totalAmount",
      label: "Total",
      render: (row) => formatAmount(row.totalAmount, row.currency),
    },
    {
      key: "progress",
      label: "Paid / Remaining",
      render: (row) =>
        `${formatAmount(row.summary?.paidTotal, row.currency)} / ${formatAmount(row.summary?.remainingBalance, row.currency)}`,
    },
    {
      key: "installments",
      label: "Installments",
      render: (row) =>
        `${row.summary?.paidCount || 0}/${row.summary?.installmentCount || 0} • ${row.summary?.completionPercent || 0}%`,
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
        <button type="button" className="tn-link-btn" onClick={() => openDetail(row)}>
          Manage
        </button>
      ),
    },
  ];

  return (
    <div className="tn-admin-page">
      <DashboardHeader
        breadcrumb="Admin Control Panel"
        title="Payment Plans"
        subtitle="Create installment plans, verify payments manually, and manage seller payouts."
        actions={
          <div style={{ display: "flex", gap: 8 }}>
            <Button variant="secondary" size="sm" onClick={handleExport} loading={exporting}>
              Export CSV
            </Button>
            <Button variant="primary" size="sm" onClick={openCreate}>
              New Payment Plan
            </Button>
          </div>
        }
      />

      {summary && (
        <div className="tn-admin-stats-grid" style={{ marginBottom: 20 }}>
          {[
            { label: "Total Contracted", value: formatAmount(summary.totalContracted) },
            { label: "Collected", value: formatAmount(summary.totalCollected) },
            { label: "Remaining", value: formatAmount(summary.totalRemaining) },
            { label: "Overdue", value: formatAmount(summary.totalOverdue) },
            { label: "Active Plans", value: summary.activePlans },
            { label: "Completed Plans", value: summary.completedPlans },
          ].map((stat) => (
            <div key={stat.label} className="tn-admin-stat-card">
              <span className="tn-admin-stat-label">{stat.label}</span>
              <strong className="tn-admin-stat-value">{stat.value}</strong>
            </div>
          ))}
        </div>
      )}

      <div className="tn-admin-toolbar">
        <div className="tn-admin-filter-bar">
          {PLAN_STATUS_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`tn-admin-filter-btn ${statusFilter === option.value ? "is-active" : ""}`}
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
        <Loader text="Loading payment plans..." />
      ) : (
        <DataTable
          columns={columns}
          data={plans}
          loading={loading}
          emptyTitle="No Payment Plans"
          emptyDescription="Create a payment plan from an approved deal to start tracking installments."
        />
      )}
      <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />

      {/* Create plan modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => !saving && setCreateOpen(false)}
        title="New Payment Plan"
        subtitle="Generate equal installments for a deal. Total defaults to deal value or property price."
        closeOnBackdrop={!saving}
      >
        <form className="tn-form" onSubmit={handleCreate} noValidate>
          {createError && (
            <div className="tn-form-alert tn-form-alert--error" role="alert">
              {createError}
            </div>
          )}
          <Select
            label="Deal"
            name="deal"
            options={[
              { value: "", label: dealsLoading ? "Loading deals..." : "Select a deal" },
              ...deals.map((deal) => ({
                value: deal._id,
                label: `${deal.property?.title || "Property"} — ${deal.buyer?.name || "Buyer"} (${deal.status})`,
              })),
            ]}
            value={createForm.deal}
            onChange={handleCreateForm}
            required
          />
          <div className="tn-form-grid-2">
            <Input
              label="Total Amount (PKR)"
              type="number"
              name="totalAmount"
              value={createForm.totalAmount}
              onChange={handleCreateForm}
              helperText="Optional — defaults to deal value / property price."
            />
            <Input
              label="Number of Installments"
              type="number"
              name="installmentCount"
              value={createForm.installmentCount}
              onChange={handleCreateForm}
              required
            />
          </div>
          <div className="tn-form-grid-2">
            <Select
              label="Frequency"
              name="frequency"
              options={FREQUENCY_OPTIONS}
              value={createForm.frequency}
              onChange={handleCreateForm}
              required
            />
            <Input
              label="First Due Date"
              type="date"
              name="startDate"
              value={createForm.startDate}
              onChange={handleCreateForm}
              helperText="Defaults to today."
            />
          </div>
          <div className="tn-form-actions">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              Create Plan
            </Button>
          </div>
        </form>
      </Modal>

      {/* Plan detail modal */}
      <Modal
        isOpen={Boolean(detail)}
        onClose={() => !saving && setDetail(null)}
        title={detail?.property?.title || "Payment Plan"}
        subtitle={`${detail?.buyer?.name || "Buyer"} → ${detail?.seller?.name || "Seller"} • Agent: ${detail?.agent?.name || "—"}`}
        closeOnBackdrop={!saving}
      >
        {detailLoading && <Loader text="Loading details..." />}
        {detail && !detailLoading && (
          <div>
            <div className="tn-admin-modal-detail">
              <div className="tn-admin-modal-row">
                <span>Total / Paid / Remaining</span>
                <strong>
                  {formatAmount(detail.totalAmount, detail.currency)} /{" "}
                  {formatAmount(detail.summary?.paidTotal, detail.currency)} /{" "}
                  {formatAmount(detail.summary?.remainingBalance, detail.currency)}
                </strong>
              </div>
              <div className="tn-admin-modal-row">
                <span>Completion</span>
                <strong>{detail.summary?.completionPercent || 0}%</strong>
              </div>
              <div className="tn-admin-modal-row">
                <span>Next Due</span>
                <strong>{displayDate(detail.summary?.nextDueDate)}</strong>
              </div>
              <div className="tn-admin-modal-row">
                <span>Seller Payout</span>
                <strong>
                  {detail.sellerPayout?.status || "pending"} —{" "}
                  {formatAmount(detail.sellerPayout?.amount, detail.currency)}
                  {detail.sellerPayout?.transactionReference
                    ? ` (ref: ${detail.sellerPayout.transactionReference})`
                    : ""}
                </strong>
              </div>
            </div>

            <div className="tn-admin-row-actions" style={{ margin: "12px 0" }}>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setPayoutForm({
                    status: detail.sellerPayout?.status || "processing",
                    transactionReference: detail.sellerPayout?.transactionReference || "",
                    amount: detail.sellerPayout?.amount ? String(detail.sellerPayout.amount) : "",
                    notes: detail.sellerPayout?.notes || "",
                  });
                  setPayoutError("");
                  setPayoutOpen(true);
                }}
                disabled={detail.status !== "completed"}
              >
                Manage Payout
              </Button>
            </div>

            <h4 style={{ margin: "8px 0" }}>Installments</h4>
            <table className="tn-table" style={{ width: "100%" }}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Label</th>
                  <th>Amount</th>
                  <th>Due</th>
                  <th>Status</th>
                  <th>Ref / Evidence</th>
                  <th>Actions</th>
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
                    <td>
                      <div className="tn-admin-cell-sub">
                        {inst.transactionReference || "—"}
                        {inst.evidence ? ` • ${inst.evidence}` : ""}
                      </div>
                    </td>
                    <td>
                      {inst.status !== "paid" && detail.status === "active" && (
                        <div className="tn-admin-row-actions">
                          <button
                            type="button"
                            className="tn-link-btn"
                            onClick={() => {
                              setVerifyTarget(inst);
                              setVerifyForm({ transactionReference: "", evidence: "", notes: "" });
                              setVerifyError("");
                            }}
                          >
                            Verify
                          </button>
                          <button
                            type="button"
                            className="tn-link-btn"
                            onClick={() => {
                              setStatusTarget(inst);
                              setStatusForm({ status: "failed", notes: "" });
                              setStatusError("");
                            }}
                          >
                            Status
                          </button>
                        </div>
                      )}
                      {inst.status === "paid" && (
                        <button
                          type="button"
                          className="tn-link-btn"
                          onClick={() => {
                            setStatusTarget(inst);
                            setStatusForm({ status: "refunded", notes: "" });
                            setStatusError("");
                          }}
                        >
                          Refund
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      {/* Verify installment modal */}
      <Modal
        isOpen={Boolean(verifyTarget)}
        onClose={() => !saving && setVerifyTarget(null)}
        title="Verify Installment Payment"
        subtitle={verifyTarget ? `${verifyTarget.label || "Installment"} — ${formatAmount(verifyTarget.amount, detail?.currency)}` : ""}
        closeOnBackdrop={!saving}
      >
        <form className="tn-form" onSubmit={handleVerify} noValidate>
          {verifyError && (
            <div className="tn-form-alert tn-form-alert--error" role="alert">
              {verifyError}
            </div>
          )}
          <Input
            label="Transaction Reference"
            name="transactionReference"
            value={verifyForm.transactionReference}
            onChange={(e) => setVerifyForm((p) => ({ ...p, transactionReference: e.target.value }))}
            required
          />
          <Input
            label="Evidence (receipt URL / reference note)"
            name="evidence"
            value={verifyForm.evidence}
            onChange={(e) => setVerifyForm((p) => ({ ...p, evidence: e.target.value }))}
          />
          <div className="tn-form-field">
            <label className="tn-label" htmlFor="verify-notes">Notes</label>
            <textarea
              id="verify-notes"
              className="tn-input"
              rows="2"
              value={verifyForm.notes}
              onChange={(e) => setVerifyForm((p) => ({ ...p, notes: e.target.value }))}
            />
          </div>
          <div className="tn-form-actions">
            <Button type="button" variant="outline" onClick={() => setVerifyTarget(null)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              Mark as Paid
            </Button>
          </div>
        </form>
      </Modal>

      {/* Installment status modal */}
      <Modal
        isOpen={Boolean(statusTarget)}
        onClose={() => !saving && setStatusTarget(null)}
        title="Update Installment Status"
        subtitle={statusTarget ? `${statusTarget.label || "Installment"} — ${formatAmount(statusTarget.amount, detail?.currency)}` : ""}
        closeOnBackdrop={!saving}
      >
        <form className="tn-form" onSubmit={handleInstallmentStatus} noValidate>
          {statusError && (
            <div className="tn-form-alert tn-form-alert--error" role="alert">
              {statusError}
            </div>
          )}
          <Select
            label="Status"
            name="status"
            options={[
              { value: "failed", label: "Failed" },
              { value: "refunded", label: "Refunded" },
              { value: "pending", label: "Reset to Pending" },
            ]}
            value={statusForm.status}
            onChange={(e) => setStatusForm((p) => ({ ...p, status: e.target.value }))}
            required
          />
          <div className="tn-form-field">
            <label className="tn-label" htmlFor="status-notes">Notes</label>
            <textarea
              id="status-notes"
              className="tn-input"
              rows="2"
              value={statusForm.notes}
              onChange={(e) => setStatusForm((p) => ({ ...p, notes: e.target.value }))}
            />
          </div>
          <div className="tn-form-actions">
            <Button type="button" variant="outline" onClick={() => setStatusTarget(null)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              Save
            </Button>
          </div>
        </form>
      </Modal>

      {/* Payout modal */}
      <Modal
        isOpen={payoutOpen}
        onClose={() => !saving && setPayoutOpen(false)}
        title="Seller Payout"
        subtitle="Manage the payout to the seller after plan completion."
        closeOnBackdrop={!saving}
      >
        <form className="tn-form" onSubmit={handlePayout} noValidate>
          {payoutError && (
            <div className="tn-form-alert tn-form-alert--error" role="alert">
              {payoutError}
            </div>
          )}
          <Select
            label="Payout Status"
            name="status"
            options={[
              { value: "pending", label: "Pending" },
              { value: "processing", label: "Processing" },
              { value: "paid", label: "Paid" },
            ]}
            value={payoutForm.status}
            onChange={(e) => setPayoutForm((p) => ({ ...p, status: e.target.value }))}
            required
          />
          <div className="tn-form-grid-2">
            <Input
              label="Amount (PKR)"
              type="number"
              name="amount"
              value={payoutForm.amount}
              onChange={(e) => setPayoutForm((p) => ({ ...p, amount: e.target.value }))}
            />
            <Input
              label="Transaction Reference"
              name="transactionReference"
              value={payoutForm.transactionReference}
              onChange={(e) => setPayoutForm((p) => ({ ...p, transactionReference: e.target.value }))}
              helperText="Required when marking as paid."
            />
          </div>
          <div className="tn-form-field">
            <label className="tn-label" htmlFor="payout-notes">Notes</label>
            <textarea
              id="payout-notes"
              className="tn-input"
              rows="2"
              value={payoutForm.notes}
              onChange={(e) => setPayoutForm((p) => ({ ...p, notes: e.target.value }))}
            />
          </div>
          <div className="tn-form-actions">
            <Button type="button" variant="outline" onClick={() => setPayoutOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              Save Payout
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
