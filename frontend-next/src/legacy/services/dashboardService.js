import api from "./api";

export const dashboardService = {
  async getBuyerStats() {
    return api.get("/dashboard/buyer");
  },

  async getSellerStats() {
    return api.get("/dashboard/seller");
  },

  async getAdminStats() {
    return api.get("/dashboard/stats");
  },
};

export default dashboardService;