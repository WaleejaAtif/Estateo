const express = require("express");
const router = express.Router();

const {
    getMyVisits,
    getSellerVisits,
    getAdminVisits,
    requestVisit
} = require("../controllers/visitController");
const { protect, authorize } = require("../middleware/authMiddleware");

router.post("/request", protect, authorize("buyer"), requestVisit);
router.get("/my", protect, authorize("buyer"), getMyVisits);
router.get("/seller", protect, authorize("seller"), getSellerVisits);
router.get("/admin", protect, authorize("admin", "super_admin"), getAdminVisits);

module.exports = router;
