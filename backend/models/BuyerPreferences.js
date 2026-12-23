const mongoose = require("mongoose");

const PROPERTY_TYPES = [
    "any",
    "house",
    "apartment",
    "villa",
    "commercial",
    "plot",
    "farmhouse"
];

const buyingPreferencesSchema = new mongoose.Schema(
    {
        propertyType: {
            type: String,
            enum: PROPERTY_TYPES,
            default: "any"
        },
        location: {
            type: String,
            trim: true,
            maxlength: 120,
            default: ""
        },
        minBudget: { type: Number, min: 0, default: null },
        maxBudget: { type: Number, min: 0, default: null },
        bedrooms: { type: Number, min: 0, max: 50, default: null },
        bathrooms: { type: Number, min: 0, max: 50, default: null },
        minSize: { type: Number, min: 0, default: null },
        maxSize: { type: Number, min: 0, default: null },
        sizeUnit: {
            type: String,
            enum: ["sqft", "sqm", "marla", "kanal"],
            default: "marla"
        },
        timeline: {
            type: String,
            enum: [
                "immediately",
                "within_1_month",
                "1_3_months",
                "3_6_months",
                "flexible"
            ],
            default: "flexible"
        }
    },
    { _id: false }
);

const rentalPreferencesSchema = new mongoose.Schema(
    {
        propertyType: {
            type: String,
            enum: PROPERTY_TYPES,
            default: "any"
        },
        location: {
            type: String,
            trim: true,
            maxlength: 120,
            default: ""
        },
        minMonthlyRent: { type: Number, min: 0, default: null },
        maxMonthlyRent: { type: Number, min: 0, default: null },
        bedrooms: { type: Number, min: 0, max: 50, default: null },
        bathrooms: { type: Number, min: 0, max: 50, default: null },
        furnishing: {
            type: String,
            enum: ["any", "furnished", "unfurnished"],
            default: "any"
        },
        tenantType: {
            type: String,
            enum: ["any", "family", "bachelor"],
            default: "any"
        },
        moveInDate: { type: Date, default: null }
    },
    { _id: false }
);

const buyerPreferencesSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true,
            index: true
        },
        intent: {
            type: String,
            enum: ["buy", "rent", "both"],
            default: "both",
            required: true
        },
        buying: {
            type: buyingPreferencesSchema,
            default: () => ({})
        },
        rental: {
            type: rentalPreferencesSchema,
            default: () => ({})
        }
    },
    { timestamps: true }
);

module.exports =
    mongoose.models.BuyerPreferences ||
    mongoose.model("BuyerPreferences", buyerPreferencesSchema);
