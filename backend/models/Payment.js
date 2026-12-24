const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
    {
        deal: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Deal",
            default: null,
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

module.exports = mongoose.models.Payment || mongoose.model("Payment", paymentSchema);
