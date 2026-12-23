const mongoose = require("mongoose");

const inquirySchema = new mongoose.Schema(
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
        buyer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
            index: true
        },
        inquirer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },
        inquirerRole: {
            type: String,
            enum: ["buyer", "seller", "guest"],
            default: "guest"
        },
        agent: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Agent",
            default: null,
            index: true
        },
        name: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 100
        },
        phone: {
            type: String,
            required: true,
            trim: true,
            minlength: 7,
            maxlength: 20
        },
        email: {
            type: String,
            trim: true,
            lowercase: true,
            maxlength: 254,
            match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        },
        message: {
            type: String,
            required: true,
            trim: true,
            minlength: 5,
            maxlength: 2000
        },
        inquiryType: {
            type: String,
            enum: ["private_tour", "pricing", "lease_buy", "general"],
            default: "general"
        },
        status: {
            type: String,
            enum: ["pending", "scheduled", "resolved"],
            default: "pending"
        }
    },
    { timestamps: true }
);

inquirySchema.index({ seller: 1, createdAt: -1 });
inquirySchema.index({ buyer: 1, createdAt: -1 });
inquirySchema.index({ property: 1, createdAt: -1 });

module.exports =
    mongoose.models.Inquiry || mongoose.model("Inquiry", inquirySchema);
