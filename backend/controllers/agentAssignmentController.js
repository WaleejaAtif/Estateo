const mongoose = require("mongoose");
const Agent = require("../models/Agent");
const AgentAssignment = require("../models/AgentAssignment");
const AgentChangeRequest = require("../models/AgentChangeRequest");
const Conversation = require("../models/Conversation");
const Property = require("../models/Property");
const { createNotification } = require("../services/notificationService");

const AGENT_FIELDS =
    "name email phone whatsapp agentType profileImage status isVerified rating";
const LISTING_TYPES = ["sale", "rent"];

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);
const normalizedAgentType = (agent) => agent?.agentType || "sale";
const ASSIGNABLE_STATUSES = ["verified", "active"];
const agentMatchesListingType = (agent, listingType) =>
    agent &&
    (normalizedAgentType(agent) === "both" ||
        normalizedAgentType(agent) === listingType);

const recordAssignment = async ({
    property,
    agent,
    previousAgentId,
    adminId,
    action,
    reason
}) => {
    try {
        await AgentAssignment.create({
            property: property._id,
            seller: property.seller,
            agent: agent?._id || null,
            previousAgent: previousAgentId || null,
            admin: adminId,
            action,
            status: action === "unassigned" ? "inactive" : "active",
            reason: String(reason || "").trim().slice(0, 500)
        });
    } catch (error) {
        console.error("Agent assignment history record failed:", error.message);
    }
};

const notifySellerAboutAssignment = async ({
    property,
    agent,
    previousAgent,
    action
}) => {
    try {
        const propertyTitle = property.title || "your property";
        const agentName = agent?.name || "an agent";
        const previousName = previousAgent?.name || "the previous agent";
        const messages = {
            assigned: `Admin assigned ${agentName} to your property "${propertyTitle}".`,
            reassigned: `Admin reassigned your property "${propertyTitle}" from ${previousName} to ${agentName}.`,
            unassigned: `Admin removed the agent assignment from your property "${propertyTitle}".`
        };
        await createNotification({
            userId: property.seller,
            title: "Agent Assignment Updated",
            message: messages[action] || messages.assigned,
            type: "system",
            relatedProperty: property._id
        });

        if (agent?.user) {
            const agentMessages = {
                assigned: `You have been assigned to property "${propertyTitle}".`,
                reassigned: `You have been assigned to property "${propertyTitle}".`,
                unassigned: `You have been unassigned from property "${propertyTitle}".`
            };
            await createNotification({
                userId: agent.user,
                title: "New Property Assignment",
                message: agentMessages[action] || agentMessages.assigned,
                type: "system",
                relatedProperty: property._id
            });
        }
    } catch (error) {
        console.error("Agent assignment notification failed:", error.message);
    }
};

const parsePagination = (query) => {
    const page = Number.parseInt(query.page, 10) || 1;
    const limit = Number.parseInt(query.limit, 10) || 25;

    return page > 0 && limit > 0 && limit <= 100
        ? { page, limit }
        : null;
};

const populateRequest = (query) =>
    query
        .populate("property", "title listingType status location")
        .populate("seller", "name email")
        .populate("buyer", "name email")
        .populate("currentAgent", AGENT_FIELDS)
        .populate("requestedAgent", AGENT_FIELDS)
        .populate("approvedAgent", AGENT_FIELDS);

exports.getSellerAgentData = async (req, res) => {
    try {
        const [properties, requests] = await Promise.all([
            Property.find({ seller: req.user._id })
                .populate("assignedAgent", AGENT_FIELDS)
                .sort({ createdAt: -1 })
                .lean(),
            populateRequest(
                AgentChangeRequest.find({ seller: req.user._id, buyer: null })
                    .sort({ createdAt: -1 })
            ).lean()
        ]);

        const latestRequestByProperty = new Map();
        requests.forEach((request) => {
            const propertyId = String(request.property?._id || request.property);
            if (!latestRequestByProperty.has(propertyId)) {
                latestRequestByProperty.set(propertyId, request);
            }
        });

        const groupedAgents = new Map();
        const propertyRows = properties.map((property) => {
            const assignedAgent = property.assignedAgent || null;
            const assignmentStatus = !assignedAgent
                ? "unassigned"
                : assignedAgent.status === "active"
                    ? "assigned"
                    : "agent_inactive";

            if (assignedAgent?._id) {
                const agentId = String(assignedAgent._id);
                if (!groupedAgents.has(agentId)) {
                    groupedAgents.set(agentId, {
                        ...assignedAgent,
                        agentType: normalizedAgentType(assignedAgent),
                        properties: []
                    });
                }
                groupedAgents.get(agentId).properties.push({
                    _id: property._id,
                    title: property.title,
                    listingType: property.listingType,
                    status: property.status,
                    assignmentStatus
                });
            }

            return {
                ...property,
                assignmentStatus,
                changeRequest: latestRequestByProperty.get(String(property._id)) || null
            };
        });

        return res.json({
            success: true,
            agents: Array.from(groupedAgents.values()),
            properties: propertyRows,
            changeRequests: requests
        });
    } catch (error) {
        console.error("Seller agent assignments lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load your agent assignments."
        });
    }
};

exports.requestAgentChange = async (req, res) => {
    const { propertyId } = req.params;
    const reason = String(req.body?.reason || "").trim();

    if (!isValidId(propertyId)) {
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
        const property = await Property.findOne({
            _id: propertyId,
            seller: req.user._id
        });
        if (!property) {
            return res.status(404).json({
                success: false,
                message: "Property not found."
            });
        }
        if (!property.assignedAgent) {
            return res.status(400).json({
                success: false,
                message: "An agent must be assigned before requesting a change."
            });
        }
        if (!LISTING_TYPES.includes(property.listingType)) {
            return res.status(400).json({
                success: false,
                message: "This property does not have a supported listing type."
            });
        }
        const existingRequest = await AgentChangeRequest.exists({
            property: property._id,
            status: "pending"
        });
        if (existingRequest) {
            return res.status(409).json({
                success: false,
                message: "A change request for this property is already awaiting review."
            });
        }

        const changeRequest = await AgentChangeRequest.create({
            property: property._id,
            seller: req.user._id,
            currentAgent: property.assignedAgent,
            listingType: property.listingType,
            reason
        });

        return res.status(201).json({
            success: true,
            message: "Agent change request sent to the admin.",
            changeRequest
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "A change request for this property is already awaiting review."
            });
        }
        console.error("Seller agent change request failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to submit the agent change request."
        });
    }
};

exports.getAdminAgentAssignments = async (req, res) => {
    const pagination = parsePagination(req.query);
    if (!pagination) {
        return res.status(400).json({
            success: false,
            message: "Page must be positive and limit must be between 1 and 100."
        });
    }

    const listingType = String(req.query.listingType || "").trim().toLowerCase();
    if (listingType && listingType !== "all" && !LISTING_TYPES.includes(listingType)) {
        return res.status(400).json({
            success: false,
            message: "Invalid listing type filter."
        });
    }

    try {
        const filter = listingType && listingType !== "all"
            ? { listingType }
            : {};
        const { page, limit } = pagination;
        const [properties, total] = await Promise.all([
            Property.find(filter)
                .populate("seller", "name email")
                .populate("assignedAgent", AGENT_FIELDS)
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Property.countDocuments(filter)
        ]);

        return res.json({
            success: true,
            properties: properties.map((property) => ({
                ...property,
                assignedAgent: property.assignedAgent
                    ? {
                        ...property.assignedAgent,
                        agentType: normalizedAgentType(property.assignedAgent)
                    }
                    : null
            })),
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        console.error("Admin agent assignments lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load property agent assignments."
        });
    }
};

exports.assignAgentToProperty = async (req, res) => {
    const { id } = req.params;
    const hasAgentId = Object.prototype.hasOwnProperty.call(req.body || {}, "agentId");
    const agentId = req.body?.agentId == null
        ? ""
        : String(req.body.agentId).trim();
    const reason = String(req.body?.reason || "").trim();

    if (!isValidId(id) || !hasAgentId || (agentId && !isValidId(agentId))) {
        return res.status(400).json({
            success: false,
            message: "A valid property ID and agent selection are required."
        });
    }
    if (reason.length > 500) {
        return res.status(400).json({
            success: false,
            message: "The reassignment reason must be 500 characters or fewer."
        });
    }

    try {
        const property = await Property.findById(id);
        if (!property) {
            return res.status(404).json({
                success: false,
                message: "Property not found."
            });
        }

        let agent = null;
        if (agentId) {
            agent = await Agent.findOne({
                _id: agentId,
                status: { $in: ASSIGNABLE_STATUSES }
            });
            if (!agent) {
                return res.status(404).json({
                    success: false,
                    message: "Assignable agent not found. Only verified or active agents can receive assignments."
                });
            }
            if (!agentMatchesListingType(agent, property.listingType)) {
                return res.status(400).json({
                    success: false,
                    message: "The selected agent type does not match the property's listing type."
                });
            }
        }

        const previousAgentId = property.assignedAgent
            ? String(property.assignedAgent)
            : "";
        const nextAgentId = agent ? String(agent._id) : "";
        if (previousAgentId === nextAgentId) {
            return res.json({
                success: true,
                message: agent
                    ? "This agent is already assigned to the property."
                    : "The property has no assigned agent.",
                property: await Property.findById(property._id)
                    .populate("seller", "name email")
                    .populate("assignedAgent", AGENT_FIELDS)
                    .lean()
            });
        }

        const previousAgent = previousAgentId
            ? await Agent.findById(previousAgentId).lean()
            : null;

        property.assignedAgent = agent?._id || null;
        await property.save();

        if (agent?.user) {
            await Conversation.updateMany(
                { property: property._id },
                { $set: { agent: agent._id, agentUser: agent.user } }
            );
        }

        await AgentAssignment.updateMany(
            { property: property._id, status: "active" },
            { $set: { status: "inactive" } }
        );

        const action = !agent
            ? "unassigned"
            : previousAgentId
                ? "reassigned"
                : "assigned";

        await recordAssignment({
            property,
            agent,
            previousAgentId,
            adminId: req.user._id,
            action,
            reason
        });

        await notifySellerAboutAssignment({
            property,
            agent,
            previousAgent,
            action
        });

        await AgentChangeRequest.updateMany(
            { property: property._id, status: "pending" },
            {
                $set: {
                    status: "rejected",
                    decisionNote: "Closed after an admin changed the property assignment.",
                    reviewedBy: req.user._id,
                    reviewedAt: new Date()
                }
            }
        );

        const updatedProperty = await Property.findById(property._id)
            .populate("seller", "name email")
            .populate("assignedAgent", AGENT_FIELDS)
            .lean();

        return res.json({
            success: true,
            message: agent
                ? action === "reassigned"
                    ? "Agent reassigned to the property."
                    : "Agent assigned to the property."
                : "Agent assignment removed from the property.",
            property: updatedProperty
        });
    } catch (error) {
        console.error("Admin property agent assignment failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to update the property agent assignment."
        });
    }
};

exports.getAgentRecommendations = async (req, res) => {
    const { id } = req.params;

    if (!isValidId(id)) {
        return res.status(400).json({
            success: false,
            message: "A valid property ID is required."
        });
    }

    try {
        const property = await Property.findById(id).lean();
        if (!property) {
            return res.status(404).json({
                success: false,
                message: "Property not found."
            });
        }

        const listingType = LISTING_TYPES.includes(property.listingType)
            ? property.listingType
            : null;
        if (!listingType) {
            return res.status(400).json({
                success: false,
                message: "This property does not have a supported listing type."
            });
        }

        const propertyCity = String(property.location?.city || "")
            .trim()
            .toLowerCase();
        const propertyArea = String(property.location?.area || "")
            .trim()
            .toLowerCase();

        const agents = await Agent.find({
            status: { $in: ASSIGNABLE_STATUSES },
            agentType: { $in: [listingType, "both"] }
        }).lean();

        const workloadStats = await Property.aggregate([
            { $match: { assignedAgent: { $ne: null } } },
            {
                $group: {
                    _id: "$assignedAgent",
                    assignedProperties: { $sum: 1 },
                    activeDeals: {
                        $sum: {
                            $cond: [
                                { $in: ["$status", ["pending", "approved"]] },
                                1,
                                0
                            ]
                        }
                    }
                }
            }
        ]);
        const workloadByAgent = new Map(
            workloadStats.map((stat) => [String(stat._id), stat])
        );

        const recommendations = agents
            .map((agent) => {
                const workload = workloadByAgent.get(String(agent._id)) || {
                    assignedProperties: 0,
                    activeDeals: 0
                };
                const reasons = [];
                let score = 0;

                const agentCity = String(agent.city || "")
                    .trim()
                    .toLowerCase();
                if (propertyCity && agentCity === propertyCity) {
                    score += 30;
                    reasons.push("Same city as the property");
                } else if (
                    propertyCity &&
                    agentCity &&
                    (agentCity.includes(propertyCity) ||
                        propertyCity.includes(agentCity))
                ) {
                    score += 15;
                    reasons.push("Nearby city match");
                }

                const agentArea = String(agent.officeLocation || "")
                    .trim()
                    .toLowerCase();
                if (propertyArea && agentArea && agentArea.includes(propertyArea)) {
                    score += 10;
                    reasons.push("Office near the property area");
                }

                if (agent.availability === "available") {
                    score += 20;
                    reasons.push("Marked as available");
                } else if (agent.availability === "busy") {
                    score += 5;
                    reasons.push("Currently busy");
                } else {
                    reasons.push("Currently away");
                }

                const rating = Number(agent.rating) || 0;
                score += rating * 8;
                if (rating >= 4) {
                    reasons.push(`Strong rating (${rating.toFixed(1)})`);
                }

                const experience = Number(agent.experience) || 0;
                score += Math.min(experience, 10) * 2;
                if (experience >= 5) {
                    reasons.push(`${experience} years of experience`);
                }

                const assignedCount = workload.assignedProperties || 0;
                score += Math.max(0, 20 - assignedCount * 4);
                if (assignedCount === 0) {
                    reasons.push("No current assignments");
                } else if (assignedCount <= 3) {
                    reasons.push(`Light workload (${assignedCount} assigned)`);
                } else {
                    reasons.push(`Heavier workload (${assignedCount} assigned)`);
                }

                if (agent.isVerified) {
                    score += 5;
                    reasons.push("Verified agent");
                }

                const specialties = (agent.specialties || [])
                    .map((item) => String(item).toLowerCase())
                    .join(" ");
                const propertyType = String(property.propertyType || "")
                    .trim()
                    .toLowerCase();
                if (propertyType && specialties.includes(propertyType)) {
                    score += 10;
                    reasons.push(`Specializes in ${property.propertyType}`);
                }

                return {
                    agent: {
                        ...agent,
                        assignedProperties: assignedCount,
                        activeDeals: workload.activeDeals || 0
                    },
                    score: Math.round(score),
                    reasons
                };
            })
            .sort((a, b) => b.score - a.score);

        return res.json({
            success: true,
            property: {
                _id: property._id,
                title: property.title,
                listingType: property.listingType,
                city: property.location?.city || "",
                area: property.location?.area || "",
                propertyType: property.propertyType
            },
            recommendations
        });
    } catch (error) {
        console.error("Agent recommendations lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load agent recommendations."
        });
    }
};

exports.getAssignmentHistory = async (req, res) => {
    const pagination = parsePagination(req.query);
    if (!pagination) {
        return res.status(400).json({
            success: false,
            message: "Page must be positive and limit must be between 1 and 100."
        });
    }

    const propertyId = String(req.query.propertyId || "").trim();
    const agentId = String(req.query.agentId || "").trim();

    if (propertyId && !isValidId(propertyId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid property ID filter."
        });
    }
    if (agentId && !isValidId(agentId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid agent ID filter."
        });
    }

    try {
        const filter = {};
        if (propertyId) filter.property = propertyId;
        if (agentId) {
            filter.$or = [{ agent: agentId }, { previousAgent: agentId }];
        }

        const { page, limit } = pagination;
        const [records, total] = await Promise.all([
            AgentAssignment.find(filter)
                .populate("property", "title listingType status")
                .populate("seller", "name email")
                .populate("agent", AGENT_FIELDS)
                .populate("previousAgent", AGENT_FIELDS)
                .populate("admin", "name email")
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            AgentAssignment.countDocuments(filter)
        ]);

        return res.json({
            success: true,
            assignments: records,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        console.error("Assignment history lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load assignment history."
        });
    }
};

exports.getAgentChangeRequests = async (req, res) => {
    const pagination = parsePagination(req.query);
    if (!pagination) {
        return res.status(400).json({
            success: false,
            message: "Page must be positive and limit must be between 1 and 100."
        });
    }

    const status = String(req.query.status || "pending").trim().toLowerCase();
    if (!["all", "pending", "approved", "rejected"].includes(status)) {
        return res.status(400).json({
            success: false,
            message: "Invalid agent change request status."
        });
    }

    try {
        const filter = status === "all" ? {} : { status };
        const { page, limit } = pagination;
        const [requests, total] = await Promise.all([
            populateRequest(
                AgentChangeRequest.find(filter)
                    .sort({ createdAt: -1 })
                    .skip((page - 1) * limit)
                    .limit(limit)
            ).lean(),
            AgentChangeRequest.countDocuments(filter)
        ]);

        return res.json({
            success: true,
            changeRequests: requests,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        console.error("Admin agent change requests lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load agent change requests."
        });
    }
};

exports.decideAgentChangeRequest = async (req, res) => {
    const { id } = req.params;
    const decision = String(req.body?.decision || "").trim().toLowerCase();
    const decisionNote = String(req.body?.decisionNote || "").trim();
    const requestedAgentId = req.body?.agentId
        ? String(req.body.agentId).trim()
        : "";

    if (!isValidId(id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid agent change request ID."
        });
    }
    if (!["approved", "rejected"].includes(decision)) {
        return res.status(400).json({
            success: false,
            message: "Decision must be approved or rejected."
        });
    }
    if (decisionNote.length > 500) {
        return res.status(400).json({
            success: false,
            message: "Decision note must be 500 characters or fewer."
        });
    }
    if (requestedAgentId && !isValidId(requestedAgentId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid replacement agent ID."
        });
    }

    try {
        const changeRequest = await AgentChangeRequest.findById(id);
        if (!changeRequest) {
            return res.status(404).json({
                success: false,
                message: "Agent change request not found."
            });
        }
        if (changeRequest.status !== "pending") {
            return res.status(409).json({
                success: false,
                message: "This agent change request has already been reviewed."
            });
        }

        if (decision === "approved") {
            const property = await Property.findOne({
                _id: changeRequest.property,
                seller: changeRequest.seller
            });
            if (!property) {
                return res.status(404).json({
                    success: false,
                    message: "The property for this request no longer exists."
                });
            }
            if (
                String(property.assignedAgent || "") !==
                String(changeRequest.currentAgent) ||
                property.listingType !== changeRequest.listingType
            ) {
                return res.status(409).json({
                    success: false,
                    message: "The property's assignment changed after this request was submitted."
                });
            }

            const agentId =
                requestedAgentId ||
                (changeRequest.requestedAgent
                    ? String(changeRequest.requestedAgent)
                    : "");
            if (!agentId) {
                return res.status(400).json({
                    success: false,
                    message: "Select a replacement agent before approving this request."
                });
            }
            const agent = await Agent.findOne({
                _id: agentId,
                status: { $in: ASSIGNABLE_STATUSES }
            });
            if (
                !agent ||
                !agentMatchesListingType(agent, property.listingType) ||
                String(agent._id) === String(changeRequest.currentAgent)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Select an active replacement agent matching the property's listing type."
                });
            }

            const previousAgent = await Agent.findById(
                changeRequest.currentAgent
            ).lean();

            property.assignedAgent = agent._id;
            await property.save();
            changeRequest.approvedAgent = agent._id;

            await recordAssignment({
                property,
                agent,
                previousAgentId: changeRequest.currentAgent,
                adminId: req.user._id,
                action: "reassigned",
                reason: decisionNote || changeRequest.reason || ""
            });

            await notifySellerAboutAssignment({
                property,
                agent,
                previousAgent,
                action: "reassigned"
            });
        }

        changeRequest.status = decision;
        changeRequest.decisionNote = decisionNote;
        changeRequest.reviewedBy = req.user._id;
        changeRequest.reviewedAt = new Date();
        await changeRequest.save();

        const responseRequest = await populateRequest(
            AgentChangeRequest.findById(changeRequest._id)
        ).lean();

        return res.json({
            success: true,
            message: decision === "approved"
                ? "Agent change approved and property assignment updated."
                : "Agent change request rejected.",
            changeRequest: responseRequest
        });
    } catch (error) {
        console.error("Admin agent change decision failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to review the agent change request."
        });
    }
};
