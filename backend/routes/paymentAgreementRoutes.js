const express = require("express");
const router = express.Router();

const {
    propose,
    listAgreements,
    getAgreement,
    sellerRespond,
    buyerRespond,
    updatePreference
} = require("../controllers/paymentAgreementController");
const { protect, authorize } = require("../middleware/authMiddleware");

const parties = authorize("buyer", "seller", "agent", "admin", "super_admin");

router.post("/", protect, authorize("buyer"), propose);
router.get("/", protect, parties, listAgreements);
router.get("/:id", protect, parties, getAgreement);
router.post("/:id/seller-response", protect, authorize("seller"), sellerRespond);
router.post("/:id/buyer-response", protect, authorize("buyer"), buyerRespond);
router.patch("/:id/preference", protect, authorize("seller"), updatePreference);

module.exports = router;
