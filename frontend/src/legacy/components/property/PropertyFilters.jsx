import Select from "../common/Select";
import Input from "../common/Input";
import Button from "../common/Button";

const TYPE_OPTIONS = [
  { value: "", label: "All Property Types" },
  { value: "house", label: "House" },
  { value: "apartment", label: "Apartment" },
  { value: "villa", label: "Villa" },
  { value: "commercial", label: "Commercial Space" },
  { value: "plot", label: "Plot" },
  { value: "farmhouse", label: "Farmhouse" },
];

const PURPOSE_OPTIONS = [
  { value: "", label: "Buy & Rent" },
  { value: "sale", label: "For Sale" },
  { value: "rent", label: "For Rent" },
];

const BED_OPTIONS = [
  { value: "", label: "Any Bedrooms" },
  { value: "1", label: "1+ Bedrooms" },
  { value: "2", label: "2+ Bedrooms" },
  { value: "3", label: "3+ Bedrooms" },
  { value: "4", label: "4+ Bedrooms" },
  { value: "5", label: "5+ Bedrooms" },
];

const SORT_OPTIONS = [
  { value: "newest", label: "Newest Listings" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
];

export default function PropertyFilters({
  id = "property-filters-panel",
  className = "",
  filters = {},
  priceError = "",
  onChange,
  onReset,
  onClose,
}) {
  const updateField = (name, value) => {
    onChange?.({
      ...filters,
      [name]: value,
    });
  };

  return (
    <aside
      id={id}
      className={`tn-filters-panel ${className}`.trim()}
      aria-label="Property Filters"
    >
      <div className="tn-filters-header">
        <h3>Filter Listings</h3>
        <div className="tn-filters-header-actions">
          {onReset && (
            <button
              type="button"
              className="tn-filters-reset"
              onClick={onReset}
            >
              Reset All
            </button>
          )}
          {onClose && (
            <button
              type="button"
              className="tn-filters-close-mobile"
              onClick={onClose}
              aria-label="Close filters"
            >
              Done
            </button>
          )}
        </div>
      </div>

      <div className="tn-filters-body">
        <Input
          label="Location / Sector"
          name="location"
          placeholder="e.g. E-11, DHA, F-7"
          value={filters.location || ""}
          onChange={(e) => updateField("location", e.target.value)}
        />

        <Select
          label="Property Type"
          name="propertyType"
          placeholder=""
          options={TYPE_OPTIONS}
          value={filters.propertyType || ""}
          onChange={(e) => updateField("propertyType", e.target.value)}
        />

        <Select
          label="Purpose"
          name="purpose"
          placeholder=""
          options={PURPOSE_OPTIONS}
          value={filters.purpose || ""}
          onChange={(e) => updateField("purpose", e.target.value)}
        />

        <Select
          label="Bedrooms"
          name="bedrooms"
          placeholder=""
          options={BED_OPTIONS}
          value={filters.bedrooms || ""}
          onChange={(e) => updateField("bedrooms", e.target.value)}
        />

        <div className="tn-filters-range-group">
          <div className="tn-filters-range">
            <Input
              label="Min Price (PKR)"
              name="minPrice"
              type="number"
              min="0"
              placeholder="0"
              value={filters.minPrice || ""}
              onChange={(e) => updateField("minPrice", e.target.value)}
            />
            <Input
              label="Max Price (PKR)"
              name="maxPrice"
              type="number"
              min="0"
              placeholder="Any"
              value={filters.maxPrice || ""}
              onChange={(e) => updateField("maxPrice", e.target.value)}
            />
          </div>
          {priceError && (
            <p className="tn-filters-inline-error" role="alert">
              {priceError}
            </p>
          )}
        </div>

        <Select
          label="Sort By"
          name="sortBy"
          placeholder=""
          options={SORT_OPTIONS}
          value={filters.sortBy || "newest"}
          onChange={(e) => updateField("sortBy", e.target.value)}
        />

        {onReset && (
          <Button
            variant="outline"
            size="sm"
            fullWidth
            onClick={onReset}
          >
            Clear Filters
          </Button>
        )}
      </div>
    </aside>
  );
}