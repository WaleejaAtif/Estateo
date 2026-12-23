const mongoose = require("mongoose");
const Inquiry = require("../models/Inquiry");
const Property = require("../models/Property");
const Notification = require("../models/Notification");

const INQUIRY_STATUSES = ["pending", "scheduled", "resolved"];
const LEGACY_STATUS = {
    new: "pending",
    contacted: "scheduled",
    closed: "resolved"
};
const LEGACY_STATUS_VALUES = {
    pending: ["pending", "new"],
    scheduled: ["scheduled", "contacted"],
    resolved: ["resolved", "closed"]
};
const INQUIRY_PROPERTY_FIELDS =
    "title price location images listingType assignedAgent";
const INQUIRY_AGENT_FIELDS =
    "name email phone whatsapp agentType profileImage status isVerified rating";

const normalizeStatus = (status) => LEGACY_STATUS[status] || status;

const serializeInquiry = (inquiry) => {
    const result = inquiry.toObject();
    result.status = normalizeStatus(result.status);
    return result;
};

const parseListOptions = (req) => {
    const parsePositiveInteger = (value, fallback, max, label) => {
        if (value === undefined) return fallback;

        const text = String(value);
        const parsed = Number(text);

        if (!/^\d+$/.test(text) || !Number.isInteger(parsed) || parsed < 1 || parsed > max) {
            const error = new Error(`${label} must be a whole number between 1 and ${max}.`);
            error.statusCode = 400;
            throw error;
        }

        return parsed;
    };

    const rawStatus = String(req.query.status || "all").toLowerCase();
    if (rawStatus !== "all" && !INQUIRY_STATUSES.includes(rawStatus)) {
        const error = new Error("Status must be pending, scheduled, or resolved.");
        error.statusCode = 400;
        throw error;
    }

    return {
        page: parsePositiveInteger(req.query.page, 1, 1000000, "Page"),
        limit: parsePositiveInteger(req.query.limit, 10, 100, "Limit"),
        status: rawStatus
    };
};

const getStatusQuery = (status) => {
    if (status === "all") return {};
    return { status: { $in: LEGACY_STATUS_VALUES[status] } };
};

const listInquiries = async (req, res, baseQuery, errorMessage) => {
    try {
        const { page, limit, status } = parseListOptions(req);
        const query = { ...baseQuery, ...getStatusQuery(status) };
        const skip = (page - 1) * limit;
        const [inquiries, total] = await Promise.all([
            Inquiry.find(query)
                .populate({
                    path: "property",
                    select: INQUIRY_PROPERTY_FIELDS,
                    populate: {
                        path: "assignedAgent",
                        select: INQUIRY_AGENT_FIELDS
                    }
                })
                .populate("seller", "name email phone")
                .populate("buyer", "name email phone")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
            Inquiry.countDocuments(query)
        ]);

        return res.status(200).json({
            success: true,
            count: inquiries.length,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
            inquiries: inquiries.map(serializeInquiry)
        });
    } catch (error) {
        console.error(`${errorMessage} Error:`, error);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode === 400
                ? error.message
                : errorMessage
        });
    }
};

const createInquiry = async (req, res) => {
    try {
        const { propertyId, name, phone, email, message, inquiryType } = req.body;
        const property = await Property.findOne({
            _id: propertyId,
            status: "approved"
        });

        if (!property) {
            return res.status(404).json({
                success: false,
                message: "Property not found or unavailable."
            });
        }

        if (
            req.user?.role === "seller" &&
            property.seller.toString() === req.user._id.toString()
        ) {
            return res.status(403).json({
                success: false,
                message: "You cannot inquire about your own property."
            });
        }

        const inquiry = await Inquiry.create({
            property: property._id,
            seller: property.seller,
            buyer: req.user?.role === "buyer" ? req.user._id : null,
            inquirer: req.user?._id || null,
            inquirerRole: req.user?.role === "buyer" || req.user?.role === "seller"
                ? req.user.role
                : "guest",
            agent: property.assignedAgent || null,
            name,
            phone,
            email: email || undefined,
            message,
            inquiryType
        });

        try {
            await Notification.create({
                user: property.seller,
                title: "New Property Inquiry",
                message: `You received a new inquiry for ${property.title}.`,
                type: "inquiry",
                relatedProperty: property._id
            });
        } catch (notificationError) {
            console.error("Create inquiry notification error:", notificationError);
        }

        if (property.assignedAgent) {
            try {
                const Agent = require("../models/Agent");
                const agentDoc = await Agent.findById(property.assignedAgent)
                    .select("user name")
                    .lean();
                if (agentDoc?.user) {
                    await Notification.create({
                        user: agentDoc.user,
                        title: "New Inquiry on Assigned Property",
                        message: `You received a new inquiry for ${property.title}.`,
                        type: "inquiry",
                        relatedProperty: property._id
                    });
                }
            } catch (agentNotifyError) {
                console.error("Agent inquiry notification error:", agentNotifyError);
            }
        }

        return res.status(201).json({
            success: true,
            message: "Your inquiry has been sent successfully.",
            inquiry: serializeInquiry(inquiry)
        });
    } catch (error) {
        console.error("Create Inquiry Error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to submit your inquiry."
        });
    }
};

const getMyInquiries = (req, res) =>
    listInquiries(
        req,
        res,
        { buyer: req.user._id },
        "Unable to load your inquiries."
    );

const getSellerInquiries = (req, res) =>
    listInquiries(
        req,
        res,
        { seller: req.user._id },
        "Unable to load seller inquiries."
    );

const getAllInquiries = (req, res) =>
    listInquiries(req, res, {}, "Unable to load inquiries.");

const updateInquiryStatus = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid inquiry ID."
            });
        }

        const query = { _id: req.params.id };
        if (req.user.role === "seller") {
            query.seller = req.user._id;
        }

        const inquiry = await Inquiry.findOneAndUpdate(
            query,
            { status: req.body.status },
            { new: true, runValidators: true }
        )
            .populate({
                path: "property",
                select: INQUIRY_PROPERTY_FIELDS,
                populate: {
                    path: "assignedAgent",
                    select: INQUIRY_AGENT_FIELDS
                }
            })
            .populate("seller", "name email phone")
            .populate("buyer", "name email phone");

        if (!inquiry) {
            return res.status(404).json({
                success: false,
                message: "Inquiry not found or access denied."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Inquiry status updated successfully.",
            inquiry: serializeInquiry(inquiry)
        });
    } catch (error) {
        console.error("Update Inquiry Status Error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to update inquiry status."
        });
    }
};

module.exports = {
    createInquiry,
    getMyInquiries,
    getSellerInquiries,
    getAllInquiries,
    updateInquiryStatus
};
