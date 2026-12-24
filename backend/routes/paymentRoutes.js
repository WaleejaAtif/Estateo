const express = require("express");
const router = express.Router();

const {
    createPayment,
    getMyPayments,
    getAllPayments,
    updatePaymentStatus
} = require("../controllers/paymentController");
const { protect, authorize } = require("../middleware/authMiddleware");
const { adminOnly } = require("../middleware/roleMiddleware");

router.post("/", protect, authorize("buyer"), createPayment);
router.get("/mine", protect, authorize("buyer"), getMyPayments);
router.get("/", protect, adminOnly, getAllPayments);
router.patch("/:id/status", protect, adminOnly, updatePaymentStatus);

module.exports = router;
