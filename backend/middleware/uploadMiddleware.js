
const multer = require("multer");
const { cloudinary, assertConfigured } = require("../config/cloudinary");
const path = require("path");
const { Readable } = require("stream");

const storage = multer.memoryStorage();
const PROFILE_IMAGE_SIZE_LIMIT = 5 * 1024 * 1024;

const fileFilter = (req, file, cb) => {
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error("Only JPG, PNG and WEBP images are allowed."));
    }
};

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 10
    }
});

const profileImageFilter = (req, file, cb) => {
    const extension = path.extname(file.originalname || "").toLowerCase();
    const isJpeg =
        file.mimetype === "image/jpeg" &&
        (extension === ".jpg" || extension === ".jpeg");
    const isPng = file.mimetype === "image/png" && extension === ".png";

    if (isJpeg || isPng) {
        cb(null, true);
        return;
    }

    const error = new Error("Profile image must be a JPG, JPEG, or PNG file.");
    error.statusCode = 400;
    cb(error);
};

const agentImageUpload = multer({
    storage,
    fileFilter: profileImageFilter,
    limits: {
        fileSize: PROFILE_IMAGE_SIZE_LIMIT,
        files: 1
    }
});

const verificationDocumentUploadMiddleware = multer({
    storage,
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

        const error = new Error("Verification documents must be PDF, JPG, or PNG files.");
        error.statusCode = 400;
        cb(error);
    },
    limits: {
        fileSize: 4 * 1024 * 1024,
        files: 1
    }
}).single("document");

const verificationDocumentUpload = (req, res, next) => {
    verificationDocumentUploadMiddleware(req, res, (error) => {
        if (error) {
            const message = error.code === "LIMIT_FILE_SIZE"
                ? "Verification documents must not exceed 4 MB."
                : error.message || "Verification document upload failed.";
            return res.status(error.statusCode || 400).json({
                success: false,
                message
            });
        }
        next();
    });
};

const contentImageUpload = (req, res, next) => {
    upload.single("image")(req, res, (error) => {
        if (error) {
            const message = error.code === "LIMIT_FILE_SIZE"
                ? "Content images must not exceed 5 MB."
                : error.message || "Content image upload failed.";
            return res.status(error.statusCode || 400).json({
                success: false,
                message
            });
        }
        next();
    });
};

const uploadToCloudinary = async (fileBuffer) => {
    assertConfigured();

    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                folder: "estateo/properties",
                transformation: [
                    { width: 1600, height: 1200, crop: "limit" }
                ],
                resource_type: "image"
            },
            (error, result) => {
                if (error) reject(error);
                else resolve(result);
            }
        );

        Readable.from(fileBuffer).pipe(stream);
    });
};

const uploadAgentImageToCloudinary = (fileBuffer) =>
    new Promise((resolve, reject) => {
        try {
            assertConfigured();
        } catch (error) {
            reject(error);
            return;
        }

        const stream = cloudinary.uploader.upload_stream(
            {
                folder: "estateo/agents",
                transformation: [{ width: 900, height: 900, crop: "limit" }],
                resource_type: "image"
            },
            (error, result) => {
                if (error) reject(error);
                else resolve(result);
            }
        );

        stream.end(fileBuffer);
    });

const uploadContentImageToCloudinary = (fileBuffer, contentType) =>
    new Promise((resolve, reject) => {
        try {
            assertConfigured();
        } catch (error) {
            reject(error);
            return;
        }

        const stream = cloudinary.uploader.upload_stream(
            {
                folder: `estateo/${contentType === "blog" ? "blogs" : "services"}`,
                transformation: [{ width: 1600, height: 1200, crop: "limit" }],
                resource_type: "image"
            },
            (error, result) => {
                if (error) reject(error);
                else resolve(result);
            }
        );

        stream.end(fileBuffer);
    });

const deleteCloudinaryImage = (publicId) => {
    assertConfigured();
    return cloudinary.uploader.destroy(publicId, { resource_type: "image" });
};

module.exports = {
    upload,
    agentImageUpload,
    verificationDocumentUpload,
    contentImageUpload,
    uploadToCloudinary,
    uploadAgentImageToCloudinary,
    uploadContentImageToCloudinary,
    deleteCloudinaryImage
};
