const mongoose = require("mongoose");
const Payment = require("../models/Payment");
const PaymentPlan = require("../models/PaymentPlan");
const PaymentAgreement = require("../models/PaymentAgreement");
const SellerReceivingDetails = require("../models/SellerReceivingDetails");
const Agent = require("../models/Agent");
const AgentAssignment = require("../models/AgentAssignment");
const User = require("../models/User");
const { createNotification } = require("../services/notificationService");

const METHODS = ["bank_transfer", "cash", "easypaisa", "jazzcash", "cheque", "other"];
const STATUSES = ["pending", "paid", "failed", "refunded"];
const RECEIVING_METHODS = ["bank_transfer", "easypaisa", "jazzcash", "cheque"];

const parsePagination = (query) => {
    const page = Number.parseInt(query.page, 10) || 1;
    const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
    return { page, limit };
};

const paymentPopulate = [
    { path: "property", select: "title price listingType location.city" },
    { path: "buyer", select: "name email phone" },
    { path: "seller", select: "name email phone" },
    { path: "deal", select: "status dealValue" },
    {
        path: "paymentPlan",
        select: "totalAmount currency status installments",
        populate: [{ path: "agreement", select: "agreedProposal agreedAt" }]
    },
    { path: "reviewedBy", select: "name role" }
];

const responseError = (res, status, message) =>
    res.status(status).json({ success: false, message });

const normalizeText = (value, maxLength) =>
    typeof value === "string" ? value.trim().slice(0, maxLength) : "";

const normalizeReceivingMethods = (value) => {
    if (!Array.isArray(value) || value.length > 5) {
        return { error: "Provide between zero and five receiving methods." };
    }

    const methods = [];
    for (const item of value) {
        if (!item || !RECEIVING_METHODS.includes(item.method)) {
            return { error: "A receiving method is invalid." };
        }
        const method = {
            method: item.method,
            accountTitle: normalizeText(item.accountTitle, 120),
            bankName: normalizeText(item.bankName, 120),
            accountNumber: normalizeText(item.accountNumber, 80),
            iban: normalizeText(item.iban, 34),
            walletNumber: normalizeText(item.walletNumber, 30),
            notes: normalizeText(item.notes, 500),
            isActive: item.isActive !== false
        };
        if (
            (method.method === "bank_transfer" &&
                (!method.accountTitle ||
                    !method.bankName ||
                    (!method.accountNumber && !method.iban))) ||
            (["easypaisa", "jazzcash"].includes(method.method) &&
                (!method.accountTitle || !method.walletNumber)) ||
            (method.method === "cheque" && !method.accountTitle)
        ) {
            return {
                error: "Add the account holder and the required bank, account, IBAN, or wallet details."
            };
        }
        methods.push(method);
    }
    return { methods };
};

const notifyPaymentStakeholders = async (payment, title, message) => {
    const plan = payment.paymentPlan?.agent
        ? payment.paymentPlan
        : await PaymentPlan.findById(payment.paymentPlan).select("agent property").lean();
    const recipients = [payment.buyer, payment.seller];
    const assignedAgents = plan?.property
        ? await AgentAssignment.find({ property: plan.property, status: "active" })
            .select("agent")
            .lean()
        : [];
    const agentIds = [
        ...(plan?.agent ? [plan.agent] : []),
        ...assignedAgents.map((assignment) => assignment.agent)
    ];
    if (agentIds.length) {
        const agents = await Agent.find({ _id: { $in: agentIds } }).select("user").lean();
        recipients.push(...agents.map((agent) => agent.user).filter(Boolean));
    }
    const admins = await User.find({
        role: { $in: ["admin", "super_admin"] },
        accountStatus: "active"
    }).select("_id").lean();
    recipients.push(...admins.map((admin) => admin._id));

    const results = await Promise.allSettled(
        [...new Set(recipients.filter(Boolean).map(String))].map((userId) =>
            createNotification({
                userId,
                title,
                message,
                type: "system",
                relatedProperty: payment.property
            })
        )
    );
    results
        .filter((result) => result.status === "rejected")
        .forEach((result) =>
            console.error("Payment notification failed:", result.reason?.message || result.reason)
        );
};

const notifyAfterPaymentChange = async (payment, title, message) => {
    try {
        await notifyPaymentStakeholders(payment, title, message);
    } catch (error) {
        console.error("Payment saved but stakeholder notifications failed:", error.message);
    }
};

const listPayments = async (filter, query, res) => {
    const { page, limit } = parsePagination(query);
    const status = String(query.status || "").trim().toLowerCase();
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
};

const getMyPayments = async (req, res) => {
    try {
        return await listPayments({ buyer: req.user._id }, req.query, res);
    } catch (error) {
        console.error("Buyer payment listing failed:", error.message);
        return responseError(res, 500, "Unable to load payments.");
    }
};

const getSellerPayments = async (req, res) => {
    try {
        return await listPayments({ seller: req.user._id }, req.query, res);
    } catch (error) {
        console.error("Seller payment listing failed:", error.message);
        return responseError(res, 500, "Unable to load payments.");
    }
};

const getAllPayments = async (req, res) => {
    try {
        return await listPayments({}, req.query, res);
    } catch (error) {
        console.error("Admin payment listing failed:", error.message);
        return responseError(res, 500, "Unable to load payments.");
    }
};

const getAgentPayments = async (req, res) => {
    try {
        const agents = await Agent.find({ user: req.user._id }).select("_id").lean();
        const agentIds = agents.map((agent) => agent._id);
        const assignments = agentIds.length
            ? await AgentAssignment.find({ agent: { $in: agentIds }, status: "active" })
                .select("property")
                .lean()
            : [];
        const propertyIds = assignments.map((assignment) => assignment.property);
        const plans = agentIds.length || propertyIds.length
            ? await PaymentPlan.find({
                $or: [
                    ...(agentIds.length ? [{ agent: { $in: agentIds } }] : []),
                    ...(propertyIds.length ? [{ property: { $in: propertyIds } }] : [])
                ]
            }).select("_id").lean()
            : [];

        return await listPayments(
            { paymentPlan: { $in: plans.map((plan) => plan._id) } },
            req.query,
            res
        );
    } catch (error) {
        console.error("Agent payment listing failed:", error.message);
        return responseError(res, 500, "Unable to load assigned-property payments.");
    }
};

const canAccessPlan = async (user, plan) => {
    if (["admin", "super_admin"].includes(user.role)) return true;
    if (user.role === "buyer") return String(plan.buyer) === String(user._id);
    if (user.role === "seller") return String(plan.seller) === String(user._id);
    if (user.role !== "agent") return false;

    const agents = await Agent.find({ user: user._id }).select("_id").lean();
    const agentIds = agents.map((agent) => agent._id);
    if (plan.agent && agentIds.some((id) => String(id) === String(plan.agent))) {
        return true;
    }
    return Boolean(
        await AgentAssignment.findOne({
            property: plan.property,
            agent: { $in: agentIds },
            status: "active"
        }).lean()
    );
};

const getPlanPayments = async (req, res) => {
    try {
        const { planId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(planId)) {
            return responseError(res, 400, "Invalid payment plan ID.");
        }
        const plan = await PaymentPlan.findById(planId).lean();
        if (!plan) return responseError(res, 404, "Payment plan not found.");
        if (!(await canAccessPlan(req.user, plan))) {
            return responseError(res, 403, "You cannot access payments for this plan.");
        }

        const payments = await Payment.find({ paymentPlan: planId })
            .populate(paymentPopulate)
            .sort({ createdAt: -1 })
            .lean();
        return res.json({ success: true, payments });
    } catch (error) {
        console.error("Payment plan transaction listing failed:", error.message);
        return responseError(res, 500, "Unable to load plan payments.");
    }
};

const getMyReceivingDetails = async (req, res) => {
    try {
        const details = await SellerReceivingDetails.findOne({ seller: req.user._id }).lean();
        return res.json({ success: true, methods: details?.methods || [] });
    } catch (error) {
        console.error("Seller receiving details lookup failed:", error.message);
        return responseError(res, 500, "Unable to load receiving details.");
    }
};

const updateReceivingDetails = async (req, res) => {
    try {
        const { methods, error } = normalizeReceivingMethods(req.body?.methods);
        if (error) return responseError(res, 400, error);

        const details = await SellerReceivingDetails.findOneAndUpdate(
            { seller: req.user._id },
            { $set: { methods } },
            { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
        ).lean();
        return res.json({
            success: true,
            message: "Receiving details saved.",
            methods: details.methods
        });
    } catch (error) {
        console.error("Seller receiving details update failed:", error.message);
        return responseError(res, 500, "Unable to save receiving details.");
    }
};

const getReceivingDetailsForPlan = async (req, res) => {
    try {
        const { planId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(planId)) {
            return responseError(res, 400, "Invalid payment plan ID.");
        }
        const plan = await PaymentPlan.findById(planId).lean();
        if (!plan) return responseError(res, 404, "Payment plan not found.");
        if (req.user.role !== "buyer" || String(plan.buyer) !== String(req.user._id)) {
            return responseError(res, 403, "Only the buyer on this plan can view receiving details.");
        }

        const details = await SellerReceivingDetails.findOne({ seller: plan.seller }).lean();
        return res.json({
            success: true,
            methods: (details?.methods || []).filter((method) => method.isActive)
        });
    } catch (error) {
        console.error("Buyer receiving details lookup failed:", error.message);
        return responseError(res, 500, "Unable to load seller receiving details.");
    }
};

const createPayment = async (req, res) => {
    try {
        const paymentPlanId = req.body?.paymentPlan;
        const installmentId = req.body?.installment;
        const method = String(req.body?.method || "").trim().toLowerCase();
        const transactionReference = normalizeText(req.body?.transactionReference, 120);
        const evidence = normalizeText(req.body?.evidence, 500);
        const notes = normalizeText(req.body?.notes, 1000);

        if (!mongoose.Types.ObjectId.isValid(paymentPlanId) ||
            !mongoose.Types.ObjectId.isValid(installmentId)) {
            return responseError(res, 400, "A valid payment plan and installment are required.");
        }
        if (!METHODS.includes(method)) return responseError(res, 400, "Invalid payment method.");
        if (transactionReference.length < 3) {
            return responseError(res, 400, "Enter the transaction reference from your payment receipt.");
        }

        const plan = await PaymentPlan.findById(paymentPlanId);
        if (!plan) return responseError(res, 404, "Payment plan not found.");
        if (String(plan.buyer) !== String(req.user._id)) {
            return responseError(res, 403, "Only the buyer on this plan can submit payment proof.");
        }
        if (plan.status !== "active") {
            return responseError(res, 409, "Payments can only be submitted for active plans.");
        }
        const agreement = await PaymentAgreement.findOne({
            paymentPlan: plan._id,
            status: "agreed"
        }).lean();
        if (
            !agreement ||
            String(agreement.buyer) !== String(plan.buyer) ||
            String(agreement.seller) !== String(plan.seller)
        ) {
            return responseError(res, 409, "Payments require a mutually approved payment agreement.");
        }
        const scheduleTotal = plan.installments.reduce(
            (total, installment) => total + Number(installment.amount || 0),
            0
        );
        if (Math.round(scheduleTotal * 100) !== Math.round(Number(plan.totalAmount) * 100)) {
            return responseError(res, 409, "The installment schedule does not match the agreed deal amount.");
        }

        const receivingDetails = await SellerReceivingDetails.findOne({ seller: plan.seller }).lean();
        const availableMethods = (receivingDetails?.methods || [])
            .filter((item) => item.isActive)
            .map((item) => item.method);
        if (!availableMethods.includes(method)) {
            return responseError(res, 400, "This payment method is not enabled by the seller.");
        }

        const installments = [...plan.installments].sort(
            (a, b) => new Date(a.dueDate) - new Date(b.dueDate)
        );
        const nextInstallment = installments.find((item) => item.status !== "paid");
        if (!nextInstallment || String(nextInstallment._id) !== String(installmentId)) {
            return responseError(res, 409, "Only the next unpaid installment can be submitted.");
        }
        if (!["pending", "overdue", "failed"].includes(nextInstallment.status)) {
            return responseError(res, 409, "This installment cannot accept a payment submission.");
        }

        const existing = await Payment.findOne({
            paymentPlan: plan._id,
            installment: nextInstallment._id,
            status: "pending"
        }).lean();
        if (existing) return responseError(res, 409, "Payment proof for this installment is awaiting review.");

        const referenceKey = transactionReference.toLocaleLowerCase("en-US");
        const escapedReference = transactionReference.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const duplicateReference = await Payment.findOne({
            $or: [
                { referenceKey },
                {
                    transactionReference: {
                        $regex: `^${escapedReference}$`,
                        $options: "i"
                    }
                }
            ]
        }).select("_id").lean();
        if (duplicateReference) {
            return responseError(res, 409, "This transaction reference has already been submitted.");
        }

        const payment = await Payment.create({
            deal: plan.deal || null,
            paymentPlan: plan._id,
            installment: nextInstallment._id,
            property: plan.property,
            buyer: plan.buyer,
            seller: plan.seller,
            amount: nextInstallment.amount,
            currency: plan.currency || "PKR",
            method,
            status: "pending",
            transactionReference,
            referenceKey,
            evidence,
            notes,
            createdBy: req.user._id
        });

        await notifyAfterPaymentChange(
            payment,
            "Manual Payment Proof Submitted",
            `Payment proof for PKR ${Number(payment.amount).toLocaleString()} was submitted for seller review. This is manual/demo processing; no gateway payment was made.`
        );

        const populated = await Payment.findById(payment._id).populate(paymentPopulate).lean();
        return res.status(201).json({
            success: true,
            message: "Payment proof submitted for seller review. This is manual/demo processing only.",
            payment: populated
        });
    } catch (error) {
        if (error?.code === 11000) {
            return responseError(res, 409, "This payment or transaction reference has already been submitted.");
        }
        console.error("Manual payment submission failed:", error.message);
        return responseError(res, 500, "Unable to submit payment proof.");
    }
};

const reviewPayment = async (req, res) => {
    let session;
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return responseError(res, 400, "Invalid payment ID.");
        }
        const action = String(req.body?.action || "").trim().toLowerCase();
        const notes = normalizeText(req.body?.notes, 1000);
        if (!["confirm", "reject"].includes(action)) {
            return responseError(res, 400, "Action must be confirm or reject.");
        }

        session = await mongoose.startSession();
        let reviewedPayment;
        let completedPlan;
        await session.withTransaction(async () => {
            const payment = await Payment.findOne({ _id: id, status: "pending" }).session(session);
            if (!payment) {
                const error = new Error("Payment was already reviewed or does not exist.");
                error.statusCode = 409;
                throw error;
            }
            if (
                req.user.role === "seller" &&
                String(payment.seller) !== String(req.user._id)
            ) {
                const error = new Error("Only the seller for this payment can review it.");
                error.statusCode = 403;
                throw error;
            }
            if (!["seller", "admin", "super_admin"].includes(req.user.role)) {
                const error = new Error("You cannot review this payment.");
                error.statusCode = 403;
                throw error;
            }
            if (!payment.paymentPlan || !payment.installment) {
                const error = new Error("This legacy payment is not linked to an agreed payment plan.");
                error.statusCode = 409;
                throw error;
            }

            if (action === "confirm") {
                const plan = await PaymentPlan.findById(payment.paymentPlan).session(session);
                if (!plan || plan.status !== "active") {
                    const error = new Error("The associated payment plan is not active.");
                    error.statusCode = 409;
                    throw error;
                }
                const installment = plan.installments.id(payment.installment);
                if (!installment || installment.status === "paid") {
                    const error = new Error("This installment is already settled or no longer exists.");
                    error.statusCode = 409;
                    throw error;
                }
                const nextInstallment = [...plan.installments]
                    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
                    .find((item) => item.status !== "paid");
                if (!nextInstallment || String(nextInstallment._id) !== String(installment._id)) {
                    const error = new Error("A different installment is due before this payment can be confirmed.");
                    error.statusCode = 409;
                    throw error;
                }
                if (Number(payment.amount) !== Number(installment.amount)) {
                    const error = new Error("Payment amount does not match the agreed installment.");
                    error.statusCode = 409;
                    throw error;
                }

                installment.status = "paid";
                installment.paidAt = new Date();
                installment.transactionReference = payment.transactionReference;
                installment.evidence = payment.evidence;
                installment.verifiedBy = req.user._id;
                installment.verifiedAt = new Date();
                if (plan.installments.every((item) => item.status === "paid")) {
                    plan.status = "completed";
                    if (plan.sellerPayout) {
                        plan.sellerPayout.status =
                            plan.sellerPayout.status === "paid" ? "paid" : "pending";
                        plan.sellerPayout.amount = plan.totalAmount;
                    } else {
                        plan.sellerPayout = { status: "pending", amount: plan.totalAmount };
                    }
                }
                await plan.save({ session });
                completedPlan = plan;
                payment.status = "paid";
                payment.paidAt = installment.paidAt;
            } else {
                payment.status = "failed";
            }

            payment.reviewedBy = req.user._id;
            payment.reviewedAt = new Date();
            payment.reviewNotes = notes;
            await payment.save({ session });
            reviewedPayment = payment;
        });

        await session.endSession();
        session = null;
        await notifyAfterPaymentChange(
            reviewedPayment,
            action === "confirm" ? "Payment Confirmed" : "Payment Proof Rejected",
            action === "confirm"
                ? `A submitted payment of PKR ${Number(reviewedPayment.amount).toLocaleString()} was confirmed. The installment balance has been updated.`
                : `Payment proof for PKR ${Number(reviewedPayment.amount).toLocaleString()} was rejected.${notes ? ` Reason: ${notes}` : ""} The installment remains unpaid.`
        );

        const populated = await Payment.findById(reviewedPayment._id).populate(paymentPopulate).lean();
        return res.json({
            success: true,
            message: action === "confirm"
                ? "Payment confirmed and installment balance updated."
                : "Payment proof rejected. The installment remains unpaid.",
            payment: populated,
            plan: completedPlan
                ? await PaymentPlan.findById(completedPlan._id).populate("agreement", "agreedProposal agreedAt").lean()
                : undefined
        });
    } catch (error) {
        if (session) await session.endSession();
        if (error?.statusCode) return responseError(res, error.statusCode, error.message);
        if (error?.code === 11000) {
            return responseError(res, 409, "This payment was already reviewed.");
        }
        console.error("Manual payment review failed:", error.message);
        return responseError(res, 500, "Unable to review payment.");
    }
};

module.exports = {
    createPayment,
    getMyPayments,
    getSellerPayments,
    getAgentPayments,
    getAllPayments,
    getPlanPayments,
    getMyReceivingDetails,
    updateReceivingDetails,
    getReceivingDetailsForPlan,
    reviewPayment
};
