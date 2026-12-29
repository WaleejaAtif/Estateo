import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import StatsCard from "../../components/dashboard/StatsCard";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import Button from "../../components/common/Button";
import agentService from "../../services/agentService";
import { useAuth } from "../../hooks/useAuth";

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

const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-PK", {
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      });
};

export default function AgentDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [inquiries, setInquiries] = useState([]);
  const [visits, setVisits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [statsResponse, inquiriesResponse, visitsResponse] =
        await Promise.all([
          agentService.getStats(),
          agentService.getInquiries({ page: 1, limit: 5 }),
          agentService.getVisits({ page: 1, limit: 5, upcoming: "true" }),
        ]);

      if (!statsResponse?.success) {
        throw new Error(
          statsResponse?.message || "Unable to load dashboard statistics."
        );
      }

      setStats(statsResponse.stats || null);
      setInquiries(
        inquiriesResponse?.success && Array.isArray(inquiriesResponse.inquiries)
          ? inquiriesResponse.inquiries
          : []
      );
      setVisits(
        visitsResponse?.success && Array.isArray(visitsResponse.visits)
          ? visitsResponse.visits
          : []
      );
    } catch (loadError) {
      setError(
        loadError?.data?.message ||
          loadError?.message ||
          "Unable to load your dashboard."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const inquiryColumns = [
    {
      key: "property",
      label: "Property",
      render: (row) => (
        <div>
          <div className="tn-buyer-cell-title">
            {row.property?.title || "Property unavailable"}
          </div>
          <div className="tn-buyer-cell-sub">
            {row.buyer?.name || row.name || "Guest"}
          </div>
        </div>
      ),
    },
    {
      key: "message",
      label: "Message",
      render: (row) => (
        <span className="tn-buyer-cell-sub">
          {String(row.message || "").slice(0, 80)}
          {String(row.message || "").length > 80 ? "…" : ""}
        </span>
      ),
    },
    { key: "createdAt", label: "Received", render: (row) => formatDate(row.createdAt) },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status || "pending"} />,
    },
  ];

  const visitColumns = [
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
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status || "scheduled"} />,
    },
  ];

  return (
    <div className="tn-buyer-page">
      <DashboardHeader
        breadcrumb="Agent Portal"
        title={`Welcome, ${user?.name || "Agent"}`}
        subtitle="Track your assignments, leads, visits, and deals."
        actions={
          <Link to="/agent/leads">
            <Button variant="primary" size="md">
              View Leads
            </Button>
          </Link>
        }
      />

      {error && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {error}
          <Button variant="outline" size="sm" onClick={loadDashboard}>
            Try again
          </Button>
        </div>
      )}

      <div className="tn-stats-grid">
        <StatsCard loading={loading}
          title="Assigned Properties"
          value={loading ? "—" : stats?.totalProperties ?? 0}
          icon="⌂"
          subtitle={`${stats?.saleProperties ?? 0} sale · ${stats?.rentProperties ?? 0} rent`}
        />
        <StatsCard loading={loading}
          title="New Inquiries"
          value={loading ? "—" : stats?.pendingInquiries ?? 0}
          icon="✉"
          subtitle={`${stats?.totalInquiries ?? 0} total inquiries`}
        />
        <StatsCard loading={loading}
          title="Upcoming Visits"
          value={loading ? "—" : stats?.upcomingVisits ?? 0}
          icon="◷"
          subtitle="Scheduled or confirmed"
        />
        <StatsCard loading={loading}
          title="Active Deals"
          value={loading ? "—" : stats?.activeDeals ?? 0}
          icon="◆"
          subtitle={`${stats?.completedDeals ?? 0} completed`}
        />
        <StatsCard loading={loading}
          title="Avg. Rating"
          value={loading ? "—" : stats?.averageRating ?? "—"}
          icon="★"
          subtitle={`${stats?.reviewCount ?? 0} reviews`}
        />
      </div>

      <div className="tn-buyer-panel">
        <div className="tn-buyer-panel-header">
          <h2>Recent Inquiries</h2>
          <Link to="/agent/leads" className="tn-buyer-panel-link">
            View All Leads →
          </Link>
        </div>
        <DataTable
          columns={inquiryColumns}
          data={inquiries}
          loading={loading}
          emptyTitle="No Inquiries Yet"
          emptyDescription="Inquiries on your assigned properties will appear here."
        />
      </div>

      <div className="tn-buyer-panel">
        <div className="tn-buyer-panel-header">
          <h2>Upcoming Visits</h2>
          <Link to="/agent/visits" className="tn-buyer-panel-link">
            Manage Visits →
          </Link>
        </div>
        <DataTable
          columns={visitColumns}
          data={visits}
          loading={loading}
          emptyTitle="No Upcoming Visits"
          emptyDescription="Schedule a visit from the Visits page."
        />
      </div>
    </div>
  );
}
