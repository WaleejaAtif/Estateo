import api from "./api";

export const visitService = {
  getMyVisits: (params = {}) => api.get("/visits/my", params),
  getSellerVisits: (params = {}) => api.get("/visits/seller", params),
  getAdminVisits: (params = {}) => api.get("/visits/admin", params),
  requestVisit: (payload) => api.post("/visits/request", payload),
};

export default visitService;
