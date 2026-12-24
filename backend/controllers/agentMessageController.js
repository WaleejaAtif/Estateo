const mongoose = require("mongoose");
const Agent = require("../models/Agent");
const Conversation = require("../models/Conversation");
const Inquiry = require("../models/Inquiry");
const Message = require("../models/Message");
const Property = require("../models/Property");
const { createNotification } = require("../services/notificationService");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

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

const serializeConversation = (conversation, lastMessage) => ({
    ...conversation,
    lastMessage: lastMessage || null
});

exports.getConversations = async (req, res) => {
    try {
        const agent = await resolveAgent(req, res);
        if (!agent) return;

        const assignedPropertyIds = await getAssignedPropertyIds(agent._id);
        const conversations = await Conversation.find({
            agent: agent._id,
            property: { $in: assignedPropertyIds }
        })
            .populate("property", "title listingType")
            .populate("customer", "name email phone")
            .sort({ lastMessageAt: -1 })
            .lean();

        const conversationIds = conversations.map((c) => c._id);
        const lastMessages = await Message.aggregate([
            { $match: { conversation: { $in: conversationIds } } },
            { $sort: { createdAt: -1 } },
            {
                $group: {
                    _id: "$conversation",
                    text: { $first: "$text" },
                    createdAt: { $first: "$createdAt" },
                    sender: { $first: "$sender" }
                }
            }
        ]);
        const lastMessageMap = new Map(
            lastMessages.map((row) => [String(row._id), row])
        );

        return res.json({
            success: true,
            conversations: conversations.map((conversation) =>
                serializeConversation(
                    conversation,
                    lastMessageMap.get(String(conversation._id)) || null
                )
            )
        });
    } catch (error) {
        console.error("Agent conversations lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load conversations."
        });
    }
};

exports.getConversationMessages = async (req, res) => {
    try {
        const agent = await resolveAgent(req, res);
        if (!agent) return;

        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID."
            });
        }

        const assignedPropertyIds = await getAssignedPropertyIds(agent._id);
        const conversation = await Conversation.findOne({
            _id: req.params.id,
            agent: agent._id,
            property: { $in: assignedPropertyIds }
        }).lean();
        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found."
            });
        }

        const messages = await Message.find({
            conversation: conversation._id
        })
            .populate("sender", "name role")
            .sort({ createdAt: 1 })
            .lean();

        // Mark customer messages as read
        await Message.updateMany(
            {
                conversation: conversation._id,
                senderRole: "customer",
                readAt: null
            },
            { readAt: new Date() }
        );

        return res.json({
            success: true,
            conversation,
            messages
        });
    } catch (error) {
        console.error("Conversation messages lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load messages."
        });
    }
};

exports.sendMessage = async (req, res) => {
    try {
        const agent = await resolveAgent(req, res);
        if (!agent) return;

        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID."
            });
        }
        const text = String(req.body?.text || "").trim();
        if (!text || text.length > 2000) {
            return res.status(400).json({
                success: false,
                message: "Message must be between 1 and 2000 characters."
            });
        }

        const assignedPropertyIds = await getAssignedPropertyIds(agent._id);
        const conversation = await Conversation.findOne({
            _id: req.params.id,
            agent: agent._id,
            property: { $in: assignedPropertyIds }
        });
        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found."
            });
        }

        const message = await Message.create({
            conversation: conversation._id,
            sender: req.user._id,
            senderRole: "agent",
            text
        });

        conversation.lastMessageAt = new Date();
        await conversation.save();

        if (conversation.customer) {
            await createNotification({
                userId: conversation.customer,
                title: "New Message from Agent",
                message: `You have a new message from ${agent.name || "your agent"}.`,
                type: "system",
                relatedProperty: conversation.property || undefined
            }).catch(() => {});
        }

        return res.status(201).json({
            success: true,
            message: "Message sent.",
            message: await message.populate("sender", "name role")
        });
    } catch (error) {
        console.error("Agent message send failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to send the message."
        });
    }
};

exports.startConversation = async (req, res) => {
    try {
        const agent = await resolveAgent(req, res);
        if (!agent) return;

        const { inquiryId, propertyId, customerId, text } = req.body || {};
        if (!isValidId(propertyId)) {
            return res.status(400).json({
                success: false,
                message: "A valid property ID is required."
            });
        }
        const messageText = String(text || "").trim();
        if (!messageText || messageText.length > 2000) {
            return res.status(400).json({
                success: false,
                message: "Message must be between 1 and 2000 characters."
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

        let inquiry = null;
        if (isValidId(inquiryId)) {
            inquiry = await Inquiry.findOne({
                _id: inquiryId,
                agent: agent._id
            }).lean();
        }

        const customerIdValue = isValidId(customerId)
            ? customerId
            : inquiry?.buyer || null;

        let conversation = await Conversation.findOne({
            agent: agent._id,
            customer: customerIdValue,
            property: property._id
        });

        if (!conversation) {
            conversation = await Conversation.create({
                agent: agent._id,
                agentUser: req.user._id,
                customer: customerIdValue,
                customerName: inquiry?.name || inquiry?.buyer?.name || "",
                customerPhone: inquiry?.phone || "",
                property: property._id,
                inquiry: inquiry?._id || null
            });
        }

        const message = await Message.create({
            conversation: conversation._id,
            sender: req.user._id,
            senderRole: "agent",
            text: messageText
        });

        conversation.lastMessageAt = new Date();
        await conversation.save();

        if (conversation.customer) {
            await createNotification({
                userId: conversation.customer,
                title: "New Message from Agent",
                message: `You have a new message from ${agent.name || "your agent"}.`,
                type: "system",
                relatedProperty: property._id
            }).catch(() => {});
        }

        return res.status(201).json({
            success: true,
            message: "Conversation started.",
            conversation,
            message
        });
    } catch (error) {
        console.error("Agent conversation start failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to start the conversation."
        });
    }
};
