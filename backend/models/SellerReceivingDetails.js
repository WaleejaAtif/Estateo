const mongoose = require("mongoose");

const receivingMethodSchema = new mongoose.Schema(
    {
        method: {
            type: String,
            enum: ["bank_transfer", "easypaisa", "jazzcash", "cheque"],
            required: true
        },
        accountTitle: {
            type: String,
            trim: true,
            maxlength: 120,
            default: ""
        },
        bankName: {
            type: String,
            trim: true,
            maxlength: 120,
            default: ""
        },
        accountNumber: {
            type: String,
            trim: true,
            maxlength: 80,
            default: ""
        },
        iban: {
            type: String,
            trim: true,
            maxlength: 34,
            default: ""
        },
        walletNumber: {
            type: String,
            trim: true,
            maxlength: 30,
            default: ""
        },
        notes: {
            type: String,
            trim: true,
            maxlength: 500,
            default: ""
        },
        isActive: {
            type: Boolean,
            default: true
        }
    },
    { _id: true }
);

const sellerReceivingDetailsSchema = new mongoose.Schema(
    {
        seller: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true,
            index: true
        },
        methods: {
            type: [receivingMethodSchema],
            default: []
        }
    },
    { timestamps: true }
);

module.exports =
    mongoose.models.SellerReceivingDetails ||
    mongoose.model("SellerReceivingDetails", sellerReceivingDetailsSchema);
