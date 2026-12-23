import api from "./api";

export const reviewService = {
  async getByProperty(propertyId, params = {}) {
    if (!propertyId) throw new Error("Property ID is required.");
    return api.get(`/reviews/property/${propertyId}`, params);
  },

  async getMyReviews(params = {}) {
    return api.get("/reviews/my", params);
  },

  async create(reviewData) {
    return api.post("/reviews", reviewData);
  },

  async remove(id) {
    if (!id) throw new Error("Review ID is required.");
    return api.delete(`/reviews/${id}`);
  },

  // Admin moderation
  async getAll(params = {}) {
    return api.get("/reviews", params);
  },

  async moderateStatus(id, status) {
    if (!id) throw new Error("Review ID is required.");
    return api.patch(`/reviews/${id}/status`, { status });
  },
};

export default reviewService;