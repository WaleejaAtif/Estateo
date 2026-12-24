const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
    {
        deal: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Deal",
            default: null,
            index: true
        },
        paymentPlan: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "PaymentPlan",
            default: null,
            index: true
        },
        installment: {
            type: mongoose.Schema.Types.ObjectId,
            default: null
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
        amount: {
            type: Number,
            required: true,
            min: 0
        },
        currency: {
            type: String,
            default: "PKR",
            trim: true,
            maxlength: 10
        },
        method: {
            type: String,
            enum: [
                "bank_transfer",
                "cash",
                "card",
                "easypaisa",
                "jazzcash",
                "cheque",
                "other"
            ],
            default: "bank_transfer"
        },
        status: {
            type: String,
            enum: ["pending", "paid", "failed", "refunded"],
            default: "pending",
            index: true
        },
        transactionReference: {
            type: String,
            trim: true,
            maxlength: 120,
            default: ""
        },
        referenceKey: {
            type: String,
            select: false
        },
        evidence: {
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
        },
        reviewNotes: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },
        paidAt: {
            type: Date,
            default: null
        },
        notes: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    { timestamps: true }
);

paymentSchema.index({ buyer: 1, createdAt: -1 });
paymentSchema.index({ seller: 1, createdAt: -1 });
paymentSchema.index({ status: 1, createdAt: -1 });
paymentSchema.index(
    { referenceKey: 1 },
    { unique: true, sparse: true, name: "unique_payment_reference" }
);
paymentSchema.index(
    { paymentPlan: 1, installment: 1, status: 1 },
    {
        unique: true,
        partialFilterExpression: {
            status: "pending",
            paymentPlan: { $type: "objectId" },
            installment: { $type: "objectId" }
        },
        name: "one_pending_submission_per_installment"
    }
);

module.exports = mongoose.models.Payment || mongoose.model("Payment", paymentSchema);
