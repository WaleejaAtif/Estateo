const express = require("express");
const router = express.Router();

const {
    createPlan,
    listPlans,
    getPlan,
    verifyInstallment,
    updateInstallmentStatus,
    updatePayout,
    getReportSummary,
    exportPlansCsv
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
    "/export",
    protect,
    adminOnly,
    exportPlansCsv
);
router.get(
    "/:id",
    protect,
    authorize("admin", "super_admin", "agent", "buyer", "seller"),
    getPlan
);

// Write access: admin / super_admin only.
router.post(
    "/",
    protect,
    adminOnly,
    createPlan
);
router.patch(
    "/:id/installments/:installmentId/verify",
    protect,
    adminOnly,
    verifyInstallment
);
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
