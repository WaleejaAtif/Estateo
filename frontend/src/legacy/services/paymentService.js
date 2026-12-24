import api from "./api";

const paymentService = {
  createPayment(payload) {
    return api.post("/payments", payload);
  },

  getMyPayments(params = {}) {
    return api.get("/payments/mine", params);
  },

  getAll(params = {}) {
    return api.get("/payments", params);
  },

  updateStatus(id, payload) {
    return api.patch(`/payments/${id}/status`, payload);
  },
};

export default paymentService;
