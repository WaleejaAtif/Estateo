
const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
    },

    title: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100
    },

    message: {
        type: String,
        required: true,
        trim: true,
        maxlength: 500
    },

    type: {
        type: String,
        enum: ["inquiry", "property", "review", "account", "system"],
        default: "system"
    },

    isRead: {
        type: Boolean,
        default: false
    },

    relatedProperty: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Property",
        default: null
    },

    relatedContact: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Contact",
        default: null
    }
}, {
    timestamps: true
});

// Faster notification listing and sorting
notificationSchema.index({ user: 1, createdAt: -1 });

// Faster unread notification count
notificationSchema.index({ user: 1, isRead: 1 });

module.exports = mongoose.model("Notification", notificationSchema);
