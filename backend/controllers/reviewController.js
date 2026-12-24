
const mongoose = require("mongoose");
const Review = require("../models/Review");
const Property = require("../models/Property");
const {
    notifyAdminsAboutReview,
    notifyBuyerAboutReviewStatus
} = require("../services/notificationService");

// ADD REVIEW
const addReview = async (req, res) => {
    try {
        const { propertyId, rating, comment } = req.body;

        if (!propertyId || !rating || !comment) {
            return res.status(400).json({
                success: false,
                message: "Property, rating and comment are required."
            });
        }

        if (
            typeof propertyId !== "string" ||
            !/^[a-f\d]{24}$/i.test(propertyId) ||
            !mongoose.Types.ObjectId.isValid(propertyId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid property ID."
            });
        }

        if (!Number.isInteger(Number(rating)) || Number(rating) < 1 || Number(rating) > 5) {
            return res.status(400).json({
                success: false,
                message: "Rating must be between 1 and 5."
            });
        }

        const property = await Property.findOne({
            _id: propertyId,
            status: "approved"
        });

        if (!property) {
            return res.status(404).json({
                success: false,
                message: "Property not found."
            });
        }

        const review = await Review.create({
            user: req.user._id,
            property: propertyId,
            rating: Number(rating),
            comment
        });

        try {
            await notifyAdminsAboutReview({
                ...review.toObject(),
                property
            });
        } catch (notificationError) {
            console.error("Notify admins about review error:", notificationError);
        }

        res.status(201).json({
            success: true,
            message: "Review submitted successfully.",
            review
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "You have already reviewed this property."
            });
        }

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// GET PROPERTY REVIEWS
const getPropertyReviews = async (req, res) => {
    try {
        if (
            !/^[a-f\d]{24}$/i.test(req.params.propertyId) ||
            !mongoose.Types.ObjectId.isValid(req.params.propertyId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid property ID."
            });
        }

        const reviews = await Review.find({
            property: req.params.propertyId,
            $or: [
                { status: "published" },
                { status: { $exists: false } }
            ]
        })
            .populate("user", "name profileImage")
            .sort({ createdAt: -1 });

        const total = reviews.length;
        const averageRating = total
            ? reviews.reduce((sum, review) => sum + review.rating, 0) / total
            : 0;

        res.status(200).json({
            success: true,
            count: total,
            averageRating: Number(averageRating.toFixed(1)),
            reviews
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// GET REVIEWS WRITTEN BY THE LOGGED-IN BUYER
const getMyReviews = async (req, res) => {
    try {
        const reviews = await Review.find({ user: req.user._id })
            .populate("property", "title location")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: reviews.length,
            reviews
        });
    } catch (error) {
        console.error("Get My Reviews Error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load your reviews."
        });
    }
};

// GET ALL REVIEWS FOR ADMIN MODERATION
const getAllReviews = async (req, res) => {
    try {
        const reviews = await Review.find()
            .populate("user", "name email")
            .populate("property", "title location")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: reviews.length,
            reviews
        });
    } catch (error) {
        console.error("Get All Reviews Error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load reviews."
        });
    }
};

const updateReviewStatus = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid review ID."
            });
        }

        if (!["pending", "published", "rejected"].includes(req.body.status)) {
            return res.status(400).json({
                success: false,
                message: "Review status must be pending, published, or rejected."
            });
        }

        const existingReview = await Review.findById(req.params.id);
        if (!existingReview) {
            return res.status(404).json({
                success: false,
                message: "Review not found."
            });
        }

        const review = await Review.findByIdAndUpdate(
            req.params.id,
            { status: req.body.status },
            { new: true, runValidators: true }
        )
            .populate("user", "name email")
            .populate("property", "title location");

        if (!review) {
            return res.status(404).json({
                success: false,
                message: "Review not found."
            });
        }

        if (existingReview.status !== req.body.status) {
            try {
                await notifyBuyerAboutReviewStatus(review, req.body.status);
            } catch (notificationError) {
                console.error("Notify buyer about review status error:", notificationError);
            }
        }

        return res.status(200).json({
            success: true,
            message: `Review ${req.body.status} successfully.`,
            review
        });
    } catch (error) {
        console.error("Update Review Status Error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to update review status."
        });
    }
};

// DELETE MY REVIEW
const deleteMyReview = async (req, res) => {
    try {
        const query = { _id: req.params.id };
        if (!["admin", "super_admin"].includes(req.user.role)) query.user = req.user._id;

        const review = await Review.findOneAndDelete(query);

        if (!review) {
            return res.status(404).json({
                success: false,
                message: "Review not found or access denied."
            });
        }

        res.status(200).json({
            success: true,
            message: "Review deleted successfully."
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

module.exports = {
    addReview,
    getPropertyReviews,
    getMyReviews,
    getAllReviews,
    updateReviewStatus,
    deleteMyReview
};
