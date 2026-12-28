import api from "./api";

const paymentAgreementService = {
  list(params = {}) {
    return api.get("/payment-management/agreements", params);
  },

  get(id) {
    return api.get(`/payment-management/agreements/${id}`);
  },

  propose(payload) {
    return api.post("/payment-management/agreements", payload);
  },

  sellerRespond(id, payload) {
    return api.post(`/payment-management/agreements/${id}/seller-response`, payload);
  },

  buyerRespond(id, payload) {
    return api.post(`/payment-management/agreements/${id}/buyer-response`, payload);
  },

  updatePreference(id, preference) {
    return api.patch(`/payment-management/agreements/${id}/preference`, { preference });
  },
};

export default paymentAgreementService;
