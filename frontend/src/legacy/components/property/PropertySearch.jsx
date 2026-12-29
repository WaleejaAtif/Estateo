import { useState } from "react";
import { useNavigate } from "react-router-dom";

const LOCATIONS = [
  "Islamabad",
  "E-11",
  "F-7",
  "F-6",
  "DHA Phase 2",
  "Gulberg Greens",
  "Rawalpindi",
  "Lahore",
  "Karachi",
];

const PROPERTY_TYPES = [
  { value: "", label: "Property Type" },
  { value: "house", label: "House" },
  { value: "villa", label: "Villa" },
  { value: "apartment", label: "Penthouse & Flat" },
  { value: "commercial", label: "Commercial" },
  { value: "plot", label: "Plot" },
  { value: "farmhouse", label: "Farmhouse" },
];

const BUDGET_RANGES = [
  { value: "", label: "Budget" },
  { value: "0-25000000", label: "Up to 2.5 Cr" },
  { value: "25000000-50000000", label: "2.5 Cr – 5 Cr" },
  { value: "50000000-100000000", label: "5 Cr – 10 Cr" },
  { value: "100000000-", label: "10 Cr+" },
];

export default function PropertySearch({
  initialValues = {},
  onSearch,
  variant = "hero", // "hero" | "inline"
}) {
  const navigate = useNavigate();
  const [location, setLocation] = useState(initialValues.location || "");
  const [propertyType, setPropertyType] = useState(
    initialValues.propertyType || ""
  );
  const [budget, setBudget] = useState(initialValues.budget || "");

  const handleSubmit = (e) => {
    e.preventDefault();

    let minPrice = "";
    let maxPrice = "";
    if (budget) {
      const [min, max] = budget.split("-");
      minPrice = min || "";
      maxPrice = max || "";
    }

    const payload = {
      location: location.trim(),
      propertyType,
      budget,
      minPrice,
      maxPrice,
    };

    if (onSearch) {
      onSearch(payload);
      return;
    }

    const params = new URLSearchParams();
    if (payload.location) params.set("location", payload.location);
    if (payload.propertyType) params.set("propertyType", payload.propertyType);
    if (minPrice) params.set("minPrice", minPrice);
    if (maxPrice) params.set("maxPrice", maxPrice);

    navigate(`/properties?${params.toString()}`);
  };

  return (
    <form
      className={`tn-prop-search tn-prop-search--${variant}`}
      onSubmit={handleSubmit}
      aria-label="Luxury Property Search"
    >
      <div className="tn-prop-search-heading">Luxury Search Bar</div>

      <div className="tn-prop-search-row">
        <div className="tn-prop-search-field">
          <input
            type="text"
            list="tn-search-locations"
            placeholder="Location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            aria-label="Location"
          />
          <datalist id="tn-search-locations">
            {LOCATIONS.map((loc) => (
              <option key={loc} value={loc} />
            ))}
          </datalist>
        </div>

        <div className="tn-prop-search-field">
          <select
            value={propertyType}
            onChange={(e) => setPropertyType(e.target.value)}
            aria-label="Property Type"
          >
            {PROPERTY_TYPES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="tn-prop-search-field">
          <select
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            aria-label="Budget"
          >
            {BUDGET_RANGES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <button type="submit" className="tn-btn-gold tn-prop-search-btn">
          Search
        </button>
      </div>
    </form>
  );
}