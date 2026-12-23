import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Modal from "../common/Modal";
import FavoriteFeedback from "./FavoriteFeedback";

const formatReviewDate = (date) => {
  const parsedDate = new Date(date);
  return Number.isNaN(parsedDate.getTime())
    ? ""
    : parsedDate.toLocaleDateString("en-PK", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

function formatPrice(currency, amount) {
  if (amount === undefined || amount === null || amount === "") {
    return "Price unavailable";
  }
  const value = Number(amount);
  if (!Number.isFinite(value)) return "Price unavailable";
  return `${currency || "PKR"} ${value.toLocaleString("en-US")}`;
}

export default function PropertyDetails({
  property,
  isFavorite = false,
  favoriteError = "",
  reviews = [],
  averageRating = 0,
  reviewsLoading = false,
  reviewsError = "",
  agentReviews = [],
  agentRating = null,
  agentReviewCount = 0,
  agentReviewsLoading = false,
  agentReviewsError = "",
  onToggleFavorite,
  inquiryForm,
  inquiryOpen = false,
  onOpenInquiry,
  onCloseInquiry,
}) {
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setActiveImgIdx(0);
    setImageFailed(false);
  }, [property?._id]);

  if (!property) return null;

  const {
    _id,
    title,
    location,
    address,
    price,
    currency,
    propertyType,
    condition,
    purpose,
    status,
    bedrooms,
    bathrooms,
    propertyFeatures = {},
    rentalDetails = {},
    rentalPreferences = {},
    contactDetails = {},
    googleMapsUrl,
    videoUrl,
    area,
    areaUnit,
    description,
    features = [],
    images = [],
    agent,
  } = property;
  const ratingValue = agentRating ?? agent?.rating;
  const hasRating =
    ratingValue !== null &&
    ratingValue !== undefined &&
    Number.isFinite(Number(ratingValue));

  const galleryImages = (Array.isArray(images) ? images : [])
    .map((image) => (typeof image === "string" ? image : image?.url))
    .filter(Boolean);
  const initials = (agent?.name || "PS")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const purposeFilter = purpose?.toLowerCase().includes("rent")
    ? "rent"
    : "sale";
  const contactPhone = agent?.phone || contactDetails.phone || "";
  const whatsappDigits = String(
    agent?.whatsapp || agent?.phone || contactDetails.phone || ""
  ).replace(/\D/g, "");
  const availableFrom = rentalDetails.availableFrom
    ? new Date(rentalDetails.availableFrom)
    : null;
  const propertyFeatureLabels = [
    Number(propertyFeatures.kitchens) > 0
      ? `${propertyFeatures.kitchens} kitchen(s)`
      : "",
    propertyFeatures.furnishing === "furnished"
      ? "Furnished"
      : propertyFeatures.furnishing === "unfurnished"
        ? "Unfurnished"
        : "",
    propertyFeatures.parking ? "Parking available" : "",
    propertyFeatures.balcony ? "Balcony" : "",
    propertyFeatures.garden ? "Garden" : "",
    ...["electricity", "gas", "water"]
      .filter((utility) => propertyFeatures.utilities?.[utility])
      .map((utility) => `${utility[0].toUpperCase() + utility.slice(1)} available`),
  ].filter(Boolean);
  const rentalDetailLabels = [
    rentalDetails.securityDeposit !== undefined
      ? `Security deposit: ${formatPrice(currency, rentalDetails.securityDeposit)}`
      : "",
    rentalDetails.advanceRent !== undefined
      ? `Advance rent: ${formatPrice(currency, rentalDetails.advanceRent)}`
      : "",
    rentalDetails.maintenanceCharges !== undefined
      ? `Maintenance: ${formatPrice(currency, rentalDetails.maintenanceCharges)} / month`
      : "",
    typeof rentalDetails.rentNegotiable === "boolean"
      ? `Rent negotiable: ${rentalDetails.rentNegotiable ? "Yes" : "No"}`
      : "",
    availableFrom && !Number.isNaN(availableFrom.getTime())
      ? `Available from: ${availableFrom.toLocaleDateString("en-PK")}`
      : "",
    rentalPreferences.tenantPreference
      ? `Tenant preference: ${rentalPreferences.tenantPreference}`
      : "",
    typeof rentalPreferences.petsAllowed === "boolean"
      ? `Pets allowed: ${rentalPreferences.petsAllowed ? "Yes" : "No"}`
      : "",
    rentalPreferences.occupancyStatus
      ? `Property status: ${rentalPreferences.occupancyStatus}`
      : "",
  ].filter(Boolean);

  const changeImage = (direction) => {
    setImageFailed(false);
    setActiveImgIdx((current) => {
      if (direction === "previous") {
        return current === 0 ? galleryImages.length - 1 : current - 1;
      }
      return current === galleryImages.length - 1 ? 0 : current + 1;
    });
  };

  return (
    <section className="tn-pd-main">
      <div className="tn-container">
        <div className="tn-pd-header">
          <div className="tn-pd-header-left">
            <div className="tn-pd-tags">
              {purpose && (
                <Link
                  to={`/properties?purpose=${purposeFilter}`}
                  className="tn-pd-tag tn-pd-tag--dark tn-pd-tag-link"
                  aria-label={`Browse ${purpose} properties`}
                >
                  {purpose.toUpperCase()}
                </Link>
              )}
              {propertyType && (
                <span className="tn-pd-tag tn-pd-tag--gold">
                  {propertyType.toUpperCase()}
                </span>
              )}
              {status && (
                <Link
                  to="/properties"
                  className="tn-pd-tag tn-pd-tag--soft tn-pd-tag-link"
                  aria-label="Browse available properties"
                >
                  {status.toUpperCase()}
                </Link>
              )}
            </div>

            <h1 className="tn-pd-title">{title}</h1>
            <p className="tn-pd-address">
              {address ? `${address}, ${location}` : location}
            </p>
          </div>

          <div className="tn-pd-price-box">
            <span className="tn-pd-price-label">
              {purposeFilter === "rent" ? "MONTHLY RENT" : "ASKING PRICE"}
            </span>
            <strong className="tn-pd-price-value">
              {formatPrice(currency, price)}
              {purposeFilter === "rent" && " / month"}
            </strong>
          </div>
        </div>

        <div className="tn-pd-gallery-card">
          <div className="tn-pd-stage">
            {galleryImages.length > 0 ? (
              <>
                {imageFailed && (
                  <div className="tn-pd-image-placeholder">
                    Property image unavailable
                  </div>
                )}
                <img
                  src={galleryImages[activeImgIdx]}
                  alt={`${title} view ${activeImgIdx + 1}`}
                  className="tn-pd-main-img"
                  style={{ display: imageFailed ? "none" : "block" }}
                  onError={() => setImageFailed(true)}
                />
              </>
            ) : (
              <div className="tn-pd-image-placeholder is-visible">
                No property images available
              </div>
            )}

            {galleryImages.length > 1 && (
              <>
                <button
                  type="button"
                  className="tn-pd-nav-btn tn-pd-nav-btn--prev"
                  aria-label="Previous property image"
                  onClick={() => changeImage("previous")}
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="tn-pd-nav-btn tn-pd-nav-btn--next"
                  aria-label="Next property image"
                  onClick={() => changeImage("next")}
                >
                  ›
                </button>
              </>
            )}

            {galleryImages.length > 0 && (
              <span className="tn-pd-counter">
                {activeImgIdx + 1} / {galleryImages.length}
              </span>
            )}
          </div>

          {galleryImages.length > 1 && (
            <div className="tn-pd-thumbs">
              {galleryImages.map((src, index) => (
                <button
                  key={`${src}-${index}`}
                  type="button"
                  className={`tn-pd-thumb ${
                    index === activeImgIdx ? "is-active" : ""
                  }`}
                  onClick={() => {
                    setActiveImgIdx(index);
                    setImageFailed(false);
                  }}
                  aria-label={`View photo ${index + 1}`}
                >
                  <img src={src} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="tn-pd-body-grid">
          <div className="tn-pd-left-col">
            <div className="tn-pd-specs-row">
              {Number(bedrooms) > 0 && (
                <div className="tn-pd-spec-box">
                  <span>Bedrooms</span>
                  <strong>{bedrooms}</strong>
                </div>
              )}
              {Number(bathrooms) > 0 && (
                <div className="tn-pd-spec-box">
                  <span>Bathrooms</span>
                  <strong>{bathrooms}</strong>
                </div>
              )}
              {area !== undefined && area !== null && (
                <div className="tn-pd-spec-box">
                  <span>Area</span>
                  <strong>
                    {area} {areaUnit}
                  </strong>
                </div>
              )}
              <div className="tn-pd-spec-box">
                <span>Category</span>
                <strong>{propertyType}</strong>
              </div>
              {condition && (
                <div className="tn-pd-spec-box">
                  <span>Condition</span>
                  <strong>{condition.replace(/_/g, " ")}</strong>
                </div>
              )}
            </div>

            <div className="tn-pd-dark-panel">
              <h2>Overview</h2>
              <p>{description || "No description has been provided."}</p>
            </div>

            {features.length > 0 && (
              <div className="tn-pd-dark-panel">
                <h2>Features &amp; Amenities</h2>
                <ul className="tn-pd-features-grid">
                  {features.map((feature, index) => (
                    <li key={`${feature}-${index}`}>
                      <span className="tn-pd-star" aria-hidden="true">
                        ✦
                      </span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {propertyFeatureLabels.length > 0 && (
              <div className="tn-pd-dark-panel">
                <h2>Property Features</h2>
                <ul className="tn-pd-features-grid">
                  {propertyFeatureLabels.map((label) => (
                    <li key={label}>{label}</li>
                  ))}
                </ul>
              </div>
            )}

            {purposeFilter === "rent" && rentalDetailLabels.length > 0 && (
              <div className="tn-pd-dark-panel">
                <h2>Rental Details &amp; Preferences</h2>
                <ul className="tn-pd-features-grid">
                  {rentalDetailLabels.map((label) => (
                    <li key={label}>{label}</li>
                  ))}
                </ul>
              </div>
            )}

            {googleMapsUrl && (
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="tn-pd-gold-btn"
              >
                Open Google Maps
              </a>
            )}

            {videoUrl && (
              <a
                href={videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="tn-pd-save-btn"
              >
                Watch Property Video
              </a>
            )}
          </div>

          <aside className="tn-pd-aside">
            <div className="tn-pd-viewing-card">
              <h2>Schedule a Viewing</h2>
              <p>
                {agent?.assigned
                  ? `Contact the assigned ${agent.role.toLowerCase()} for property details or a private walkthrough.`
                  : "No agent is assigned yet. Contact the property owner for details or a private walkthrough."}
              </p>

              <div className="tn-pd-agent-box">
                {agent?.profileImage ? (
                  <img
                    className="tn-pd-agent-avatar tn-pd-agent-avatar--image"
                    src={agent.profileImage}
                    alt={`${agent.name} profile`}
                  />
                ) : (
                  <div className="tn-pd-agent-avatar">{initials}</div>
                )}
                <div>
                  <div className="tn-pd-agent-name-row">
                    <strong>{agent?.name || "Property Seller"}</strong>
                    {agent?.isVerified && (
                      <span className="tn-pd-verified-badge">
                        <span aria-hidden="true">✓</span> Verified
                      </span>
                    )}
                  </div>
                  <span>{agent?.role || "Property Seller"}</span>
                  {!agent?.assigned && (
                    <small className="tn-pd-assignment-status">
                      Property owner contact
                    </small>
                  )}
                </div>
              </div>

              {agent?.assigned && (
                <div className="tn-pd-agent-rating">
                  <div
                    className="tn-pd-agent-stars"
                    aria-label={
                      hasRating
                        ? `${Number(ratingValue).toFixed(1)} out of 5 stars`
                        : "No agent ratings yet"
                    }
                  >
                    {hasRating
                      ? `${"★".repeat(Math.round(Number(ratingValue)))}${"☆".repeat(5 - Math.round(Number(ratingValue)))}`
                      : "☆☆☆☆☆"}
                  </div>
                  <strong>
                    {hasRating ? Number(ratingValue).toFixed(1) : "Not rated"}
                  </strong>
                  <span>
                    {agentReviewCount} review
                    {agentReviewCount === 1 ? "" : "s"}
                  </span>
                </div>
              )}

              {(contactPhone || agent?.email) && (
                <div className="tn-pd-agent-contact-details">
                  {contactPhone && <span>{contactPhone}</span>}
                  {agent?.email && (
                    <a href={`mailto:${agent.email}`}>{agent.email}</a>
                  )}
                </div>
              )}

              <div className="tn-pd-agent-actions">
                {contactPhone && (
                  <a className="tn-pd-gold-btn" href={`tel:${contactPhone}`}>
                    Call
                  </a>
                )}
                {whatsappDigits && (
                  <a
                    className="tn-pd-save-btn"
                    href={`https://wa.me/${whatsappDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    WhatsApp
                  </a>
                )}
                <button
                  type="button"
                  className="tn-pd-save-btn"
                  onClick={onOpenInquiry}
                >
                  Message {agent?.assigned ? "Agent" : "Owner"}
                </button>
              </div>
              {contactDetails.visitAvailability && (
                <p>
                  Visit availability: {contactDetails.visitAvailability}
                </p>
              )}

              <button
                type="button"
                className="tn-pd-gold-btn"
                onClick={onOpenInquiry}
              >
                Inquire Now
              </button>

              <button
                type="button"
                className={`tn-pd-save-btn ${isFavorite ? "is-saved" : ""}`}
                onClick={() => onToggleFavorite?.(_id, property)}
              >
                {isFavorite ? "Saved to Favorites ♥" : "Save to Favorites ♡"}
              </button>
              <FavoriteFeedback message={favoriteError} />

              {agent?.assigned && (
                <div className="tn-pd-agent-reviews">
                  <h3>Agent Reviews</h3>
                  {agentReviewsError ? (
                    <p className="tn-pd-agent-review-state" role="alert">
                      {agentReviewsError}
                    </p>
                  ) : agentReviewsLoading ? (
                    <p className="tn-pd-agent-review-state">
                      Loading agent reviews…
                    </p>
                  ) : agentReviews.length ? (
                    agentReviews.slice(0, 3).map((review) => (
                      <article key={review._id}>
                        <div>
                          <strong>{review.user?.name || "Estateo buyer"}</strong>
                          <span>
                            {"★".repeat(Number(review.rating) || 0)}{" "}
                            {Number(review.rating).toFixed(1)}
                          </span>
                        </div>
                        <p>{review.comment}</p>
                      </article>
                    ))
                  ) : (
                    <p className="tn-pd-agent-review-state">
                      No agent reviews yet.
                    </p>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>

        <section className="tn-prop-section-card tn-prop-reviews">
          <div className="tn-prop-reviews-heading">
            <div>
              <h2>Buyer Reviews</h2>
              <p>
                {reviews.length
                  ? `${averageRating.toFixed(1)} out of 5 · ${reviews.length} review${reviews.length === 1 ? "" : "s"}`
                  : "Feedback from buyers who reviewed this property."}
              </p>
            </div>
          </div>

          {reviewsError && (
            <div className="tn-form-alert tn-form-alert--error" role="alert">
              {reviewsError}
            </div>
          )}
          {reviewsLoading ? (
            <p>Loading reviews…</p>
          ) : reviews.length ? (
            <div className="tn-prop-review-list">
              {reviews.map((review) => (
                <article className="tn-prop-review" key={review._id}>
                  <div className="tn-prop-review-meta">
                    <strong>{review.user?.name || "Estateo buyer"}</strong>
                    <span>{formatReviewDate(review.createdAt)}</span>
                  </div>
                  <div
                    className="tn-prop-review-rating"
                    aria-label={`${review.rating} out of 5 stars`}
                  >
                    {"★".repeat(Number(review.rating) || 0)}
                    <span>{Number(review.rating).toFixed(1)} / 5</span>
                  </div>
                  <p>{review.comment}</p>
                </article>
              ))}
            </div>
          ) : (
            !reviewsError && <p>No published reviews yet.</p>
          )}
        </section>
      </div>

      <Modal
        isOpen={inquiryOpen}
        onClose={onCloseInquiry}
        title={`Inquire About ${title}`}
        subtitle={
          agent?.name
            ? `${agent?.assigned ? "Assigned agent" : "Property contact"}: ${agent.name}`
            : "Contact the property team"
        }
        size="md"
      >
        {inquiryForm}
      </Modal>
    </section>
  );
}
