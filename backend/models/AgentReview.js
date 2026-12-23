const mongoose = require("mongoose");

const agentReviewSchema = new mongoose.Schema(
    {
        agent: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Agent",
            required: true,
            index: true
        },
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },
        rating: {
            type: Number,
            required: true,
            min: 1,
            max: 5,
            validate: Number.isInteger
        },
        comment: {
            type: String,
            required: true,
            trim: true,
            minlength: 3,
            maxlength: 1000
        },
        hidden: {
            type: Boolean,
            default: false,
            index: true
        },
        moderatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },
        moderatedAt: {
            type: Date,
            default: null
        }
    },
    { timestamps: true }
);

agentReviewSchema.index({ agent: 1, user: 1 }, { unique: true });
agentReviewSchema.index({ agent: 1, createdAt: -1 });

module.exports =
    mongoose.models.AgentReview ||
    mongoose.model("AgentReview", agentReviewSchema);
