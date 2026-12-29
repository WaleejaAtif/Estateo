import { useCallback, useEffect, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import Pagination from "../../components/common/Pagination";
import Button from "../../components/common/Button";
import Modal from "../../components/common/Modal";
import Input from "../../components/common/Input";
import Select from "../../components/common/Select";
import { ListSkeleton } from "../../components/common/Skeleton";
import agentService from "../../services/agentService";
import dealService from "../../services/dealService";
import DealDetail from "../../components/deals/DealDetail";
import { useAuth } from "../../hooks/useAuth";

const PAGE_SIZE = 10;
const DEAL_STATUS_OPTIONS = [
  { value: "all", label: "All" },
  { value: "new_lead", label: "New Lead" },
  { value: "contacted", label: "Contacted" },
  { value: "visit_scheduled", label: "Visit Scheduled" },
  { value: "negotiation", label: "Negotiation" },
  { value: "documentation", label: "Documentation" },
  { value: "pending_approval", label: "Awaiting Approval" },
  { value: "approved", label: "Approved" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];
const NEXT_STATUS_OPTIONS = DEAL_STATUS_OPTIONS.filter(
  (option) =>
    !["all", "approved", "completed", "pending_approval"].includes(option.value)
);

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-PK", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

const statusLabel = (status) =>
  DEAL_STATUS_OPTIONS.find((option) => option.value === status)?.label ||
  status;

export default function AgentDeals() {
  const { user } = useAuth();
  const [deals, setDeals] = useState([]);
  const [properties, setProperties] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState({
    propertyId: "",
    dealValue: "",
    notes: "",
  });
  const [detailDeal, setDetailDeal] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadDeals = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await agentService.getDeals({
        page,
        limit: PAGE_SIZE,
        status: statusFilter === "all" ? undefined : statusFilter,
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load deals.");
      }
      setDeals(Array.isArray(response.deals) ? response.deals : []);
      setTotalPages(Math.max(1, response.pagination?.totalPages || 1));
    } catch (loadError) {
      setError(
        loadError?.data?.message || loadError?.message || "Unable to load deals."
      );
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    loadDeals();
  }, [loadDeals]);

  const openCreateModal = async () => {
    setFormError("");
    setCreateOpen(true);
    if (properties.length === 0) {
      try {
        const response = await agentService.getProperties({
          page: 1,
          limit: 100,
        });
        if (response?.success) {
          setProperties(
            Array.isArray(response.properties) ? response.properties : []
          );
        }
      } catch {
        // optional list
      }
    }
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!form.propertyId) {
      setFormError("Select a property for this deal.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const response = await agentService.createDeal({
        propertyId: form.propertyId,
        dealValue: form.dealValue.trim() || undefined,
        notes: form.notes.trim(),
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to create deal.");
      }
      setCreateOpen(false);
      setForm({ propertyId: "", dealValue: "", notes: "" });
      await loadDeals();
    } catch (submitError) {
      setFormError(
        submitError?.data?.message ||
          submitError?.message ||
          "Unable to create deal."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (deal, nextStatus) => {
    if (updatingId) return;
    setUpdatingId(deal._id);
    setError("");
    try {
      const response = await agentService.updateDeal(deal._id, {
        status: nextStatus,
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to update deal.");
      }
      await loadDeals();
    } catch (updateError) {
      setError(
        updateError?.data?.message ||
          updateError?.message ||
          "Unable to update deal."
      );
    } finally {
      setUpdatingId("");
    }
  };

  const openDetail = async (deal) => {
    setDetailLoading(true);
    setError("");
    try {
      const response = await dealService.getDeal(deal._id);
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load deal details.");
      }
      setDetailDeal(response.deal);
    } catch (detailError) {
      setError(
        detailError?.data?.message ||
          detailError?.message ||
          "Unable to load deal details."
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const refreshDetail = async () => {
    if (!detailDeal?._id) return;
    const response = await dealService.getDeal(detailDeal._id);
    if (response?.success) setDetailDeal(response.deal);
    await loadDeals();
  };

  const columns = [
    {
      key: "property",
      label: "Property",
      render: (row) => (
        <div>
          <div className="tn-buyer-cell-title">
            {row.property?.title || "Property unavailable"}
          </div>
          <div className="tn-buyer-cell-sub">
            {row.property?.listingType === "rent" ? "For Rent" : "For Sale"}
          </div>
        </div>
      ),
    },
    {
      key: "customer",
      label: "Customer",
      render: (row) => row.buyer?.name || row.seller?.name || "—",
    },
    {
      key: "dealValue",
      label: "Value",
      render: (row) =>
        row.dealValue != null
          ? Number(row.dealValue).toLocaleString()
          : "—",
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status || "new_lead"} />,
    },
    {
      key: "updatedAt",
      label: "Updated",
      render: (row) => formatDate(row.updatedAt || row.createdAt),
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => {
        const editable = !["approved", "completed", "pending_approval"].includes(
          row.status
        );
        return (
          <div className="tn-admin-row-actions">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => openDetail(row)}
            >
              View
            </Button>
            {editable && (
              <Select
                aria-label="Update deal status"
                value=""
                onChange={(event) => {
                  if (event.target.value) {
                    handleStatusChange(row, event.target.value);
                  }
                }}
                options={[
                  { value: "", label: "Move to…" },
                  ...NEXT_STATUS_OPTIONS,
                ]}
                disabled={updatingId === row._id}
              />
            )}
            {row.status !== "pending_approval" &&
              !["approved", "completed", "cancelled"].includes(row.status) && (
                <Button
                  variant="primary"
                  size="sm"
                  disabled={updatingId === row._id}
                  onClick={() => handleStatusChange(row, "pending_approval")}
                >
                  Submit for Approval
                </Button>
              )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="tn-buyer-page">
      <DashboardHeader
        breadcrumb="Agent Portal"
        title="Deal Management"
        subtitle="Track leads through to completed deals. Admin approval is required to finalize."
        actions={
          <Button variant="primary" size="md" onClick={openCreateModal}>
            New Deal
          </Button>
        }
      />

      {error && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {error}
        </div>
      )}

      <div className="tn-admin-toolbar">
        <div className="tn-admin-filter-bar">
          {DEAL_STATUS_OPTIONS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              className={`tn-admin-filter-btn ${
                statusFilter === filter.value ? "is-active" : ""
              }`}
              onClick={() => {
                setPage(1);
                setStatusFilter(filter.value);
              }}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      <div className="tn-buyer-panel">
        <DataTable
          columns={columns}
          data={deals}
          loading={loading}
          emptyTitle="No Deals"
          emptyDescription="Create a deal from one of your assigned properties."
          emptyActionLabel="New Deal"
          onEmptyAction={openCreateModal}
        />
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </div>

      <Modal
        isOpen={Boolean(detailDeal) || detailLoading}
        onClose={() => setDetailDeal(null)}
        title="Deal Details"
        subtitle={detailDeal?.property?.title || ""}
        closeOnBackdrop
      >
        {detailLoading || !detailDeal ? (
          <ListSkeleton count={4} />
        ) : (
          <DealDetail
            deal={detailDeal}
            role="agent"
            currentUserId={user?._id}
            onChanged={refreshDetail}
            onClose={() => setDetailDeal(null)}
          />
        )}
      </Modal>

      <Modal
        isOpen={createOpen}
        onClose={() => {
          if (!saving) setCreateOpen(false);
        }}
        title="Create Deal"
        subtitle="Start a deal for one of your assigned properties."
        closeOnBackdrop={!saving}
      >
        <form className="tn-form" onSubmit={handleCreate} noValidate>
          {formError && (
            <div className="tn-form-alert tn-form-alert--error" role="alert">
              {formError}
            </div>
          )}
          <Select
            label="Property"
            name="propertyId"
            value={form.propertyId}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                propertyId: event.target.value,
              }))
            }
            options={[
              { value: "", label: "Select a property" },
              ...properties.map((property) => ({
                value: property._id,
                label: property.title || "Untitled property",
              })),
            ]}
            required
            placeholder=""
          />
          <Input
            label="Deal Value (optional)"
            name="dealValue"
            type="number"
            min="0"
            step="0.01"
            value={form.dealValue}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                dealValue: event.target.value,
              }))
            }
            placeholder="e.g. 8500000"
          />
          <div className="tn-field">
            <label className="tn-label" htmlFor="deal-notes">
              Notes
            </label>
            <textarea
              id="deal-notes"
              className="tn-textarea"
              rows={3}
              maxLength={2000}
              value={form.notes}
              onChange={(event) =>
                setForm((current) => ({ ...current, notes: event.target.value }))
              }
              placeholder="Deal context, buyer details, next steps..."
            />
          </div>
          <Button type="submit" variant="primary" loading={saving}>
            Create Deal
          </Button>
        </form>
      </Modal>
    </div>
  );
}
