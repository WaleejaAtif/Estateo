const mongoose = require("mongoose");

const propertySchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
            minlength: 5,
            maxlength: 150
        },
        description: {
            type: String,
            required: true,
            trim: true,
            minlength: 20,
            maxlength: 10000
        },
        propertyType: {
            type: String,
            required: true,
            enum: ["house", "apartment", "villa", "commercial", "plot", "farmhouse"]
        },
        condition: {
            type: String,
            enum: ["new", "excellent", "good", "fair", "needs_renovation"]
        },
        listingType: {
            type: String,
            required: true,
            enum: ["sale", "rent"]
        },
        price: {
            type: Number,
            required: true,
            min: 0
        },
        location: {
            city: { type: String, required: true, trim: true },
            area: { type: String, required: true, trim: true },
            sectorBlock: { type: String, trim: true, default: "" },
            address: { type: String, required: true, trim: true },
            googleMapsUrl: { type: String, trim: true, default: "" }
        },
        bedrooms: { type: Number, default: 0, min: 0 },
        bathrooms: { type: Number, default: 0, min: 0 },
        propertyFeatures: {
            kitchens: { type: Number, min: 0 },
            furnishing: {
                type: String,
                enum: ["furnished", "unfurnished"]
            },
            parking: { type: Boolean },
            balcony: { type: Boolean },
            garden: { type: Boolean },
            utilities: {
                electricity: { type: Boolean },
                gas: { type: Boolean },
                water: { type: Boolean }
            }
        },
        rentalDetails: {
            securityDeposit: { type: Number, min: 0 },
            advanceRent: { type: Number, min: 0 },
            maintenanceCharges: { type: Number, min: 0 },
            rentNegotiable: { type: Boolean },
            availableFrom: { type: Date }
        },
        rentalPreferences: {
            tenantPreference: {
                type: String,
                enum: ["family", "bachelor", "any"]
            },
            petsAllowed: { type: Boolean },
            occupancyStatus: {
                type: String,
                enum: ["vacant", "occupied"]
            }
        },
        contactDetails: {
            name: { type: String, trim: true },
            phone: { type: String, trim: true },
            visitAvailability: { type: String, trim: true, default: "" }
        },
        videoUrl: { type: String, trim: true, default: "" },
        area: {
            value: { type: Number, required: true, min: 0 },
            unit: {
                type: String,
                required: true,
                enum: ["sqft", "sqm", "marla", "kanal"]
            }
        },
        amenities: [{ type: String, trim: true }],
        images: [
            {
                url: { type: String, required: true },
                publicId: { type: String, required: true }
            }
        ],
        verificationDocuments: {
            type: [
                {
                    documentType: {
                        type: String,
                        enum: [
                            "cnicFront",
                            "cnicBack",
                            "registryFard",
                            "allotmentTransferLetter",
                            "ownershipRentalAuthorization"
                        ],
                        required: true
                    },
                    publicId: { type: String, required: true },
                    format: { type: String, required: true },
                    originalName: { type: String, required: true },
                    uploadedAt: { type: Date, default: Date.now }
                }
            ],
            default: [],
            select: false
        },
        seller: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        assignedAgent: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Agent",
            default: null,
            index: true
        },
        status: {
            type: String,
            enum: ["draft", "pending", "approved", "rejected", "suspended"],
            default: "pending"
        }
    },
    { timestamps: true }
);

propertySchema.index({ seller: 1, createdAt: -1 });
propertySchema.index({ status: 1, createdAt: -1 });

module.exports =
    mongoose.models.Property || mongoose.model("Property", propertySchema);