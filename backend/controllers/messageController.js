const mongoose = require("mongoose");
const Agent = require("../models/Agent");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const Property = require("../models/Property");
const { createNotification } = require("../services/notificationService");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const findCustomerConversation = async (req, res) => {
    if (!isValidId(req.params.id)) {
        res.status(400).json({
            success: false,
            message: "Invalid conversation ID."
        });
        return null;
    }
    const conversation = await Conversation.findOne({
        _id: req.params.id,
        customer: req.user._id
    }).lean();
    if (!conversation) {
        res.status(404).json({
            success: false,
            message: "Conversation not found."
        });
        return null;
    }
    return conversation;
};

exports.getMyConversations = async (req, res) => {
    try {
        const conversations = await Conversation.find({
            customer: req.user._id
        })
            .populate("property", "title listingType")
            .populate("agentUser", "name email phone")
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
                    createdAt: { $first: "$createdAt" }
                }
            }
        ]);
        const lastMessageMap = new Map(
            lastMessages.map((row) => [String(row._id), row])
        );

        return res.json({
            success: true,
            conversations: conversations.map((conversation) => ({
                ...conversation,
                lastMessage: lastMessageMap.get(String(conversation._id)) || null
            }))
        });
    } catch (error) {
        console.error("Customer conversations lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load conversations."
        });
    }
};

exports.getConversationMessages = async (req, res) => {
    try {
        const conversation = await findCustomerConversation(req, res);
        if (!conversation) return;

        const messages = await Message.find({
            conversation: conversation._id
        })
            .populate("sender", "name role")
            .sort({ createdAt: 1 })
            .lean();

        await Message.updateMany(
            {
                conversation: conversation._id,
                senderRole: "agent",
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
        console.error("Customer messages lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load messages."
        });
    }
};

exports.startConversation = async (req, res) => {
    try {
        const propertyId = String(req.body?.propertyId || "").trim();
        const text = String(req.body?.text || "").trim();

        if (!isValidId(propertyId)) {
            return res.status(400).json({
                success: false,
                message: "A valid property ID is required."
            });
        }
        if (!text || text.length > 2000) {
            return res.status(400).json({
                success: false,
                message: "Message must be between 1 and 2000 characters."
            });
        }

        const property = await Property.findById(propertyId)
            .select("title seller assignedAgent")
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
                message: "This property does not have an assigned agent."
            });
        }

        const agent = await Agent.findById(property.assignedAgent)
            .select("user name")
            .lean();
        if (!agent?.user) {
            return res.status(400).json({
                success: false,
                message: "The assigned agent does not have an active account."
            });
        }
        if (String(agent.user) === String(req.user._id)) {
            return res.status(400).json({
                success: false,
                message: "You cannot message yourself."
            });
        }

        let conversation = await Conversation.findOne({
            agentUser: agent.user,
            customer: req.user._id,
            property: property._id
        });

        if (!conversation) {
            conversation = await Conversation.create({
                agent: property.assignedAgent,
                agentUser: agent.user,
                customer: req.user._id,
                customerName: req.user.name || "",
                customerPhone: req.user.phone || "",
                property: property._id
            });
        }

        const message = await Message.create({
            conversation: conversation._id,
            sender: req.user._id,
            senderRole: "customer",
            text
        });

        await Conversation.findByIdAndUpdate(conversation._id, {
            lastMessageAt: new Date()
        });

        await createNotification({
            userId: agent.user,
            title: "New Customer Message",
            message: `${req.user.name || "A customer"} sent you a message about "${property.title}".`,
            type: "system",
            relatedProperty: property._id
        }).catch(() => {});

        return res.status(201).json({
            success: true,
            message: "Conversation started.",
            conversation,
            message
        });
    } catch (error) {
        console.error("Customer conversation start failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to start the conversation."
        });
    }
};

exports.sendMessage = async (req, res) => {
    try {
        const conversation = await findCustomerConversation(req, res);
        if (!conversation) return;

        const text = String(req.body?.text || "").trim();
        if (!text || text.length > 2000) {
            return res.status(400).json({
                success: false,
                message: "Message must be between 1 and 2000 characters."
            });
        }

        const message = await Message.create({
            conversation: conversation._id,
            sender: req.user._id,
            senderRole: "customer",
            text
        });

        await Conversation.findByIdAndUpdate(conversation._id, {
            lastMessageAt: new Date()
        });

        if (conversation.agentUser) {
            await createNotification({
                userId: conversation.agentUser,
                title: "New Customer Message",
                message: `${req.user.name || "A customer"} sent you a message.`,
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
        console.error("Customer message send failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to send the message."
        });
    }
};
