import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronDown, ChevronUp, Columns2, Columns3, SlidersHorizontal } from "lucide-react";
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

const CATEGORY_TABS = [
  { key: "all", label: "All Properties", propertyType: "", purpose: "" },
  { key: "villa", label: "Villas", propertyType: "villa", purpose: "" },
  {
    key: "apartment",
    label: "Penthouses & Flats",
    propertyType: "apartment",
    purpose: "",
  },
  {
    key: "commercial",
    label: "Commercial",
    propertyType: "commercial",
    purpose: "",
  },
  { key: "plot", label: "Plots", propertyType: "plot", purpose: "" },
  { key: "rent", label: "For Rent", propertyType: "", purpose: "rent" },
];

const BUDGET_PRESETS = [
  { value: "0-25000000", min: "0", max: "25000000" },
  { value: "25000000-50000000", min: "25000000", max: "50000000" },
  { value: "50000000-100000000", min: "50000000", max: "100000000" },
  { value: "100000000-", min: "100000000", max: "" },
];

const normalizePurpose = (value) => {
  const purpose = value.toLowerCase().trim();
  if (["sale", "for sale", "buy"].includes(purpose)) return "sale";
  if (["rent", "for rent", "lease"].includes(purpose)) return "rent";
  return "";
};

const readPage = (params) => {
  const parsed = Number(params.get("page"));
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1;
};

const readFilters = (params) => {
  const propertyType = (
    params.get("propertyType") ||
    params.get("type") ||
    ""
  )
    .toLowerCase()
    .trim();

  const rawSort = (params.get("sortBy") || "newest").trim();
  const sortBy = ["newest", "price_asc", "price_desc"].includes(rawSort)
    ? rawSort
    : "newest";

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
    sortBy,
  };
};

const getMatchedBudget = (minPrice, maxPrice) => {
  const min = String(minPrice ?? "").trim();
  const max = String(maxPrice ?? "").trim();
  const match = BUDGET_PRESETS.find((preset) => {
    const minMatches =
      preset.value === "0-25000000"
        ? min === "" || min === "0"
        : min === preset.min;
    return minMatches && max === preset.max;
  });
  return match?.value || "";
};

const getActiveCategoryKey = (filters) => {
  if (!filters.propertyType && !filters.purpose) return "all";
  if (!filters.propertyType && filters.purpose === "rent") return "rent";
  if (filters.propertyType === "villa") return "villa";
  if (filters.propertyType === "apartment") return "apartment";
  if (filters.propertyType === "commercial") return "commercial";
  if (filters.propertyType === "plot") return "plot";
  return "";
};

const getPriceRangeError = (minPrice, maxPrice) => {
  const hasMin = String(minPrice ?? "").trim() !== "";
  const hasMax = String(maxPrice ?? "").trim() !== "";
  if (!hasMin && !hasMax) return "";

  const min = hasMin ? Number(minPrice) : 0;
  const max = hasMax ? Number(maxPrice) : Infinity;

  if (!Number.isFinite(min) || min < 0) {
    return "Minimum price must be 0 or greater.";
  }
  if (hasMax && (!Number.isFinite(max) || max < 0)) {
    return "Maximum price must be 0 or greater.";
  }
  if (min > max) {
    return "Min price cannot exceed max price.";
  }
  return "";
};

const mapProperty = (property) => ({
  ...property,
  location:
    [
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
  const filters = useMemo(
    () => readFilters(new URLSearchParams(searchKey)),
    [searchKey]
  );
  const page = useMemo(
    () => readPage(new URLSearchParams(searchKey)),
    [searchKey]
  );
  const [gridColumns, setGridColumns] = useState(3);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [properties, setProperties] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestId = useRef(0);
  const resultsRef = useRef(null);

  const priceRangeError = useMemo(
    () => getPriceRangeError(filters.minPrice, filters.maxPrice),
    [filters.minPrice, filters.maxPrice]
  );

  const loadProperties = useCallback(async () => {
    if (priceRangeError) {
      requestId.current += 1;
      setLoading(false);
      setError("");
      setProperties([]);
      setTotal(0);
      setTotalPages(0);
      return;
    }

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
  }, [filters, page, priceRangeError]);

  useEffect(() => {
    const timer = window.setTimeout(loadProperties, 250);
    return () => window.clearTimeout(timer);
  }, [loadProperties]);

  const buildSearchParams = (nextValues, nextPage = 1) => {
    const params = new URLSearchParams();
    Object.entries(nextValues).forEach(([key, value]) => {
      if (key === "sortBy" && value === "newest") return;
      if (value !== undefined && value !== null && String(value).trim()) {
        params.set(key, String(value).trim());
      }
    });
    if (nextPage > 1) {
      params.set("page", String(nextPage));
    }
    return params;
  };

  const resetFilters = () => {
    setSearchParams({});
    setMobileFiltersOpen(false);
  };

  const applyParams = (nextValues, nextPage = 1) => {
    const params = buildSearchParams(nextValues, nextPage);
    setSearchParams(params);
  };

  const handleCategorySelect = (tab) => {
    applyParams({
      ...filters,
      propertyType: tab.propertyType,
      purpose: tab.purpose,
    });
  };

  const handlePageChange = (nextPage) => {
    applyParams(filters, nextPage);
    if (resultsRef.current) {
      resultsRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const matchedBudget = useMemo(
    () => getMatchedBudget(filters.minPrice, filters.maxPrice),
    [filters.minPrice, filters.maxPrice]
  );

  const activeCategoryKey = useMemo(
    () => getActiveCategoryKey(filters),
    [filters]
  );

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.location.trim()) count += 1;
    if (filters.propertyType) count += 1;
    if (filters.purpose) count += 1;
    if (filters.bedrooms) count += 1;
    if (String(filters.minPrice).trim() || String(filters.maxPrice).trim()) {
      count += 1;
    }
    if (filters.sortBy !== "newest") count += 1;
    return count;
  }, [filters]);

  const hasActiveFilters = activeFilterCount > 0;
  const isThreeCol = gridColumns === 3;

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
              Browse verified residences, commercial spaces, and prime plots
              across Islamabad.
            </p>
          </div>
          <div className="tn-properties-search-bar">
            <PropertySearch
              key={`${filters.location}-${filters.propertyType}-${matchedBudget}`}
              variant="inline"
              initialValues={{
                location: filters.location,
                propertyType: filters.propertyType,
                budget: matchedBudget,
              }}
              onSearch={(searchPayload) => {
                let nextMinPrice = filters.minPrice;
                let nextMaxPrice = filters.maxPrice;

                if (searchPayload.budget) {
                  nextMinPrice = searchPayload.minPrice;
                  nextMaxPrice = searchPayload.maxPrice;
                } else if (matchedBudget) {
                  // User explicitly cleared a previously selected preset budget.
                  nextMinPrice = "";
                  nextMaxPrice = "";
                }

                applyParams({
                  ...filters,
                  location: searchPayload.location,
                  propertyType: searchPayload.propertyType,
                  minPrice: nextMinPrice,
                  maxPrice: nextMaxPrice,
                });
              }}
            />
          </div>
        </div>
      </div>

      <section className="tn-section tn-properties-main-section" ref={resultsRef}>
        <div className="tn-container">
          <div
            className="tn-props-quick-pills"
            role="tablist"
            aria-label="Property Categories"
          >
            {CATEGORY_TABS.map((tab) => {
              const isActive = activeCategoryKey === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`tn-props-pill ${isActive ? "is-active" : ""}`.trim()}
                  onClick={() => handleCategorySelect(tab)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="tn-mobile-filter-bar">
            <button
              type="button"
              className={`tn-mobile-filter-toggle ${mobileFiltersOpen ? "is-open" : ""}`.trim()}
              aria-expanded={mobileFiltersOpen}
              aria-controls="property-filters-panel"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
            >
              <SlidersHorizontal size={16} aria-hidden="true" />
              <span>Filter Listings</span>
              {activeFilterCount > 0 && (
                <span className="tn-mobile-filter-badge">
                  {activeFilterCount}
                </span>
              )}
              {mobileFiltersOpen ? (
                <ChevronUp size={16} aria-hidden="true" />
              ) : (
                <ChevronDown size={16} aria-hidden="true" />
              )}
            </button>
            {hasActiveFilters && (
              <button
                type="button"
                className="tn-mobile-filter-reset"
                onClick={resetFilters}
              >
                Reset
              </button>
            )}
          </div>

          <div className="tn-properties-layout">
            <PropertyFilters
              id="property-filters-panel"
              className={mobileFiltersOpen ? "is-mobile-open" : ""}
              filters={filters}
              priceError={priceRangeError}
              onChange={(nextFilters) =>
                applyParams({ ...filters, ...nextFilters })
              }
              onReset={resetFilters}
              onClose={() => setMobileFiltersOpen(false)}
            />

            <div
              className={`tn-properties-results ${isThreeCol ? "is-three-col" : "is-two-col"}`.trim()}
            >
              <div className="tn-results-meta" aria-live="polite">
                <span className="tn-results-count">
                  Showing <strong>{loading ? "…" : total}</strong>{" "}
                  {total === 1 ? "property" : "properties"}
                </span>

                <div
                  className="tn-view-switcher"
                  role="group"
                  aria-label="Grid layout toggle"
                >
                  <button
                    type="button"
                    className={`tn-view-switcher-btn ${!isThreeCol ? "is-active" : ""}`.trim()}
                    aria-pressed={!isThreeCol}
                    onClick={() => setGridColumns(2)}
                  >
                    <Columns2 size={14} aria-hidden="true" />
                    <span>2-Col View</span>
                  </button>
                  <button
                    type="button"
                    className={`tn-view-switcher-btn ${isThreeCol ? "is-active" : ""}`.trim()}
                    aria-pressed={isThreeCol}
                    onClick={() => setGridColumns(3)}
                  >
                    <Columns3 size={14} aria-hidden="true" />
                    <span>3-Col View</span>
                  </button>
                </div>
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
                emptyTitle={
                  priceRangeError
                    ? "Adjust your price range"
                    : error
                      ? "Listings could not be loaded"
                      : "No properties found"
                }
                emptyDescription={
                  priceRangeError
                    ? priceRangeError
                    : error
                      ? "Please try again in a moment."
                      : "Try changing your filters or selecting another category to see available listings."
                }
                emptyActionLabel={hasActiveFilters ? "Clear filters" : ""}
                onEmptyAction={resetFilters}
              />

              <FavoriteFeedback message={favoriteError} />

              <Pagination
                currentPage={page}
                totalPages={totalPages}
                onPageChange={handlePageChange}
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
