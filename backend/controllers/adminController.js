
const mongoose = require("mongoose");
const Property = require("../models/Property");
const serializeProperty = require("../utils/propertySerializer");
const {
    notifyPropertyApproved,
    notifyPropertyRejected,
    createNotification
} = require("../services/notificationService");

// GET ALL PROPERTIES FOR ADMIN MANAGEMENT
const getAllProperties = async (req, res) => {
    try {
        const { status, listingType, search } = req.query;
        const filter = {};

        if (status && status !== "all") {
            if (!["draft", "pending", "approved", "rejected", "suspended"].includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid property status filter."
                });
            }
            filter.status = status;
        }

        if (listingType && listingType !== "all") {
            if (!["sale", "rent"].includes(listingType)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid listing type filter."
                });
            }
            filter.listingType = listingType;
        }

        const searchTerm = String(search || "").trim();
        if (searchTerm) {
            const escaped = searchTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            filter.$or = [
                { title: new RegExp(escaped, "i") },
                { "location.city": new RegExp(escaped, "i") },
                { "location.area": new RegExp(escaped, "i") }
            ];
        }

        const properties = await Property.find(filter)
            .select("+verificationDocuments")
            .populate("seller", "name email phone")
            .populate(
                "assignedAgent",
                "name email phone whatsapp agentType profileImage status"
            )
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: properties.length,
            properties: properties.map(property =>
                serializeProperty(property, { includeVerificationDocuments: true })
            )
        });
    } catch (error) {
        console.error("Get All Admin Properties Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch properties."
        });
    }
};

// GET ALL PENDING PROPERTIES
const getPendingProperties = async (req, res) => {
    try {
        const properties = await Property.find({ status: "pending" })
            .select("+verificationDocuments")
            .populate("seller", "name email phone")
            .populate(
                "assignedAgent",
                "name email phone whatsapp agentType profileImage status"
            )
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: properties.length,
            properties: properties.map(property =>
                serializeProperty(property, { includeVerificationDocuments: true })
            )
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// APPROVE PROPERTY
const approveProperty = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid property ID."
            });
        }

        const property = await Property.findById(req.params.id)
            .select("+verificationDocuments");

        if (!property) {
            return res.status(404).json({
                success: false,
                message: "Property not found."
            });
        }

        if (property.status !== "pending") {
            return res.status(400).json({
                success: false,
                message: "Only pending properties can be approved."
            });
        }

        property.status = "approved";
        await property.save();

        try {
            await notifyPropertyApproved(property.seller, property);
        } catch (notificationError) {
            console.error("Notify seller about property approval error:", notificationError);
        }

        res.status(200).json({
            success: true,
            message: "Property approved successfully.",
            property: serializeProperty(property, { includeVerificationDocuments: true })
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// REJECT PROPERTY
const rejectProperty = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid property ID."
            });
        }

        const property = await Property.findById(req.params.id)
            .select("+verificationDocuments");

        if (!property) {
            return res.status(404).json({
                success: false,
                message: "Property not found."
            });
        }

        if (property.status !== "pending") {
            return res.status(400).json({
                success: false,
                message: "Only pending properties can be rejected."
            });
        }

        property.status = "rejected";
        await property.save();

        try {
            await notifyPropertyRejected(property.seller, property);
        } catch (notificationError) {
            console.error("Notify seller about property rejection error:", notificationError);
        }

        res.status(200).json({
            success: true,
            message: "Property rejected successfully.",
            property: serializeProperty(property, { includeVerificationDocuments: true })
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const updatePropertyStatus = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid property ID."
            });
        }

        const status = String(req.body?.status || "").trim();
        const allowed = ["draft", "pending", "approved", "rejected", "suspended"];
        if (!allowed.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid property status."
            });
        }

        const property = await Property.findById(req.params.id);
        if (!property) {
            return res.status(404).json({
                success: false,
                message: "Property not found."
            });
        }

        const previousStatus = property.status;
        if (previousStatus === status) {
            return res.status(400).json({
                success: false,
                message: `Property is already ${status}.`
            });
        }

        property.status = status;
        await property.save();

        const statusMessages = {
            approved: "Your property has been approved and is now live.",
            rejected: "Your property has been rejected.",
            suspended: "Your property has been suspended by the admin.",
            draft: "Your property has been moved back to draft.",
            pending: "Your property has been submitted for review."
        };

        try {
            await createNotification({
                userId: property.seller,
                title: `Property ${status.charAt(0).toUpperCase() + status.slice(1)}`,
                message: `${statusMessages[status] || "Property status updated."} (${property.title})`,
                type: "system",
                relatedProperty: property._id
            });
        } catch (notificationError) {
            console.error("Notify seller about property status error:", notificationError);
        }

        return res.status(200).json({
            success: true,
            message: `Property marked as ${status}.`,
            property: serializeProperty(property, { includeVerificationDocuments: true })
        });
    } catch (error) {
        console.error("Admin property status update failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to update property status."
        });
    }
};

module.exports = {
    getAllProperties,
    getPendingProperties,
    approveProperty,
    rejectProperty,
    updatePropertyStatus
};
