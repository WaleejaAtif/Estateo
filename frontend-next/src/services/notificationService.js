import api from "./api";

export const notificationService = {
  async getAll(params = {}) {
    return api.get("/notifications", params);
  },

  async markAsRead(id) {
    if (!id) throw new Error("Notification ID is required.");
    return api.patch(`/notifications/${id}/read`);
  },

  async markAllAsRead() {
    return api.patch("/notifications/read-all");
  },

  async remove(id) {
    if (!id) throw new Error("Notification ID is required.");
    return api.delete(`/notifications/${id}`);
  },
};

export default notificationService;