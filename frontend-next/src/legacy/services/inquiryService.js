import api from "./api";

const create = (inquiryData) => {
  const { property, ...payload } = inquiryData;
  return api.post("/inquiries", {
    ...payload,
    propertyId: payload.propertyId || property,
  });
};

export const inquiryService = {
  create,

  getMyInquiries: (params = {}) => api.get("/inquiries/my", params),

  getSellerInquiries: (params = {}) => api.get("/inquiries/seller", params),

  getAll: (params = {}) => api.get("/inquiries", params),

  updateStatus(id, status) {
    if (!id) throw new Error("Inquiry ID is required.");
    return api.patch(`/inquiries/${id}/status`, { status });
  },
};

export const sendInquiry = create;

export default inquiryService;
