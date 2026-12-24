import api, { API_BASE_URL, getAuthToken } from "./api";

const paymentPlanService = {
  list(params = {}) {
    return api.get("/payment-plans", params);
  },

  get(id) {
    return api.get(`/payment-plans/${id}`);
  },

  create(payload) {
    return api.post("/payment-plans", payload);
  },

  verifyInstallment(planId, installmentId, payload) {
    return api.patch(
      `/payment-plans/${planId}/installments/${installmentId}/verify`,
      payload
    );
  },

  updateInstallmentStatus(planId, installmentId, payload) {
    return api.patch(
      `/payment-plans/${planId}/installments/${installmentId}/status`,
      payload
    );
  },

  updatePayout(planId, payload) {
    return api.patch(`/payment-plans/${planId}/payout`, payload);
  },

  getReportSummary() {
    return api.get("/payment-plans/reports/summary");
  },

  async exportCsv(params = {}) {
    const query = new URLSearchParams(
      Object.fromEntries(
        Object.entries(params).filter(
          ([, v]) => v !== undefined && v !== null && String(v).trim() !== ""
        )
      )
    ).toString();
    const url = `${API_BASE_URL}/payment-plans/export${query ? `?${query}` : ""}`;
    const token = getAuthToken();
    const response = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: "include",
    });
    if (!response.ok) {
      const data = await response.json().catch(() => null);
      throw new Error(data?.message || "Export failed.");
    }
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = `payment-plans-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);
  },
};

export default paymentPlanService;
