import { useCallback, useEffect, useState } from "react";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import StatsCard from "../../components/dashboard/StatsCard";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import Select from "../../components/common/Select";
import Input from "../../components/common/Input";
import adminService from "../../services/adminService";

const STATUS_OPTIONS = [
  { value: "", label: "All Statuses" },
  { value: "pending_verification", label: "Pending Verification" },
  { value: "verified", label: "Verified" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "suspended", label: "Suspended" },
  { value: "rejected", label: "Rejected" },
];

const TYPE_OPTIONS = [
  { value: "", label: "All Types" },
  { value: "sale", label: "Sale Agent" },
  { value: "rent", label: "Rental Agent" },
  { value: "both", label: "Both" },
];

export default function AgentAnalytics() {
  const [analytics, setAnalytics] = useState(null);
  const [agentType, setAgentType] = useState("");
  const [status, setStatus] = useState("");
  const [city, setCity] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await adminService.getAgentAnalytics({
        agentType: agentType || undefined,
        status: status || undefined,
        city: city.trim() || undefined,
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load analytics.");
      }
      setAnalytics(response.analytics || null);
    } catch (loadError) {
      setError(
        loadError?.data?.message ||
          loadError?.message ||
          "Unable to load agent analytics."
      );
    } finally {
      setLoading(false);
    }
  }, [agentType, status, city]);

  useEffect(() => {
    const timer = setTimeout(loadAnalytics, 300);
    return () => clearTimeout(timer);
  }, [loadAnalytics]);

  const totals = analytics?.totals || {};
  const agents = analytics?.agents || [];

  const columns = [
    {
      key: "name",
      label: "Agent",
      render: (row) => (
        <div>
          <div className="tn-buyer-cell-title">{row.name}</div>
          <div className="tn-buyer-cell-sub">{row.email}</div>
        </div>
      ),
    },
    {
      key: "agentType",
      label: "Type",
      render: (row) =>
        row.agentType === "rent"
          ? "Rental"
          : row.agentType === "both"
            ? "Both"
            : "Sale",
    },
    { key: "city", label: "City" },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    { key: "assignedProperties", label: "Properties" },
    {
      key: "deals",
      label: "Deals",
      render: (row) =>
        `${row.completedDeals}/${row.totalDeals} done · ${row.cancelledDeals} cancelled`,
    },
    {
      key: "inquiries",
      label: "Inquiries",
      render: (row) => `${row.resolvedInquiries}/${row.totalInquiries}`,
    },
    {
      key: "visits",
      label: "Visits",
      render: (row) =>
        `${row.upcomingVisits} upcoming · ${row.completedVisits}/${row.totalVisits} done`,
    },
    {
      key: "conversionRate",
      label: "Conversion",
      render: (row) => `${row.conversionRate}%`,
    },
    {
      key: "averageRating",
      label: "Rating",
      render: (row) =>
        row.averageRating != null
          ? `${row.averageRating} (${row.reviewCount})`
          : "—",
    },
  ];

  return (
    <div className="tn-admin-page">
      <DashboardHeader
        breadcrumb="Admin Control Panel"
        title="Agent Performance & Reports"
        subtitle="Live statistics computed from assignments, deals, inquiries, and reviews."
      />

      {error && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {error}
        </div>
      )}

      <div className="tn-stats-grid">
        <StatsCard loading={loading}
          title="Total Agents"
          value={loading ? "—" : totals.totalAgents ?? 0}
          icon="♟"
          subtitle={`${totals.activeAgents ?? 0} verified/active`}
        />
        <StatsCard loading={loading}
          title="Pending Verification"
          value={loading ? "—" : totals.pendingVerification ?? 0}
          icon="◷"
          subtitle={`${totals.suspendedAgents ?? 0} suspended`}
        />
        <StatsCard loading={loading}
          title="Assigned Properties"
          value={loading ? "—" : totals.assignedProperties ?? 0}
          icon="⌂"
          subtitle="Across all agents"
        />
        <StatsCard loading={loading}
          title="Completed Deals"
          value={loading ? "—" : totals.completedDeals ?? 0}
          icon="◆"
          subtitle={`${totals.activeDeals ?? 0} in progress · ${totals.cancelledDeals ?? 0} cancelled`}
        />
        <StatsCard loading={loading}
          title="Total Inquiries"
          value={loading ? "—" : totals.totalInquiries ?? 0}
          icon="✉"
          subtitle="On agent-assigned properties"
        />
        <StatsCard loading={loading}
          title="Property Visits"
          value={loading ? "—" : totals.totalVisits ?? 0}
          icon="⌖"
          subtitle={`${totals.upcomingVisits ?? 0} upcoming`}
        />
      </div>

      <div className="tn-admin-toolbar">
        <div className="tn-admin-filter-bar">
          <Select
            aria-label="Filter by agent type"
            value={agentType}
            onChange={(event) => setAgentType(event.target.value)}
            options={TYPE_OPTIONS}
          />
          <Select
            aria-label="Filter by status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            options={STATUS_OPTIONS}
          />
          <Input
            aria-label="Filter by city"
            placeholder="Filter by city..."
            value={city}
            onChange={(event) => setCity(event.target.value)}
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={agents}
        loading={loading}
        emptyTitle="No Agents Found"
        emptyDescription="Adjust your filters or add agents first."
      />
    </div>
  );
}
