import api from "./api";

const paymentService = {
  createPayment(payload) {
    return api.post("/payments", payload);
  },

  getMyPayments(params = {}) {
    return api.get("/payments/mine", params);
  },

  getSellerPayments(params = {}) {
    return api.get("/payments/seller", params);
  },

  getAgentPayments(params = {}) {
    return api.get("/payments/agent", params);
  },

  getAll(params = {}) {
    return api.get("/payments", params);
  },

  getPlanPayments(planId) {
    return api.get(`/payments/plan/${planId}`);
  },

  getMyReceivingDetails() {
    return api.get("/payments/receiving-details/mine");
  },

  updateReceivingDetails(methods) {
    return api.put("/payments/receiving-details", { methods });
  },

  getReceivingDetailsForPlan(planId) {
    return api.get(`/payments/receiving-details/${planId}`);
  },

  reviewPayment(id, payload) {
    return api.patch(`/payments/${id}/review`, payload);
  },
};

export default paymentService;
