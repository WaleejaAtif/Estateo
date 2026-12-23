const express = require("express");
const router = express.Router();

const {
    getBuyerPreferences,
    saveBuyerPreferences,
    getBuyerMatches
} = require("../controllers/buyerController");
const {
    getBuyerAgents,
    requestBuyerAgentChange
} = require("../controllers/buyerAgentController");
const { createAgentReview } = require("../controllers/agentReviewController");
const { protect, authorize } = require("../middleware/authMiddleware");

router.use(protect, authorize("buyer"));
router.get("/agents", getBuyerAgents);
router.post("/agents/:agentId/reviews", createAgentReview);
router.post(
    "/properties/:propertyId/agent-change-requests",
    requestBuyerAgentChange
);
router.get("/preferences", getBuyerPreferences);
router.put("/preferences", saveBuyerPreferences);
router.get("/matches", getBuyerMatches);

module.exports = router;
