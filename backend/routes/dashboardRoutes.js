
const express = require("express");
const router = express.Router();

const {
    getDashboardStats,
    getSellerDashboardStats,
    getBuyerDashboardStats
} = require("../controllers/dashboardController");

const { protect, authorize } = require("../middleware/authMiddleware");

router.use(protect);

router.get("/stats", authorize("admin", "super_admin"), getDashboardStats);
router.get("/seller", authorize("seller"), getSellerDashboardStats);
router.get("/buyer", authorize("buyer"), getBuyerDashboardStats);

module.exports = router;
