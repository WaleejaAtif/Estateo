import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import Pagination from "../../components/common/Pagination";
import agentService from "../../services/agentService";

const PAGE_SIZE = 10;

export default function AgentProperties() {
  const [properties, setProperties] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [listingType, setListingType] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadProperties = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await agentService.getProperties({
        page,
        limit: PAGE_SIZE,
        listingType: listingType === "all" ? undefined : listingType,
        search: search.trim() || undefined,
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load properties.");
      }
      setProperties(Array.isArray(response.properties) ? response.properties : []);
      setTotalPages(Math.max(1, response.pagination?.totalPages || 1));
    } catch (loadError) {
      setError(
        loadError?.data?.message || loadError?.message || "Unable to load properties."
      );
    } finally {
      setLoading(false);
    }
  }, [page, listingType, search]);

  useEffect(() => {
    loadProperties();
  }, [loadProperties]);

  const columns = [
    {
      key: "title",
      label: "Property",
      render: (row) => (
        <div>
          <div className="tn-buyer-cell-title">{row.title || "—"}</div>
          <div className="tn-buyer-cell-sub">
            {[row.location?.area, row.location?.city].filter(Boolean).join(", ") ||
              "Location unavailable"}
          </div>
        </div>
      ),
    },
    {
      key: "listingType",
      label: "Type",
      render: (row) =>
        row.listingType === "rent" ? "For Rent" : "For Sale",
    },
    {
      key: "price",
      label: "Price",
      render: (row) =>
        row.price?.value != null
          ? `${row.price.currency || "PKR"} ${Number(row.price.value).toLocaleString()}`
          : "—",
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status || "pending"} />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <Link to={`/properties/${row._id}`} className="tn-buyer-panel-link">
          View →
        </Link>
      ),
    },
  ];

  return (
    <div className="tn-buyer-page">
      <DashboardHeader
        breadcrumb="Agent Portal"
        title="My Assigned Properties"
        subtitle="Properties currently assigned to you by the admin team."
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
            { value: "sale", label: "For Sale" },
            { value: "rent", label: "For Rent" },
          ].map((filter) => (
            <button
              key={filter.value}
              type="button"
              className={`tn-admin-filter-btn ${
                listingType === filter.value ? "is-active" : ""
              }`}
              onClick={() => {
                setPage(1);
                setListingType(filter.value);
              }}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="tn-admin-search-input"
          placeholder="Search properties..."
          value={search}
          onChange={(event) => {
            setPage(1);
            setSearch(event.target.value);
          }}
          aria-label="Search assigned properties"
        />
      </div>

      <div className="tn-buyer-panel">
        <DataTable
          columns={columns}
          data={properties}
          loading={loading}
          emptyTitle="No Assigned Properties"
          emptyDescription="Properties assigned to you will appear here."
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
