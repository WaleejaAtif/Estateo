const express = require("express");
const router = express.Router();

const {
    createPayment,
    getMyPayments,
    getSellerPayments,
    getAgentPayments,
    getAllPayments,
    getPlanPayments,
    getMyReceivingDetails,
    updateReceivingDetails,
    getReceivingDetailsForPlan,
    reviewPayment
} = require("../controllers/paymentController");
const { protect, authorize } = require("../middleware/authMiddleware");
const { adminOnly } = require("../middleware/roleMiddleware");

router.post("/", protect, authorize("buyer"), createPayment);
router.get("/mine", protect, authorize("buyer"), getMyPayments);
router.get("/seller", protect, authorize("seller"), getSellerPayments);
router.get("/agent", protect, authorize("agent"), getAgentPayments);
router.get("/plan/:planId", protect, authorize("buyer", "seller", "agent", "admin", "super_admin"), getPlanPayments);
router.get("/receiving-details/mine", protect, authorize("seller"), getMyReceivingDetails);
router.put("/receiving-details", protect, authorize("seller"), updateReceivingDetails);
router.get("/receiving-details/:planId", protect, authorize("buyer"), getReceivingDetailsForPlan);
router.get("/", protect, adminOnly, getAllPayments);
router.patch("/:id/review", protect, authorize("seller", "admin", "super_admin"), reviewPayment);

module.exports = router;
