import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import StatsCard from "../../components/dashboard/StatsCard";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import Button from "../../components/common/Button";
import dashboardService from "../../services/dashboardService";
import propertyService from "../../services/propertyService";
import { useAuth } from "../../hooks/useAuth";
import { formatListingType } from "../../utils/formatListingType";
import { API_BASE_URL } from "../../services/api";
import { VERIFICATION_DOCUMENT_LABELS } from "../../utils/verificationDocuments";

const formatPrice = (price) => `PKR ${Number(price || 0).toLocaleString("en-PK")}`;

const formatLocation = (property) =>
  [property.location?.area, property.location?.city]
    .filter(Boolean)
    .join(", ") || "Location unavailable";

export default function AdminDashboard({ user: fallbackUser }) {
  const { user: authUser } = useAuth();
  const [stats, setStats] = useState(null);
  const [pendingProperties, setPendingProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const [statsResponse, propertiesResponse] = await Promise.all([
        dashboardService.getAdminStats(),
        propertyService.getPendingProperties(),
      ]);

      if (!statsResponse?.success || !propertiesResponse?.success) {
        throw new Error(
          statsResponse?.message ||
            propertiesResponse?.message ||
            "Unable to load admin dashboard."
        );
      }

      setStats(statsResponse.stats);
      setPendingProperties(
        Array.isArray(propertiesResponse.properties)
          ? propertiesResponse.properties.slice(0, 5)
          : []
      );
    } catch (error) {
      setErrorMsg(
        error?.data?.message ||
          error?.message ||
          "Unable to load admin dashboard."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const columns = [
    {
      key: "title",
      label: "Property",
      render: (row) => (
        <div>
          <div className="tn-admin-cell-title">{row.title}</div>
          <div className="tn-admin-cell-sub">{formatLocation(row)}</div>
        </div>
      ),
    },
    {
      key: "listingType",
      label: "Listing",
      render: (row) => formatListingType(row.listingType),
    },
    {
      key: "seller",
      label: "Submitted By",
      render: (row) => row.seller?.name || "Seller",
    },
    {
      key: "verificationDocuments",
      label: "Documents",
      render: (row) =>
        (row.verificationDocuments || []).length ? (
          <div className="tn-admin-document-links">
            {row.verificationDocuments.map((document) => (
              <a
                key={document.documentType}
                href={`${API_BASE_URL}/properties/${row._id}/verification-documents/${document.documentType}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                {VERIFICATION_DOCUMENT_LABELS[document.documentType] ||
                  "Verification file"}
              </a>
            ))}
          </div>
        ) : (
          "Not provided"
        ),
    },
    {
      key: "price",
      label: "Price",
      render: (row) =>
        `${formatPrice(row.price)}${row.listingType === "rent" ? " / month" : ""}`,
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
  ];

  const propertyStats = stats?.properties || {};
  const displayName = authUser?.name || fallbackUser?.name || "Admin";

  return (
    <div className="tn-admin-page">
      <DashboardHeader
        breadcrumb="Admin Control Panel"
        title={`Welcome, ${displayName}`}
        subtitle="Review property submissions and manage listings across the platform."
        actions={
          <>
            <Link to="/admin/users">
              <Button variant="outline" size="md">
                Manage Users
              </Button>
            </Link>
            <Link to="/admin/pending-properties">
              <Button variant="primary" size="md">
                Review Pending ({loading ? "…" : propertyStats.pending ?? 0})
              </Button>
            </Link>
          </>
        }
      />

      {errorMsg && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {errorMsg}
          <Button variant="outline" size="sm" onClick={loadDashboard}>
            Try again
          </Button>
        </div>
      )}

      <div className="tn-stats-grid">
        <StatsCard loading={loading}
          title="Registered Users"
          value={loading ? "—" : stats?.users?.total ?? 0}
          icon="◈"
          subtitle="Buyers, sellers & agents"
        />
        <StatsCard loading={loading}
          title="Total Listings"
          value={loading ? "—" : propertyStats.total ?? 0}
          icon="❖"
          subtitle="Across all statuses"
        />
        <StatsCard loading={loading}
          title="Pending Approvals"
          value={loading ? "—" : propertyStats.pending ?? 0}
          icon="◷"
          subtitle="Awaiting admin review"
        />
        <StatsCard loading={loading}
          title="Saved Drafts"
          value={loading ? "—" : propertyStats.draft ?? 0}
          icon="▤"
          subtitle="Private seller listings"
        />
        <StatsCard loading={loading}
          title="Open Inquiries"
          value={loading ? "—" : stats?.inquiries?.new ?? 0}
          icon="✉"
          subtitle={`${loading ? "—" : stats?.inquiries?.total ?? 0} total received`}
        />
      </div>

      <div className="tn-admin-panel">
        <div className="tn-admin-panel-header">
          <h2>Pending Property Approvals</h2>
          <Link to="/admin/pending-properties" className="tn-admin-panel-link">
            Open Approval Queue →
          </Link>
        </div>

        {errorMsg ? (
          <p className="tn-admin-cell-sub">
            Pending property data is unavailable until the dashboard reconnects.
          </p>
        ) : (
          <DataTable
            columns={columns}
            data={pendingProperties}
            loading={loading}
            emptyTitle="No Pending Properties"
            emptyDescription="All submitted property listings have been reviewed."
          />
        )}
      </div>
    </div>
  );
}
