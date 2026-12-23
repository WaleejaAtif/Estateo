
const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    property: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Property",
        required: true
    },

    rating: {
        type: Number,
        required: true,
        min: 1,
        max: 5,
        validate: {
            validator: Number.isInteger,
            message: "Rating must be a whole number between 1 and 5."
        }
    },

    comment: {
        type: String,
        required: true,
        trim: true,
        minlength: 3,
        maxlength: 1000
    },

    status: {
        type: String,
        enum: ["pending", "published", "rejected"],
        default: "pending"
    }
}, {
    timestamps: true
});

// One review per user per property
reviewSchema.index(
    { user: 1, property: 1 },
    { unique: true }
);

// Efficient property review listing
reviewSchema.index({ property: 1, createdAt: -1 });

module.exports = mongoose.model("Review", reviewSchema);
