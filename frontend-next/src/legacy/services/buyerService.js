import api from "./api";

const buyerService = {
  getPreferences() {
    return api.get("/buyers/preferences");
  },

  savePreferences(preferences) {
    return api.put("/buyers/preferences", preferences);
  },

  getMatches() {
    return api.get("/buyers/matches");
  },

  getAgents() {
    return api.get("/buyers/agents");
  },

  requestAgentChange(propertyId, payload) {
    if (!propertyId) throw new Error("Property ID is required.");
    return api.post(
      `/buyers/properties/${propertyId}/agent-change-requests`,
      payload
    );
  },

  createAgentReview(agentId, review) {
    if (!agentId) throw new Error("Agent ID is required.");
    return api.post(`/buyers/agents/${agentId}/reviews`, review);
  },
};

export default buyerService;
