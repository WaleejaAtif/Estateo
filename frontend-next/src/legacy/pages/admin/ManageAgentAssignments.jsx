import { useCallback, useEffect, useMemo, useState } from "react";
import Button from "../../components/common/Button";
import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DataTable from "../../components/dashboard/DataTable";
import Modal from "../../components/common/Modal";
import Pagination from "../../components/common/Pagination";
import StatusBadge from "../../components/dashboard/StatusBadge";
import adminService from "../../services/adminService";
import { formatListingType } from "../../utils/formatListingType";

const PAGE_SIZE = 10;

const getAgentType = (agent) => agent?.agentType || "sale";

const getAgentsForType = (agents, type) =>
  agents.filter(
    (agent) => agent.status === "active" && getAgentType(agent) === type
  );

const getAgentName = (agent) =>
  agent?.name || agent?.email || "No agent assigned";

export default function ManageAgentAssignments() {
  const [properties, setProperties] = useState([]);
  const [agents, setAgents] = useState([]);
  const [requests, setRequests] = useState([]);
  const [propertyPage, setPropertyPage] = useState(1);
  const [propertyTotalPages, setPropertyTotalPages] = useState(1);
  const [requestPage, setRequestPage] = useState(1);
  const [requestTotalPages, setRequestTotalPages] = useState(1);
  const [requestTotal, setRequestTotal] = useState(0);
  const [listingTypeFilter, setListingTypeFilter] = useState("all");
  const [selectedAgents, setSelectedAgents] = useState({});
  const [reasons, setReasons] = useState({});
  const [requestAgentSelections, setRequestAgentSelections] = useState({});
  const [recommendModal, setRecommendModal] = useState({
    open: false,
    property: null,
    loading: false,
    recommendations: [],
    propertyInfo: null,
  });
  const [historyModal, setHistoryModal] = useState({
    open: false,
    property: null,
    loading: false,
    records: [],
  });
  const [loading, setLoading] = useState(true);
  const [savingPropertyId, setSavingPropertyId] = useState("");
  const [savingRequestId, setSavingRequestId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [assignmentsResponse, agentsResponse, requestsResponse] =
        await Promise.all([
          adminService.getAgentAssignments({
            page: propertyPage,
            limit: PAGE_SIZE,
            listingType: listingTypeFilter,
          }),
          adminService.getAgents({ page: 1, limit: 100, status: "active" }),
          adminService.getAgentChangeRequests({
            status: "pending",
            page: requestPage,
            limit: 5,
          }),
        ]);

      if (
        !assignmentsResponse?.success ||
        !agentsResponse?.success ||
        !requestsResponse?.success
      ) {
        throw new Error(
          assignmentsResponse?.message ||
            agentsResponse?.message ||
            requestsResponse?.message ||
            "Unable to load agent management data."
        );
      }

      setProperties(
        Array.isArray(assignmentsResponse.properties)
          ? assignmentsResponse.properties
          : []
      );
      setAgents(Array.isArray(agentsResponse.agents) ? agentsResponse.agents : []);
      setRequests(
        Array.isArray(requestsResponse.changeRequests)
          ? requestsResponse.changeRequests
          : []
      );
      setPropertyTotalPages(
        Math.max(1, assignmentsResponse.pagination?.totalPages || 1)
      );
      setRequestTotalPages(
        Math.max(1, requestsResponse.pagination?.totalPages || 1)
      );
      setRequestTotal(requestsResponse.pagination?.total || 0);
    } catch (loadError) {
      setError(
        loadError?.data?.message ||
          loadError?.message ||
          "Unable to load agent management data."
      );
    } finally {
      setLoading(false);
    }
  }, [listingTypeFilter, propertyPage, requestPage]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAssignmentSave = async (property) => {
    const agentId =
      selectedAgents[property._id] ?? property.assignedAgent?._id ?? "";
    setSavingPropertyId(property._id);
    setError("");
    setSuccess("");

    try {
      const response = await adminService.assignAgentToProperty(
        property._id,
        agentId,
        reasons[property._id] || ""
      );
      if (!response?.success) {
        throw new Error(response?.message || "Unable to update assignment.");
      }
      setProperties((current) =>
        current.map((item) =>
          item._id === property._id
            ? { ...item, assignedAgent: response.property?.assignedAgent || null }
            : item
        )
      );
      setSelectedAgents((current) => ({
        ...current,
        [property._id]: response.property?.assignedAgent?._id || "",
      }));
      setSuccess(response.message || "Property agent assignment updated.");
      await loadData();
    } catch (saveError) {
      setError(
        saveError?.data?.message ||
          saveError?.message ||
          "Unable to update assignment."
      );
    } finally {
      setSavingPropertyId("");
    }
  };

  const openRecommendations = async (property) => {
    setRecommendModal({
      open: true,
      property,
      loading: true,
      recommendations: [],
      propertyInfo: null,
    });
    setError("");

    try {
      const response = await adminService.getAgentRecommendations(property._id);
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load recommendations.");
      }
      setRecommendModal({
        open: true,
        property,
        loading: false,
        recommendations: Array.isArray(response.recommendations)
          ? response.recommendations
          : [],
        propertyInfo: response.property || null,
      });
    } catch (recommendError) {
      setRecommendModal({ open: false, property: null, loading: false, recommendations: [], propertyInfo: null });
      setError(
        recommendError?.data?.message ||
          recommendError?.message ||
          "Unable to load agent recommendations."
      );
    }
  };

  const selectRecommendedAgent = (propertyId, agentId) => {
    setSelectedAgents((current) => ({ ...current, [propertyId]: agentId }));
    setRecommendModal((current) => ({ ...current, open: false }));
  };

  const openHistory = async (property) => {
    setHistoryModal({
      open: true,
      property,
      loading: true,
      records: [],
    });

    try {
      const response = await adminService.getAssignmentHistory({
        propertyId: property._id,
        limit: 20,
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load history.");
      }
      setHistoryModal({
        open: true,
        property,
        loading: false,
        records: Array.isArray(response.assignments) ? response.assignments : [],
      });
    } catch (historyError) {
      setHistoryModal({ open: false, property: null, loading: false, records: [] });
      setError(
        historyError?.data?.message ||
          historyError?.message ||
          "Unable to load assignment history."
      );
    }
  };

  const handleRequestDecision = async (request, decision) => {
    setSavingRequestId(request._id);
    setError("");
    setSuccess("");

    try {
      const response = await adminService.decideAgentChangeRequest(
        request._id,
        {
          decision,
          agentId:
            decision === "approved"
              ? requestAgentSelections[request._id] ||
                request.requestedAgent?._id ||
                getAgentsForType(agents, request.listingType).find(
                  (agent) =>
                    String(agent._id) !== String(request.currentAgent?._id)
                )?._id
              : undefined,
        }
      );
      if (!response?.success) {
        throw new Error(response?.message || "Unable to review this request.");
      }
      setSuccess(response.message || "Agent change request reviewed.");
      if (requests.length === 1 && requestPage > 1) {
        setRequestPage((current) => current - 1);
      } else {
        await loadData();
      }
    } catch (decisionError) {
      setError(
        decisionError?.data?.message ||
          decisionError?.message ||
          "Unable to review this request."
      );
    } finally {
      setSavingRequestId("");
    }
  };

  const columns = useMemo(
    () => [
      {
        key: "title",
        label: "Property",
        render: (property) => (
          <div>
            <div className="tn-admin-cell-title">{property.title}</div>
            <div className="tn-admin-cell-sub">
              {[property.location?.area, property.location?.city]
                .filter(Boolean)
                .join(", ") || "Location unavailable"}
            </div>
          </div>
        ),
      },
      {
        key: "listingType",
        label: "Purpose",
        render: (property) => formatListingType(property.listingType),
      },
      {
        key: "seller",
        label: "Seller",
        render: (property) => property.seller?.name || "Seller",
      },
      {
        key: "assignedAgent",
        label: "Agent",
        render: (property) => {
          const eligibleAgents = getAgentsForType(agents, property.listingType);
          const choices = property.assignedAgent &&
            !eligibleAgents.some(
              (agent) => String(agent._id) === String(property.assignedAgent._id)
            )
            ? [...eligibleAgents, property.assignedAgent]
            : eligibleAgents;
          const selectedValue =
            selectedAgents[property._id] ?? property.assignedAgent?._id ?? "";
          const isReassignment =
            Boolean(selectedValue) &&
            String(selectedValue) !== String(property.assignedAgent?._id || "");
          return (
            <div className="tn-admin-agent-assign-cell">
              <select
                className="tn-select tn-admin-agent-assignment-select"
                value={selectedValue}
                onChange={(event) =>
                  setSelectedAgents((current) => ({
                    ...current,
                    [property._id]: event.target.value,
                  }))
                }
                aria-label={`Assign agent to ${property.title}`}
              >
                <option value="">Unassigned</option>
                {choices.map((agent) => (
                  <option key={agent._id} value={agent._id}>
                    {agent.name}
                    {agent.status === "active" ? "" : " (inactive)"}
                    {agent.assignedProperties != null
                      ? ` — ${agent.assignedProperties} assigned`
                      : ""}
                  </option>
                ))}
              </select>
              {isReassignment && (
                <input
                  type="text"
                  className="tn-input tn-admin-reassign-reason"
                  placeholder="Reassignment reason (optional)"
                  maxLength={500}
                  value={reasons[property._id] || ""}
                  onChange={(event) =>
                    setReasons((current) => ({
                      ...current,
                      [property._id]: event.target.value,
                    }))
                  }
                  aria-label={`Reassignment reason for ${property.title}`}
                />
              )}
            </div>
          );
        },
      },
      {
        key: "assignmentStatus",
        label: "Assignment",
        render: (property) => (
          <StatusBadge status={property.assignedAgent ? "Assigned" : "Unassigned"} />
        ),
      },
      {
        key: "actions",
        label: "Actions",
        align: "right",
        render: (property) => {
          const selectedValue =
            selectedAgents[property._id] ?? property.assignedAgent?._id ?? "";
          const currentValue = property.assignedAgent?._id || "";
          return (
            <div className="tn-admin-row-actions">
              <Button
                variant="outline"
                size="sm"
                onClick={() => openRecommendations(property)}
              >
                Recommend
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => openHistory(property)}
              >
                History
              </Button>
              <Button
                size="sm"
                loading={savingPropertyId === property._id}
                disabled={selectedValue === currentValue}
                onClick={() => handleAssignmentSave(property)}
              >
                Save
              </Button>
            </div>
          );
        },
      },
    ],
    [
      agents,
      handleAssignmentSave,
      openHistory,
      openRecommendations,
      reasons,
      savingPropertyId,
      selectedAgents,
    ]
  );

  return (
    <div className="tn-admin-page tn-admin-agent-management">
      <DashboardHeader
        breadcrumb="Admin Control Panel"
        title="Agent Assignments"
        subtitle="Assign sale or rental agents to properties and review seller change requests."
        actions={
          <Button variant="outline" size="sm" onClick={loadData}>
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

      <section className="tn-admin-panel" aria-labelledby="agent-requests-title">
        <div className="tn-admin-panel-heading">
          <div>
            <span className="tn-seller-section-kicker">BUYER &amp; SELLER REQUESTS</span>
            <h2 id="agent-requests-title">Pending agent changes</h2>
          </div>
          <StatusBadge status={`${requestTotal} pending`} />
        </div>

        {loading ? (
          <div className="tn-admin-agent-empty">Loading requests…</div>
        ) : requests.length ? (
          <div className="tn-admin-agent-request-list">
            {requests.map((request) => {
              const eligibleAgents = getAgentsForType(
                agents,
                request.listingType
              ).filter(
                (agent) =>
                  String(agent._id) !== String(request.currentAgent?._id)
              );
              const selectedCandidate =
                requestAgentSelections[request._id] ||
                request.requestedAgent?._id ||
                "";
              const selectedValue = eligibleAgents.some(
                (agent) => String(agent._id) === String(selectedCandidate)
              )
                ? selectedCandidate
                : eligibleAgents[0]?._id || "";
              return (
                <article className="tn-admin-agent-request" key={request._id}>
                  <div className="tn-admin-agent-request-copy">
                    <span className="tn-admin-cell-sub">
                      {formatListingType(request.listingType)}
                    </span>
                    <h3>{request.property?.title || "Property"}</h3>
                    <p>
                      Requested by {request.buyer ? "buyer" : "seller"}:{" "}
                      {(request.buyer || request.seller)?.name ||
                        (request.buyer || request.seller)?.email ||
                        "Account"}
                    </p>
                    <p>
                      Current agent: {getAgentName(request.currentAgent)}
                    </p>
                    <p>
                      {request.buyer
                        ? "Buyer is requesting a different agent."
                        : "Seller is requesting a different agent."}
                    </p>
                    {request.reason && <blockquote>{request.reason}</blockquote>}
                  </div>
                  <div className="tn-admin-agent-request-actions">
                    <label>
                      Approve with agent
                      <select
                        className="tn-select"
                        value={selectedValue}
                        onChange={(event) =>
                          setRequestAgentSelections((current) => ({
                            ...current,
                            [request._id]: event.target.value,
                          }))
                        }
                      >
                        {!eligibleAgents.length && (
                          <option value="">No active agents available</option>
                        )}
                        {eligibleAgents.map((agent) => (
                          <option key={agent._id} value={agent._id}>
                            {agent.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="tn-admin-row-actions">
                      <Button
                        size="sm"
                        disabled={!eligibleAgents.length}
                        loading={savingRequestId === request._id}
                        onClick={() =>
                          handleRequestDecision(request, "approved")
                        }
                      >
                        Approve
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        loading={savingRequestId === request._id}
                        onClick={() =>
                          handleRequestDecision(request, "rejected")
                        }
                      >
                        Reject
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="tn-admin-agent-empty">
            No pending agent change requests.
          </div>
        )}
        {!loading && requests.length > 0 && (
          <Pagination
            currentPage={requestPage}
            totalPages={requestTotalPages}
            onPageChange={setRequestPage}
          />
        )}
      </section>

      <section className="tn-admin-panel" aria-labelledby="property-assignments-title">
        <div className="tn-admin-panel-heading">
          <div>
            <span className="tn-seller-section-kicker">PROPERTY-WISE</span>
            <h2 id="property-assignments-title">Assign agents</h2>
          </div>
          <div className="tn-admin-agent-filter">
            <label htmlFor="agent-listing-filter">Listing type</label>
            <select
              id="agent-listing-filter"
              className="tn-select"
              value={listingTypeFilter}
              onChange={(event) => {
                setPropertyPage(1);
                setListingTypeFilter(event.target.value);
              }}
            >
              <option value="all">All properties</option>
              <option value="sale">For Sale</option>
              <option value="rent">For Rent</option>
            </select>
          </div>
        </div>

        <DataTable
          columns={columns}
          data={properties}
          loading={loading}
          emptyTitle="No Properties Found"
          emptyDescription="Properties will appear here when they are added to the platform."
        />
        <Pagination
          currentPage={propertyPage}
          totalPages={propertyTotalPages}
          onPageChange={setPropertyPage}
        />
      </section>

      <Modal
        isOpen={recommendModal.open}
        onClose={() => setRecommendModal((current) => ({ ...current, open: false }))}
        title="Recommended Agents"
        subtitle={
          recommendModal.propertyInfo
            ? `${recommendModal.propertyInfo.title} — ${formatListingType(
                recommendModal.propertyInfo.listingType
              )} in ${recommendModal.propertyInfo.city || "—"}`
            : "Agents ranked by location, availability, workload, and performance."
        }
        size="lg"
      >
        {recommendModal.loading ? (
          <div className="tn-admin-agent-empty">Loading recommendations…</div>
        ) : recommendModal.recommendations.length ? (
          <div className="tn-admin-recommendation-list">
            {recommendModal.recommendations.map(({ agent, score, reasons }) => (
              <article className="tn-admin-recommendation" key={agent._id}>
                <div className="tn-admin-recommendation-main">
                  <div className="tn-admin-cell-title">
                    {agent.name}
                    {agent.isVerified && (
                      <span className="tn-admin-agent-verified-label">
                        Verified
                      </span>
                    )}
                  </div>
                  <div className="tn-admin-cell-sub">
                    {agent.city} · {agent.experience ?? 0} yrs exp ·{" "}
                    {agent.assignedProperties ?? 0} assigned ·{" "}
                    {agent.activeDeals ?? 0} active deals
                  </div>
                  <div className="tn-admin-cell-sub">
                    Rating: {agent.rating != null ? agent.rating : "—"} ·{" "}
                    Availability: {agent.availability || "available"}
                  </div>
                  <ul className="tn-admin-recommendation-reasons">
                    {(reasons || []).map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                </div>
                <div className="tn-admin-recommendation-side">
                  <span className="tn-admin-recommendation-score">
                    {score}
                  </span>
                  <Button
                    size="sm"
                    onClick={() =>
                      selectRecommendedAgent(
                        recommendModal.property?._id,
                        agent._id
                      )
                    }
                  >
                    Select
                  </Button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="tn-admin-agent-empty">
            No active agents match this property's listing type.
          </div>
        )}
      </Modal>

      <Modal
        isOpen={historyModal.open}
        onClose={() => setHistoryModal((current) => ({ ...current, open: false }))}
        title="Assignment History"
        subtitle={
          historyModal.property
            ? `Past agent assignments for "${historyModal.property.title}".`
            : "Assignment history."
        }
        size="lg"
      >
        {historyModal.loading ? (
          <div className="tn-admin-agent-empty">Loading history…</div>
        ) : historyModal.records.length ? (
          <div className="tn-admin-history-list">
            {historyModal.records.map((record) => (
              <article className="tn-admin-history-item" key={record._id}>
                <div>
                  <div className="tn-admin-cell-title">
                    {record.action === "assigned" && "Assigned"}
                    {record.action === "reassigned" && "Reassigned"}
                    {record.action === "unassigned" && "Unassigned"}
                    {" — "}
                    {record.agent?.name || "No agent"}
                  </div>
                  <div className="tn-admin-cell-sub">
                    {record.previousAgent?.name
                      ? `from ${record.previousAgent.name}`
                      : "initial assignment"}
                    {" · by "}
                    {record.admin?.name || record.admin?.email || "admin"}
                    {" · "}
                    {record.createdAt
                      ? new Date(record.createdAt).toLocaleString()
                      : ""}
                  </div>
                  {record.reason && (
                    <div className="tn-admin-cell-sub">Reason: {record.reason}</div>
                  )}
                </div>
                <StatusBadge
                  status={
                    record.action === "assigned"
                      ? "Assigned"
                      : record.action === "reassigned"
                        ? "Reassigned"
                        : "Unassigned"
                  }
                />
              </article>
            ))}
          </div>
        ) : (
          <div className="tn-admin-agent-empty">
            No assignment history for this property yet.
          </div>
        )}
      </Modal>
    </div>
  );
}
