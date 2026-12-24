import api from "./api";

export const dealService = {
  getMyDeals: (params = {}) => api.get("/deals/my", params),
  getDeal: (id) => api.get(`/deals/${id}`),
  submitOffer: (id, payload) => api.post(`/deals/${id}/offers`, payload),
  respondToOffer: (id, offerId, payload) =>
    api.post(`/deals/${id}/offers/${offerId}/respond`, payload),
  confirmTerms: (id) => api.post(`/deals/${id}/confirm`, {}),
  uploadDocument: (id, file) => {
    const formData = new FormData();
    formData.append("document", file);
    return api.post(`/deals/${id}/documents`, formData);
  },
  deleteDocument: (id, documentId) =>
    api.delete(`/deals/${id}/documents/${documentId}`),
};

export default dealService;
