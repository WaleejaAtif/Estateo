
const mongoose = require("mongoose");
const Notification = require("../models/Notification");
const User = require("../models/User");

const createNotification = async ({
    userId,
    title,
    message,
    type = "system",
    relatedProperty = null,
    relatedContact = null
}) => {
    try {
        if (!userId || !mongoose.isValidObjectId(userId)) {
            throw new Error("A valid user ID is required.");
        }

        if (!title || typeof title !== "string" || !title.trim()) {
            throw new Error("Notification title is required.");
        }

        if (!message || typeof message !== "string" || !message.trim()) {
            throw new Error("Notification message is required.");
        }

        const allowedTypes = ["inquiry", "property", "review", "account", "system"];

        if (!allowedTypes.includes(type)) {
            throw new Error("Invalid notification type.");
        }

        if (
            relatedProperty &&
            !mongoose.isValidObjectId(relatedProperty)
        ) {
            throw new Error("Invalid related property ID.");
        }

        if (
            relatedContact &&
            !mongoose.isValidObjectId(relatedContact)
        ) {
            throw new Error("Invalid related contact ID.");
        }

        return await Notification.create({
            user: userId,
            title: title.trim(),
            message: message.trim(),
            type,
            relatedProperty,
            relatedContact
        });

    } catch (error) {
        console.error("Notification Service Error:", error.message);
        throw error;
    }
};

const notifySellerAboutInquiry = async (sellerId, property) => {
    if (!property?._id) {
        throw new Error("Valid property information is required.");
    }

    return createNotification({
        userId: sellerId,
        title: "New Property Inquiry",
        message: `Someone has sent an inquiry about your property: ${property.title || "Untitled Property"}`,
        type: "inquiry",
        relatedProperty: property._id
    });
};

const notifyPropertyApproved = async (sellerId, property) => {
    if (!property?._id) {
        throw new Error("Valid property information is required.");
    }

    return createNotification({
        userId: sellerId,
        title: "Property Approved",
        message: `Your property "${property.title || "Untitled Property"}" has been approved and is now visible to buyers.`,
        type: "property",
        relatedProperty: property._id
    });
};

const notifyPropertyRejected = async (sellerId, property) => {
    if (!property?._id) {
        throw new Error("Valid property information is required.");
    }

    return createNotification({
        userId: sellerId,
        title: "Property Rejected",
        message: `Your property "${property.title || "Untitled Property"}" was not approved. Please review the listing details.`,
        type: "property",
        relatedProperty: property._id
    });
};

const notifyAdminsAboutReview = async (review) => {
    const admins = await User.find({ role: { $in: ["admin", "super_admin"] } }).select("_id").lean();
    const property = review.property?._id || review.property;
    const propertyTitle =
        review.property?.title || review.propertyTitle || "a property";

    return Promise.all(
        admins.map((admin) =>
            createNotification({
                userId: admin._id,
                title: "New Buyer Review",
                message: `A buyer submitted a review for ${propertyTitle}.`,
                type: "review",
                relatedProperty: property || null
            })
        )
    );
};

const notifyBuyerAboutReviewStatus = async (review, status) => {
    const buyerId = review.user?._id || review.user;
    const property = review.property?._id || review.property;
    const propertyTitle = review.property?.title || "your property";
    const statusText = status === "published" ? "published" : "rejected";

    return createNotification({
        userId: buyerId,
        title: `Your Review Was ${statusText}`,
        message: `Your review for ${propertyTitle} was ${statusText} by the admin.`,
        type: "review",
        relatedProperty: property || null
    });
};

module.exports = {
    createNotification,
    notifySellerAboutInquiry,
    notifyPropertyApproved,
    notifyPropertyRejected,
    notifyAdminsAboutReview,
    notifyBuyerAboutReviewStatus
};
