import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import Pagination from "../../components/common/Pagination";
import Button from "../../components/common/Button";
import Modal from "../../components/common/Modal";
import Input from "../../components/common/Input";
import DatePicker from "../../components/common/DatePicker";
import Select from "../../components/common/Select";
import agentService from "../../services/agentService";

const PAGE_SIZE = 10;
const VISIT_STATUS_OPTIONS = [
  { value: "scheduled", label: "Scheduled" },
  { value: "confirmed", label: "Confirmed" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-PK", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
};

const toLocalInputValue = (date) => {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export default function AgentVisits() {
  const location = useLocation();
  const [visits, setVisits] = useState([]);
  const [properties, setProperties] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const [upcomingOnly, setUpcomingOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState("");
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState({
    propertyId: "",
    inquiryId: "",
    buyerId: "",
    scheduledAt: "",
    notes: "",
  });

  const loadVisits = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await agentService.getVisits({
        page,
        limit: PAGE_SIZE,
        status: statusFilter === "all" ? undefined : statusFilter,
        upcoming: upcomingOnly ? "true" : undefined,
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load visits.");
      }
      setVisits(Array.isArray(response.visits) ? response.visits : []);
      setTotalPages(Math.max(1, response.pagination?.totalPages || 1));
    } catch (loadError) {
      setError(
        loadError?.data?.message || loadError?.message || "Unable to load visits."
      );
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, upcomingOnly]);

  useEffect(() => {
    loadVisits();
  }, [loadVisits]);

  const openScheduleModal = async () => {
    setFormError("");
    setScheduleOpen(true);
    if (properties.length === 0 || inquiries.length === 0) {
      try {
        const [propertiesResponse, inquiriesResponse] = await Promise.all([
          properties.length === 0
            ? agentService.getProperties({ page: 1, limit: 100 })
            : Promise.resolve(null),
          inquiries.length === 0
            ? agentService.getInquiries({ page: 1, limit: 100 })
            : Promise.resolve(null),
        ]);
        if (propertiesResponse?.success) {
          setProperties(
            Array.isArray(propertiesResponse.properties)
              ? propertiesResponse.properties
              : []
          );
        }
        if (inquiriesResponse?.success) {
          setInquiries(
            Array.isArray(inquiriesResponse.inquiries)
              ? inquiriesResponse.inquiries
              : []
          );
        }
      } catch {
        // lists are optional for the modal
      }
    }
  };

  useEffect(() => {
    const prefill = location.state?.inquiry;
    if (!prefill) return;
    const propertyId =
      typeof prefill.property === "object"
        ? prefill.property?._id
        : prefill.property;
    const buyerId =
      typeof prefill.buyer === "object"
        ? prefill.buyer?._id
        : prefill.buyer;
    setForm((current) => ({
      ...current,
      propertyId: propertyId || current.propertyId,
      inquiryId: prefill._id || "",
      buyerId: buyerId || "",
    }));
    setScheduleOpen(true);
    openScheduleModal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSchedule = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!form.propertyId || !form.scheduledAt) {
      setFormError("Property and visit date/time are required.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const response = await agentService.createVisit({
        propertyId: form.propertyId,
        inquiryId: form.inquiryId || undefined,
        buyerId: form.buyerId || undefined,
        scheduledAt: new Date(form.scheduledAt).toISOString(),
        notes: form.notes.trim(),
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to schedule visit.");
      }
      setScheduleOpen(false);
      setForm({
        propertyId: "",
        inquiryId: "",
        buyerId: "",
        scheduledAt: "",
        notes: "",
      });
      await loadVisits();
    } catch (submitError) {
      setFormError(
        submitError?.data?.message ||
          submitError?.message ||
          "Unable to schedule visit."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (visit, nextStatus) => {
    if (updatingId) return;
    setUpdatingId(visit._id);
    setError("");
    try {
      const response = await agentService.updateVisitStatus(
        visit._id,
        nextStatus
      );
      if (!response?.success) {
        throw new Error(response?.message || "Unable to update visit.");
      }
      await loadVisits();
    } catch (updateError) {
      setError(
        updateError?.data?.message ||
          updateError?.message ||
          "Unable to update visit."
      );
    } finally {
      setUpdatingId("");
    }
  };

  const columns = [
    {
      key: "property",
      label: "Property",
      render: (row) => (
        <div className="tn-buyer-cell-title">
          {row.property?.title || "Property unavailable"}
        </div>
      ),
    },
    {
      key: "buyer",
      label: "Buyer",
      render: (row) => row.buyer?.name || "—",
    },
    {
      key: "scheduledAt",
      label: "Scheduled",
      render: (row) => formatDateTime(row.scheduledAt),
    },
    {
      key: "notes",
      label: "Notes",
      render: (row) => (
        <span className="tn-buyer-cell-sub">
          {String(row.notes || "—").slice(0, 60)}
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status || "scheduled"} />,
    },
    {
      key: "actions",
      label: "Update",
      align: "right",
      render: (row) => (
        <div className="tn-admin-row-actions">
          {row.status === "scheduled" && (
            <Button
              variant="outline"
              size="sm"
              disabled={updatingId === row._id}
              onClick={() => handleStatusChange(row, "confirmed")}
            >
              Confirm
            </Button>
          )}
          {["scheduled", "confirmed"].includes(row.status) && (
            <Button
              variant="primary"
              size="sm"
              disabled={updatingId === row._id}
              onClick={() => handleStatusChange(row, "completed")}
            >
              Complete
            </Button>
          )}
          {["scheduled", "confirmed"].includes(row.status) && (
            <Button
              variant="danger"
              size="sm"
              disabled={updatingId === row._id}
              onClick={() => handleStatusChange(row, "cancelled")}
            >
              Cancel
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="tn-buyer-page">
      <DashboardHeader
        breadcrumb="Agent Portal"
        title="Property Visits"
        subtitle="Schedule and manage property viewings."
        actions={
          <Button variant="primary" size="md" onClick={openScheduleModal}>
            Schedule Visit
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
          {[
            { value: "all", label: "All" },
            { value: "scheduled", label: "Scheduled" },
            { value: "confirmed", label: "Confirmed" },
            { value: "completed", label: "Completed" },
            { value: "cancelled", label: "Cancelled" },
          ].map((filter) => (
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
          <button
            type="button"
            className={`tn-admin-filter-btn ${upcomingOnly ? "is-active" : ""}`}
            onClick={() => {
              setPage(1);
              setUpcomingOnly((current) => !current);
            }}
          >
            Upcoming Only
          </button>
        </div>
      </div>

      <div className="tn-buyer-panel">
        <DataTable
          columns={columns}
          data={visits}
          loading={loading}
          emptyTitle="No Visits"
          emptyDescription="Schedule a property visit to get started."
          emptyActionLabel="Schedule Visit"
          onEmptyAction={openScheduleModal}
        />
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </div>

      <Modal
        isOpen={scheduleOpen}
        onClose={() => {
          if (!saving) setScheduleOpen(false);
        }}
        title="Schedule Property Visit"
        subtitle="Pick an assigned property and a date/time."
        closeOnBackdrop={!saving}
      >
        <form className="tn-form" onSubmit={handleSchedule} noValidate>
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
          <Select
            label="Linked Lead (optional)"
            name="inquiryId"
            value={form.inquiryId}
            onChange={(event) => {
              const inquiryId = event.target.value;
              const inquiry = inquiries.find((item) => item._id === inquiryId);
              const inquiryPropertyId =
                typeof inquiry?.property === "object"
                  ? inquiry?.property?._id
                  : inquiry?.property;
              const inquiryBuyerId =
                typeof inquiry?.buyer === "object"
                  ? inquiry?.buyer?._id
                  : inquiry?.buyer;
              setForm((current) => ({
                ...current,
                inquiryId,
                buyerId: inquiryBuyerId || "",
                propertyId: inquiryPropertyId || current.propertyId,
              }));
            }}
            options={[
              { value: "", label: "No linked lead" },
              ...inquiries.map((inquiry) => ({
                value: inquiry._id,
                label: `${inquiry.buyer?.name || inquiry.name || "Guest"} — ${
                  inquiry.property?.title || "Property"
                }`,
              })),
            ]}
            placeholder=""
          />
          <DatePicker
            label="Visit Date & Time"
            name="scheduledAt"
            mode="datetime"
            value={form.scheduledAt}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                scheduledAt: event.target.value,
              }))
            }
            min={toLocalInputValue(new Date())}
            required
          />
          <div className="tn-field">
            <label className="tn-label" htmlFor="visit-notes">
              Notes
            </label>
            <textarea
              id="visit-notes"
              className="tn-textarea"
              rows={3}
              maxLength={1000}
              value={form.notes}
              onChange={(event) =>
                setForm((current) => ({ ...current, notes: event.target.value }))
              }
              placeholder="Any instructions for the visit..."
            />
          </div>
          <Button type="submit" variant="primary" loading={saving}>
            Schedule Visit
          </Button>
        </form>
      </Modal>
    </div>
  );
}
