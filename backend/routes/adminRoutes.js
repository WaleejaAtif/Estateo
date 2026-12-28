
const express = require("express");
const router = express.Router();

const {
    getAllProperties,
    getPendingProperties,
    approveProperty,
    rejectProperty,
    updatePropertyStatus
} = require("../controllers/adminController");
const {
    getAdminUsers,
    updateAdminUserStatus,
    createSuperUser,
    updateSuperUser,
    deleteSuperUser
} = require("../controllers/adminUserController");
const {
    getAgents,
    getAgentById,
    createAgent,
    updateAgent,
    updateAgentStatus,
    deleteAgent,
    resendAgentInvitation
} = require("../controllers/agentController");
const {
    getAdminAgentAssignments,
    assignAgentToProperty,
    getAgentRecommendations,
    getAssignmentHistory,
    getAgentChangeRequests,
    decideAgentChangeRequest
} = require("../controllers/agentAssignmentController");
const {
    getAdminDeals,
    getAdminDealApprovals,
    getAdminDealById,
    exportHistoricalDeals,
    decideDeal,
    getAgentAnalytics
} = require("../controllers/adminDealController");
const {
    getAdminAgentReviews,
    moderateAgentReview
} = require("../controllers/agentReviewController");
const {
    getAdminContactMessages,
    getContactAssignees,
    updateAdminContactStatus,
    assignContactAgent
} = require("../controllers/contactController");
const {
    excelUploadMiddleware,
    previewImport,
    importProperties
} = require("../controllers/propertyImportController");
const {
    getAdminBlogs,
    createBlog,
    updateBlog,
    updateBlogStatus,
    deleteBlog,
    getAdminServices,
    createService,
    updateService,
    updateServiceStatus,
    deleteService
} = require("../controllers/contentController");

const { protect } = require("../middleware/authMiddleware");
const { adminOnly, superAdminOnly } = require("../middleware/roleMiddleware");
const {
    agentImageUpload,
    contentImageUpload
} = require("../middleware/uploadMiddleware");

router.use(protect, adminOnly);

router.get("/properties", getAllProperties);
router.get("/properties/pending", getPendingProperties);
router.patch("/properties/:id/approve", approveProperty);
router.patch("/properties/:id/status", updatePropertyStatus);
router.patch("/properties/:id/reject", rejectProperty);
router.post("/properties/import/preview", excelUploadMiddleware, previewImport);
router.post("/properties/import", excelUploadMiddleware, importProperties);
router.get("/users", getAdminUsers);
router.post("/super/users", superAdminOnly, createSuperUser);
router.put("/super/users/:id", superAdminOnly, updateSuperUser);
router.delete("/super/users/:id", superAdminOnly, deleteSuperUser);
router.patch("/users/:id/status", updateAdminUserStatus);
router.get("/agent-assignments/history", getAssignmentHistory);
router.get(
    "/properties/:id/agent-recommendations",
    getAgentRecommendations
);
router.get("/agents", getAgents);
router.get("/agent-assignments", getAdminAgentAssignments);
router.patch("/properties/:id/agent", assignAgentToProperty);
router.get("/agent-change-requests", getAgentChangeRequests);
router.patch(
    "/agent-change-requests/:id/decision",
    decideAgentChangeRequest
);
router.post("/agents", agentImageUpload.single("profileImage"), createAgent);
router.get("/agents/:id", getAgentById);
router.put("/agents/:id", agentImageUpload.single("profileImage"), updateAgent);
router.post("/agents/:id/resend-invitation", resendAgentInvitation);
router.patch("/agents/:id/status", updateAgentStatus);
router.delete("/agents/:id", deleteAgent);
router.get("/agent-reviews", getAdminAgentReviews);
router.patch("/agent-reviews/:id/moderate", moderateAgentReview);
router.get("/contact-messages/agents", getContactAssignees);
router.get("/contact-messages", getAdminContactMessages);
router.patch("/contact-messages/:id/status", updateAdminContactStatus);
router.patch("/contact-messages/:id/assignment", assignContactAgent);

router.get("/deals/export.xlsx", superAdminOnly, exportHistoricalDeals);
router.get("/deals/approvals", getAdminDealApprovals);
router.get("/deals", getAdminDeals);
router.get("/deals/:id", getAdminDealById);
router.get("/agent-analytics", getAgentAnalytics);
router.patch("/deals/:id/decision", decideDeal);

router.get("/blogs", superAdminOnly, getAdminBlogs);
router.post("/blogs", superAdminOnly, contentImageUpload, createBlog);
router.put("/blogs/:id", superAdminOnly, contentImageUpload, updateBlog);
router.patch("/blogs/:id/status", superAdminOnly, updateBlogStatus);
router.delete("/blogs/:id", superAdminOnly, deleteBlog);

router.get("/services", superAdminOnly, getAdminServices);
router.post("/services", superAdminOnly, contentImageUpload, createService);
router.put("/services/:id", superAdminOnly, contentImageUpload, updateService);
router.patch("/services/:id/status", superAdminOnly, updateServiceStatus);
router.delete("/services/:id", superAdminOnly, deleteService);

module.exports = router;
