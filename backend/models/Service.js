const mongoose = require("mongoose");

const serviceSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true, maxlength: 180 },
        slug: { type: String, required: true, unique: true, index: true },
        description: { type: String, required: true, trim: true, maxlength: 1000 },
        image: { type: String, default: "" },
        imagePublicId: { type: String, default: "" },
        displayOrder: { type: Number, default: 0, min: 0 },
        isActive: { type: Boolean, default: true, index: true },
        tag: { type: String, default: "" },
        deliverables: { type: [String], default: [] },
        ctaLabel: { type: String, default: "Request Consultation" },
        ctaTo: { type: String, default: "/contact" }
    },
    { timestamps: true }
);

serviceSchema.index({ displayOrder: 1, createdAt: 1 });

module.exports = mongoose.models.Service || mongoose.model("Service", serviceSchema);
