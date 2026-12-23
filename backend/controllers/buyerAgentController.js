const mongoose = require("mongoose");
const AgentChangeRequest = require("../models/AgentChangeRequest");
const AgentReview = require("../models/AgentReview");
const Favorite = require("../models/Favorite");
const Inquiry = require("../models/Inquiry");
const Property = require("../models/Property");

const AGENT_FIELDS =
    "name email phone whatsapp agentType profileImage status isVerified rating";
const LISTING_TYPES = ["sale", "rent"];

const isValidObjectId = (value) =>
    typeof value === "string" && mongoose.Types.ObjectId.isValid(value);

exports.getBuyerAgents = async (req, res) => {
    try {
        const [inquiries, favorites] = await Promise.all([
            Inquiry.find({ buyer: req.user._id })
                .populate({
                    path: "property",
                    select: "title listingType status assignedAgent",
                    populate: { path: "assignedAgent", select: AGENT_FIELDS }
                })
                .sort({ createdAt: -1 })
                .lean(),
            Favorite.find({ user: req.user._id })
                .populate({
                    path: "property",
                    match: { status: "approved" },
                    select: "title listingType status assignedAgent",
                    populate: { path: "assignedAgent", select: AGENT_FIELDS }
                })
                .lean()
        ]);
        const inquiryProperties = inquiries
            .map((inquiry) => inquiry.property)
            .filter(Boolean);
        const favoritedProperties = favorites
            .map((favorite) => favorite.property)
            .filter(Boolean);
        const propertiesById = new Map();
        inquiryProperties.concat(favoritedProperties).forEach((property) => {
            propertiesById.set(String(property._id), property);
        });
        const properties = Array.from(propertiesById.values());
        const favoritePropertyIds = new Set(
            favoritedProperties.map((property) => String(property._id))
        );
        const contactedPropertyIds = new Set(
            inquiryProperties.map((property) => String(property._id))
        );
        const contactedAgentIds = new Set(
            inquiryProperties
                .map((property) => property.assignedAgent?._id)
                .filter(Boolean)
                .map(String)
        );
        const propertyIds = [
            ...new Set(
                properties.map((property) => String(property._id))
            )
        ];
        const requests = propertyIds.length
            ? await AgentChangeRequest.find({
                property: { $in: propertyIds },
                status: { $in: ["pending", "approved", "rejected"] }
            })
                .sort({ createdAt: -1 })
                .lean()
            : [];

        const latestRequestByProperty = new Map();
        requests.forEach((request) => {
            const propertyId = String(request.property);
            if (!latestRequestByProperty.has(propertyId)) {
                latestRequestByProperty.set(propertyId, request);
            }
        });

        const agents = { sale: new Map(), rent: new Map() };
        const unassigned = { sale: new Map(), rent: new Map() };
        properties.forEach((property) => {
            if (!property || !LISTING_TYPES.includes(property.listingType)) return;

            const listingType = property.listingType;
            const assignedAgent = property.assignedAgent;
            const propertyId = String(property._id);
            const propertyRow = {
                _id: property._id,
                title: property.title,
                listingType,
                status: property.status,
                isFavorite: favoritePropertyIds.has(propertyId),
                canRequestAgentChange: contactedPropertyIds.has(propertyId),
                assignmentStatus: !assignedAgent
                    ? "unassigned"
                    : assignedAgent.status === "active"
                        ? "assigned"
                        : "agent_inactive",
                changeRequest: (() => {
                    const request = latestRequestByProperty.get(
                        String(property._id)
                    );
                    return request
                        ? { status: request.status, createdAt: request.createdAt }
                        : null;
                })()
            };

            if (!assignedAgent?._id) {
                unassigned[listingType].set(String(property._id), propertyRow);
                return;
            }

            const agentId = String(assignedAgent._id);
            if (!agents[listingType].has(agentId)) {
                agents[listingType].set(agentId, {
                    ...assignedAgent,
                    canReview: contactedAgentIds.has(agentId),
                    properties: new Map()
                });
            }
            agents[listingType].get(agentId).properties.set(
                String(property._id),
                propertyRow
            );
        });

        await Promise.all(
            [...agents.sale.values(), ...agents.rent.values()].map(
                async (agent) => {
                    const [summary, reviews] = await Promise.all([
                        AgentReview.aggregate([
                            {
                                $match: {
                                    agent: new mongoose.Types.ObjectId(
                                        String(agent._id)
                                    ),
                                    hidden: { $ne: true }
                                }
                            },
                            {
                                $group: {
                                    _id: "$agent",
                                    averageRating: { $avg: "$rating" },
                                    reviewCount: { $sum: 1 },
                                    reviewedByBuyer: {
                                        $max: {
                                            $cond: [
                                                { $eq: ["$user", req.user._id] },
                                                1,
                                                0
                                            ]
                                        }
                                    }
                                }
                            }
                        ]),
                        AgentReview.find({
                            agent: agent._id,
                            hidden: { $ne: true }
                        })
                            .populate("user", "name")
                            .sort({ createdAt: -1 })
                            .limit(3)
                            .lean()
                    ]);
                    agent.rating =
                        summary[0]?.reviewCount > 0
                            ? Number(summary[0].averageRating.toFixed(1))
                            : agent.rating;
                    agent.reviewCount = summary[0]?.reviewCount || 0;
                    agent.hasReviewed = Boolean(
                        summary[0]?.reviewedByBuyer
                    );
                    agent.reviews = reviews;
                }
            )
        );

        const serializeMap = (map, includeProperties = false) =>
            Array.from(map.values()).map((value) => ({
                ...value,
                ...(includeProperties
                    ? { properties: Array.from(value.properties.values()) }
                    : {})
            }));

        return res.json({
            success: true,
            agents: {
                sale: serializeMap(agents.sale, true),
                rent: serializeMap(agents.rent, true)
            },
            unassigned: {
                sale: serializeMap(unassigned.sale),
                rent: serializeMap(unassigned.rent)
            }
        });
    } catch (error) {
        console.error("Buyer agent assignments lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load your assigned agents."
        });
    }
};

exports.requestBuyerAgentChange = async (req, res) => {
    const { propertyId } = req.params;
    const reason =
        typeof req.body?.reason === "string" ? req.body.reason.trim() : "";

    if (!isValidObjectId(propertyId)) {
        return res.status(400).json({
            success: false,
            message: "A valid property ID is required."
        });
    }
    if (reason.length > 500) {
        return res.status(400).json({
            success: false,
            message: "The request reason must be 500 characters or fewer."
        });
    }

    try {
        const [property, hasBuyerInquiry] = await Promise.all([
            Property.findOne({
                _id: propertyId,
                status: "approved",
                listingType: { $in: LISTING_TYPES }
            }),
            Inquiry.exists({
                property: propertyId,
                buyer: req.user._id
            })
        ]);

        if (!property || !hasBuyerInquiry) {
            return res.status(404).json({
                success: false,
                message: "You can request a change only for an approved property you have contacted."
            });
        }
        if (!property.assignedAgent) {
            return res.status(400).json({
                success: false,
                message: "This property does not have an assigned agent to change."
            });
        }

        const existingRequest = await AgentChangeRequest.exists({
            property: property._id,
            status: "pending"
        });
        if (existingRequest) {
            return res.status(409).json({
                success: false,
                message: "An agent change request for this property is already awaiting review."
            });
        }

        const changeRequest = await AgentChangeRequest.create({
            property: property._id,
            seller: property.seller,
            buyer: req.user._id,
            currentAgent: property.assignedAgent,
            listingType: property.listingType,
            reason
        });

        return res.status(201).json({
            success: true,
            message: "Your agent change request has been sent to the admin.",
            changeRequest
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "An agent change request for this property is already awaiting review."
            });
        }
        console.error("Buyer agent change request failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to submit your agent change request."
        });
    }
};
