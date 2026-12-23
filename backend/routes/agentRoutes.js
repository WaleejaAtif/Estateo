const express = require("express");
const {
    getPublicAgents,
    activateAgentAccount
} = require("../controllers/agentController");
const { getAgentReviews } = require("../controllers/agentReviewController");
const {
    getSellerAgentData,
    requestAgentChange
} = require("../controllers/agentAssignmentController");
const {
    getMyAgentProfile,
    updateMyAgentProfile,
    getDashboardStats,
    getAssignedProperties,
    getAgentInquiries,
    updateInquiryStatus,
    getVisits,
    createVisit,
    updateVisitStatus,
    getDeals,
    createDeal,
    updateDeal,
    getPerformance
} = require("../controllers/agentDashboardController");
const {
    getAssignedContactMessages,
    updateAssignedContactStatus
} = require("../controllers/contactController");
const {
    getConversations,
    getConversationMessages,
    sendMessage,
    startConversation
} = require("../controllers/agentMessageController");
const { protect } = require("../middleware/authMiddleware");
const { sellerOnly, agentOnly } = require("../middleware/roleMiddleware");

const router = express.Router();

router.post("/activate", activateAgentAccount);

router.get("/mine", protect, sellerOnly, getSellerAgentData);
router.post(
    "/properties/:propertyId/change-request",
    protect,
    sellerOnly,
    requestAgentChange
);

router.get("/", getPublicAgents);
router.get("/:agentId/reviews", getAgentReviews);

// Agent dashboard (authenticated agents only)
router.get("/dashboard/profile", protect, agentOnly, getMyAgentProfile);
router.patch("/dashboard/profile", protect, agentOnly, updateMyAgentProfile);
router.get("/dashboard/stats", protect, agentOnly, getDashboardStats);
router.get("/dashboard/properties", protect, agentOnly, getAssignedProperties);
router.get("/dashboard/inquiries", protect, agentOnly, getAgentInquiries);
router.get(
    "/dashboard/contact-messages",
    protect,
    agentOnly,
    getAssignedContactMessages
);
router.patch(
    "/dashboard/contact-messages/:id/status",
    protect,
    agentOnly,
    updateAssignedContactStatus
);
router.patch(
    "/dashboard/inquiries/:id/status",
    protect,
    agentOnly,
    updateInquiryStatus
);
router.get("/dashboard/visits", protect, agentOnly, getVisits);
router.post("/dashboard/visits", protect, agentOnly, createVisit);
router.patch(
    "/dashboard/visits/:id/status",
    protect,
    agentOnly,
    updateVisitStatus
);
router.get("/dashboard/deals", protect, agentOnly, getDeals);
router.post("/dashboard/deals", protect, agentOnly, createDeal);
router.patch("/dashboard/deals/:id", protect, agentOnly, updateDeal);
router.get("/dashboard/performance", protect, agentOnly, getPerformance);
router.get("/dashboard/messages", protect, agentOnly, getConversations);
router.post("/dashboard/messages", protect, agentOnly, startConversation);
router.get(
    "/dashboard/messages/:id",
    protect,
    agentOnly,
    getConversationMessages
);
router.post(
    "/dashboard/messages/:id",
    protect,
    agentOnly,
    sendMessage
);

module.exports = router;
