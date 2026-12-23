const express = require("express");
const router = express.Router();

const {
    createInquiry,
    getMyInquiries,
    getSellerInquiries,
    getAllInquiries,
    updateInquiryStatus
} = require("../controllers/inquiryController");

const { protect, optionalProtect, authorize } = require("../middleware/authMiddleware");
const { sellerOnly, adminOnly } = require("../middleware/roleMiddleware");
const validate = require("../middleware/validateMiddleware");
const {
    createInquiryValidator,
    updateInquiryStatusValidator
} = require("../validators/inquiryValidator");

router.post("/", optionalProtect, validate(createInquiryValidator), createInquiry);
router.get("/seller", protect, sellerOnly, getSellerInquiries);
router.get("/my", protect, authorize("buyer"), getMyInquiries);
router.patch(
    "/:id/status",
    protect,
    authorize("seller", "admin"),
    validate(updateInquiryStatusValidator),
    updateInquiryStatus
);
router.get("/", protect, adminOnly, getAllInquiries);

module.exports = router;
