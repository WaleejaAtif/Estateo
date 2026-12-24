const mongoose = require("mongoose");

const FREQUENCIES = ["weekly", "biweekly", "monthly"];
const PROPOSAL_TYPES = ["full_payment", "installments"];
const AGREEMENT_STATUSES = [
    "awaiting_seller_response",
    "counter_offer_received",
    "awaiting_buyer_approval",
    "rejected",
    "agreed",
    "expired"
];
const SELLER_PREFERENCES = ["full_only", "installments_only", "both"];
const HISTORY_ACTIONS = [
    "proposed",
    "countered",
    "accepted",
    "rejected",
    "schedule_approved",
    "expired",
    "preference_updated"
];

const proposalSchema = new mongoose.Schema(
    {
        type: {
            type: String,
            enum: PROPOSAL_TYPES,
            required: true
        },
        totalAmount: {
            type: Number,
            required: true,
            min: 0
        },
        downPayment: {
            type: Number,
            default: 0,
            min: 0
        },
        installmentCount: {
            type: Number,
            default: 0,
            min: 0
        },
        installmentAmount: {
            type: Number,
            default: 0,
            min: 0
        },
        frequency: {
            type: String,
            enum: FREQUENCIES,
            default: "monthly"
        },
        preferredDates: {
            type: [Date],
            default: []
        },
        notes: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        }
    },
    { _id: false }
);

const historyEntrySchema = new mongoose.Schema(
    {
        action: {
            type: String,
            enum: HISTORY_ACTIONS,
            required: true
        },
        actor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        actorRole: {
            type: String,
            enum: ["buyer", "seller", "agent", "admin", "super_admin", "system"],
            required: true
        },
        proposal: { type: proposalSchema, default: null },
        reason: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },
        createdAt: { type: Date, default: Date.now }
    },
    { _id: true }
);

const paymentAgreementSchema = new mongoose.Schema(
    {
        deal: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Deal",
            required: true,
            index: true
        },
        property: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Property",
            required: true,
            index: true
        },
        buyer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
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
        status: {
            type: String,
            enum: AGREEMENT_STATUSES,
            default: "awaiting_seller_response",
            index: true
        },
        sellerPreference: {
            type: String,
            enum: SELLER_PREFERENCES,
            default: "both"
        },
        currentProposal: {
            type: proposalSchema,
            required: true
        },
        proposedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        proposedByRole: {
            type: String,
            enum: ["buyer", "seller"],
            required: true
        },
        agreedProposal: {
            type: proposalSchema,
            default: null
        },
        agreedAt: {
            type: Date,
            default: null
        },
        paymentPlan: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "PaymentPlan",
            default: null
        },
        expiresAt: {
            type: Date,
            required: true,
            index: true
        },
        history: {
            type: [historyEntrySchema],
            default: []
        }
    },
    { timestamps: true }
);

paymentAgreementSchema.index({ buyer: 1, createdAt: -1 });
paymentAgreementSchema.index({ seller: 1, createdAt: -1 });
paymentAgreementSchema.index({ agent: 1, status: 1 });

module.exports =
    mongoose.models.PaymentAgreement ||
    mongoose.model("PaymentAgreement", paymentAgreementSchema);
