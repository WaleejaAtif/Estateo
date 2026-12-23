
const User = require("../models/User");
const Property = require("../models/Property");
const Inquiry = require("../models/Inquiry");
const Review = require("../models/Review");
const Favorite = require("../models/Favorite");

// ADMIN DASHBOARD
const getDashboardStats = async (req, res) => {
    try {
        const [
            totalUsers,
            totalBuyers,
            totalSellers,
            totalProperties,
            approvedProperties,
            pendingProperties,
            draftProperties,
            rejectedProperties,
            totalInquiries,
            newInquiries,
            totalReviews
        ] = await Promise.all([
            User.countDocuments(),
            User.countDocuments({ role: "buyer" }),
            User.countDocuments({ role: "seller" }),
            Property.countDocuments(),
            Property.countDocuments({ status: "approved" }),
            Property.countDocuments({ status: "pending" }),
            Property.countDocuments({ status: "draft" }),
            Property.countDocuments({ status: "rejected" }),
            Inquiry.countDocuments(),
            Inquiry.countDocuments({ status: { $in: ["pending", "new"] } }),
            Review.countDocuments()
        ]);

        res.status(200).json({
            success: true,
            stats: {
                users: {
                    total: totalUsers,
                    buyers: totalBuyers,
                    sellers: totalSellers
                },
                properties: {
                    total: totalProperties,
                    approved: approvedProperties,
                    pending: pendingProperties,
                    draft: draftProperties,
                    rejected: rejectedProperties
                },
                inquiries: {
                    total: totalInquiries,
                    new: newInquiries
                },
                reviews: {
                    total: totalReviews
                }
            }
        });
    } catch (error) {
        console.error("Admin Dashboard Error:", error);
        res.status(500).json({
            success: false,
            message: "Unable to load admin dashboard."
        });
    }
};

// SELLER DASHBOARD
const getSellerDashboardStats = async (req, res) => {
    try {
        const sellerId = req.user._id;

        const [
            totalProperties,
            approvedProperties,
            pendingProperties,
            draftProperties,
            rejectedProperties,
            totalInquiries,
            newInquiries
        ] = await Promise.all([
            Property.countDocuments({ seller: sellerId }),
            Property.countDocuments({ seller: sellerId, status: "approved" }),
            Property.countDocuments({ seller: sellerId, status: "pending" }),
            Property.countDocuments({ seller: sellerId, status: "draft" }),
            Property.countDocuments({ seller: sellerId, status: "rejected" }),
            Inquiry.countDocuments({ seller: sellerId }),
            Inquiry.countDocuments({
                seller: sellerId,
                status: { $in: ["pending", "new"] }
            })
        ]);

        res.status(200).json({
            success: true,
            stats: {
                properties: {
                    total: totalProperties,
                    approved: approvedProperties,
                    pending: pendingProperties,
                    draft: draftProperties,
                    rejected: rejectedProperties
                },
                inquiries: {
                    total: totalInquiries,
                    new: newInquiries
                }
            }
        });
    } catch (error) {
        console.error("Seller Dashboard Error:", error);
        res.status(500).json({
            success: false,
            message: "Unable to load seller dashboard."
        });
    }
};

// BUYER DASHBOARD
const getBuyerDashboardStats = async (req, res) => {
    try {
        const buyerId = req.user._id;

        const [
            totalFavorites,
            totalInquiries,
            newInquiries,
            totalReviews
        ] = await Promise.all([
            Favorite.countDocuments({ user: buyerId }),
            Inquiry.countDocuments({ buyer: buyerId }),
            Inquiry.countDocuments({
                buyer: buyerId,
                status: { $in: ["pending", "new"] }
            }),
            Review.countDocuments({ user: buyerId })
        ]);

        res.status(200).json({
            success: true,
            stats: {
                favorites: totalFavorites,
                inquiries: {
                    total: totalInquiries,
                    new: newInquiries
                },
                reviews: totalReviews
            }
        });
    } catch (error) {
        console.error("Buyer Dashboard Error:", error);
        res.status(500).json({
            success: false,
            message: "Unable to load buyer dashboard."
        });
    }
};

module.exports = {
    getDashboardStats,
    getSellerDashboardStats,
    getBuyerDashboardStats
};
