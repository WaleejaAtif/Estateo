import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import StatsCard from "../../components/dashboard/StatsCard";
import DataTable from "../../components/dashboard/DataTable";
import StatusBadge from "../../components/dashboard/StatusBadge";
import Button from "../../components/common/Button";
import Modal from "../../components/common/Modal";
import PropertyGrid from "../../components/property/PropertyGrid";
import { GridSkeleton } from "../../components/common/Skeleton";
import dashboardService from "../../services/dashboardService";
import inquiryService from "../../services/inquiryService";
import buyerService from "../../services/buyerService";
import { useAuth } from "../../hooks/useAuth";
import useBuyerFavorites from "../../hooks/useBuyerFavorites";

const TYPE_LABELS = {
  private_tour: "Private Viewing",
  pricing: "Price & Plan Inquiry",
  lease_buy: "Lease / Buy Inquiry",
  general: "General Inquiry",
};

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

const mapInquiry = (inquiry) => ({
  _id: inquiry._id,
  propertyId: inquiry.property?._id,
  propertyTitle: inquiry.property?.title || "Property unavailable",
  location:
    [inquiry.property?.location?.area, inquiry.property?.location?.city]
      .filter(Boolean)
      .join(", ") || "Location unavailable",
  type: TYPE_LABELS[inquiry.inquiryType] || "General Inquiry",
  date: formatDate(inquiry.createdAt),
  status: inquiry.status || "Pending",
  agent:
    inquiry.property?.assignedAgent?.status === "active"
      ? inquiry.property.assignedAgent
      : null,
});

const mapMatch = (property) => ({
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
  areaUnit: property.area?.unit,
});

export default function BuyerDashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    favoriteIds,
    toggleFavorite,
    error: favoriteError,
  } = useBuyerFavorites();
  const [stats, setStats] = useState(null);
  const [recentInquiries, setRecentInquiries] = useState([]);
  const [matches, setMatches] = useState(null);
  const [buyerAgents, setBuyerAgents] = useState(null);
  const [agentsLoading, setAgentsLoading] = useState(true);
  const [agentsError, setAgentsError] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [agentActionError, setAgentActionError] = useState("");
  const [agentActionSuccess, setAgentActionSuccess] = useState("");
  const [chatTarget, setChatTarget] = useState(null);
  const [chatMessage, setChatMessage] = useState("");
  const [chatSubmitting, setChatSubmitting] = useState(false);
  const [changeTarget, setChangeTarget] = useState(null);
  const [changeReason, setChangeReason] = useState("");
  const [changeSubmitting, setChangeSubmitting] = useState(false);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [agentRating, setAgentRating] = useState("5");
  const [agentReview, setAgentReview] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [
        statsResponse,
        inquiriesResponse,
        matchesResponse,
      ] = await Promise.all([
        dashboardService.getBuyerStats(),
        inquiryService.getMyInquiries({ page: 1, limit: 3 }),
        buyerService.getMatches(),
      ]);

      if (
        !statsResponse?.success ||
        !inquiriesResponse?.success ||
        !matchesResponse?.success
      ) {
        throw new Error(
          statsResponse?.message ||
            inquiriesResponse?.message ||
            matchesResponse?.message ||
            "Unable to load your buyer dashboard."
        );
      }

      setStats(statsResponse.stats);
      setRecentInquiries(
        Array.isArray(inquiriesResponse.inquiries)
          ? inquiriesResponse.inquiries.map(mapInquiry)
          : []
      );
      setMatches(matchesResponse);
    } catch (loadError) {
      setError(
        loadError?.data?.message ||
          loadError?.message ||
          "Unable to load your buyer dashboard."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const loadBuyerAgents = useCallback(async () => {
    setAgentsLoading(true);
    setAgentsError("");
    try {
      const response = await buyerService.getAgents();
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load assigned agents.");
      }
      setBuyerAgents(response);
    } catch (loadError) {
      setAgentsError(
        loadError?.data?.message ||
          loadError?.message ||
          "Unable to load assigned agents."
      );
    } finally {
      setAgentsLoading(false);
    }
  }, []);

  const favoriteKey = favoriteIds.join(",");
  useEffect(() => {
    loadBuyerAgents();
  }, [favoriteKey, loadBuyerAgents]);

  const handleChatSubmit = async (event) => {
    event.preventDefault();
    if (!chatTarget || chatSubmitting) return;
    setChatSubmitting(true);
    setAgentActionError("");
    setAgentActionSuccess("");

    try {
      const response = await inquiryService.create({
        propertyId: chatTarget._id,
        name: user?.name || "",
        phone: user?.phone || "",
        email: user?.email || undefined,
        message: chatMessage.trim(),
        inquiryType: "general",
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to send your message.");
      }
      setChatTarget(null);
      setChatMessage("");
      setAgentActionSuccess("Your message has been sent to the property team.");
      await loadBuyerAgents();
    } catch (submitError) {
      setAgentActionError(
        submitError?.data?.message ||
          submitError?.message ||
          "Unable to send your message."
      );
    } finally {
      setChatSubmitting(false);
    }
  };

  const handleChangeRequest = async (event) => {
    event.preventDefault();
    if (!changeTarget || changeSubmitting) return;
    setChangeSubmitting(true);
    setAgentActionError("");
    setAgentActionSuccess("");

    try {
      const response = await buyerService.requestAgentChange(
        changeTarget._id,
        { reason: changeReason.trim() }
      );
      if (!response?.success) {
        throw new Error(
          response?.message || "Unable to request an agent change."
        );
      }
      setChangeTarget(null);
      setChangeReason("");
      setAgentActionSuccess(response.message || "Agent change requested.");
      await loadBuyerAgents();
    } catch (requestError) {
      setAgentActionError(
        requestError?.data?.message ||
          requestError?.message ||
          "Unable to request an agent change."
      );
    } finally {
      setChangeSubmitting(false);
    }
  };

  const handleAgentReview = async (event) => {
    event.preventDefault();
    if (!reviewTarget || reviewSubmitting) return;
    setReviewSubmitting(true);
    setAgentActionError("");
    setAgentActionSuccess("");

    try {
      const response = await buyerService.createAgentReview(reviewTarget._id, {
        rating: Number(agentRating),
        comment: agentReview.trim(),
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to submit your review.");
      }
      setReviewTarget(null);
      setAgentRating("5");
      setAgentReview("");
      setAgentActionSuccess(response.message || "Your agent review was submitted.");
      await loadBuyerAgents();
    } catch (reviewError) {
      setAgentActionError(
        reviewError?.data?.message ||
          reviewError?.message ||
          "Unable to submit your review."
      );
    } finally {
      setReviewSubmitting(false);
    }
  };

  const renderAgentSection = (type, title) => {
    const agents = buyerAgents?.agents?.[type] || [];
    const unassignedProperties = buyerAgents?.unassigned?.[type] || [];

    return (
      <section className="tn-buyer-agent-section" key={type}>
        <div className="tn-buyer-agent-section-heading">
          <div>
            <span className="tn-buyer-agent-kicker">YOUR PROPERTY TEAM</span>
            <h3>{title}</h3>
          </div>
          <span className="tn-buyer-agent-count">
            {agents.reduce((count, agent) => count + agent.properties.length, 0)}{" "}
            assigned
          </span>
        </div>

        {agents.length === 0 && unassignedProperties.length === 0 ? (
          <p className="tn-buyer-agent-empty">
            Agent details will appear here after you contact a {title.toLowerCase()}.
          </p>
        ) : (
          <div className="tn-buyer-agent-grid">
            {agents.map((agent) => {
              const initials = (agent.name || "Agent")
                .split(/\s+/)
                .filter(Boolean)
                .map((part) => part[0])
                .join("")
                .slice(0, 2)
                .toUpperCase();
              const whatsappNumber = String(agent.whatsapp || agent.phone || "")
                .replace(/\D/g, "");

              return (
                <article className="tn-buyer-agent-card" key={agent._id}>
                  <div className="tn-buyer-agent-profile">
                    {agent.profileImage ? (
                      <img src={agent.profileImage} alt={`${agent.name} profile`} />
                    ) : (
                      <span className="tn-buyer-agent-avatar-fallback">
                        {initials}
                      </span>
                    )}
                    <div className="tn-buyer-agent-name">
                      <div>
                        <h4>{agent.name}</h4>
                        {agent.isVerified && (
                          <span className="tn-buyer-verified-badge">
                            Verified
                          </span>
                        )}
                      </div>
                      <p>
                        {type === "rent" ? "Rental Agent" : "Sale Agent"}
                        <span
                          className={`tn-buyer-assignment-dot ${
                            agent.status === "active" ? "is-active" : ""
                          }`}
                        />
                        {agent.status === "active" ? "Active" : "Inactive"}
                      </p>
                    </div>
                  </div>

                  <div className="tn-buyer-agent-rating">
                    <span aria-label={`${agent.rating ?? "Not rated"} out of 5`}>
                      {"★".repeat(Math.round(Number(agent.rating) || 0))}
                      {"☆".repeat(5 - Math.round(Number(agent.rating) || 0))}
                    </span>
                    <strong>
                      {agent.rating == null
                        ? "Not rated"
                        : Number(agent.rating).toFixed(1)}
                    </strong>
                    <small>
                      {agent.reviewCount} review{agent.reviewCount === 1 ? "" : "s"}
                    </small>
                  </div>

                  <div className="tn-buyer-agent-contact-list">
                    {agent.phone && (
                      <a href={`tel:${agent.phone}`}>{agent.phone}</a>
                    )}
                    {agent.email && (
                      <a href={`mailto:${agent.email}`}>{agent.email}</a>
                    )}
                    {whatsappNumber && (
                      <a
                        href={`https://wa.me/${whatsappNumber}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        WhatsApp
                      </a>
                    )}
                  </div>

                  <div className="tn-buyer-agent-actions">
                    {agent.status === "active" && agent.phone && (
                      <a className="tn-buyer-agent-action is-primary" href={`tel:${agent.phone}`}>
                        Call
                      </a>
                    )}
                    {agent.status === "active" && whatsappNumber && (
                      <a
                        className="tn-buyer-agent-action"
                        href={`https://wa.me/${whatsappNumber}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        WhatsApp
                      </a>
                    )}
                    {agent.status === "active" && agent.properties[0] && (
                      <button
                        className="tn-buyer-agent-action"
                        type="button"
                        onClick={() => {
                          setAgentActionError("");
                          setChatTarget(agent.properties[0]);
                        }}
                      >
                        Chat
                      </button>
                    )}
                    {agent.status === "active" && (
                      <button
                        className="tn-buyer-agent-action"
                        type="button"
                        disabled={agent.hasReviewed || !agent.canReview}
                        onClick={() => {
                          setAgentActionError("");
                          setReviewTarget(agent);
                        }}
                      >
                        {agent.hasReviewed
                          ? "Reviewed"
                          : agent.canReview
                            ? "Rate agent"
                            : "Review after contacting"}
                      </button>
                    )}
                  </div>

                  <div className="tn-buyer-agent-properties">
                    <h5>Assigned properties</h5>
                    {agent.properties.map((property) => (
                      <div className="tn-buyer-agent-property" key={property._id}>
                        <Link to={`/properties/${property._id}`}>
                          {property.title}
                        </Link>
                        {property.isFavorite && (
                          <span className="tn-buyer-saved-property">
                            Saved
                          </span>
                        )}
                        <StatusBadge
                          status={
                            property.assignmentStatus === "assigned"
                              ? "Assigned"
                              : "Agent inactive"
                          }
                        />
                        {property.changeRequest?.status === "pending" ? (
                          <StatusBadge status="Change pending" />
                        ) : (
                          <>
                            {property.changeRequest?.status && (
                              <StatusBadge
                                status={`Change ${property.changeRequest.status}`}
                              />
                            )}
                            {property.status === "approved" &&
                              property.canRequestAgentChange && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAgentActionError("");
                                  setChangeTarget(property);
                                }}
                              >
                                Request change
                              </button>
                            )}
                            {property.status === "approved" &&
                              !property.canRequestAgentChange && (
                                <span className="tn-buyer-agent-contact-first">
                                  Contact agent before requesting a change
                                </span>
                              )}
                          </>
                        )}
                      </div>
                    ))}
                  </div>

                  {agent.reviews?.length > 0 && (
                    <div className="tn-buyer-agent-reviews">
                      <h5>Recent reviews</h5>
                      {agent.reviews.map((review) => (
                        <blockquote key={review._id}>
                          <span aria-label={`${review.rating} out of 5 stars`}>
                            {"★".repeat(Number(review.rating) || 0)}
                          </span>
                          <p>{review.comment}</p>
                          <cite>{review.user?.name || "Estateo buyer"}</cite>
                        </blockquote>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {unassignedProperties.length > 0 && (
          <div className="tn-buyer-unassigned-properties">
            <h4>Awaiting an assigned agent</h4>
            {unassignedProperties.map((property) => (
              <Link key={property._id} to={`/properties/${property._id}`}>
                {property.title}
              </Link>
            ))}
          </div>
        )}
      </section>
    );
  };

  const columns = [
    {
      key: "propertyTitle",
      label: "Property",
      render: (row) => (
        <div>
          <div className="tn-buyer-cell-title">{row.propertyTitle}</div>
          <div className="tn-buyer-cell-sub">{row.location}</div>
        </div>
      ),
    },
    { key: "type", label: "Request Type" },
    {
      key: "agent",
      label: "Assigned Agent",
      render: (row) =>
        row.agent ? (
          <div>
            <div className="tn-buyer-cell-title">{row.agent.name}</div>
            <div className="tn-buyer-cell-sub">
              {row.agent.agentType === "rent" ? "Rental Agent" : "Sale Agent"}
            </div>
            {row.agent.phone && (
              <a href={`tel:${row.agent.phone}`} className="tn-buyer-panel-link">
                Call {row.agent.phone}
              </a>
            )}
            {row.agent.whatsapp && (
              <a
                href={`https://wa.me/${row.agent.whatsapp.replace(/\D/g, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="tn-buyer-panel-link"
              >
                WhatsApp
              </a>
            )}
          </div>
        ) : (
          "Not assigned"
        ),
    },
    { key: "date", label: "Submitted" },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
  ];

  const buyerStats = stats || {};

  return (
    <div className="tn-buyer-page">
      <DashboardHeader
        breadcrumb="Buyer Portal"
        title={`Welcome, ${user?.name || "Buyer"}`}
        subtitle="Track your saved properties, inquiries, reviews, and account details."
        actions={
          <>
            <Link to="/properties">
              <Button variant="outline" size="md">
                Browse Properties
              </Button>
            </Link>
            <Link to="/buyer/inquiries">
              <Button variant="primary" size="md">
                My Inquiries
              </Button>
            </Link>
          </>
        }
      />

      {error && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {error}
          <Button variant="outline" size="sm" onClick={loadDashboard}>
            Try again
          </Button>
        </div>
      )}

      <div className="tn-stats-grid">
        <StatsCard loading={loading}
          title="Saved Properties"
          value={loading ? "—" : buyerStats.favorites ?? 0}
          icon="♥"
          subtitle="Your saved approved listings"
        />
        <StatsCard loading={loading}
          title="Active Inquiries"
          value={loading ? "—" : buyerStats.inquiries?.total ?? 0}
          icon="✉"
          subtitle={`${loading ? "—" : buyerStats.inquiries?.new ?? 0} awaiting a response`}
        />
        <StatsCard loading={loading}
          title="Submitted Reviews"
          value={loading ? "—" : buyerStats.reviews ?? 0}
          icon="✦"
          subtitle="Reviews sent for moderation"
        />
      </div>

      <div className="tn-buyer-panel tn-buyer-agents-panel">
        <div className="tn-buyer-panel-header">
          <div>
            <h2>My Agents</h2>
            <p className="tn-buyer-cell-sub">
              Your property contacts, assignment status, and agent feedback.
            </p>
          </div>
        </div>
        {agentActionError && (
          <div className="tn-form-alert tn-form-alert--error" role="alert">
            {agentActionError}
          </div>
        )}
        {agentActionSuccess && (
          <div className="tn-form-alert tn-form-alert--success" role="status">
            {agentActionSuccess}
          </div>
        )}
        {agentsError && (
          <div className="tn-form-alert tn-form-alert--error" role="alert">
            {agentsError}
            <Button variant="outline" size="sm" onClick={loadBuyerAgents}>
              Try again
            </Button>
          </div>
        )}
        {buyerAgents && (
          <div className="tn-buyer-agent-sections">
            {renderAgentSection("sale", "Sale Agent")}
            {renderAgentSection("rent", "Rental Agent")}
          </div>
        )}
        {agentsLoading && !buyerAgents && (
          <GridSkeleton className="tn-buyer-agent-grid" count={2} />
        )}
      </div>

      <div className="tn-buyer-panel">
        <div className="tn-buyer-panel-header">
          <div>
            <h2>Property Matches</h2>
            <p className="tn-buyer-cell-sub">
              {matches?.hasPreferences
                ? "Approved listings matched to your saved criteria."
                : "Set your buying or rental criteria to discover relevant listings."}
            </p>
          </div>
          <Link to="/buyer/preferences" className="tn-buyer-panel-link">
            {matches?.hasPreferences ? "Edit Preferences →" : "Set Preferences →"}
          </Link>
        </div>

        {matches?.hasPreferences ? (
          <>
            {["buy", "both"].includes(matches.intent) && (
              <section className="tn-buyer-match-section">
                <h3>Sale properties</h3>
                <PropertyGrid
                  properties={(matches.buying || []).map(mapMatch)}
                  loading={loading}
                  favoriteIds={favoriteIds}
                  onToggleFavorite={toggleFavorite}
                  emptyTitle="No sale matches yet"
                  emptyDescription="Try broadening your budget, size, or location criteria."
                  emptyActionLabel="Browse sale properties"
                  onEmptyAction={() => navigate("/properties?purpose=sale")}
                />
              </section>
            )}
            {["rent", "both"].includes(matches.intent) && (
              <section className="tn-buyer-match-section">
                <h3>Rental properties</h3>
                <PropertyGrid
                  properties={(matches.renting || []).map(mapMatch)}
                  loading={loading}
                  favoriteIds={favoriteIds}
                  onToggleFavorite={toggleFavorite}
                  emptyTitle="No rental matches yet"
                  emptyDescription="Try broadening your rent range or location criteria."
                  emptyActionLabel="Browse rental properties"
                  onEmptyAction={() => navigate("/properties?purpose=rent")}
                />
              </section>
            )}
          </>
        ) : (
          <Link to="/buyer/preferences">
            <Button variant="primary" size="md">
              Choose my preferences
            </Button>
          </Link>
        )}
        {favoriteError && (
          <div className="tn-form-alert tn-form-alert--error" role="alert">
            {favoriteError}
          </div>
        )}
      </div>

      <div className="tn-buyer-panel">
        <div className="tn-buyer-panel-header">
          <h2>Recent Inquiries &amp; Viewings</h2>
          <Link to="/buyer/inquiries" className="tn-buyer-panel-link">
            View All Inquiries →
          </Link>
        </div>

        <DataTable
          columns={columns}
          data={recentInquiries}
          loading={loading}
          emptyTitle="No Recent Inquiries"
          emptyDescription="Inquiries you send while signed in as this buyer will appear here."
          emptyActionLabel="Explore Properties"
          onEmptyAction={() => navigate("/properties")}
        />
      </div>

      <Modal
        isOpen={Boolean(chatTarget)}
        onClose={() => {
          if (!chatSubmitting) setChatTarget(null);
        }}
        title="Message the Property Agent"
        subtitle={chatTarget?.title || "Your message will be sent as an inquiry."}
        closeOnBackdrop={!chatSubmitting}
      >
        <form className="tn-form" onSubmit={handleChatSubmit}>
          <div className="tn-field">
            <label className="tn-label" htmlFor="buyer-agent-chat-message">
              Message
            </label>
            <textarea
              id="buyer-agent-chat-message"
              className="tn-textarea"
              rows={4}
              minLength={5}
              maxLength={2000}
              required
              value={chatMessage}
              onChange={(event) => setChatMessage(event.target.value)}
              placeholder="Ask the agent about this property..."
            />
          </div>
          {agentActionError && (
            <div className="tn-form-alert tn-form-alert--error" role="alert">
              {agentActionError}
            </div>
          )}
          <Button type="submit" loading={chatSubmitting}>
            Send Message
          </Button>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(changeTarget)}
        onClose={() => {
          if (!changeSubmitting) setChangeTarget(null);
        }}
        title="Request an Agent Change"
        subtitle={changeTarget?.title || "An administrator will review your request."}
        closeOnBackdrop={!changeSubmitting}
      >
        <form className="tn-form" onSubmit={handleChangeRequest}>
          <div className="tn-field">
            <label className="tn-label" htmlFor="buyer-agent-change-reason">
              Reason (optional)
            </label>
            <textarea
              id="buyer-agent-change-reason"
              className="tn-textarea"
              rows={4}
              maxLength={500}
              value={changeReason}
              onChange={(event) => setChangeReason(event.target.value)}
              placeholder="Tell us why you are requesting a different agent."
            />
          </div>
          {agentActionError && (
            <div className="tn-form-alert tn-form-alert--error" role="alert">
              {agentActionError}
            </div>
          )}
          <Button type="submit" loading={changeSubmitting}>
            Submit Request
          </Button>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(reviewTarget)}
        onClose={() => {
          if (!reviewSubmitting) setReviewTarget(null);
        }}
        title={`Review ${reviewTarget?.name || "Agent"}`}
        subtitle="Your feedback is linked to your property inquiry."
        closeOnBackdrop={!reviewSubmitting}
      >
        <form className="tn-form" onSubmit={handleAgentReview}>
          <label className="tn-label" htmlFor="buyer-agent-rating">
            Rating
          </label>
          <select
            id="buyer-agent-rating"
            className="tn-select"
            value={agentRating}
            onChange={(event) => setAgentRating(event.target.value)}
            required
          >
            {[5, 4, 3, 2, 1].map((rating) => (
              <option key={rating} value={rating}>
                {rating} star{rating === 1 ? "" : "s"}
              </option>
            ))}
          </select>
          <div className="tn-field">
            <label className="tn-label" htmlFor="buyer-agent-review">
              Your Review
            </label>
            <textarea
              id="buyer-agent-review"
              className="tn-textarea"
              rows={4}
              minLength={3}
              maxLength={1000}
              required
              value={agentReview}
              onChange={(event) => setAgentReview(event.target.value)}
              placeholder="Share your experience working with this agent."
            />
          </div>
          {agentActionError && (
            <div className="tn-form-alert tn-form-alert--error" role="alert">
              {agentActionError}
            </div>
          )}
          <Button type="submit" loading={reviewSubmitting}>
            Submit Review
          </Button>
        </form>
      </Modal>
    </div>
  );
}
