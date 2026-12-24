import { Link } from "react-router-dom";
import PropertyBadge from "./PropertyBadge";

function fallbackPrice(price, currency = "PKR") {
  if (price === undefined || price === null || price === "") return "Price on Request";
  const num = Number(price);
  if (Number.isNaN(num)) return String(price);
  return `${currency} ${num.toLocaleString("en-US")}`;
}

export default function PropertyCard({
  property,
  isFavorite = false,
  onToggleFavorite,
}) {
  if (!property) return null;

  const {
    _id,
    id,
    title = "Signature Property",
    location = "Islamabad, Pakistan",
    price,
    currency = "PKR",
    propertyType = "Villa",
    listingType,
    purpose: purposeProp,
    bedrooms,
    bathrooms,
    area,
    areaUnit: areaUnitProp,
    featured = false,
    images = [],
    image,
    assignedAgent,
  } = property;

  const propId = _id || id || "";
  const activeAgent =
    assignedAgent?.status === "active" ? assignedAgent : null;
  const agentType =
    activeAgent?.agentType === "rent" ? "Rental Agent" : "Sale Agent";
  const whatsappDigits = String(activeAgent?.whatsapp || activeAgent?.phone || "")
    .replace(/\D/g, "");
  const purpose =
    purposeProp ||
    (String(listingType || "").toLowerCase() === "rent" ? "For Rent" : "For Sale");
  const purposeFilter = String(purpose).toLowerCase().includes("rent")
    ? "rent"
    : "sale";
  const areaValue =
    typeof area === "object" && area !== null ? area.value : area;
  const areaUnit =
    typeof area === "object" && area !== null
      ? area.unit
      : areaUnitProp || "";
  const locationText =
    typeof location === "object" && location !== null
      ? [location.area, location.sectorBlock, location.city]
          .filter(Boolean)
          .join(", ") || "Location unavailable"
      : location;
  const typeLabel = String(propertyType || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
  const coverImage =
    images?.[0]?.url ||
    images?.[0] ||
    image ||
    "/images/placeholders/property-placeholder.jpg";

  const formattedPrice = fallbackPrice(price, currency);

  return (
    <article className="tn-prop-card">
      <div className="tn-prop-media">
        <Link to={propId ? `/properties/${propId}` : "/properties"} className="tn-prop-img-link">
          <img
            src={coverImage}
            alt={title}
            className="tn-prop-img"
            loading="lazy"
            onError={(e) => {
              e.currentTarget.src = "/images/placeholders/property-placeholder.jpg";
            }}
          />
        </Link>

        <div className="tn-prop-badges-top">
          {featured && <PropertyBadge label="Featured" variant="featured" />}
          <Link
            to={`/properties?purpose=${purposeFilter}`}
            className="tn-prop-badge-link"
            aria-label={`Browse ${purpose} properties`}
          >
            <PropertyBadge label={purpose} variant="status" />
          </Link>
        </div>

        {onToggleFavorite && (
          <button
            type="button"
            className={`tn-prop-fav-btn ${isFavorite ? "is-active" : ""}`}
            aria-label={isFavorite ? "Remove from favorites" : "Save to favorites"}
            aria-pressed={isFavorite}
            onClick={() => onToggleFavorite(propId, property)}
          >
            {isFavorite ? "♥" : "♡"}
          </button>
        )}

        <div className="tn-prop-type-tag">
          <PropertyBadge label={typeLabel || "Property"} variant="type" />
        </div>
      </div>

      <div className="tn-prop-body">
        <div className="tn-prop-price-row">
          <span className="tn-prop-price">
            {formattedPrice}
            {purposeFilter === "rent" && " / month"}
          </span>
        </div>

        <h3 className="tn-prop-title">
          <Link to={propId ? `/properties/${propId}` : "/properties"}>
            {title}
          </Link>
        </h3>

        <p className="tn-prop-location">{locationText}</p>

        <div className="tn-prop-specs">
          {bedrooms !== undefined && bedrooms !== null && (
            <span>{bedrooms} Beds</span>
          )}
          {bathrooms !== undefined && bathrooms !== null && (
            <span>{bathrooms} Baths</span>
          )}
          {areaValue !== undefined && areaValue !== null && areaValue !== "" && (
            <span>
              {areaValue} {areaUnit}
            </span>
          )}
        </div>

        {activeAgent && (
          <div className="tn-prop-agent">
            <div>
              <span className="tn-prop-agent-label">Handling Agent</span>
              <strong>{activeAgent.name}</strong>
              <small>{agentType}</small>
            </div>
            <div className="tn-prop-agent-actions">
              {activeAgent.phone && (
                <a href={`tel:${activeAgent.phone}`}>Call</a>
              )}
              {whatsappDigits && (
                <a
                  href={`https://wa.me/${whatsappDigits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  WhatsApp
                </a>
              )}
            </div>
          </div>
        )}

        <div className="tn-prop-footer">
          <Link
            to={propId ? `/properties/${propId}` : "/properties"}
            className="tn-prop-view-link"
          >
            View Details →
          </Link>
        </div>
      </div>
    </article>
  );
}