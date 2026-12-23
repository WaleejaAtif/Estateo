import api from "./api";

const agentService = {
  getPublicAgents(params = {}) {
    return api.get("/agents", params);
  },

  getMyAssignments() {
    return api.get("/agents/mine");
  },

  getReviews(agentId) {
    if (!agentId) throw new Error("Agent ID is required.");
    return api.get(`/agents/${agentId}/reviews`);
  },

  requestChange(propertyId, payload) {
    if (!propertyId) throw new Error("Property ID is required.");
    return api.post(`/agents/properties/${propertyId}/change-request`, payload);
  },

  getProfile() {
    return api.get("/agents/dashboard/profile");
  },

  updateProfile(payload) {
    return api.patch("/agents/dashboard/profile", payload);
  },

  getStats() {
    return api.get("/agents/dashboard/stats");
  },

  getProperties(params = {}) {
    return api.get("/agents/dashboard/properties", params);
  },

  getInquiries(params = {}) {
    return api.get("/agents/dashboard/inquiries", params);
  },

  updateInquiryStatus(id, status) {
    return api.patch(`/agents/dashboard/inquiries/${id}/status`, { status });
  },

  getContactMessages(params = {}) {
    return api.get("/agents/dashboard/contact-messages", params);
  },

  updateContactMessageStatus(id, status) {
    if (!id) throw new Error("Contact message ID is required.");
    return api.patch(`/agents/dashboard/contact-messages/${id}/status`, {
      status,
    });
  },

  getVisits(params = {}) {
    return api.get("/agents/dashboard/visits", params);
  },

  createVisit(payload) {
    return api.post("/agents/dashboard/visits", payload);
  },

  updateVisitStatus(id, status) {
    return api.patch(`/agents/dashboard/visits/${id}/status`, { status });
  },

  getDeals(params = {}) {
    return api.get("/agents/dashboard/deals", params);
  },

  createDeal(payload) {
    return api.post("/agents/dashboard/deals", payload);
  },

  updateDeal(id, payload) {
    return api.patch(`/agents/dashboard/deals/${id}`, payload);
  },

  getPerformance() {
    return api.get("/agents/dashboard/performance");
  },

  getConversations() {
    return api.get("/agents/dashboard/messages");
  },

  getConversationMessages(id) {
    return api.get(`/agents/dashboard/messages/${id}`);
  },

  sendMessage(id, text) {
    return api.post(`/agents/dashboard/messages/${id}`, { text });
  },

  startConversation(payload) {
    return api.post("/agents/dashboard/messages", payload);
  },
};

export default agentService;
