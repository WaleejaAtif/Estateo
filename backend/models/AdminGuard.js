const mongoose = require("mongoose");

// Singleton guard document used to serialize admin deactivation checks
// inside transactions (write-conflict forces concurrent transactions to retry).
const adminGuardSchema = new mongoose.Schema(
    {
        _id: { type: String, default: "active-admins" },
        version: { type: Number, default: 0 }
    },
    { timestamps: true, versionKey: false }
);

module.exports = mongoose.model("AdminGuard", adminGuardSchema);
