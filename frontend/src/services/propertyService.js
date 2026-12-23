
import api from "./api";

const propertyService = {
  // Get all public properties
  getAll: (params = {}) =>
    api.get("/properties", params),

  // Featured properties endpoint is not yet confirmed in backend.
  // Keep this method only when the backend route is implemented.
  getFeatured: (params = {}) =>
    api.get("/properties/featured", params),

  // Get single property details
  getById: (id) =>
    api.get(`/properties/${id}`),

  // Get properties belonging to the logged-in seller
  getMyProperties: (params = {}) =>
    api.get("/properties/seller/my-properties", params),

  getAdminProperties: (params = {}) =>
    api.get("/admin/properties", params),

  getPendingProperties: () =>
    api.get("/admin/properties/pending"),

  approve: (id) =>
    api.patch(`/admin/properties/${id}/approve`),

  reject: (id) =>
    api.patch(`/admin/properties/${id}/reject`),

  updateStatus: (id, status) =>
    api.patch(`/admin/properties/${id}/status`, { status }),

  submitForApproval: (id) =>
    api.patch(`/properties/${id}/submit`),

  // Create a new property listing
  create: (formData) =>
    api.post("/properties", formData),

  // Update an existing property
  update: (id, formData) =>
    api.put(`/properties/${id}`, formData),

  uploadVerificationDocuments: async (id, documents = {}) => {
    const failedUploads = [];

    for (const [documentType, file] of Object.entries(documents)) {
      if (!file) continue;

      const formData = new FormData();
      formData.append("document", file);

      try {
        await api.post(
          `/properties/${id}/verification-documents/${documentType}`,
          formData
        );
      } catch (error) {
        failedUploads.push({
          documentType,
          message:
            error?.data?.message ||
            error?.message ||
            "Private document upload failed.",
        });
      }
    }

    return failedUploads;
  },

  // Delete a property
  remove: (id) =>
    api.delete(`/properties/${id}`),
};

export default propertyService;
