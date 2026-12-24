const mongoose = require("mongoose");

const installmentSchema = new mongoose.Schema(
    {
        label: {
            type: String,
            trim: true,
            maxlength: 80,
            default: ""
        },
        amount: {
            type: Number,
            required: true,
            min: 0
        },
        dueDate: {
            type: Date,
            required: true
        },
        status: {
            type: String,
            enum: ["pending", "paid", "failed", "overdue", "refunded"],
            default: "pending",
            index: true
        },
        paidAt: {
            type: Date,
            default: null
        },
        transactionReference: {
            type: String,
            trim: true,
            maxlength: 120,
            default: ""
        },
        evidence: {
            type: String,
            trim: true,
            maxlength: 500,
            default: ""
        },
        verifiedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },
        verifiedAt: {
            type: Date,
            default: null
        },
        overdueNotifiedAt: {
            type: Date,
            default: null
        },
        notes: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        }
    },
    { _id: true }
);

const paymentPlanSchema = new mongoose.Schema(
    {
        deal: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Deal",
            required: true,
            index: true
        },
        agreement: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "PaymentAgreement",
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
        agent: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Agent",
            default: null,
            index: true
        },
        totalAmount: {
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
        status: {
            type: String,
            enum: ["active", "completed", "cancelled"],
            default: "active",
            index: true
        },
        installments: {
            type: [installmentSchema],
            default: []
        },
        sellerPayout: {
            status: {
                type: String,
                enum: ["pending", "processing", "paid"],
                default: "pending"
            },
            amount: {
                type: Number,
                default: 0,
                min: 0
            },
            paidAt: { type: Date, default: null },
            transactionReference: {
                type: String,
                trim: true,
                maxlength: 120,
                default: ""
            },
            notes: {
                type: String,
                trim: true,
                maxlength: 1000,
                default: ""
            }
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    { timestamps: true }
);

paymentPlanSchema.index({ buyer: 1, createdAt: -1 });
paymentPlanSchema.index({ seller: 1, createdAt: -1 });
paymentPlanSchema.index({ agent: 1, status: 1 });

module.exports =
    mongoose.models.PaymentPlan ||
    mongoose.model("PaymentPlan", paymentPlanSchema);
