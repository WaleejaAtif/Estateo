const mongoose = require("mongoose");

const agentAssignmentSchema = new mongoose.Schema(
    {
        property: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Property",
            required: true,
            index: true
        },
        seller: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },
        agent: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Agent",
            default: null,
            index: true
        },
        previousAgent: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Agent",
            default: null
        },
        admin: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },
        action: {
            type: String,
            enum: ["assigned", "reassigned", "unassigned"],
            required: true
        },
        status: {
            type: String,
            enum: ["active", "inactive"],
            default: "active",
            index: true
        },
        reason: {
            type: String,
            trim: true,
            maxlength: 500,
            default: ""
        }
    },
    { timestamps: true }
);

agentAssignmentSchema.index({ property: 1, createdAt: -1 });
agentAssignmentSchema.index({ agent: 1, createdAt: -1 });
agentAssignmentSchema.index({ admin: 1, createdAt: -1 });

module.exports =
    mongoose.models.AgentAssignment ||
    mongoose.model("AgentAssignment", agentAssignmentSchema);
