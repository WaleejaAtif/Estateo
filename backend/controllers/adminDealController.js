const mongoose = require("mongoose");
const Agent = require("../models/Agent");
const AgentReview = require("../models/AgentReview");
const Deal = require("../models/Deal");
const Inquiry = require("../models/Inquiry");
const Property = require("../models/Property");
const PropertyVisit = require("../models/PropertyVisit");
const { createNotification } = require("../services/notificationService");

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

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

exports.getAdminDeals = async (req, res) => {
    try {
        const page = Number.parseInt(req.query.page, 10) || 1;
        const limit = Number.parseInt(req.query.limit, 10) || 10;
        if (page < 1 || limit < 1 || limit > 100) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination parameters."
            });
        }

        const filter = {};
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
        const agentId = String(req.query.agentId || "").trim();
        if (agentId) {
            if (!isValidId(agentId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid agent ID."
                });
            }
            filter.agent = agentId;
        }
        const search = String(req.query.search || "").trim();
        if (search) {
            const matchingProperties = await Property.find({
                title: new RegExp(
                    search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
                    "i"
                )
            })
                .select("_id")
                .lean();
            filter.property = {
                $in: matchingProperties.map((property) => property._id)
            };
        }

        const [deals, total] = await Promise.all([
            Deal.find(filter)
                .populate("property", "title price location listingType status")
                .populate("agent", "name email phone agentType city")
                .populate("buyer", "name email phone")
                .populate("seller", "name email phone")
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
        console.error("Admin deals lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load deals."
        });
    }
};

exports.getAdminDealById = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid deal ID."
            });
        }
        const deal = await Deal.findById(req.params.id)
            .populate("property")
            .populate("agent", "name email phone agentType city profileImage")
            .populate("buyer", "name email phone")
            .populate("seller", "name email phone")
            .populate("inquiry")
            .populate("offers.proposedBy", "name role")
            .populate("documents.uploadedBy", "name role")
            .lean();
        if (!deal) {
            return res.status(404).json({
                success: false,
                message: "Deal not found."
            });
        }
        return res.json({ success: true, deal });
    } catch (error) {
        console.error("Admin deal lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load deal details."
        });
    }
};

exports.decideDeal = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid deal ID."
            });
        }

        const decision = String(req.body?.decision || "").trim();
        if (!["approved", "rejected"].includes(decision)) {
            return res.status(400).json({
                success: false,
                message: "Decision must be approved or rejected."
            });
        }
        const note = String(req.body?.note || "").trim().slice(0, 500);

        const deal = await Deal.findById(req.params.id);
        if (!deal) {
            return res.status(404).json({
                success: false,
                message: "Deal not found."
            });
        }
        if (deal.status !== "pending_approval") {
            return res.status(409).json({
                success: false,
                message: "Only deals awaiting approval can be reviewed."
            });
        }

        deal.status = decision === "approved" ? "completed" : "cancelled";
        deal.reviewedBy = req.user._id;
        deal.reviewedAt = new Date();
        deal.reviewNote = note;
        deal.history.push({
            status: deal.status,
            note: note || `Deal ${decision} by admin`,
            changedBy: req.user._id
        });
        await deal.save();

        const agentDoc = await mongoose
            .model("Agent")
            .findById(deal.agent)
            .select("user name")
            .lean();
        const property = await Property.findById(deal.property)
            .select("title")
            .lean();

        if (agentDoc?.user) {
            await createNotification({
                userId: agentDoc.user,
                title:
                    decision === "approved"
                        ? "Deal Approved"
                        : "Deal Rejected",
                message: `Your deal for "${property?.title || "a property"}" was ${decision}.${note ? ` Note: ${note}` : ""}`,
                type: "system",
                relatedProperty: deal.property
            }).catch(() => {});
        }

        const outcome =
            decision === "approved"
                ? "was approved and completed"
                : "was rejected";
        for (const userId of [deal.buyer, deal.seller]) {
            if (!userId) continue;
            await createNotification({
                userId,
                title: decision === "approved" ? "Deal Completed" : "Deal Rejected",
                message: `The deal for "${property?.title || "a property"}" ${outcome}.${note ? ` Note: ${note}` : ""}`,
                type: "system",
                relatedProperty: deal.property
            }).catch(() => {});
        }

        return res.json({
            success: true,
            message: `Deal ${decision}.`,
            deal
        });
    } catch (error) {
        console.error("Admin deal decision failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to review the deal."
        });
    }
};

exports.getAgentAnalytics = async (req, res) => {
    try {
        const filter = {};
        const agentType = String(req.query.agentType || "").trim();
        if (["sale", "rent", "both"].includes(agentType)) {
            filter.agentType = agentType;
        }
        const status = String(req.query.status || "").trim();
        if (status) filter.status = status;
        const city = String(req.query.city || "").trim();
        if (city) {
            filter.city = new RegExp(
                city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
                "i"
            );
        }

        const agents = await Agent.find(filter)
            .select(
                "name email phone agentType city status availability rating isVerified experience commissionPercent"
            )
            .sort({ createdAt: -1 })
            .lean();

        const agentIds = agents.map((agent) => agent._id);

        const [propertyStats, dealStats, inquiryStats, reviewStats, visitStats] =
            await Promise.all([
                Property.aggregate([
                    { $match: { assignedAgent: { $in: agentIds } } },
                    {
                        $group: {
                            _id: "$assignedAgent",
                            total: { $sum: 1 },
                            sale: {
                                $sum: {
                                    $cond: [
                                        { $eq: ["$listingType", "sale"] },
                                        1,
                                        0
                                    ]
                                }
                            },
                            rent: {
                                $sum: {
                                    $cond: [
                                        { $eq: ["$listingType", "rent"] },
                                        1,
                                        0
                                    ]
                                }
                            },
                            pending: {
                                $sum: {
                                    $cond: [
                                        { $in: ["$status", ["pending", "review"]] },
                                        1,
                                        0
                                    ]
                                }
                            }
                        }
                    }
                ]),
                Deal.aggregate([
                    { $match: { agent: { $in: agentIds } } },
                    {
                        $group: {
                            _id: "$agent",
                            total: { $sum: 1 },
                            completed: {
                                $sum: {
                                    $cond: [
                                        {
                                            $in: [
                                                "$status",
                                                ["approved", "completed"]
                                            ]
                                        },
                                        1,
                                        0
                                    ]
                                }
                            },
                            cancelled: {
                                $sum: {
                                    $cond: [
                                        { $eq: ["$status", "cancelled"] },
                                        1,
                                        0
                                    ]
                                }
                            },
                            pendingApproval: {
                                $sum: {
                                    $cond: [
                                        { $eq: ["$status", "pending_approval"] },
                                        1,
                                        0
                                    ]
                                }
                            }
                        }
                    }
                ]),
                Inquiry.aggregate([
                    { $match: { agent: { $in: agentIds } } },
                    {
                        $group: {
                            _id: "$agent",
                            total: { $sum: 1 },
                            resolved: {
                                $sum: {
                                    $cond: [
                                        { $eq: ["$status", "resolved"] },
                                        1,
                                        0
                                    ]
                                }
                            }
                        }
                    }
                ]),
                AgentReview.aggregate([
                    { $match: { agent: { $in: agentIds } } },
                    {
                        $group: {
                            _id: "$agent",
                            averageRating: { $avg: "$rating" },
                            reviewCount: { $sum: 1 }
                        }
                    }
                ]),
                PropertyVisit.aggregate([
                    { $match: { agent: { $in: agentIds } } },
                    {
                        $group: {
                            _id: "$agent",
                            total: { $sum: 1 },
                            upcoming: {
                                $sum: {
                                    $cond: [
                                        {
                                            $and: [
                                                { $gte: ["$scheduledAt", new Date()] },
                                                {
                                                    $in: [
                                                        "$status",
                                                        ["scheduled", "confirmed"]
                                                    ]
                                                }
                                            ]
                                        },
                                        1,
                                        0
                                    ]
                                }
                            },
                            completed: {
                                $sum: {
                                    $cond: [
                                        { $eq: ["$status", "completed"] },
                                        1,
                                        0
                                    ]
                                }
                            }
                        }
                    }
                ])
            ]);

        const toMap = (rows) =>
            new Map(rows.map((row) => [String(row._id), row]));
        const propertyMap = toMap(propertyStats);
        const dealMap = toMap(dealStats);
        const inquiryMap = toMap(inquiryStats);
        const reviewMap = toMap(reviewStats);
        const visitMap = toMap(visitStats);

        const rows = agents.map((agent) => {
            const id = String(agent._id);
            const properties = propertyMap.get(id) || {};
            const deals = dealMap.get(id) || {};
            const inquiries = inquiryMap.get(id) || {};
            const reviews = reviewMap.get(id) || {};
            const visits = visitMap.get(id) || {};
            return {
                _id: agent._id,
                name: agent.name,
                email: agent.email,
                phone: agent.phone,
                agentType: agent.agentType,
                city: agent.city,
                status: agent.status,
                availability: agent.availability,
                experience: agent.experience,
                isVerified: agent.isVerified,
                commissionPercent: agent.commissionPercent,
                assignedProperties: properties.total || 0,
                saleProperties: properties.sale || 0,
                rentProperties: properties.rent || 0,
                pendingProperties: properties.pending || 0,
                totalDeals: deals.total || 0,
                completedDeals: deals.completed || 0,
                cancelledDeals: deals.cancelled || 0,
                pendingApprovals: deals.pendingApproval || 0,
                totalInquiries: inquiries.total || 0,
                resolvedInquiries: inquiries.resolved || 0,
                totalVisits: visits.total || 0,
                upcomingVisits: visits.upcoming || 0,
                completedVisits: visits.completed || 0,
                conversionRate:
                    inquiries.total > 0
                        ? Number(
                              (
                                  ((inquiries.resolved || 0) / inquiries.total) *
                                  100
                              ).toFixed(1)
                          )
                        : 0,
                averageRating:
                    reviews.reviewCount > 0
                        ? Number(reviews.averageRating.toFixed(1))
                        : agent.rating || null,
                reviewCount: reviews.reviewCount || 0
            };
        });

        const totals = rows.reduce(
            (acc, row) => ({
                totalAgents: acc.totalAgents + 1,
                activeAgents:
                    acc.activeAgents +
                    (["verified", "active"].includes(row.status) ? 1 : 0),
                pendingVerification:
                    acc.pendingVerification +
                    (row.status === "pending_verification" ? 1 : 0),
                suspendedAgents:
                    acc.suspendedAgents + (row.status === "suspended" ? 1 : 0),
                assignedProperties: acc.assignedProperties + row.assignedProperties,
                activeDeals:
                    acc.activeDeals +
                    (row.totalDeals - row.completedDeals - row.cancelledDeals),
                completedDeals: acc.completedDeals + row.completedDeals,
                cancelledDeals: acc.cancelledDeals + row.cancelledDeals,
                totalInquiries: acc.totalInquiries + row.totalInquiries,
                totalVisits: acc.totalVisits + row.totalVisits,
                upcomingVisits: acc.upcomingVisits + row.upcomingVisits
            }),
            {
                totalAgents: 0,
                activeAgents: 0,
                pendingVerification: 0,
                suspendedAgents: 0,
                assignedProperties: 0,
                activeDeals: 0,
                completedDeals: 0,
                cancelledDeals: 0,
                totalInquiries: 0,
                totalVisits: 0,
                upcomingVisits: 0
            }
        );

        return res.json({
            success: true,
            analytics: { totals, agents: rows }
        });
    } catch (error) {
        console.error("Agent analytics failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load agent analytics."
        });
    }
};
