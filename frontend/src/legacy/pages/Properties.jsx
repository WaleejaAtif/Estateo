import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import Button from "../../components/common/Button";
import { TableSkeleton } from "../components/common/Skeleton";
import propertyService from "../../services/propertyService";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "approved", label: "Approved" },
  { key: "pending", label: "Pending" },
  { key: "rejected", label: "Rejected" },
];

const UNIT_LABEL = {
  sqft: "Sq. Ft.",
  sqm: "Sq. M.",
  marla: "Marla",
  kanal: "Kanal",
};

const STATUS_STYLE = {
  approved: {
    color: "#7fd69a",
    border: "#2f7a49",
    bg: "rgba(47,122,73,0.18)",
  },
  pending: {
    color: "#e6bd6b",
    border: "#9a7b3c",
    bg: "rgba(154,123,60,0.18)",
  },
  rejected: {
    color: "#f08a8a",
    border: "#8a3a3a",
    bg: "rgba(138,58,58,0.18)",
  },
};

const formatPrice = (price) =>
  `PKR ${Number(price || 0).toLocaleString("en-PK")}`;

const cap = (value = "") =>
  value.charAt(0).toUpperCase() + value.slice(1);

const styles = {
  filters: {
    display: "flex",
    gap: 12,
    flexWrap: "wrap",
    margin: "24px 0",
  },

  chip: (active) => ({
    padding: "12px 22px",
    borderRadius: 10,
    border: "1px solid #9a7b3c",
    background: active ? "#f3e9d2" : "#1c1410",
    color: active ? "#3a2a12" : "#f3e9d2",
    cursor: "pointer",
    fontSize: 15,
  }),

  tableWrap: {
    background: "#1c1410",
    borderRadius: 16,
    overflowX: "auto",
    border: "1px solid #3a2c20",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: 720,
  },

  th: {
    textAlign: "left",
    padding: "18px 20px",
    color: "#c9a45c",
    fontSize: 12,
    letterSpacing: 1.5,
    textTransform: "uppercase",
    borderBottom: "1px solid #3a2c20",
  },

  td: {
    padding: "16px 20px",
    color: "#f3e9d2",
    borderBottom: "1px solid #2a2018",
    verticalAlign: "middle",
  },

  thumb: {
    width: 56,
    height: 44,
    objectFit: "cover",
    borderRadius: 8,
    background: "#2a2018",
    flexShrink: 0,
  },

  sub: {
    color: "#a8987f",
    fontSize: 13,
    marginTop: 4,
  },

  badge: (status) => {
    const current = STATUS_STYLE[status] || STATUS_STYLE.pending;

    return {
      display: "inline-block",
      padding: "5px 14px",
      borderRadius: 999,
      fontSize: 13,
      fontWeight: 600,
      color: current.color,
      border: `1px solid ${current.border}`,
      background: current.bg,
    };
  },

  actionBtn: {
    padding: "8px 16px",
    borderRadius: 8,
    border: "1px solid #5a4630",
    background: "transparent",
    color: "#f3e9d2",
    cursor: "pointer",
    fontSize: 14,
    textDecoration: "none",
    display: "inline-block",
  },

  delBtn: {
    padding: "8px 16px",
    borderRadius: 8,
    border: "1px solid #8a3a3a",
    background: "rgba(138,58,58,0.18)",
    color: "#f08a8a",
    cursor: "pointer",
    fontSize: 14,
    marginLeft: 8,
  },

  alertOk: {
    padding: "12px 16px",
    borderRadius: 10,
    background: "rgba(47,122,73,0.18)",
    border: "1px solid #2f7a49",
    color: "#7fd69a",
    marginTop: 16,
  },

  alertErr: {
    padding: "12px 16px",
    borderRadius: 10,
    background: "rgba(138,58,58,0.18)",
    border: "1px solid #8a3a3a",
    color: "#f08a8a",
    marginTop: 16,
  },

  empty: {
    padding: 40,
    textAlign: "center",
    color: "#a8987f",
  },
};

export default function MyProperties() {
  const location = useLocation();

  const [properties, setProperties] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(
    location.state?.successMessage || ""
  );
  const [deletingId, setDeletingId] = useState(null);

  const loadProperties = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await propertyService.getMyProperties();

      // Custom API client returns parsed JSON directly.
      const data = response?.data || response;

      if (!data?.success) {
        throw new Error(
          data?.message || "Failed to load your properties."
        );
      }

      setProperties(
        Array.isArray(data.properties) ? data.properties : []
      );
    } catch (err) {
      console.error("LOAD MY PROPERTIES ERROR:", err);

      setError(
        err?.data?.message ||
        err?.message ||
        "Unable to load your properties."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProperties();
  }, [loadProperties]);

  const visibleProperties = useMemo(() => {
    if (filter === "all") return properties;

    return properties.filter(
      (property) => property.status === filter
    );
  }, [properties, filter]);

  const handleDelete = async (property) => {
    const confirmed = window.confirm(
      `Delete "${property.title}"? This cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingId(property._id);
    setError("");
    setNotice("");

    try {
      const response = await propertyService.remove(property._id);
      const data = response?.data || response;

      if (!data?.success) {
        throw new Error(
          data?.message || "Failed to delete property."
        );
      }

      setProperties((previous) =>
        previous.filter((item) => item._id !== property._id)
      );

      setNotice("Property deleted successfully.");
    } catch (err) {
      console.error("DELETE PROPERTY ERROR:", err);

      setError(
        err?.data?.message ||
        err?.message ||
        "Unable to delete property."
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="tn-seller-page">
      <DashboardHeader
        breadcrumb="Seller & Agent Portal"
        title="My Properties"
        subtitle="View, edit, or remove your submitted property listings."
        actions={
          <Link to="/seller/add-property">
            <Button variant="primary" size="md">
              + Add Property
            </Button>
          </Link>
        }
      />

      {notice && (
        <div style={styles.alertOk} role="status">
          {notice}
        </div>
      )}

      {error && (
        <div style={styles.alertErr} role="alert">
          {error}
        </div>
      )}

      <div style={styles.filters}>
        {FILTERS.map((item) => (
          <button
            key={item.key}
            type="button"
            style={styles.chip(filter === item.key)}
            onClick={() => setFilter(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div style={styles.tableWrap}>
        {loading ? (
          <TableSkeleton columns={4} rows={5} />
        ) : visibleProperties.length === 0 ? (
          <div style={styles.empty}>
            {properties.length === 0
              ? "You have not added any properties yet."
              : "No properties match this filter."}
          </div>
        ) : (
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Property</th>
                <th style={styles.th}>Price</th>
                <th style={styles.th}>Size</th>
                <th style={styles.th}>Status</th>
                <th style={{ ...styles.th, textAlign: "right" }}>
                  Actions
                </th>
              </tr>
            </thead>

            <tbody>
              {visibleProperties.map((property) => {
                const locationText = [
                  property.location?.area,
                  property.location?.city,
                ]
                  .filter(Boolean)
                  .join(", ");

                return (
                  <tr key={property._id}>
                    <td style={styles.td}>
                      <div
                        style={{
                          display: "flex",
                          gap: 14,
                          alignItems: "center",
                        }}
                      >
                        {property.images?.[0]?.url ? (
                          <img
                            src={property.images[0].url}
                            alt={property.title}
                            style={styles.thumb}
                          />
                        ) : (
                          <div style={styles.thumb} />
                        )}

                        <div>
                          <div style={{ fontWeight: 600 }}>
                            {property.title}
                          </div>

                          <div style={styles.sub}>
                            {locationText} ·{" "}
                            {cap(property.propertyType)} ·{" "}
                            {property.listingType === "rent"
                              ? "For Rent"
                              : "For Sale"}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td style={styles.td}>
                      {formatPrice(property.price)}
                    </td>

                    <td style={styles.td}>
                      {property.area?.value
                        ? `${property.area.value} ${
                            UNIT_LABEL[property.area.unit] ||
                            property.area.unit
                          }`
                        : "-"}
                    </td>

                    <td style={styles.td}>
                      <span style={styles.badge(property.status)}>
                        {cap(property.status)}
                      </span>
                    </td>

                    <td
                      style={{
                        ...styles.td,
                        textAlign: "right",
                        whiteSpace: "nowrap",
                      }}
                    >
                      <Link
                        to={`/seller/edit-property/${property._id}`}
                        style={styles.actionBtn}
                      >
                        Edit
                      </Link>

                      <button
                        type="button"
                        style={styles.delBtn}
                        disabled={deletingId === property._id}
                        onClick={() => handleDelete(property)}
                      >
                        {deletingId === property._id
                          ? "Deleting..."
                          : "Delete"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}