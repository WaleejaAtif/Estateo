const mongoose = require("mongoose");

const propertyVisitSchema = new mongoose.Schema(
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
        inquiry: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Inquiry",
            default: null
        },
        scheduledAt: {
            type: Date,
            required: true,
            index: true
        },
        status: {
            type: String,
            enum: ["scheduled", "confirmed", "completed", "cancelled"],
            default: "scheduled",
            index: true
        },
        notes: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        }
    },
    { timestamps: true }
);

propertyVisitSchema.index({ agent: 1, scheduledAt: 1 });

module.exports =
    mongoose.models.PropertyVisit ||
    mongoose.model("PropertyVisit", propertyVisitSchema);
