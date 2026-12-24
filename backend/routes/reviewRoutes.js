
const express = require("express");
const router = express.Router();

const {
    addReview,
    getPropertyReviews,
    getMyReviews,
    getAllReviews,
    updateReviewStatus,
    deleteMyReview
} = require("../controllers/reviewController");

const { protect, authorize } = require("../middleware/authMiddleware");

// Public: View reviews
router.get("/property/:propertyId", getPropertyReviews);

// Buyer: list own reviews
router.get("/my", protect, authorize("buyer"), getMyReviews);

// Buyer: Add review
router.post("/", protect, authorize("buyer"), addReview);

// Admin: moderate and list reviews
router.get("/", protect, authorize("admin", "super_admin"), getAllReviews);
router.patch("/:id/status", protect, authorize("admin", "super_admin"), updateReviewStatus);

// Buyer: Delete own review; admins may remove any review
router.delete("/:id", protect, authorize("buyer", "admin", "super_admin"), deleteMyReview);

module.exports = router;
