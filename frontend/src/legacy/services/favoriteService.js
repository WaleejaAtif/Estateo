import api from "./api";

export const favoriteService = {
  async getAll(params = {}) {
    return api.get("/favorites", params);
  },

  async add(propertyId) {
    if (!propertyId) throw new Error("Property ID is required.");
    return api.post("/favorites", { propertyId });
  },

  async remove(propertyId) {
    if (!propertyId) throw new Error("Property ID is required.");
    return api.delete(`/favorites/${propertyId}`);
  },

  async toggle(propertyId) {
    if (!propertyId) throw new Error("Property ID is required.");
    return api.post(`/favorites/toggle/${propertyId}`);
  },
};

export default favoriteService;