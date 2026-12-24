
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "Name is required"],
            trim: true,
            minlength: 2,
            maxlength: 50
        },

        email: {
            type: String,
            required: [true, "Email is required"],
            unique: true,
            lowercase: true,
            trim: true,
            match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        },

        phone: {
            type: String,
            required: [true, "Phone number is required"],
            trim: true,
            minlength: 7,
            maxlength: 20
        },

        whatsapp: {
            type: String,
            trim: true,
            maxlength: 20,
            default: ""
        },

        cnic: {
            type: String,
            trim: true,
            select: false,
            match: /^(?:\d{13}|\d{5}-\d{7}-\d{1})$/
        },

        city: {
            type: String,
            trim: true,
            maxlength: 100,
            default: ""
        },

        bio: {
            type: String,
            trim: true,
            maxlength: 500,
            default: ""
        },

        password: {
            type: String,
            required: [true, "Password is required"],
            minlength: 8,
            maxlength: 128,
            select: false,
            validate: {
                validator: function (value) {
                    return /[A-Za-z]/.test(value) &&
                           /[0-9]/.test(value);
                },
                message: "Password must contain at least one letter and one number."
            }
        },

        role: {
            type: String,
            enum: ["buyer", "seller", "admin", "agent", "super_admin"],
            default: "buyer"
        },

        profileImage: {
            type: String,
            default: ""
        },

        isEmailVerified: {
            type: Boolean,
            default: false
        },

        accountStatus: {
            type: String,
            enum: ["active", "suspended"],
            default: "active"
        },

        lastLoginAt: {
            type: Date,
            default: null
        },

        passwordResetTokenHash: {
            type: String,
            select: false
        },

        passwordResetExpires: {
            type: Date,
            select: false
        }
    },
    {
        timestamps: true
    }
);

// Hash password before saving
userSchema.pre("save", async function () {
    if (!this.isModified("password")) return;

    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
});

// Compare entered password with hashed password
userSchema.methods.comparePassword = async function (enteredPassword) {
    return bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model("User", userSchema);

module.exports = User;
