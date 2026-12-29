import { useCallback, useEffect, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import StatsCard from "../../components/dashboard/StatsCard";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import agentService from "../../services/agentService";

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

export default function AgentPerformance() {
  const [performance, setPerformance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPerformance = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await agentService.getPerformance();
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load performance.");
      }
      setPerformance(response.performance || null);
    } catch (loadError) {
      setError(
        loadError?.data?.message ||
          loadError?.message ||
          "Unable to load performance data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPerformance();
  }, [loadPerformance]);

  const dealsByStatus = performance?.dealsByStatus || {};
  const totalDeals = Object.values(dealsByStatus).reduce(
    (sum, count) => sum + count,
    0
  );
  const completedDeals =
    (dealsByStatus.approved || 0) + (dealsByStatus.completed || 0);
  const saleProperties = performance?.propertiesByType?.sale || 0;
  const rentProperties = performance?.propertiesByType?.rent || 0;

  const dealColumns = [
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
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status || "new_lead"} />,
    },
    {
      key: "dealValue",
      label: "Value",
      render: (row) =>
        row.dealValue != null ? Number(row.dealValue).toLocaleString() : "—",
    },
    {
      key: "updatedAt",
      label: "Updated",
      render: (row) => formatDate(row.updatedAt || row.createdAt),
    },
  ];

  return (
    <div className="tn-buyer-page">
      <DashboardHeader
        breadcrumb="Agent Portal"
        title="My Performance"
        subtitle="Your assignment, inquiry, deal, and rating statistics."
      />

      {error && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {error}
        </div>
      )}

      <div className="tn-stats-grid">
        <StatsCard loading={loading}
          title="Total Deals"
          value={loading ? "—" : totalDeals}
          icon="◆"
          subtitle={`${completedDeals} completed`}
        />
        <StatsCard loading={loading}
          title="Conversion Rate"
          value={
            loading ? "—" : `${performance?.conversionRate ?? 0}%`
          }
          icon="↗"
          subtitle={`${performance?.resolvedInquiries ?? 0} of ${performance?.totalInquiries ?? 0} inquiries resolved`}
        />
        <StatsCard loading={loading}
          title="Avg. Rating"
          value={
            loading
              ? "—"
              : performance?.averageRating != null
                ? performance.averageRating
                : "—"
          }
          icon="★"
          subtitle={`${performance?.reviewCount ?? 0} customer reviews`}
        />
        <StatsCard loading={loading}
          title="Assignments"
          value={
            loading ? "—" : saleProperties + rentProperties
          }
          icon="⌂"
          subtitle={`${saleProperties} sale · ${rentProperties} rent`}
        />
      </div>

      <div className="tn-buyer-panel">
        <div className="tn-buyer-panel-header">
          <h2>Deals by Status</h2>
        </div>
        <div className="tn-admin-filter-bar">
          {Object.entries(dealsByStatus).map(([status, count]) => (
            <span key={status} className="tn-admin-filter-btn is-active">
              {status.replace(/_/g, " ")}: {count}
            </span>
          ))}
          {totalDeals === 0 && !loading && (
            <span className="tn-buyer-cell-sub">No deals recorded yet.</span>
          )}
        </div>
      </div>

      <div className="tn-buyer-panel">
        <div className="tn-buyer-panel-header">
          <h2>Recent Deals</h2>
        </div>
        <DataTable
          columns={dealColumns}
          data={performance?.recentDeals || []}
          loading={loading}
          emptyTitle="No Deals Yet"
          emptyDescription="Deals you create will appear here."
        />
      </div>
    </div>
  );
}
