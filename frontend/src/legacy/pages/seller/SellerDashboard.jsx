import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import StatsCard from "../../components/dashboard/StatsCard";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import Button from "../../components/common/Button";
import { useAuth } from "../../hooks/useAuth";
import dashboardService from "../../services/dashboardService";
import propertyService from "../../services/propertyService";

const formatPrice = (price, currency = "PKR") =>
  `${currency} ${Number(price || 0).toLocaleString("en-PK")}`;

const formatDate = (date) => {
  if (!date) return "—";
  const parsedDate = new Date(date);
  return Number.isNaN(parsedDate.getTime())
    ? "—"
    : parsedDate.toLocaleDateString("en-PK", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

export default function SellerDashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [requiresSignIn, setRequiresSignIn] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    setRequiresSignIn(false);

    try {
      const [statsResponse, propertiesResponse] = await Promise.all([
        dashboardService.getSellerStats(),
        propertyService.getMyProperties(),
      ]);

      if (!statsResponse?.success || !propertiesResponse?.success) {
        throw new Error(
          statsResponse?.message ||
            propertiesResponse?.message ||
            "Unable to load your seller dashboard."
        );
      }

      setStats(statsResponse.stats);
      setProperties(
        Array.isArray(propertiesResponse.properties)
          ? propertiesResponse.properties
          : []
      );
    } catch (loadError) {
      setRequiresSignIn(loadError?.status === 401);
      setError(
        loadError?.data?.message ||
          loadError?.message ||
          "Unable to load your seller dashboard."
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
      render: (property) => (
        <div>
          <div className="tn-seller-cell-title">{property.title}</div>
          <div className="tn-seller-cell-sub">
            {[property.location?.area, property.location?.city]
              .filter(Boolean)
              .join(", ") || "Location not provided"}
          </div>
        </div>
      ),
    },
    {
      key: "price",
      label: "Asking Price",
      render: (property) => formatPrice(property.price, property.currency),
    },
    {
      key: "status",
      label: "Status",
      render: (property) => <StatusBadge status={property.status} />,
    },
    {
      key: "createdAt",
      label: "Submitted",
      render: (property) => formatDate(property.createdAt),
    },
    {
      key: "actions",
      label: "Action",
      align: "right",
      render: (property) => (
        <Link
          to={`/seller/edit-property/${property._id}`}
          className="tn-seller-table-action"
          aria-label={`Edit ${property.title}`}
        >
          Edit
        </Link>
      ),
    },
  ];

  const propertyStats = stats?.properties || {};
  const inquiryStats = stats?.inquiries || {};
  const statsUnavailable = loading || Boolean(error);

  return (
    <div className="tn-seller-page tn-seller-dashboard">
      <DashboardHeader
        breadcrumb="Seller & Agent Portal"
        title={`Welcome, ${user?.name || "Partner"}`}
        subtitle="Your property activity, listing progress, and buyer leads at a glance."
        actions={
          <>
            <Link to="/seller/inquiries">
              <Button variant="outline" size="md">
                View Inquiries
              </Button>
            </Link>
            <Link to="/seller/add-property">
              <Button variant="primary" size="md">
                + Add Property
              </Button>
            </Link>
          </>
        }
      />

      <section className="tn-seller-quick-panel" aria-labelledby="seller-quick-title">
        <div className="tn-seller-quick-copy">
          <span className="tn-seller-quick-eyebrow">YOUR WORKSPACE</span>
          <h2 id="seller-quick-title">Keep your property business moving</h2>
          <p>
            Publish a new listing, follow up with interested buyers, or review
            the status of your existing properties.
          </p>
        </div>
        <div className="tn-seller-quick-links">
          <Link to="/seller/properties" className="tn-seller-quick-link">
            <span className="tn-seller-quick-icon" aria-hidden="true">⌂</span>
            <span>
              <strong>Manage listings</strong>
              <small>Update or review your properties</small>
            </span>
            <span className="tn-seller-quick-arrow" aria-hidden="true">→</span>
          </Link>
          <Link to="/seller/inquiries" className="tn-seller-quick-link">
            <span className="tn-seller-quick-icon" aria-hidden="true">✉</span>
            <span>
              <strong>Follow up with buyers</strong>
              <small>
                {loading
                  ? "Checking your latest inquiries"
                  : error
                    ? "Inquiry summary unavailable"
                    : `${inquiryStats.new || 0} new ${
                        inquiryStats.new === 1 ? "inquiry" : "inquiries"
                      } to review`}
              </small>
            </span>
            <span className="tn-seller-quick-arrow" aria-hidden="true">→</span>
          </Link>
          <Link to="/seller/agents" className="tn-seller-quick-link">
            <span className="tn-seller-quick-icon" aria-hidden="true">◎</span>
            <span>
              <strong>Contact your agents</strong>
              <small>See sale and rental agent assignments</small>
            </span>
            <span className="tn-seller-quick-arrow" aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      <section aria-label="Seller performance">
        <div className="tn-seller-section-heading">
          <div>
            <span className="tn-seller-section-kicker">AT A GLANCE</span>
            <h2>Listing performance</h2>
          </div>
          <Link to="/seller/properties" className="tn-seller-panel-link">
            View all properties <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="tn-stats-grid tn-seller-stats-grid">
          <StatsCard loading={loading}
            title="Total Properties"
            value={statsUnavailable ? "—" : propertyStats.total ?? 0}
            icon="⌂"
            subtitle="Across all listing statuses"
          />
          <StatsCard loading={loading}
            title="Approved & Live"
            value={statsUnavailable ? "—" : propertyStats.approved ?? 0}
            icon="✓"
            subtitle="Visible to potential buyers"
          />
          <StatsCard loading={loading}
            title="Pending Review"
            value={statsUnavailable ? "—" : propertyStats.pending ?? 0}
            icon="◷"
            subtitle="Awaiting marketplace approval"
          />
          <StatsCard loading={loading}
            title="Saved Drafts"
            value={statsUnavailable ? "—" : propertyStats.draft ?? 0}
            icon="▤"
            subtitle="Not submitted for review"
          />
          <StatsCard loading={loading}
            title="New Inquiries"
            value={statsUnavailable ? "—" : inquiryStats.new ?? 0}
            icon="✉"
            subtitle={`${statsUnavailable ? "—" : inquiryStats.total ?? 0} total received`}
          />
        </div>
      </section>

      <section className="tn-seller-panel" aria-labelledby="seller-recent-title">
        <div className="tn-seller-panel-header">
          <div>
            <span className="tn-seller-section-kicker">LATEST ACTIVITY</span>
            <h2 id="seller-recent-title">Recent properties</h2>
          </div>
          <Link to="/seller/properties" className="tn-seller-panel-link">
            Manage all listings <span aria-hidden="true">→</span>
          </Link>
        </div>

        {error ? (
          <div className="tn-seller-dashboard-error" role="alert">
            <div>
              <strong>Dashboard data is unavailable.</strong>
              <span>{error}</span>
            </div>
            {requiresSignIn ? (
              <Link to="/login" className="tn-seller-table-action">
                Sign in
              </Link>
            ) : (
              <Button variant="outline" size="sm" onClick={loadDashboard}>
                Try again
              </Button>
            )}
          </div>
        ) : (
          <DataTable
            columns={columns}
            data={properties.slice(0, 5)}
            loading={loading}
            emptyTitle="Your first listing starts here"
            emptyDescription="Add a property to start reaching buyers and tracking its review status."
            emptyActionLabel="Add a property"
            onEmptyAction={() => navigate("/seller/add-property")}
          />
        )}
      </section>
    </div>
  );
}
