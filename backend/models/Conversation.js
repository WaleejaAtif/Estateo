const mongoose = require("mongoose");

const conversationSchema = new mongoose.Schema(
    {
        agent: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Agent",
            required: true,
            index: true
        },
        agentUser: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },
        customer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
            index: true
        },
        customerName: {
            type: String,
            trim: true,
            maxlength: 100,
            default: ""
        },
        customerPhone: {
            type: String,
            trim: true,
            maxlength: 30,
            default: ""
        },
        property: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Property",
            default: null,
            index: true
        },
        inquiry: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Inquiry",
            default: null
        },
        lastMessageAt: {
            type: Date,
            default: Date.now
        }
    },
    { timestamps: true }
);

conversationSchema.index({ agentUser: 1, lastMessageAt: -1 });
conversationSchema.index({ customer: 1, lastMessageAt: -1 });

module.exports =
    mongoose.models.Conversation ||
    mongoose.model("Conversation", conversationSchema);
