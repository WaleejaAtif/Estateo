const mongoose = require("mongoose");
const Payment = require("../models/Payment");
const Deal = require("../models/Deal");
const Property = require("../models/Property");
const User = require("../models/User");
const { createNotification } = require("../services/notificationService");

const METHODS = [
    "bank_transfer",
    "cash",
    "card",
    "easypaisa",
    "jazzcash",
    "cheque",
    "other"
];
const STATUSES = ["pending", "paid", "failed", "refunded"];

const parsePagination = (query) => {
    const page = Number.parseInt(query.page, 10) || 1;
    const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
    return { page, limit };
};

const paymentPopulate = [
    { path: "property", select: "title price listingType location.city" },
    { path: "buyer", select: "name email phone" },
    { path: "seller", select: "name email phone" },
    { path: "deal", select: "status dealValue" }
];

// Buyer creates a pending payment request for their own deal/property.
const createPayment = async (req, res) => {
    try {
        const { deal, property, amount, method = "bank_transfer", notes = "" } = req.body || {};

        if (!mongoose.Types.ObjectId.isValid(property)) {
            return res.status(400).json({ success: false, message: "A valid property is required." });
        }
        const numericAmount = Number(amount);
        if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
            return res.status(400).json({ success: false, message: "A valid payment amount is required." });
        }
        if (!METHODS.includes(method)) {
            return res.status(400).json({ success: false, message: "Invalid payment method." });
        }

        const prop = await Property.findById(property).select("title price seller status").lean();
        if (!prop) {
            return res.status(404).json({ success: false, message: "Property not found." });
        }

        let dealDoc = null;
        if (deal) {
            if (!mongoose.Types.ObjectId.isValid(deal)) {
                return res.status(400).json({ success: false, message: "Invalid deal ID." });
            }
            dealDoc = await Deal.findById(deal).lean();
            if (!dealDoc) {
                return res.status(404).json({ success: false, message: "Deal not found." });
            }
            if (String(dealDoc.property) !== String(property)) {
                return res.status(400).json({ success: false, message: "Deal does not belong to this property." });
            }
            if (dealDoc.buyer && String(dealDoc.buyer) !== String(req.user._id)) {
                return res.status(403).json({ success: false, message: "This deal does not belong to you." });
            }
        }

        const payment = await Payment.create({
            deal: dealDoc?._id || null,
            property: property,
            buyer: req.user._id,
            seller: prop.seller,
            amount: numericAmount,
            method,
            status: "pending",
            notes: String(notes || "").slice(0, 1000),
            createdBy: req.user._id
        });

        const admins = await User.find({ role: { $in: ["admin", "super_admin"] }, accountStatus: "active" })
            .select("_id")
            .lean();
        await Promise.all(
            admins.map((admin) =>
                createNotification({
                    userId: admin._id,
                    title: "New Payment Request",
                    message: `${req.user.name || "A buyer"} initiated a ${method} payment of PKR ${numericAmount.toLocaleString()} for "${prop.title}".`,
                    type: "system",
                    relatedProperty: property
                }).catch(() => null)
            )
        );

        const populated = await Payment.findById(payment._id).populate(paymentPopulate).lean();
        return res.status(201).json({
            success: true,
            message: "Payment request created. It will be confirmed once payment is verified.",
            payment: populated
        });
    } catch (error) {
        console.error("Payment creation failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to create payment record." });
    }
};

// Buyer views own payment history.
const getMyPayments = async (req, res) => {
    try {
        const { page, limit } = parsePagination(req.query);
        const filter = { buyer: req.user._id };
        const status = String(req.query.status || "").trim().toLowerCase();
        if (status && STATUSES.includes(status)) filter.status = status;

        const [payments, total] = await Promise.all([
            Payment.find(filter)
                .populate(paymentPopulate)
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Payment.countDocuments(filter)
        ]);

        return res.json({
            success: true,
            payments,
            pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
        });
    } catch (error) {
        console.error("Buyer payment listing failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to load payments." });
    }
};

// Admin/Super Admin lists all payments with filters.
const getAllPayments = async (req, res) => {
    try {
        const { page, limit } = parsePagination(req.query);
        const filter = {};
        const status = String(req.query.status || "").trim().toLowerCase();
        if (status && STATUSES.includes(status)) filter.status = status;
        const method = String(req.query.method || "").trim().toLowerCase();
        if (method && METHODS.includes(method)) filter.method = method;
        if (mongoose.Types.ObjectId.isValid(req.query.property)) {
            filter.property = req.query.property;
        }
        if (mongoose.Types.ObjectId.isValid(req.query.buyer)) {
            filter.buyer = req.query.buyer;
        }

        const [payments, total] = await Promise.all([
            Payment.find(filter)
                .populate(paymentPopulate)
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Payment.countDocuments(filter)
        ]);

        return res.json({
            success: true,
            payments,
            pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
        });
    } catch (error) {
        console.error("Admin payment listing failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to load payments." });
    }
};

// Admin/Super Admin updates payment status. "paid" requires a transaction reference
// because no payment gateway is integrated yet.
const updatePaymentStatus = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: "Invalid payment ID." });
        }
        const status = String(req.body?.status || "").trim().toLowerCase();
        if (!STATUSES.includes(status)) {
            return res.status(400).json({ success: false, message: "Invalid payment status." });
        }
        const transactionReference = String(req.body?.transactionReference || "").trim();
        const notes = String(req.body?.notes || "").trim();

        if (status === "paid" && !transactionReference) {
            return res.status(400).json({
                success: false,
                message: "A transaction reference is required to mark a payment as paid."
            });
        }

        const payment = await Payment.findById(id);
        if (!payment) {
            return res.status(404).json({ success: false, message: "Payment not found." });
        }

        payment.status = status;
        if (transactionReference) payment.transactionReference = transactionReference.slice(0, 120);
        if (notes) payment.notes = notes.slice(0, 1000);
        payment.paidAt = status === "paid" ? new Date() : null;
        await payment.save();

        const statusLabel = status.charAt(0).toUpperCase() + status.slice(1);
        await createNotification({
            userId: payment.buyer,
            title: `Payment ${statusLabel}`,
            message: `Your payment of PKR ${payment.amount.toLocaleString()} for a property was marked as ${status}.`,
            type: "system",
            relatedProperty: payment.property
        }).catch(() => null);

        const populated = await Payment.findById(payment._id).populate(paymentPopulate).lean();
        return res.json({
            success: true,
            message: `Payment marked as ${status}.`,
            payment: populated
        });
    } catch (error) {
        console.error("Payment status update failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to update payment." });
    }
};

module.exports = {
    createPayment,
    getMyPayments,
    getAllPayments,
    updatePaymentStatus
};
