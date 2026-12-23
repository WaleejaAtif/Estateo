
const express = require("express");
const router = express.Router();

const {
    createProperty,
    getProperties,
    getPropertyById,
    getMyProperties,
    updateProperty,
    uploadVerificationDocument,
    downloadVerificationDocument,
    submitPropertyForApproval,
    deleteProperty
} = require("../controllers/propertyController");

const { protect } = require("../middleware/authMiddleware");
const { sellerOnly, sellerOrAdmin } = require("../middleware/roleMiddleware");
const {
    upload,
    verificationDocumentUpload
} = require("../middleware/uploadMiddleware");

// Public routes
router.get("/", getProperties);

// Seller routes
router.get("/seller/my-properties", protect, sellerOrAdmin, getMyProperties);
router.post(
    "/:id/verification-documents/:documentType",
    protect,
    sellerOrAdmin,
    verificationDocumentUpload,
    uploadVerificationDocument
);
router.get(
    "/:id/verification-documents/:documentType",
    protect,
    sellerOrAdmin,
    downloadVerificationDocument
);

router.post(
    "/",
    protect,
    sellerOrAdmin,
    upload.array("images", 10),
    createProperty
);

router.put(
    "/:id",
    protect,
    sellerOrAdmin,
    upload.array("images", 10),
    updateProperty
);
router.patch("/:id/submit", protect, sellerOnly, submitPropertyForApproval);
router.delete("/:id", protect, sellerOrAdmin, deleteProperty);

// Keep this route last
router.get("/:id", getPropertyById);

module.exports = router;
