import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import PropertySearch from "../../components/property/PropertySearch";
import PropertyFilters from "../../components/property/PropertyFilters";
import PropertyGrid from "../../components/property/PropertyGrid";
import FavoriteFeedback from "../../components/property/FavoriteFeedback";
import Pagination from "../../components/common/Pagination";
import Button from "../../components/common/Button";
import propertyService from "../../services/propertyService";
import useBuyerFavorites from "../../hooks/useBuyerFavorites";

const PAGE_SIZE = 4;
const BANNER_BG_IMAGE =
  "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1600&q=85";
const AREA_UNITS = {
  sqft: "Sq. Ft.",
  sqm: "Sq. M.",
  marla: "Marla",
  kanal: "Kanal",
};

const normalizePurpose = (value) => {
  const purpose = value.toLowerCase().trim();
  if (["sale", "for sale", "buy"].includes(purpose)) return "sale";
  if (["rent", "for rent", "lease"].includes(purpose)) return "rent";
  return "";
};

const readFilters = (params) => {
  const propertyType = (
    params.get("propertyType") ||
    params.get("type") ||
    ""
  )
    .toLowerCase()
    .trim();

  return {
    location: params.get("location") || "",
    propertyType:
      propertyType === "commercial space" ? "commercial" : propertyType,
    purpose: normalizePurpose(
      params.get("listingType") || params.get("purpose") || ""
    ),
    bedrooms: params.get("bedrooms") || "",
    minPrice: params.get("minPrice") || "",
    maxPrice: params.get("maxPrice") || "",
    sortBy: params.get("sortBy") || "newest",
  };
};

const mapProperty = (property) => ({
  ...property,
  location: [
    property.location?.area,
    property.location?.sectorBlock,
    property.location?.city,
  ]
    .filter(Boolean)
    .join(", ") || "Location unavailable",
  purpose: property.listingType === "rent" ? "For Rent" : "For Sale",
  area: property.area?.value,
  areaUnit: AREA_UNITS[property.area?.unit] || property.area?.unit || "",
  images: (property.images || [])
    .map((image) => (typeof image === "string" ? image : image?.url))
    .filter(Boolean),
});

export default function Properties() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    favoriteIds,
    toggleFavorite,
    error: favoriteError,
  } = useBuyerFavorites();
  const searchKey = searchParams.toString();
  const [filters, setFilters] = useState(() =>
    readFilters(new URLSearchParams(searchKey))
  );
  const [properties, setProperties] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestId = useRef(0);

  useEffect(() => {
    setFilters(readFilters(new URLSearchParams(searchKey)));
    setPage(1);
  }, [searchKey]);

  const loadProperties = useCallback(async () => {
    const currentRequestId = ++requestId.current;
    setLoading(true);
    setError("");

    try {
      const response = await propertyService.getAll({
        location: filters.location.trim() || undefined,
        propertyType: filters.propertyType || undefined,
        listingType: filters.purpose || undefined,
        bedrooms: filters.bedrooms || undefined,
        minPrice: filters.minPrice || undefined,
        maxPrice: filters.maxPrice || undefined,
        sortBy: filters.sortBy || "newest",
        page,
        limit: PAGE_SIZE,
      });

      if (!response?.success) {
        throw new Error(response?.message || "Unable to load properties.");
      }

      if (currentRequestId === requestId.current) {
        setProperties(
          Array.isArray(response.properties)
            ? response.properties.map(mapProperty)
            : []
        );
        setTotal(response.total || 0);
        setTotalPages(response.totalPages || 0);
      }
    } catch (loadError) {
      if (currentRequestId === requestId.current) {
        setProperties([]);
        setTotal(0);
        setTotalPages(0);
        setError(
          loadError?.data?.message ||
            loadError?.message ||
            "Unable to load properties."
        );
      }
    } finally {
      if (currentRequestId === requestId.current) {
        setLoading(false);
      }
    }
  }, [filters, page]);

  useEffect(() => {
    const timer = window.setTimeout(loadProperties, 250);
    return () => window.clearTimeout(timer);
  }, [loadProperties]);

  const resetFilters = () => {
    setSearchParams({});
    setFilters({
      location: "",
      propertyType: "",
      purpose: "",
      bedrooms: "",
      minPrice: "",
      maxPrice: "",
      sortBy: "newest",
    });
    setPage(1);
  };

  const applyParams = (nextValues) => {
    const params = new URLSearchParams();
    Object.entries(nextValues).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim()) {
        params.set(key, String(value).trim());
      }
    });
    setSearchParams(params);
    setFilters(readFilters(params));
    setPage(1);
  };

  const hasActiveFilters = Boolean(
    filters.location ||
      filters.propertyType ||
      filters.purpose ||
      filters.bedrooms ||
      filters.minPrice ||
      filters.maxPrice ||
      filters.sortBy !== "newest"
  );

  return (
    <div className="tn-public-page tn-properties-page">
      <div className="tn-page-banner tn-props-hero-banner">
        <Image
          src={BANNER_BG_IMAGE}
          alt=""
          fill
          priority
          sizes="100vw"
          className="tn-props-hero-bg"
        />
        <div className="tn-props-hero-scrim" aria-hidden="true" />
        <div className="tn-container tn-props-hero-content">
          <div className="tn-props-hero-heading">
            <span className="tn-section-kicker">Trades Nexus Portfolio</span>
            <h1>Properties &amp; Developments</h1>
            <p>
              Browse verified residences, commercial spaces, and prime plots.
            </p>
          </div>
          <div className="tn-properties-search-bar">
            <PropertySearch
              key={`${filters.location}-${filters.propertyType}`}
              variant="inline"
              initialValues={{
                location: filters.location,
                propertyType: filters.propertyType,
              }}
              onSearch={(searchPayload) =>
                applyParams({
                  ...filters,
                  location: searchPayload.location,
                  propertyType: searchPayload.propertyType,
                  minPrice: searchPayload.minPrice,
                  maxPrice: searchPayload.maxPrice,
                })
              }
            />
          </div>
        </div>
      </div>

      <section className="tn-section">
        <div className="tn-container tn-properties-layout">
            <PropertyFilters
              filters={filters}
              onChange={(nextFilters) =>
                applyParams({ ...filters, ...nextFilters })
              }
              onReset={resetFilters}
            />

            <div className="tn-properties-results">
              <div className="tn-results-meta" aria-live="polite">
                <span>
                  Showing <strong>{loading ? "…" : total}</strong>{" "}
                  {total === 1 ? "property" : "properties"}
                </span>
              </div>
              {error && (
                <div className="tn-properties-load-error">
                  <div
                    className="tn-form-alert tn-form-alert--error"
                    role="alert"
                  >
                    {error}
                  </div>
                  <Button variant="outline" size="sm" onClick={loadProperties}>
                    Try again
                  </Button>
                </div>
              )}
              <PropertyGrid
                properties={properties}
                loading={loading}
                favoriteIds={favoriteIds}
                onToggleFavorite={toggleFavorite}
                emptyTitle={error ? "Listings could not be loaded" : "No properties found"}
                emptyDescription={
                  error
                    ? "Please try again in a moment."
                    : "Try changing your filters, or clear them to see all available properties."
                }
                emptyActionLabel={hasActiveFilters ? "Clear filters" : ""}
                onEmptyAction={resetFilters}
              />
              <FavoriteFeedback message={favoriteError} />
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                onPageChange={setPage}
              />
            </div>
        </div>
      </section>
    </div>
  );
}
