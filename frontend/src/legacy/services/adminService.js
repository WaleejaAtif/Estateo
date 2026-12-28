import api, { API_BASE_URL, getAuthToken } from "./api";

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

  getBlogs() {
    return api.get("/admin/blogs");
  },

  createBlog(payload) {
    return api.post("/admin/blogs", payload);
  },

  updateBlog(id, payload) {
    return api.put(`/admin/blogs/${requireId(id, "Blog")}`, payload);
  },

  updateBlogStatus(id, status) {
    return api.patch(`/admin/blogs/${requireId(id, "Blog")}/status`, { status });
  },

  deleteBlog(id) {
    return api.delete(`/admin/blogs/${requireId(id, "Blog")}`);
  },

  getServices() {
    return api.get("/admin/services");
  },

  createService(payload) {
    return api.post("/admin/services", payload);
  },

  updateService(id, payload) {
    return api.put(`/admin/services/${requireId(id, "Service")}`, payload);
  },

  updateServiceStatus(id, isActive) {
    return api.patch(`/admin/services/${requireId(id, "Service")}/status`, {
      isActive,
    });
  },

  deleteService(id) {
    return api.delete(`/admin/services/${requireId(id, "Service")}`);
  },

  getAdminDealApprovals(params = {}) {
    return api.get("/admin/deals/approvals", params);
  },

  async downloadHistoricalDeals() {
    const token = getAuthToken();
    const response = await fetch(
      `${API_BASE_URL}/admin/deals/export.xlsx`,
      {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: "include",
      }
    );
    if (!response.ok) {
      const contentType = response.headers.get("content-type") || "";
      const data = contentType.includes("application/json")
        ? await response.json().catch(() => null)
        : null;
      throw new Error(data?.message || "Unable to download the historical deals workbook.");
    }

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "estateo-historical-deals.xlsx";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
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
