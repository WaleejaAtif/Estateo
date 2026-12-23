import { useCallback, useEffect, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import Pagination from "../../components/common/Pagination";
import visitService from "../../services/visitService";

const PAGE_SIZE = 10;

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

export default function SellerVisits() {
  const [visits, setVisits] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadVisits = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await visitService.getSellerVisits({
        page,
        limit: PAGE_SIZE,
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
  }, [page]);

  useEffect(() => {
    loadVisits();
  }, [loadVisits]);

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
            {row.property?.location?.city || ""}
          </div>
        </div>
      ),
    },
    {
      key: "agent",
      label: "Agent",
      render: (row) => (
        <div>
          <div className="tn-buyer-cell-title">
            {row.agent?.name || "Assigned agent"}
          </div>
          <div className="tn-buyer-cell-sub">
            {row.agent?.phone || row.agent?.whatsapp || ""}
          </div>
        </div>
      ),
    },
    {
      key: "buyer",
      label: "Visitor",
      render: (row) => (
        <div>
          <div className="tn-buyer-cell-title">
            {row.buyer?.name || "Walk-in / Guest"}
          </div>
          <div className="tn-buyer-cell-sub">
            {row.buyer?.phone || row.buyer?.email || ""}
          </div>
        </div>
      ),
    },
    {
      key: "scheduledAt",
      label: "Visit Time",
      render: (row) => formatDateTime(row.scheduledAt),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status || "scheduled"} />,
    },
    {
      key: "notes",
      label: "Notes",
      render: (row) => (
        <span className="tn-buyer-cell-sub">
          {String(row.notes || "").slice(0, 80)}
          {String(row.notes || "").length > 80 ? "…" : ""}
        </span>
      ),
    },
  ];

  return (
    <div className="tn-buyer-page">
      <DashboardHeader
        breadcrumb="Seller Portal"
        title="Property Visits"
        subtitle="Visits scheduled on your properties by assigned agents."
      />

      {error && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {error}
        </div>
      )}

      <div className="tn-buyer-panel">
        <DataTable
          columns={columns}
          data={visits}
          loading={loading}
          emptyTitle="No Visits Yet"
          emptyDescription="When an agent schedules a visit on your property, it will appear here."
        />
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}
