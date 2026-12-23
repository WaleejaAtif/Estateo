const mongoose = require("mongoose");

const agentChangeRequestSchema = new mongoose.Schema(
    {
        property: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Property",
            required: true
        },
        seller: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },
        buyer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
            index: true
        },
        currentAgent: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Agent",
            required: true
        },
        requestedAgent: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Agent",
            default: null
        },
        approvedAgent: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Agent",
            default: null
        },
        listingType: {
            type: String,
            enum: ["sale", "rent"],
            required: true
        },
        reason: {
            type: String,
            trim: true,
            maxlength: 500,
            default: ""
        },
        status: {
            type: String,
            enum: ["pending", "approved", "rejected"],
            default: "pending",
            index: true
        },
        decisionNote: {
            type: String,
            trim: true,
            maxlength: 500,
            default: ""
        },
        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },
        reviewedAt: {
            type: Date,
            default: null
        }
    },
    { timestamps: true }
);

agentChangeRequestSchema.index(
    { property: 1 },
    {
        unique: true,
        partialFilterExpression: { status: "pending" }
    }
);
agentChangeRequestSchema.index({ seller: 1, createdAt: -1 });
agentChangeRequestSchema.index({ status: 1, createdAt: -1 });

module.exports =
    mongoose.models.AgentChangeRequest ||
    mongoose.model("AgentChangeRequest", agentChangeRequestSchema);
