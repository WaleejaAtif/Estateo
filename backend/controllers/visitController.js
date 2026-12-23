const mongoose = require("mongoose");
const Property = require("../models/Property");
const PropertyVisit = require("../models/PropertyVisit");
const Agent = require("../models/Agent");
const { createNotification } = require("../services/notificationService");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const VISIT_STATUSES = ["scheduled", "confirmed", "completed", "cancelled"];

const parsePagination = (query, defaultLimit = 10) => {
    const page = Number.parseInt(query.page, 10) || 1;
    const limit = Number.parseInt(query.limit, 10) || defaultLimit;
    if (page < 1 || limit < 1 || limit > 100) return null;
    return { page, limit };
};

const PROPERTY_FIELDS = "title price location listingType images status";
const AGENT_FIELDS = "name email phone whatsapp profileImage agentType city";
const BUYER_FIELDS = "name email phone";

const listVisits = async (req, res, baseFilter, errorMessage) => {
    try {
        const pagination = parsePagination(req.query);
        if (!pagination) {
            return res.status(400).json({
                success: false,
                message: "Page must be positive and limit must be between 1 and 100."
            });
        }

        const filter = { ...baseFilter };
        const status = String(req.query.status || "").trim();
        if (status && status !== "all") {
            if (!VISIT_STATUSES.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid visit status filter."
                });
            }
            filter.status = status;
        }

        const { page, limit } = pagination;
        const [visits, total] = await Promise.all([
            PropertyVisit.find(filter)
                .populate("property", PROPERTY_FIELDS)
                .populate("agent", AGENT_FIELDS)
                .populate("buyer", BUYER_FIELDS)
                .sort({ scheduledAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            PropertyVisit.countDocuments(filter)
        ]);

        return res.json({
            success: true,
            visits,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        console.error(`${errorMessage}:`, error.message);
        return res.status(500).json({
            success: false,
            message: errorMessage
        });
    }
};

exports.getMyVisits = (req, res) =>
    listVisits(
        req,
        res,
        { buyer: req.user._id },
        "Unable to load your visits."
    );

exports.getSellerVisits = async (req, res) => {
    try {
        const properties = await Property.find({
            seller: req.user._id
        })
            .select("_id")
            .lean();
        const propertyIds = properties.map((property) => property._id);
        if (propertyIds.length === 0) {
            return res.json({
                success: true,
                visits: [],
                pagination: { page: 1, limit: 10, total: 0, totalPages: 0 }
            });
        }
        return listVisits(
            req,
            res,
            { property: { $in: propertyIds } },
            "Unable to load property visits."
        );
    } catch (error) {
        console.error("Seller visits lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load property visits."
        });
    }
};


exports.requestVisit = async (req, res) => {
    try {
        const { propertyId, scheduledAt, notes } = req.body || {};
        if (!isValidId(propertyId)) {
            return res.status(400).json({
                success: false,
                message: "A valid property ID is required."
            });
        }
        const visitDate = new Date(scheduledAt);
        if (!scheduledAt || Number.isNaN(visitDate.getTime())) {
            return res.status(400).json({
                success: false,
                message: "A valid visit date and time is required."
            });
        }
        if (visitDate < new Date(Date.now() - 60 * 60 * 1000)) {
            return res.status(400).json({
                success: false,
                message: "Visit must be scheduled in the future."
            });
        }

        const property = await Property.findOne({
            _id: propertyId,
            status: "approved"
        })
            .select("title assignedAgent seller")
            .lean();
        if (!property) {
            return res.status(404).json({
                success: false,
                message: "Property not found."
            });
        }
        if (!property.assignedAgent) {
            return res.status(400).json({
                success: false,
                message: "This property has no assigned agent to handle visits."
            });
        }

        const visit = await PropertyVisit.create({
            property: property._id,
            agent: property.assignedAgent,
            buyer: req.user._id,
            scheduledAt: visitDate,
            notes: `Requested by buyer. ${String(notes || "").trim()}`.slice(0, 1000)
        });

        const agentDoc = await Agent.findById(property.assignedAgent)
            .select("user name")
            .lean();
        if (agentDoc?.user) {
            await createNotification({
                userId: agentDoc.user,
                title: "Visit Request",
                message: `A buyer requested a visit for "${property.title}" on ${visitDate.toLocaleString()}. Please confirm or reschedule.`,
                type: "property",
                relatedProperty: property._id
            }).catch(() => {});
        }
        if (property.seller && String(property.seller) !== String(req.user._id)) {
            await createNotification({
                userId: property.seller,
                title: "Visit Request",
                message: `A buyer requested a visit for your property "${property.title}" on ${visitDate.toLocaleString()}.`,
                type: "property",
                relatedProperty: property._id
            }).catch(() => {});
        }

        return res.status(201).json({
            success: true,
            message: "Visit request sent. The agent will confirm shortly.",
            visit
        });
    } catch (error) {
        console.error("Visit request failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to request the visit."
        });
    }
};
exports.getAdminVisits = (req, res) =>
    listVisits(req, res, {}, "Unable to load visits.");
