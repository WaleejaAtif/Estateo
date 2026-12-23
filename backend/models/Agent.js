const mongoose = require("mongoose");

const agentSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 80
        },
        email: {
            type: String,
            required: true,
            trim: true,
            lowercase: true,
            maxlength: 254,
            unique: true
        },
        phone: {
            type: String,
            required: true,
            trim: true,
            maxlength: 30
        },
        whatsapp: {
            type: String,
            trim: true,
            maxlength: 30,
            default: ""
        },
        agentType: {
            type: String,
            enum: ["sale", "rent", "both"],
            default: "sale",
            required: true,
            index: true
        },
        cnic: {
            type: String,
            trim: true,
            select: false,
            match: /^(?:\d{13}|\d{5}-\d{7}-\d{1})$/,
            default: ""
        },
        agencyName: {
            type: String,
            trim: true,
            maxlength: 120,
            default: ""
        },
        commissionPercent: {
            type: Number,
            min: 0,
            max: 100,
            default: null
        },
        operatingAreas: {
            type: [{ type: String, trim: true, maxlength: 80 }],
            default: []
        },
        documents: {
            type: [
                {
                    type: { type: String, enum: ["cnic_front", "cnic_back", "license", "other"], required: true },
                    url: { type: String, required: true, maxlength: 2048 },
                    publicId: { type: String, trim: true, maxlength: 255, default: "" },
                    verified: { type: Boolean, default: false },
                    uploadedAt: { type: Date, default: Date.now }
                }
            ],
            default: []
        },
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
            index: true
        },
        inviteTokenHash: {
            type: String,
            select: false,
            default: ""
        },
        inviteExpires: {
            type: Date,
            select: false,
            default: null
        },
        city: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100
        },
        officeLabel: {
            type: String,
            trim: true,
            maxlength: 100,
            default: ""
        },
        officeLocation: {
            type: String,
            trim: true,
            maxlength: 100,
            default: ""
        },
        position: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 100
        },
        badgeTitle: {
            type: String,
            trim: true,
            maxlength: 60,
            default: ""
        },
        desk: {
            type: String,
            trim: true,
            maxlength: 80,
            default: ""
        },
        experience: {
            type: Number,
            required: true,
            min: 0,
            max: 60,
            validate: Number.isInteger
        },
        languages: {
            type: [{ type: String, trim: true, maxlength: 40 }],
            default: []
        },
        specialties: {
            type: [{ type: String, trim: true, maxlength: 50 }],
            default: []
        },
        rating: {
            type: Number,
            min: 0,
            max: 5,
            default: null
        },
        isVerified: {
            type: Boolean,
            default: false
        },
        listingCount: {
            type: Number,
            min: 0,
            max: 1000000,
            validate: Number.isInteger,
            default: 0
        },
        advisoryCount: {
            type: Number,
            min: 0,
            max: 1000000,
            validate: Number.isInteger,
            default: 0
        },
        profileImage: {
            type: String,
            trim: true,
            maxlength: 2048,
            default: ""
        },
        profileImagePublicId: {
            type: String,
            trim: true,
            maxlength: 255,
            default: ""
        },
        bio: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },
        status: {
            type: String,
            enum: [
                "pending_verification",
                "verified",
                "active",
                "inactive",
                "suspended",
                "rejected"
            ],
            default: "active"
        },
        availability: {
            type: String,
            enum: ["available", "busy", "away"],
            default: "available"
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        }
    },
    { timestamps: true }
);

module.exports = mongoose.models.Agent || mongoose.model("Agent", agentSchema);
