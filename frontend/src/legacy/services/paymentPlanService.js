import api from "./api";

const paymentPlanService = {
  list(params = {}) {
    return api.get("/payment-management/plans", params);
  },

  get(id) {
    return api.get(`/payment-management/plans/${id}`);
  },

  updateInstallmentStatus(planId, installmentId, payload) {
    return api.patch(
      `/payment-management/plans/${planId}/installments/${installmentId}/status`,
      payload
    );
  },

  updatePayout(planId, payload) {
    return api.patch(`/payment-management/plans/${planId}/payout`, payload);
  },

  getReportSummary() {
    return api.get("/payment-management/plans/reports/summary");
  },

};

export default paymentPlanService;
