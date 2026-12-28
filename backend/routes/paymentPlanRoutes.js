const express = require("express");
const router = express.Router();

const {
    listPlans,
    getPlan,
    updateInstallmentStatus,
    updatePayout,
    getReportSummary
} = require("../controllers/paymentPlanController");
const { protect, authorize } = require("../middleware/authMiddleware");
const { adminOnly } = require("../middleware/roleMiddleware");

// Read access: admin, super_admin, agent (filtered), buyer, seller (own).
router.get(
    "/",
    protect,
    authorize("admin", "super_admin", "agent", "buyer", "seller"),
    listPlans
);
router.get(
    "/reports/summary",
    protect,
    adminOnly,
    getReportSummary
);
router.get(
    "/:id",
    protect,
    authorize("admin", "super_admin", "agent", "buyer", "seller"),
    getPlan
);

// Plan creation happens only after the buyer and seller mutually approve an agreement.
router.patch(
    "/:id/installments/:installmentId/status",
    protect,
    adminOnly,
    updateInstallmentStatus
);
router.patch(
    "/:id/payout",
    protect,
    adminOnly,
    updatePayout
);

module.exports = router;
