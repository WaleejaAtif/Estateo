import api from "./api";

export const userService = {
  async getProfile() {
    return api.get("/users/profile");
  },

  async getAll(params = {}) {
    return api.get("/users", params);
  },

  async getById(id) {
    if (!id) throw new Error("User ID is required.");
    return api.get(`/users/${id}`);
  },

  async updateRole(id, role) {
    if (!id) throw new Error("User ID is required.");
    return api.patch(`/users/${id}/role`, { role });
  },

  async updateStatus(id, status) {
    if (!id) throw new Error("User ID is required.");
    return api.patch(`/users/${id}/status`, { status });
  },

  async remove(id) {
    if (!id) throw new Error("User ID is required.");
    return api.delete(`/users/${id}`);
  },
};

export default userService;