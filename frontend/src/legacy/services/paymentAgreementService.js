import api from "./api";

const paymentAgreementService = {
  list(params = {}) {
    return api.get("/payment-agreements", params);
  },

  get(id) {
    return api.get(`/payment-agreements/${id}`);
  },

  propose(payload) {
    return api.post("/payment-agreements", payload);
  },

  sellerRespond(id, payload) {
    return api.post(`/payment-agreements/${id}/seller-response`, payload);
  },

  buyerRespond(id, payload) {
    return api.post(`/payment-agreements/${id}/buyer-response`, payload);
  },

  updatePreference(id, preference) {
    return api.patch(`/payment-agreements/${id}/preference`, { preference });
  },
};

export default paymentAgreementService;
