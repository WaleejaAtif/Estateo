const mongoose = require("mongoose");
const Agent = require("../models/Agent");
const AgentReview = require("../models/AgentReview");
const Deal = require("../models/Deal");
const Inquiry = require("../models/Inquiry");
const Property = require("../models/Property");
const PropertyVisit = require("../models/PropertyVisit");
const { createNotification } = require("../services/notificationService");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const DEAL_STATUSES = [
    "new_lead",
    "contacted",
    "visit_scheduled",
    "negotiation",
    "documentation",
    "pending_approval",
    "approved",
    "completed",
    "cancelled"
];
const AGENT_UPDATABLE_STATUSES = DEAL_STATUSES.filter(
    (status) => !["approved", "completed"].includes(status)
);
const VISIT_STATUSES = ["scheduled", "confirmed", "completed", "cancelled"];

const parsePagination = (query, defaultLimit = 10) => {
    const page = Number.parseInt(query.page, 10) || 1;
    const limit = Number.parseInt(query.limit, 10) || defaultLimit;
    if (page < 1 || limit < 1 || limit > 100) return null;
    return { page, limit };
};

const resolveAgent = async (req, res) => {
    if (req.user?.role !== "agent") {
        res.status(403).json({
            success: false,
            message: "Only agents can access this resource."
        });
        return null;
    }
    const agent = await Agent.findOne({ user: req.user._id }).lean();
    if (!agent) {
        res.status(404).json({
            success: false,
            message: "No agent profile is linked to this account."
        });
        return null;
    }
    return agent;
};

const getAssignedPropertyIds = async (agentId) =>
    Property.find({ assignedAgent: agentId }).distinct("_id");

const notifyAgentUser = async (agent, payload) => {
    try {
        const agentDoc = await Agent.findById(agent._id)
            .select("user")
            .lean();
        if (agentDoc?.user) {
            await createNotification({
                userId: agentDoc.user,
                ...payload
            });
        }
    } catch (error) {
        console.error("Agent notification failed:", error.message);
    }
};

exports.getMyAgentProfile = async (req, res) => {
    try {
        const agent = await resolveAgent(req, res);
        if (!agent) return;
        return res.json({ success: true, agent });
    } catch (error) {
        console.error("Agent profile lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load your agent profile."
        });
    }
};

exports.updateMyAgentProfile = async (req, res) => {
    try {
        const agent = await Agent.findOne({ user: req.user._id });
        if (!agent) {
            return res.status(404).json({
                success: false,
                message: "No agent profile is linked to this account."
            });
        }

        const allowed = ["phone", "whatsapp", "city", "bio", "availability", "officeLocation", "desk"];
        const updates = {};
        for (const field of allowed) {
            if (req.body[field] !== undefined) {
                updates[field] = String(req.body[field]).trim();
            }
        }
        if (updates.availability && !["available", "busy", "away"].includes(updates.availability)) {
            return res.status(400).json({
                success: false,
                message: "Availability must be available, busy, or away."
            });
        }
        if (updates.bio && updates.bio.length > 1000) {
            return res.status(400).json({
                success: false,
                message: "Bio must be 1000 characters or fewer."
            });
        }

        Object.assign(agent, updates);
        await agent.save();
        return res.json({
            success: true,
            message: "Profile updated.",
            agent
        });
    } catch (error) {
        console.error("Agent profile update failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to update your profile."
        });
    }
};

exports.getDashboardStats = async (req, res) => {
    try {
        const agent = await resolveAgent(req, res);
        if (!agent) return;

        const agentId = agent._id;
        const assignedPropertyIds = await getAssignedPropertyIds(agentId);
        const [
            totalProperties,
            saleProperties,
            rentProperties,
            totalInquiries,
            pendingInquiries,
            upcomingVisits,
            activeDeals,
            completedDeals,
            ratingSummary
        ] = await Promise.all([
            Property.countDocuments({ assignedAgent: agentId }),
            Property.countDocuments({ assignedAgent: agentId, listingType: "sale" }),
            Property.countDocuments({ assignedAgent: agentId, listingType: "rent" }),
            Inquiry.countDocuments({ property: { $in: assignedPropertyIds } }),
            Inquiry.countDocuments({
                property: { $in: assignedPropertyIds },
                status: { $in: ["pending", "new"] }
            }),
            PropertyVisit.countDocuments({
                property: { $in: assignedPropertyIds },
                scheduledAt: { $gte: new Date() },
                status: { $in: ["scheduled", "confirmed"] }
            }),
            Deal.countDocuments({
                property: { $in: assignedPropertyIds },
                status: {
                    $in: ["new_lead", "contacted", "visit_scheduled", "negotiation", "documentation", "pending_approval"]
                }
            }),
            Deal.countDocuments({
                property: { $in: assignedPropertyIds },
                status: { $in: ["approved", "completed"] }
            }),
            AgentReview.aggregate([
                { $match: { agent: agentId } },
                {
                    $group: {
                        _id: "$agent",
                        averageRating: { $avg: "$rating" },
                        reviewCount: { $sum: 1 }
                    }
                }
            ])
        ]);

        return res.json({
            success: true,
            stats: {
                totalProperties,
                saleProperties,
                rentProperties,
                totalInquiries,
                pendingInquiries,
                upcomingVisits,
                activeDeals,
                completedDeals,
                averageRating:
                    ratingSummary[0]?.reviewCount > 0
                        ? Number(ratingSummary[0].averageRating.toFixed(1))
                        : agent.rating || 0,
                reviewCount: ratingSummary[0]?.reviewCount || 0
            }
        });
    } catch (error) {
        console.error("Agent dashboard stats failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load dashboard statistics."
        });
    }
};

exports.getAssignedProperties = async (req, res) => {
    try {
        const agent = await resolveAgent(req, res);
        if (!agent) return;

        const pagination = parsePagination(req.query);
        if (!pagination) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination parameters."
            });
        }

        const filter = { assignedAgent: agent._id };
        const listingType = String(req.query.listingType || "").trim();
        if (["sale", "rent"].includes(listingType)) {
            filter.listingType = listingType;
        }
        const status = String(req.query.status || "").trim();
        if (status) filter.status = status;
        const search = String(req.query.search || "").trim();
        if (search) {
            filter.title = new RegExp(
                search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
                "i"
            );
        }

        const { page, limit } = pagination;
        const [properties, total] = await Promise.all([
            Property.find(filter)
                .select("title price location images listingType status assignedAgent createdAt")
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Property.countDocuments(filter)
        ]);

        return res.json({
            success: true,
            properties,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        console.error("Agent properties lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load assigned properties."
        });
    }
};

exports.getAgentInquiries = async (req, res) => {
    try {
        const agent = await resolveAgent(req, res);
        if (!agent) return;

        const pagination = parsePagination(req.query);
        if (!pagination) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination parameters."
            });
        }

        const assignedPropertyIds = await getAssignedPropertyIds(agent._id);
        const filter = { property: { $in: assignedPropertyIds } };
        const status = String(req.query.status || "").trim();
        if (status && status !== "all") filter.status = status;

        const leadType = String(req.query.leadType || "").trim();
        if (leadType === "buyer") {
            filter.$or = [
                { inquirerRole: "buyer" },
                { inquirerRole: { $exists: false }, buyer: { $ne: null } }
            ];
        } else if (leadType === "seller") {
            filter.inquirerRole = "seller";
        } else if (leadType === "guest") {
            filter.$or = [
                { inquirerRole: "guest" },
                { inquirerRole: { $exists: false }, buyer: null }
            ];
        }

        const { page, limit } = pagination;
        const [inquiries, total] = await Promise.all([
            Inquiry.find(filter)
                .populate("property", "title listingType price location status")
                .populate("buyer", "name email phone")
                .populate("inquirer", "name email phone role")
                .populate("seller", "name email phone")
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Inquiry.countDocuments(filter)
        ]);

        return res.json({
            success: true,
            inquiries,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        console.error("Agent inquiries lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load inquiries."
        });
    }
};

exports.updateInquiryStatus = async (req, res) => {
    try {
        const agent = await resolveAgent(req, res);
        if (!agent) return;

        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid inquiry ID."
            });
        }
        const status = String(req.body?.status || "").trim();
        if (!["pending", "scheduled", "resolved"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Status must be pending, scheduled, or resolved."
            });
        }

        const assignedPropertyIds = await getAssignedPropertyIds(agent._id);
        const inquiry = await Inquiry.findOneAndUpdate(
            { _id: req.params.id, property: { $in: assignedPropertyIds } },
            { status },
            { new: true, runValidators: true }
        )
            .populate("property", "title")
            .lean();

        if (!inquiry) {
            return res.status(404).json({
                success: false,
                message: "Inquiry not found."
            });
        }

        return res.json({
            success: true,
            message: "Inquiry updated.",
            inquiry
        });
    } catch (error) {
        console.error("Agent inquiry update failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to update the inquiry."
        });
    }
};

exports.getVisits = async (req, res) => {
    try {
        const agent = await resolveAgent(req, res);
        if (!agent) return;

        const pagination = parsePagination(req.query);
        if (!pagination) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination parameters."
            });
        }

        const assignedPropertyIds = await getAssignedPropertyIds(agent._id);
        const filter = { property: { $in: assignedPropertyIds } };
        const status = String(req.query.status || "").trim();
        if (status && status !== "all") filter.status = status;
        const upcoming = String(req.query.upcoming || "").trim();
        if (upcoming === "true") {
            filter.scheduledAt = { $gte: new Date() };
        }

        const { page, limit } = pagination;
        const [visits, total] = await Promise.all([
            PropertyVisit.find(filter)
                .populate("property", "title price location listingType status")
                .populate("buyer", "name email phone")
                .sort({ scheduledAt: 1 })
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
        console.error("Agent visits lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load visits."
        });
    }
};

exports.createVisit = async (req, res) => {
    try {
        const agent = await resolveAgent(req, res);
        if (!agent) return;

        const { propertyId, buyerId, inquiryId, scheduledAt, notes } = req.body || {};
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
            assignedAgent: agent._id
        }).lean();
        if (!property) {
            return res.status(404).json({
                success: false,
                message: "Property not found among your assignments."
            });
        }

        let linkedInquiry = null;
        if (isValidId(inquiryId)) {
            linkedInquiry = await Inquiry.findOne({
                _id: inquiryId,
                agent: agent._id,
                property: property._id
            }).lean();
            if (!linkedInquiry) {
                return res.status(400).json({
                    success: false,
                    message: "Linked inquiry not found for this property."
                });
            }
        }

        const resolvedBuyerId = isValidId(buyerId)
            ? buyerId
            : linkedInquiry?.buyer || null;

        const visit = await PropertyVisit.create({
            property: property._id,
            agent: agent._id,
            buyer: resolvedBuyerId,
            inquiry: linkedInquiry?._id || null,
            scheduledAt: visitDate,
            notes: String(notes || "").trim().slice(0, 1000)
        });

        if (visit.buyer) {
            await createNotification({
                userId: visit.buyer,
                title: "Property Visit Scheduled",
                message: `A visit for "${property.title}" was scheduled for ${visitDate.toLocaleString()}.`,
                type: "property",
                relatedProperty: property._id
            }).catch(() => {});
        }

        if (property.seller) {
            await createNotification({
                userId: property.seller,
                title: "Property Visit Scheduled",
                message: `Your property "${property.title}" has a visit scheduled for ${visitDate.toLocaleString()} by ${agent.name || "your agent"}.`,
                type: "property",
                relatedProperty: property._id
            }).catch(() => {});
        }

        return res.status(201).json({
            success: true,
            message: "Visit scheduled.",
            visit
        });
    } catch (error) {
        console.error("Agent visit creation failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to schedule the visit."
        });
    }
};

exports.updateVisitStatus = async (req, res) => {
    try {
        const agent = await resolveAgent(req, res);
        if (!agent) return;

        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid visit ID."
            });
        }
        const status = String(req.body?.status || "").trim();
        if (!VISIT_STATUSES.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Status must be scheduled, confirmed, completed, or cancelled."
            });
        }

        const assignedPropertyIds = await getAssignedPropertyIds(agent._id);
        const visit = await PropertyVisit.findOneAndUpdate(
            { _id: req.params.id, property: { $in: assignedPropertyIds } },
            { status },
            { new: true, runValidators: true }
        ).lean();

        if (!visit) {
            return res.status(404).json({
                success: false,
                message: "Visit not found."
            });
        }

        return res.json({
            success: true,
            message: "Visit updated.",
            visit
        });
    } catch (error) {
        console.error("Agent visit update failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to update the visit."
        });
    }
};

exports.getDeals = async (req, res) => {
    try {
        const agent = await resolveAgent(req, res);
        if (!agent) return;

        const pagination = parsePagination(req.query);
        if (!pagination) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination parameters."
            });
        }

        const assignedPropertyIds = await getAssignedPropertyIds(agent._id);
        const filter = { property: { $in: assignedPropertyIds } };
        const status = String(req.query.status || "").trim();
        if (status && status !== "all") {
            if (!DEAL_STATUSES.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid deal status filter."
                });
            }
            filter.status = status;
        }

        const { page, limit } = pagination;
        const [deals, total] = await Promise.all([
            Deal.find(filter)
                .populate("property", "title price location listingType status")
                .populate("buyer", "name email phone")
                .populate("seller", "name email phone")
                .populate("offers.proposedBy", "name role")
                .populate("documents.uploadedBy", "name role")
                .sort({ updatedAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Deal.countDocuments(filter)
        ]);

        return res.json({
            success: true,
            deals,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        console.error("Agent deals lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load deals."
        });
    }
};

exports.createDeal = async (req, res) => {
    try {
        const agent = await resolveAgent(req, res);
        if (!agent) return;

        const { propertyId, buyerId, inquiryId, dealValue, notes } = req.body || {};
        if (!isValidId(propertyId)) {
            return res.status(400).json({
                success: false,
                message: "A valid property ID is required."
            });
        }

        const property = await Property.findOne({
            _id: propertyId,
            assignedAgent: agent._id
        }).lean();
        if (!property) {
            return res.status(404).json({
                success: false,
                message: "Property not found among your assignments."
            });
        }

        const value = dealValue === undefined || dealValue === null || dealValue === ""
            ? null
            : Number(dealValue);
        if (value !== null && (!Number.isFinite(value) || value < 0)) {
            return res.status(400).json({
                success: false,
                message: "Deal value must be a positive number."
            });
        }

        const deal = await Deal.create({
            property: property._id,
            agent: agent._id,
            buyer: isValidId(buyerId) ? buyerId : null,
            seller: property.seller,
            inquiry: isValidId(inquiryId) ? inquiryId : null,
            dealValue: value,
            notes: String(notes || "").trim().slice(0, 2000),
            history: [
                {
                    status: "new_lead",
                    note: "Deal created",
                    changedBy: req.user._id
                }
            ]
        });

        return res.status(201).json({
            success: true,
            message: "Deal created.",
            deal
        });
    } catch (error) {
        console.error("Agent deal creation failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to create the deal."
        });
    }
};

exports.updateDeal = async (req, res) => {
    try {
        const agent = await resolveAgent(req, res);
        if (!agent) return;

        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid deal ID."
            });
        }

        const assignedPropertyIds = await getAssignedPropertyIds(agent._id);
        const deal = await Deal.findOne({ _id: req.params.id });
        if (!deal || !assignedPropertyIds.some((id) => String(id) === String(deal.property))) {
            return res.status(404).json({
                success: false,
                message: "Deal not found."
            });
        }
        if (["approved", "completed"].includes(deal.status)) {
            return res.status(409).json({
                success: false,
                message: "This deal has already been finalized by the admin."
            });
        }

        const { status, dealValue, notes, negotiationDetails } = req.body || {};
        const nextStatus = status ? String(status).trim() : null;
        if (nextStatus && !AGENT_UPDATABLE_STATUSES.includes(nextStatus)) {
            return res.status(400).json({
                success: false,
                message: "Agents cannot set this deal status."
            });
        }

        if (dealValue !== undefined) {
            const value = dealValue === null || dealValue === "" ? null : Number(dealValue);
            if (value !== null && (!Number.isFinite(value) || value < 0)) {
                return res.status(400).json({
                    success: false,
                    message: "Deal value must be a positive number."
                });
            }
            deal.dealValue = value;
        }
        if (notes !== undefined) {
            deal.notes = String(notes).trim().slice(0, 2000);
        }
        if (negotiationDetails !== undefined) {
            deal.negotiationDetails = String(negotiationDetails).trim().slice(0, 2000);
        }

        if (nextStatus === "pending_approval") {
            if (!deal.buyerConfirmed || !deal.sellerConfirmed) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Both the buyer and seller must confirm the deal terms before it can be submitted for admin approval."
                });
            }
        }

        if (nextStatus && nextStatus !== deal.status) {
            deal.history.push({
                status: nextStatus,
                note: `Status changed to ${nextStatus}`,
                changedBy: req.user._id
            });
            deal.status = nextStatus;
        }

        await deal.save();

        if (nextStatus && nextStatus !== "pending_approval") {
            const property = await Property.findById(deal.property)
                .select("title")
                .lean();
            const statusLabel = nextStatus.replace(/_/g, " ");
            await createNotification({
                userId: deal.buyer,
                title: "Deal Status Updated",
                message: `Your deal for "${property?.title || "a property"}" is now ${statusLabel}.`,
                type: "system",
                relatedProperty: deal.property
            }).catch(() => {});
            await createNotification({
                userId: deal.seller,
                title: "Deal Status Updated",
                message: `A deal for your property "${property?.title || ""}" is now ${statusLabel}.`,
                type: "system",
                relatedProperty: deal.property
            }).catch(() => {});
        }

        if (nextStatus === "pending_approval") {
            const admins = await mongoose
                .model("User")
                .find({ role: { $in: ["admin", "super_admin"] } })
                .select("_id")
                .lean();
            const property = await Property.findById(deal.property)
                .select("title")
                .lean();
            await Promise.all(
                admins.map((admin) =>
                    createNotification({
                        userId: admin._id,
                        title: "Deal Awaiting Approval",
                        message: `Agent submitted a completed deal for "${property?.title || "a property"}".`,
                        type: "system",
                        relatedProperty: deal.property
                    }).catch(() => {})
                )
            );
        }

        return res.json({
            success: true,
            message: "Deal updated.",
            deal
        });
    } catch (error) {
        console.error("Agent deal update failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to update the deal."
        });
    }
};

exports.getPerformance = async (req, res) => {
    try {
        const agent = await resolveAgent(req, res);
        if (!agent) return;

        const agentId = agent._id;
        const assignedPropertyIds = await getAssignedPropertyIds(agentId);
        const [
            byStatus,
            byListingType,
            inquiryStats,
            ratingSummary,
            recentDeals
        ] = await Promise.all([
            Deal.aggregate([
                { $match: { property: { $in: assignedPropertyIds } } },
                { $group: { _id: "$status", count: { $sum: 1 } } }
            ]),
            Property.aggregate([
                { $match: { assignedAgent: agentId } },
                { $group: { _id: "$listingType", count: { $sum: 1 } } }
            ]),
            Inquiry.aggregate([
                { $match: { property: { $in: assignedPropertyIds } } },
                {
                    $group: {
                        _id: null,
                        total: { $sum: 1 },
                        resolved: {
                            $sum: {
                                $cond: [{ $eq: ["$status", "resolved"] }, 1, 0]
                            }
                        }
                    }
                }
            ]),
            AgentReview.aggregate([
                { $match: { agent: agentId } },
                {
                    $group: {
                        _id: "$agent",
                        averageRating: { $avg: "$rating" },
                        reviewCount: { $sum: 1 }
                    }
                }
            ]),
            Deal.find({ property: { $in: assignedPropertyIds } })
                .sort({ updatedAt: -1 })
                .limit(10)
                .populate("property", "title listingType")
                .lean()
        ]);

        const statusMap = {};
        byStatus.forEach((row) => {
            statusMap[row._id] = row.count;
        });
        const listingMap = {};
        byListingType.forEach((row) => {
            listingMap[row._id] = row.count;
        });

        return res.json({
            success: true,
            performance: {
                dealsByStatus: statusMap,
                propertiesByType: listingMap,
                totalInquiries: inquiryStats[0]?.total || 0,
                resolvedInquiries: inquiryStats[0]?.resolved || 0,
                conversionRate:
                    inquiryStats[0]?.total > 0
                        ? Number(
                              (
                                  ((inquiryStats[0].resolved || 0) /
                                      inquiryStats[0].total) *
                                  100
                              ).toFixed(1)
                          )
                        : 0,
                averageRating:
                    ratingSummary[0]?.reviewCount > 0
                        ? Number(ratingSummary[0].averageRating.toFixed(1))
                        : null,
                reviewCount: ratingSummary[0]?.reviewCount || 0,
                recentDeals
            }
        });
    } catch (error) {
        console.error("Agent performance lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load performance data."
        });
    }
};
