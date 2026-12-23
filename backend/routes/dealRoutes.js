const express = require("express");
const multer = require("multer");
const path = require("path");
const router = express.Router();

const {
    getMyDeals,
    getDeal,
    submitOffer,
    respondToOffer,
    confirmTerms,
    uploadDealDocument,
    deleteDealDocument
} = require("../controllers/dealController");
const { protect, authorize } = require("../middleware/authMiddleware");

const dealDocumentUpload = multer({
    storage: multer.memoryStorage(),
    fileFilter: (req, file, cb) => {
        const extension = path.extname(file.originalname || "").toLowerCase();
        const allowed = {
            "application/pdf": [".pdf"],
            "image/jpeg": [".jpg", ".jpeg"],
            "image/png": [".png"]
        };
        if (allowed[file.mimetype]?.includes(extension)) {
            cb(null, true);
            return;
        }
        const error = new Error("Documents must be PDF, JPG, or PNG files.");
        error.statusCode = 400;
        cb(error);
    },
    limits: { fileSize: 4 * 1024 * 1024, files: 1 }
}).single("document");

const dealDocumentMiddleware = (req, res, next) => {
    dealDocumentUpload(req, res, (error) => {
        if (error) {
            const message =
                error.code === "LIMIT_FILE_SIZE"
                    ? "Documents must not exceed 4 MB."
                    : error.message || "Document upload failed.";
            return res.status(error.statusCode || 400).json({
                success: false,
                message
            });
        }
        next();
    });
};

router.get("/my", protect, authorize("buyer", "seller"), getMyDeals);
router.get(
    "/:id",
    protect,
    authorize("buyer", "seller", "agent", "admin"),
    getDeal
);
router.post(
    "/:id/offers",
    protect,
    authorize("buyer", "seller", "agent"),
    submitOffer
);
router.post(
    "/:id/offers/:offerId/respond",
    protect,
    authorize("buyer", "seller", "agent"),
    respondToOffer
);
router.post(
    "/:id/confirm",
    protect,
    authorize("buyer", "seller"),
    confirmTerms
);
router.post(
    "/:id/documents",
    protect,
    authorize("buyer", "seller", "agent"),
    dealDocumentMiddleware,
    uploadDealDocument
);
router.delete(
    "/:id/documents/:documentId",
    protect,
    authorize("buyer", "seller", "agent"),
    deleteDealDocument
);

module.exports = router;
