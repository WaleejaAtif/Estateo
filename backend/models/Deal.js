const mongoose = require("mongoose");

const dealSchema = new mongoose.Schema(
    {
        property: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Property",
            required: true,
            index: true
        },
        agent: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Agent",
            required: true,
            index: true
        },
        buyer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
            index: true
        },
        seller: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },
        inquiry: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Inquiry",
            default: null
        },
        status: {
            type: String,
            enum: [
                "new_lead",
                "contacted",
                "visit_scheduled",
                "negotiation",
                "documentation",
                "pending_approval",
                "approved",
                "completed",
                "cancelled"
            ],
            default: "new_lead",
            index: true
        },
        dealValue: {
            type: Number,
            min: 0,
            default: null
        },
        notes: {
            type: String,
            trim: true,
            maxlength: 2000,
            default: ""
        },
        negotiationDetails: {
            type: String,
            trim: true,
            maxlength: 2000,
            default: ""
        },
        buyerConfirmed: {
            type: Boolean,
            default: false
        },
        sellerConfirmed: {
            type: Boolean,
            default: false
        },
        offers: [
            {
                amount: {
                    type: Number,
                    min: 0,
                    required: true
                },
                note: {
                    type: String,
                    trim: true,
                    maxlength: 500,
                    default: ""
                },
                proposedBy: {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "User",
                    required: true
                },
                proposedByRole: {
                    type: String,
                    enum: ["buyer", "seller", "agent"],
                    required: true
                },
                status: {
                    type: String,
                    enum: ["pending", "accepted", "rejected", "countered"],
                    default: "pending"
                },
                createdAt: { type: Date, default: Date.now }
            }
        ],
        documents: [
            {
                name: { type: String, required: true, maxlength: 200 },
                url: { type: String, required: true },
                publicId: { type: String, default: "" },
                uploadedBy: {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "User",
                    required: true
                },
                uploadedByRole: {
                    type: String,
                    enum: ["buyer", "seller", "agent", "admin"],
                    required: true
                },
                uploadedAt: { type: Date, default: Date.now }
            }
        ],
        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },
        reviewedAt: {
            type: Date,
            default: null
        },
        reviewNote: {
            type: String,
            trim: true,
            maxlength: 500,
            default: ""
        },
        history: [
            {
                status: { type: String, required: true },
                note: { type: String, trim: true, maxlength: 500, default: "" },
                changedBy: {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "User",
                    required: true
                },
                changedAt: { type: Date, default: Date.now }
            }
        ]
    },
    { timestamps: true }
);

dealSchema.index({ agent: 1, status: 1 });
dealSchema.index({ property: 1, createdAt: -1 });

module.exports = mongoose.models.Deal || mongoose.model("Deal", dealSchema);
