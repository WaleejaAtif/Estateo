const mongoose = require("mongoose");
const Agent = require("../models/Agent");
const AgentReview = require("../models/AgentReview");
const Inquiry = require("../models/Inquiry");
const Property = require("../models/Property");

const isValidObjectId = (value) =>
    typeof value === "string" && mongoose.Types.ObjectId.isValid(value);

exports.getAgentReviews = async (req, res) => {
    const { agentId } = req.params;
    if (!isValidObjectId(agentId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid agent ID."
        });
    }

    try {
        const agent = await Agent.findOne({
            _id: agentId,
            status: { $in: ["verified", "active"] }
        })
            .select("rating")
            .lean();
        if (!agent) {
            return res.status(404).json({
                success: false,
                message: "Agent not found."
            });
        }

        const [summary, reviews] = await Promise.all([
            AgentReview.aggregate([
                {
                    $match: {
                        agent: new mongoose.Types.ObjectId(agentId),
                        hidden: { $ne: true }
                    }
                },
                {
                    $group: {
                        _id: "$agent",
                        averageRating: { $avg: "$rating" },
                        reviewCount: { $sum: 1 }
                    }
                }
            ]),
            AgentReview.find({ agent: agentId, hidden: { $ne: true } })
                .populate("user", "name profileImage")
                .sort({ createdAt: -1 })
                .limit(10)
                .lean()
        ]);
        const ratingSummary = summary[0];

        return res.json({
            success: true,
            rating:
                ratingSummary?.reviewCount > 0
                    ? Number(ratingSummary.averageRating.toFixed(1))
                    : agent.rating,
            reviewCount: ratingSummary?.reviewCount || 0,
            reviews
        });
    } catch (error) {
        console.error("Agent reviews lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load agent reviews."
        });
    }
};

exports.createAgentReview = async (req, res) => {
    const { agentId } = req.params;
    const rating = Number(req.body?.rating);
    const comment =
        typeof req.body?.comment === "string" ? req.body.comment.trim() : "";

    if (!isValidObjectId(agentId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid agent ID."
        });
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        return res.status(400).json({
            success: false,
            message: "Rating must be a whole number from 1 to 5."
        });
    }
    if (comment.length < 3 || comment.length > 1000) {
        return res.status(400).json({
            success: false,
            message: "Review must be between 3 and 1000 characters."
        });
    }

    try {
        const agent = await Agent.findOne({
            _id: agentId,
            status: { $in: ["verified", "active"] }
        })
            .select("_id")
            .lean();
        if (!agent) {
            return res.status(404).json({
                success: false,
                message: "Agent not found."
            });
        }

        const inquiries = await Inquiry.find({
            buyer: req.user._id,
            property: { $exists: true }
        })
            .select("property")
            .lean();
        const propertyIds = inquiries.map((inquiry) => inquiry.property);
        const hasContactedAgent = propertyIds.length
            ? await Property.exists({
                _id: { $in: propertyIds },
                assignedAgent: agent._id
            })
            : false;

        if (!hasContactedAgent) {
            return res.status(403).json({
                success: false,
                message: "You can review an agent after contacting them about an assigned property."
            });
        }

        const review = await AgentReview.create({
            agent: agent._id,
            user: req.user._id,
            rating,
            comment
        });

        return res.status(201).json({
            success: true,
            message: "Agent review submitted.",
            review
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "You have already reviewed this agent."
            });
        }
        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: "Review details are invalid."
            });
        }
        console.error("Agent review submission failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to submit your agent review."
        });
    }
};

exports.getAdminAgentReviews = async (req, res) => {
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
        const hidden = String(req.query.hidden || "").trim();
        if (hidden === "true") filter.hidden = true;
        if (hidden === "false") filter.hidden = { $ne: true };
        const agentId = String(req.query.agentId || "").trim();
        if (agentId && isValidObjectId(agentId)) filter.agent = agentId;

        const [reviews, total] = await Promise.all([
            AgentReview.find(filter)
                .populate("agent", "name email agentType city")
                .populate("user", "name email")
                .populate("moderatedBy", "name email")
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            AgentReview.countDocuments(filter)
        ]);

        return res.json({
            success: true,
            reviews,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        console.error("Admin agent reviews lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load agent reviews."
        });
    }
};

exports.moderateAgentReview = async (req, res) => {
    try {
        if (!isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid review ID."
            });
        }
        const hidden = req.body?.hidden;
        if (typeof hidden !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "hidden must be true or false."
            });
        }

        const review = await AgentReview.findByIdAndUpdate(
            req.params.id,
            {
                hidden,
                moderatedBy: req.user._id,
                moderatedAt: new Date()
            },
            { new: true }
        ).lean();

        if (!review) {
            return res.status(404).json({
                success: false,
                message: "Review not found."
            });
        }

        return res.json({
            success: true,
            message: hidden ? "Review hidden." : "Review restored.",
            review
        });
    } catch (error) {
        console.error("Agent review moderation failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to moderate the review."
        });
    }
};
