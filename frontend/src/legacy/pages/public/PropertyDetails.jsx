import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import PropertyDetailsView from "../../components/property/PropertyDetails";
import Input from "../../components/common/Input";
import Button from "../../components/common/Button";
import { PropertyDetailSkeleton } from "../../components/common/Skeleton";
import inquiryService from "../../services/inquiryService";
import propertyService from "../../services/propertyService";
import reviewService from "../../services/reviewService";
import agentService from "../../services/agentService";
import useBuyerFavorites from "../../hooks/useBuyerFavorites";
import { useAuth } from "../../hooks/useAuth";

const PURPOSE_LABEL = { sale: "For Sale", rent: "For Rent" };
const UNIT_LABEL = {
  sqft: "Sq. Ft.",
  sqm: "Sq. M.",
  marla: "Marla",
  kanal: "Kanal",
};
const EMPTY_INQUIRY = {
  name: "",
  phone: "",
  email: "",
  message: "",
  inquiryType: "private_tour",
};

// Backend (MongoDB) property -> UI card/details shape
const mapProperty = (p = {}) => {
  const loc = p.location || {};
  const listing = String(p.listingType || "").toLowerCase();
  const assignedAgent = p.assignedAgent?.status === "active"
    ? p.assignedAgent
    : null;
  return {
    _id: p._id,
    title: p.title,
    location: [loc.area, loc.sectorBlock, loc.city].filter(Boolean).join(", "),
    address: loc.address || "",
    googleMapsUrl: loc.googleMapsUrl || "",
    price: p.price,
    currency: "PKR",
    propertyType: p.propertyType,
    condition: p.condition,
    purpose: PURPOSE_LABEL[listing] || p.listingType || "",
    status: p.status === "approved" ? "Available" : p.status,
    bedrooms: p.bedrooms,
    bathrooms: p.bathrooms,
    propertyFeatures: p.propertyFeatures || {},
    rentalDetails: p.rentalDetails || {},
    rentalPreferences: p.rentalPreferences || {},
    contactDetails: p.contactDetails || {},
    videoUrl: p.videoUrl || "",
    area: p.area?.value,
    areaUnit: UNIT_LABEL[p.area?.unit] || p.area?.unit || "",
    featured: Boolean(p.featured),
    description: p.description,
    features: Array.isArray(p.amenities) ? p.amenities : [],
    images: (p.images || [])
      .map((i) => (typeof i === "string" ? i : i?.url))
      .filter(Boolean),
    agent: assignedAgent
      ? {
          name: assignedAgent.name,
          id: assignedAgent._id,
          email: assignedAgent.email,
          phone: assignedAgent.phone,
          whatsapp: assignedAgent.whatsapp || assignedAgent.phone,
          profileImage: assignedAgent.profileImage,
          isVerified: Boolean(assignedAgent.isVerified),
          rating: assignedAgent.rating,
          role:
            assignedAgent.agentType === "rent" || listing === "rent"
              ? "Rental Agent"
              : "Sale Agent",
          assigned: true,
        }
      : {
          name: p.contactDetails?.name || p.seller?.name || "Property Seller",
          email: p.seller?.email || "",
          phone: p.contactDetails?.phone || p.seller?.phone || "",
          whatsapp: p.contactDetails?.phone || p.seller?.phone || "",
          isVerified: false,
          role: "Property Seller",
          assigned: false,
        },
  };
};

export default function PropertyDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const {
    favoriteIds,
    toggleFavorite,
    error: favoriteError,
  } = useBuyerFavorites();

  const [property, setProperty] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reviews, setReviews] = useState([]);
  const [averageRating, setAverageRating] = useState(0);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewsError, setReviewsError] = useState("");
  const [agentReviews, setAgentReviews] = useState([]);
  const [agentRating, setAgentRating] = useState(null);
  const [agentReviewCount, setAgentReviewCount] = useState(0);
  const [agentReviewsLoading, setAgentReviewsLoading] = useState(false);
  const [agentReviewsError, setAgentReviewsError] = useState("");

  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [inquirySubmitting, setInquirySubmitting] = useState(false);
  const [inquiryError, setInquiryError] = useState("");
  const [contactInput, setContactInput] = useState(() => ({
    ...EMPTY_INQUIRY,
    name: user?.role === "buyer" ? user.name || "" : "",
    phone: user?.role === "buyer" ? user.phone || "" : "",
    email: user?.role === "buyer" ? user.email || "" : "",
  }));

  useEffect(() => {
    if (user?.role !== "buyer") return;
    setContactInput((previous) => ({
      ...previous,
      name: previous.name || user.name || "",
      phone: previous.phone || user.phone || "",
      email: previous.email || user.email || "",
    }));
  }, [user]);

  useEffect(() => {
    let cancelled = false;

    const loadProperty = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await propertyService.getById(id);
        if (!response?.success || !response.property) {
          throw new Error(response?.message || "Property not found.");
        }

        if (!cancelled) setProperty(mapProperty(response.property));
      } catch (err) {
        console.error("LOAD PROPERTY ERROR:", err);
        if (!cancelled) setError(err.message || "Unable to load property.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadProperty();
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    const agentId = property?.agent?.assigned ? property.agent.id : "";
    if (!agentId) {
      setAgentReviews([]);
      setAgentRating(null);
      setAgentReviewCount(0);
      setAgentReviewsError("");
      return undefined;
    }

    let cancelled = false;
    const loadAgentReviews = async () => {
      setAgentReviewsLoading(true);
      setAgentReviewsError("");
      try {
        const response = await agentService.getReviews(agentId);
        if (!response?.success) {
          throw new Error(response?.message || "Unable to load agent reviews.");
        }
        if (!cancelled) {
          setAgentReviews(Array.isArray(response.reviews) ? response.reviews : []);
          setAgentRating(response.rating ?? null);
          setAgentReviewCount(Number(response.reviewCount) || 0);
        }
      } catch (loadError) {
        if (!cancelled) {
          setAgentReviewsError(
            loadError?.data?.message ||
              loadError?.message ||
              "Unable to load agent reviews."
          );
        }
      } finally {
        if (!cancelled) setAgentReviewsLoading(false);
      }
    };

    loadAgentReviews();
    return () => {
      cancelled = true;
    };
  }, [property?.agent?.id, property?.agent?.assigned]);

  useEffect(() => {
    let cancelled = false;

    const loadReviews = async () => {
      setReviewsLoading(true);
      setReviewsError("");
      try {
        const response = await reviewService.getByProperty(id);
        if (!response?.success) {
          throw new Error(response?.message || "Unable to load property reviews.");
        }
        if (!cancelled) {
          setReviews(Array.isArray(response.reviews) ? response.reviews : []);
          setAverageRating(Number(response.averageRating) || 0);
        }
      } catch (loadError) {
        if (!cancelled) {
          setReviewsError(
            loadError?.data?.message ||
              loadError?.message ||
              "Unable to load property reviews."
          );
        }
      } finally {
        if (!cancelled) setReviewsLoading(false);
      }
    };

    loadReviews();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleInquirySubmit = async (e) => {
    e.preventDefault();
    setInquirySubmitting(true);
    setInquiryError("");

    try {
      const response = await inquiryService.create({
        ...contactInput,
        propertyId: property._id,
        email: contactInput.email.trim() || undefined,
        inquiryType: "private_tour",
      });

      if (!response?.success) {
        throw new Error(response?.message || "Unable to send your inquiry.");
      }

      setSubmitted(true);
      setContactInput({
        ...EMPTY_INQUIRY,
        name: user?.role === "buyer" ? user.name || "" : "",
        phone: user?.role === "buyer" ? user.phone || "" : "",
        email: user?.role === "buyer" ? user.email || "" : "",
      });
    } catch (submitError) {
      setInquiryError(
        submitError?.data?.message ||
          submitError?.message ||
          "Unable to send your inquiry. Please try again."
      );
    } finally {
      setInquirySubmitting(false);
    }
  };

  const handleContactChange = (event) => {
    const { name, value } = event.target;
    setContactInput((previous) => ({ ...previous, [name]: value }));
    setSubmitted(false);
    setInquiryError("");
  };

  const openInquiry = () => {
    setSubmitted(false);
    setInquiryError("");
    setInquiryOpen(true);
  };

  const inquiryForm = submitted ? (
    <div className="tn-modal-success">
      <h4>Inquiry Received</h4>
      <p>
        Thank you. Your inquiry has been sent to the property contact.
      </p>
      <Button variant="primary" onClick={() => setInquiryOpen(false)}>
        Close
      </Button>
    </div>
  ) : (
    <form className="tn-form" onSubmit={handleInquirySubmit}>
      {inquiryError && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {inquiryError}
        </div>
      )}
      {user?.role !== "buyer" && (
        <p className="tn-help-text">
          You can send an inquiry without signing in. Sign in as a buyer to
          also see it in My Inquiries.
        </p>
      )}
      <Input
        label="Your Name"
        name="name"
        required
        minLength={2}
        maxLength={100}
        placeholder="Full name"
        value={contactInput.name}
        disabled={inquirySubmitting}
        onChange={handleContactChange}
      />
      <Input
        label="Phone / WhatsApp"
        name="phone"
        required
        minLength={7}
        maxLength={20}
        placeholder="+92 304 8641786"
        value={contactInput.phone}
        disabled={inquirySubmitting}
        onChange={handleContactChange}
      />
      <div className="tn-field">
        <label htmlFor="tn-inq-msg" className="tn-label">
          Message
        </label>
        <textarea
          id="tn-inq-msg"
          name="message"
          rows={4}
          className="tn-textarea"
          required
          minLength={5}
          maxLength={2000}
          disabled={inquirySubmitting}
          placeholder="Request a private viewing, payment plan, or more details..."
          value={contactInput.message}
          onChange={handleContactChange}
        />
      </div>
      <Button
        type="submit"
        variant="primary"
        fullWidth
        loading={inquirySubmitting}
      >
        Send Inquiry
      </Button>
    </form>
  );

  return (
    <div className="tn-public-page tn-property-details-page">
      <div className="tn-container tn-breadcrumb-bar">
        <Link to="/properties" className="tn-back-link">
          Back to Properties
        </Link>
      </div>

      {loading && <PropertyDetailSkeleton />}

      {!loading && error && (
        <div className="tn-container">
          <div className="tn-form-alert tn-form-alert--error" role="alert">
            {error}
          </div>
        </div>
      )}

      {!loading && property && (
        <>
          <PropertyDetailsView
            property={property}
            isFavorite={favoriteIds.includes(String(property._id))}
            favoriteError={favoriteError}
            reviews={reviews}
            averageRating={averageRating}
            reviewsLoading={reviewsLoading}
            reviewsError={reviewsError}
            agentReviews={agentReviews}
            agentRating={agentRating}
            agentReviewCount={agentReviewCount}
            agentReviewsLoading={agentReviewsLoading}
            agentReviewsError={agentReviewsError}
            onToggleFavorite={toggleFavorite}
            inquiryOpen={inquiryOpen}
            onOpenInquiry={openInquiry}
            onCloseInquiry={() => setInquiryOpen(false)}
            inquiryForm={inquiryForm}
          />
        </>
      )}
    </div>
  );
}