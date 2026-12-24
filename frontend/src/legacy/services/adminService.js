import api from "./api";

const requireId = (id, label) => {
  if (!id) throw new Error(`${label} ID is required.`);
  return id;
};

const adminService = {
  getUsers(params = {}) {
    return api.get("/admin/users", params);
  },

  updateUserStatus(id, status) {
    return api.patch(`/admin/users/${requireId(id, "User")}/status`, { status });
  },

  createSuperUser(payload) {
    return api.post("/admin/super/users", payload);
  },

  updateSuperUser(id, payload) {
    return api.put(`/admin/super/users/${requireId(id, "User")}`, payload);
  },

  deleteSuperUser(id) {
    return api.delete(`/admin/super/users/${requireId(id, "User")}`);
  },

  getAgents(params = {}) {
    return api.get("/admin/agents", params);
  },

  getAgent(id) {
    return api.get(`/admin/agents/${requireId(id, "Agent")}`);
  },

  createAgent(agent) {
    return api.post("/admin/agents", agent);
  },

  updateAgent(id, agent) {
    return api.put(`/admin/agents/${requireId(id, "Agent")}`, agent);
  },

  updateAgentStatus(id, status) {
    return api.patch(`/admin/agents/${requireId(id, "Agent")}/status`, { status });
  },

  removeAgent(id) {
    return api.delete(`/admin/agents/${requireId(id, "Agent")}`);
  },

  resendAgentInvitation(id) {
    return api.post(
      `/admin/agents/${requireId(id, "Agent")}/resend-invitation`
    );
  },

  getAgentAssignments(params = {}) {
    return api.get("/admin/agent-assignments", params);
  },

  assignAgentToProperty(propertyId, agentId, reason = "") {
    return api.patch(
      `/admin/properties/${requireId(propertyId, "Property")}/agent`,
      { agentId: agentId || null, reason }
    );
  },

  getAdminDeals(params = {}) {
    return api.get("/admin/deals", params);
  },

  getContactMessages(params = {}) {
    return api.get("/admin/contact-messages", params);
  },

  getContactMessageAgents(params = {}) {
    return api.get("/admin/contact-messages/agents", params);
  },

  updateContactMessageStatus(id, status) {
    return api.patch(
      `/admin/contact-messages/${requireId(id, "Contact message")}/status`,
      { status }
    );
  },

  assignContactMessage(id, agentId) {
    return api.patch(
      `/admin/contact-messages/${requireId(id, "Contact message")}/assignment`,
      { agentId: agentId || null }
    );
  },

  getAdminDeal(id) {
    return api.get(`/admin/deals/${requireId(id, "Deal")}`);
  },

  decideDeal(id, decision, note = "") {
    return api.patch(`/admin/deals/${requireId(id, "Deal")}/decision`, {
      decision,
      note,
    });
  },

  getAgentAnalytics(params = {}) {
    return api.get("/admin/agent-analytics", params);
  },

  getAgentReviews(params = {}) {
    return api.get("/admin/agent-reviews", params);
  },

  moderateAgentReview(id, hidden) {
    return api.patch(`/admin/agent-reviews/${id}/moderate`, { hidden });
  },

  getAgentRecommendations(propertyId) {
    return api.get(
      `/admin/properties/${requireId(propertyId, "Property")}/agent-recommendations`
    );
  },

  getAssignmentHistory(params = {}) {
    return api.get("/admin/agent-assignments/history", params);
  },

  getAgentChangeRequests(params = {}) {
    return api.get("/admin/agent-change-requests", params);
  },

  decideAgentChangeRequest(id, decision) {
    return api.patch(
      `/admin/agent-change-requests/${requireId(id, "Change request")}/decision`,
      decision
    );
  },

  createAdminInvitation(email) {
    return api.post("/admin-invitations", { email });
  },

  getAdminInvitations() {
    return api.get("/admin-invitations");
  },

  resendAdminInvitation(id) {
    return api.post(`/admin-invitations/${requireId(id, "Invitation")}/resend`);
  },

  cancelAdminInvitation(id) {
    return api.delete(`/admin-invitations/${requireId(id, "Invitation")}`);
  },

  getAdminActivityLogs(params = {}) {
    return api.get("/admin-invitations/activity", params);
  },
};

export default adminService;
