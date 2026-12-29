import { useCallback, useEffect, useState } from "react";
import Button from "../../components/common/Button";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import StatusBadge from "../../components/dashboard/StatusBadge";
import { GridSkeleton, ListSkeleton } from "../../components/common/Skeleton";
import agentService from "../../services/agentService";
import { formatListingType } from "../../utils/formatListingType";

const getInitials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "AG";

const getWhatsAppUrl = (agent) => {
  const phone = String(agent.whatsapp || agent.phone || "").replace(/\D/g, "");
  return phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(
        `Hello ${agent.name || "there"}, I would like to discuss my property listing.`
      )}`
    : "";
};

const formatAgentType = (type) =>
  type === "rent" ? "Rental Agent" : "Sale Agent";

export default function MyAgents() {
  const [agents, setAgents] = useState([]);
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [requestForms, setRequestForms] = useState({});
  const [savingPropertyId, setSavingPropertyId] = useState("");

  const loadAssignments = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await agentService.getMyAssignments();
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load your agents.");
      }
      setAgents(Array.isArray(response.agents) ? response.agents : []);
      setProperties(Array.isArray(response.properties) ? response.properties : []);
    } catch (loadError) {
      setError(
        loadError?.data?.message ||
          loadError?.message ||
          "Unable to load your agents."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAssignments();
  }, [loadAssignments]);

  const openRequestForm = (property) => {
    setSuccess("");
    setError("");
    setRequestForms((current) => ({
      ...current,
      [property._id]: {
        open: true,
        reason: "",
        error: "",
      },
    }));
  };

  const updateRequestForm = (propertyId, key, value) => {
    setRequestForms((current) => ({
      ...current,
      [propertyId]: { ...current[propertyId], [key]: value, error: "" },
    }));
  };

  const submitChangeRequest = async (event, property) => {
    event.preventDefault();
    const form = requestForms[property._id];
    if (!form || savingPropertyId) return;

    setSavingPropertyId(property._id);
    setError("");
    setSuccess("");
    try {
      const response = await agentService.requestChange(property._id, {
        reason: form.reason.trim(),
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to submit your request.");
      }
      setRequestForms((current) => {
        const next = { ...current };
        delete next[property._id];
        return next;
      });
      setSuccess(response.message || "Agent change request submitted.");
      await loadAssignments();
    } catch (submitError) {
      setRequestForms((current) => ({
        ...current,
        [property._id]: {
          ...current[property._id],
          error:
            submitError?.data?.message ||
            submitError?.message ||
            "Unable to submit your request.",
        },
      }));
    } finally {
      setSavingPropertyId("");
    }
  };

  return (
    <div className="tn-seller-page tn-seller-agents-page">
      <DashboardHeader
        breadcrumb="Seller & Agent Portal"
        title="My Agents"
        subtitle="View the sale or rental agent assigned to each of your properties and contact them directly."
        actions={
          <Button variant="outline" size="sm" onClick={loadAssignments}>
            Refresh
          </Button>
        }
      />

      {error && (
        <div className="tn-form-alert tn-form-alert--error" role="alert">
          {error}
        </div>
      )}
      {success && (
        <div className="tn-form-alert tn-form-alert--success" role="status">
          {success}
        </div>
      )}

      <section aria-labelledby="seller-agents-title">
        <div className="tn-seller-section-heading">
          <div>
            <span className="tn-seller-section-kicker">YOUR TEAM</span>
            <h2 id="seller-agents-title">Assigned agents</h2>
          </div>
        </div>

        {loading ? (
          <GridSkeleton className="tn-seller-agent-grid" count={3} />
        ) : agents.length ? (
          <div className="tn-seller-agent-grid">
            {agents.map((agent) => {
              const whatsappUrl = getWhatsAppUrl(agent);
              return (
                <article className="tn-seller-agent-card" key={agent._id}>
                  <div className="tn-seller-agent-card-top">
                    {agent.profileImage ? (
                      <img
                        className="tn-seller-agent-avatar"
                        src={agent.profileImage}
                        alt={`${agent.name} profile`}
                      />
                    ) : (
                      <span className="tn-seller-agent-avatar tn-seller-agent-avatar--fallback">
                        {getInitials(agent.name)}
                      </span>
                    )}
                    <div className="tn-seller-agent-heading">
                      <h3>{agent.name}</h3>
                      <span>{formatAgentType(agent.agentType)}</span>
                    </div>
                    <StatusBadge
                      status={agent.status === "active" ? "Active" : "Inactive"}
                    />
                  </div>

                  <div className="tn-seller-agent-contact">
                    {agent.phone ? (
                      <a href={`tel:${agent.phone}`}>{agent.phone}</a>
                    ) : (
                      <span>Phone unavailable</span>
                    )}
                    {agent.email ? (
                      <a href={`mailto:${agent.email}`}>{agent.email}</a>
                    ) : (
                      <span>Email unavailable</span>
                    )}
                    <span>
                      WhatsApp: {agent.whatsapp || agent.phone || "Unavailable"}
                    </span>
                  </div>

                  <div className="tn-seller-agent-links">
                    {agent.phone && (
                      <a href={`tel:${agent.phone}`}>Call</a>
                    )}
                    {whatsappUrl && (
                      <a href={whatsappUrl} target="_blank" rel="noreferrer">
                        WhatsApp
                      </a>
                    )}
                    {agent.email && <a href={`mailto:${agent.email}`}>Message</a>}
                  </div>

                  <div className="tn-seller-agent-properties">
                    <strong>
                      {agent.properties.length} assigned{" "}
                      {agent.properties.length === 1 ? "property" : "properties"}
                    </strong>
                    {agent.properties.map((property) => (
                      <div key={property._id}>
                        <span>{property.title}</span>
                        <small>{formatListingType(property.listingType)}</small>
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="tn-seller-agents-empty">
            No agents have been assigned to your properties yet. An admin can
            assign a sale or rental agent from the property assignment panel.
          </div>
        )}
      </section>

      <section className="tn-seller-panel" aria-labelledby="seller-agent-assignments-title">
        <div className="tn-seller-panel-header">
          <div>
            <span className="tn-seller-section-kicker">PROPERTY BY PROPERTY</span>
            <h2 id="seller-agent-assignments-title">Agent assignments</h2>
          </div>
        </div>

        {loading ? (
          <ListSkeleton count={4} />
        ) : properties.length ? (
          <div className="tn-seller-assignment-list">
            {properties.map((property) => {
              const changeRequest = property.changeRequest;
              const form = requestForms[property._id];
              return (
                <article className="tn-seller-assignment-row" key={property._id}>
                  <div className="tn-seller-assignment-summary">
                    <div>
                      <strong>{property.title}</strong>
                      <span>{formatListingType(property.listingType)}</span>
                    </div>
                    <div>
                      <span>
                        Agent: {property.assignedAgent?.name || "Not assigned"}
                      </span>
                      <StatusBadge
                        status={
                          property.assignmentStatus === "assigned"
                            ? "Assigned"
                            : property.assignmentStatus === "agent_inactive"
                              ? "Agent Inactive"
                              : "Awaiting Assignment"
                        }
                      />
                    </div>
                    {changeRequest && (
                      <div>
                        <span>Change request</span>
                        <StatusBadge
                          status={
                            changeRequest.status.charAt(0).toUpperCase() +
                            changeRequest.status.slice(1)
                          }
                        />
                      </div>
                    )}
                  </div>

                  {property.assignedAgent && (
                    <div className="tn-seller-request-controls">
                      {changeRequest?.status === "pending" ? (
                        <p>
                          Your agent change request is awaiting admin review.
                        </p>
                      ) : form?.open ? (
                        <form
                          className="tn-seller-agent-request-form"
                          onSubmit={(event) => submitChangeRequest(event, property)}
                        >
                          {form.error && (
                            <div
                              className="tn-form-alert tn-form-alert--error"
                              role="alert"
                            >
                              {form.error}
                            </div>
                          )}
                          <label>
                            Reason (optional)
                            <textarea
                              rows="2"
                              maxLength="500"
                              value={form.reason}
                              onChange={(event) =>
                                updateRequestForm(
                                  property._id,
                                  "reason",
                                  event.target.value
                                )
                              }
                              placeholder="Tell the admin why you are requesting a change."
                            />
                          </label>
                          <p>
                            An admin will choose a replacement {formatAgentType(property.listingType).toLowerCase()} and review your request.
                          </p>
                          <div className="tn-seller-request-actions">
                            <Button
                              type="submit"
                              size="sm"
                              loading={savingPropertyId === property._id}
                            >
                              Send Request
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setRequestForms((current) => ({
                                  ...current,
                                  [property._id]: {
                                    ...current[property._id],
                                    open: false,
                                  },
                                }))
                              }
                            >
                              Cancel
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openRequestForm(property)}
                        >
                          Request Agent Change
                        </Button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="tn-seller-agents-empty">
            Add a property to see its agent assignment here.
          </div>
        )}
      </section>
    </div>
  );
}
