const mongoose = require("mongoose");
const PaymentPlan = require("../models/PaymentPlan");
const Payment = require("../models/Payment");
const Deal = require("../models/Deal");
const Property = require("../models/Property");
const User = require("../models/User");
const Agent = require("../models/Agent");
const AgentAssignment = require("../models/AgentAssignment");
const { createNotification } = require("../services/notificationService");
const { logAdminActivity } = require("./adminActivityController");

const INSTALLMENT_STATUSES = ["pending", "paid", "failed", "overdue", "refunded"];
const PLAN_STATUSES = ["active", "completed", "cancelled"];
const PAYOUT_STATUSES = ["pending", "processing", "paid"];
const FREQUENCIES = ["weekly", "biweekly", "monthly"];

const parsePagination = (query) => {
    const page = Number.parseInt(query.page, 10) || 1;
    const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
    return { page, limit };
};

const planPopulate = [
    { path: "property", select: "title price listingType location.city status" },
    { path: "buyer", select: "name email phone" },
    { path: "seller", select: "name email phone" },
    { path: "agent", select: "name email phone agencyName" },
    { path: "deal", select: "status dealValue" },
    { path: "agreement", select: "agreedProposal agreedAt" },
    { path: "createdBy", select: "name email" }
];

const addDays = (date, days) => {
    const next = new Date(date);
    next.setDate(next.getDate() + days);
    return next;
};

const addMonths = (date, months) => {
    const next = new Date(date);
    next.setMonth(next.getMonth() + months);
    return next;
};

const summarizePlan = (plan) => {
    const installments = Array.isArray(plan.installments) ? plan.installments : [];
    const now = new Date();
    let paid = 0;
    let pending = 0;
    let upcoming = 0;
    let overdue = 0;
    let failed = 0;
    let refunded = 0;
    let pendingCount = 0;
    let overdueCount = 0;
    let nextDueDate = null;

    installments.forEach((inst) => {
        const amount = Number(inst.amount) || 0;
        const status = inst.status;
        if (status === "paid") paid += amount;
        else if (status === "overdue") {
            overdue += amount;
            overdueCount += 1;
            if (!nextDueDate || new Date(inst.dueDate) < new Date(nextDueDate)) {
                nextDueDate = inst.dueDate;
            }
        } else if (status === "failed") failed += amount;
        else if (status === "refunded") refunded += amount;
        else {
            pending += amount;
            pendingCount += 1;
            const due = new Date(inst.dueDate);
            if (due > now) {
                upcoming += amount;
            }
            if (!nextDueDate || due < new Date(nextDueDate)) {
                nextDueDate = inst.dueDate;
            }
        }
    });

    const total = Number(plan.totalAmount) || 0;
    const remaining = Math.max(0, total - paid);
    const completionPercent =
        total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;

    return {
        totalAmount: total,
        paidTotal: paid,
        remainingBalance: remaining,
        installmentCount: installments.length,
        paidCount: installments.filter((i) => i.status === "paid").length,
        pendingCount,
        overdueCount,
        pendingAmount: pending,
        upcomingAmount: upcoming,
        overdueAmount: overdue,
        failedAmount: failed,
        refundedAmount: refunded,
        nextDueDate,
        completionPercent
    };
};

const decoratePlan = (plan) => ({
    ...plan,
    summary: summarizePlan(plan)
});

const notifyMany = async (userIds, payload) => {
    const unique = [...new Set((userIds || []).filter(Boolean).map(String))];
    await Promise.all(
        unique.map((userId) =>
            createNotification({ userId, ...payload }).catch(() => null)
        )
    );
};

const planStakeholders = (plan) => {
    const ids = [plan.buyer, plan.seller].filter(Boolean);
    return ids;
};

const agentUserId = async (agentId) => {
    if (!agentId) return null;
    const agent = await Agent.findById(agentId).select("user").lean();
    return agent?.user || null;
};

// Lazily mark overdue installments and notify once.
const refreshOverdues = async (plans) => {
    const now = new Date();
    const updates = [];
    const notifications = [];

    for (const plan of plans) {
        let changed = false;
        for (const inst of plan.installments || []) {
            if (
                inst.status === "pending" &&
                inst.dueDate &&
                new Date(inst.dueDate) < now
            ) {
                inst.status = "overdue";
                inst.overdueNotifiedAt = now;
                changed = true;
                notifications.push({ plan, inst });
            }
        }
        if (changed) updates.push(plan.save ? plan.save() : Promise.resolve());
    }

    await Promise.all(updates);

    for (const { plan, inst } of notifications) {
        const agentUid = await agentUserId(plan.agent);
        await notifyMany([...planStakeholders(plan), agentUid], {
            title: "Installment Overdue",
            message: `An installment of PKR ${Number(inst.amount).toLocaleString()} for "${plan.property?.title || "a property"}" is overdue (due ${new Date(inst.dueDate).toLocaleDateString()}).`,
            type: "system",
            relatedProperty: plan.property?._id || plan.property
        });
    }
};

const buildPlanFilter = async (req) => {
    const role = req.user.role;
    const filter = {};

    if (role === "buyer") {
        filter.buyer = req.user._id;
    } else if (role === "seller") {
        filter.seller = req.user._id;
    } else if (role === "agent") {
        const agentDocs = await Agent.find({ user: req.user._id }).select("_id").lean();
        const agentIds = agentDocs.map((a) => a._id);
        const assignments = await AgentAssignment.find({
            agent: { $in: agentIds },
            status: "active"
        })
            .select("property")
            .lean();
        const propertyIds = assignments.map((a) => a.property);
        filter.$or = [
            { agent: { $in: agentIds } },
            { property: { $in: propertyIds } }
        ];
        if (agentIds.length === 0 && propertyIds.length === 0) {
            filter._id = null;
        }
    }

    const status = String(req.query.status || "").trim().toLowerCase();
    if (status && PLAN_STATUSES.includes(status)) filter.status = status;
    if (mongoose.Types.ObjectId.isValid(req.query.property)) {
        filter.property = req.query.property;
    }
    if (mongoose.Types.ObjectId.isValid(req.query.buyer)) {
        filter.buyer = req.query.buyer;
    }
    if (mongoose.Types.ObjectId.isValid(req.query.seller)) {
        filter.seller = req.query.seller;
    }
    if (mongoose.Types.ObjectId.isValid(req.query.agent)) {
        filter.agent = req.query.agent;
    }
    return filter;
};

const canAccessPlan = async (req, plan) => {
    const role = req.user.role;
    if (["admin", "super_admin"].includes(role)) return true;
    if (role === "buyer" && String(plan.buyer) === String(req.user._id)) return true;
    if (role === "seller" && String(plan.seller) === String(req.user._id)) return true;
    if (role === "agent") {
        const agentDocs = await Agent.find({ user: req.user._id }).select("_id").lean();
        const agentIds = agentDocs.map((a) => a._id);
        if (plan.agent && agentIds.some((id) => String(id) === String(plan.agent))) {
            return true;
        }
        const assignment = await AgentAssignment.findOne({
            property: plan.property,
            agent: { $in: agentIds },
            status: "active"
        }).lean();
        return Boolean(assignment);
    }
    return false;
};

// Admin/Super Admin creates a payment plan for a deal.
const createPlan = async (req, res) => {
    try {
        const { deal, totalAmount, installments, installmentCount, frequency, startDate, notes } =
            req.body || {};

        if (!mongoose.Types.ObjectId.isValid(deal)) {
            return res.status(400).json({ success: false, message: "A valid deal is required." });
        }

        const dealDoc = await Deal.findById(deal).lean();
        if (!dealDoc) {
            return res.status(404).json({ success: false, message: "Deal not found." });
        }
        if (!dealDoc.buyer) {
            return res.status(400).json({
                success: false,
                message: "This deal has no buyer yet. A payment plan requires a confirmed buyer."
            });
        }

        const existing = await PaymentPlan.findOne({
            deal: dealDoc._id,
            status: { $in: ["active", "completed"] }
        }).lean();
        if (existing) {
            return res.status(409).json({
                success: false,
                message: "An active or completed payment plan already exists for this deal."
            });
        }

        const prop = await Property.findById(dealDoc.property)
            .select("title price seller")
            .lean();
        if (!prop) {
            return res.status(404).json({ success: false, message: "Property not found." });
        }

        const total = Number(totalAmount) || Number(dealDoc.dealValue) || Number(prop.price) || 0;
        if (!Number.isFinite(total) || total <= 0) {
            return res.status(400).json({
                success: false,
                message: "A valid total amount is required (deal value or property price missing)."
            });
        }

        let generated = [];
        if (Array.isArray(installments) && installments.length > 0) {
            generated = installments.map((inst, index) => {
                const amount = Number(inst.amount);
                const dueDate = new Date(inst.dueDate);
                if (!Number.isFinite(amount) || amount <= 0) {
                    throw new Error(`Installment ${index + 1}: invalid amount.`);
                }
                if (Number.isNaN(dueDate.getTime())) {
                    throw new Error(`Installment ${index + 1}: invalid due date.`);
                }
                return {
                    label: String(inst.label || `Installment ${index + 1}`).slice(0, 80),
                    amount,
                    dueDate,
                    status: "pending",
                    notes: String(inst.notes || "").slice(0, 1000)
                };
            });
        } else {
            const count = Number(installmentCount);
            if (!Number.isInteger(count) || count < 1 || count > 60) {
                return res.status(400).json({
                    success: false,
                    message: "Provide either explicit installments or a valid installment count (1-60)."
                });
            }
            const freq = FREQUENCIES.includes(frequency) ? frequency : "monthly";
            const start = startDate ? new Date(startDate) : new Date();
            if (Number.isNaN(start.getTime())) {
                return res.status(400).json({ success: false, message: "Invalid start date." });
            }
            const base = Math.floor((total / count) * 100) / 100;
            let allocated = 0;
            for (let i = 0; i < count; i += 1) {
                const isLast = i === count - 1;
                const amount = isLast
                    ? Math.round((total - allocated) * 100) / 100
                    : base;
                allocated += amount;
                const dueDate =
                    freq === "weekly"
                        ? addDays(start, i * 7)
                        : freq === "biweekly"
                          ? addDays(start, i * 14)
                          : addMonths(start, i);
                generated.push({
                    label: `Installment ${i + 1} of ${count}`,
                    amount,
                    dueDate,
                    status: "pending",
                    notes: ""
                });
            }
        }

        const generatedTotal = generated.reduce((sum, i) => sum + i.amount, 0);
        if (Math.abs(generatedTotal - total) > 0.01) {
            return res.status(400).json({
                success: false,
                message: `Installment amounts (${generatedTotal.toFixed(2)}) must equal the total (${total.toFixed(2)}).`
            });
        }

        const plan = await PaymentPlan.create({
            deal: dealDoc._id,
            property: dealDoc.property,
            buyer: dealDoc.buyer,
            seller: dealDoc.seller,
            agent: dealDoc.agent || null,
            totalAmount: total,
            currency: "PKR",
            status: "active",
            installments: generated,
            sellerPayout: { status: "pending", amount: 0 },
            createdBy: req.user._id
        });

        const agentUid = await agentUserId(dealDoc.agent);
        await notifyMany([...planStakeholders(plan), agentUid], {
            title: "Payment Plan Created",
            message: `A payment plan of PKR ${total.toLocaleString()} with ${generated.length} installment(s) was created for "${prop.title}".`,
            type: "system",
            relatedProperty: plan.property
        });

        await logAdminActivity({
            actor: req.user,
            action: "payment_plan_created",
            targetUser: plan.buyer,
            details: `Plan for deal ${dealDoc._id}, total PKR ${total}, ${generated.length} installments`,
            ipAddress: req.ip,
            userAgent: req.headers["user-agent"]
        }).catch(() => null);

        const populated = await PaymentPlan.findById(plan._id).populate(planPopulate).lean();
        return res.status(201).json({
            success: true,
            message: "Payment plan created.",
            plan: decoratePlan(populated)
        });
    } catch (error) {
        console.error("Payment plan creation failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to create payment plan." });
    }
};

const listPlans = async (req, res) => {
    try {
        const { page, limit } = parsePagination(req.query);
        const filter = await buildPlanFilter(req);

        const [plans, total] = await Promise.all([
            PaymentPlan.find(filter)
                .populate(planPopulate)
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            PaymentPlan.countDocuments(filter)
        ]);

        // Lean docs can't save; refresh overdue on hydrated copies for small pages.
        const hydrated = await PaymentPlan.find({ _id: { $in: plans.map((p) => p._id) } });
        await refreshOverdues(hydrated);
        const refreshed = await PaymentPlan.find({ _id: { $in: plans.map((p) => p._id) } })
            .populate(planPopulate)
            .lean();

        return res.json({
            success: true,
            plans: refreshed.map(decoratePlan),
            pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
        });
    } catch (error) {
        console.error("Payment plan listing failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to load payment plans." });
    }
};

const getPlan = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: "Invalid plan ID." });
        }
        const plan = await PaymentPlan.findById(id);
        if (!plan) {
            return res.status(404).json({ success: false, message: "Payment plan not found." });
        }
        if (!(await canAccessPlan(req, plan))) {
            return res.status(403).json({ success: false, message: "You cannot access this payment plan." });
        }
        await refreshOverdues([plan]);
        await plan.save().catch(() => null);
        const populated = await PaymentPlan.findById(plan._id).populate(planPopulate).lean();
        return res.json({ success: true, plan: decoratePlan(populated) });
    } catch (error) {
        console.error("Payment plan lookup failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to load payment plan." });
    }
};

// Core settlement logic shared by manual admin verification and gateway callbacks.
// Marks an installment paid, mirrors into Payment, notifies stakeholders, completes plan.
const settleInstallmentPaid = async ({
    plan,
    installmentId,
    transactionReference,
    evidence = "",
    notes = "",
    verifiedBy = null,
    method = "bank_transfer",
    ipAddress = null,
    userAgent = null
}) => {
    const inst = plan.installments.id(installmentId);
    if (!inst) {
        const error = new Error("Installment not found.");
        error.statusCode = 404;
        throw error;
    }
    if (inst.status === "paid") {
        const error = new Error("This installment is already paid.");
        error.statusCode = 409;
        throw error;
    }

    inst.status = "paid";
    inst.paidAt = new Date();
    inst.transactionReference = String(transactionReference).slice(0, 120);
    inst.evidence = String(evidence).slice(0, 500);
    inst.verifiedBy = verifiedBy;
    inst.verifiedAt = new Date();
    if (notes) inst.notes = String(notes).slice(0, 1000);

    const allPaid = plan.installments.every((i) => i.status === "paid");
    if (allPaid) {
        plan.status = "completed";
        plan.sellerPayout = {
            ...plan.sellerPayout,
            status: plan.sellerPayout.status === "paid" ? "paid" : "pending",
            amount: plan.totalAmount
        };
    }
    await plan.save();

    await Payment.create({
        deal: plan.deal,
        property: plan.property,
        buyer: plan.buyer,
        seller: plan.seller,
        amount: inst.amount,
        currency: plan.currency,
        method,
        status: "paid",
        transactionReference: inst.transactionReference,
        paidAt: inst.paidAt,
        notes: `Installment: ${inst.label || installmentId}`,
        createdBy: verifiedBy || plan.createdBy
    }).catch((err) => console.error("Payment mirror failed:", err.message));

    const agentUid = await agentUserId(plan.agent);
    await notifyMany([...planStakeholders(plan), agentUid], {
        title: allPaid ? "Payment Plan Completed" : "Installment Paid",
        message: allPaid
            ? `All installments for "${plan.property?.title || "the property"}" are paid. Deal payment is complete.`
            : `Installment "${inst.label || ""}" of PKR ${Number(inst.amount).toLocaleString()} was paid via ${method}.`,
        type: "system",
        relatedProperty: plan.property
    });

    await logAdminActivity({
        actor: verifiedBy ? { _id: verifiedBy } : null,
        action: "installment_verified",
        targetUser: plan.buyer,
        details: `Plan ${plan._id} installment ${installmentId} PKR ${inst.amount} ref ${inst.transactionReference} via ${method}`,
        ipAddress,
        userAgent
    }).catch(() => null);

    return { plan, installment: inst, allPaid };
};

// Admin verifies an installment as paid — requires transaction reference + evidence.
const verifyInstallment = async (req, res) => {
    try {
        const { id, installmentId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(installmentId)) {
            return res.status(400).json({ success: false, message: "Invalid plan or installment ID." });
        }
        const transactionReference = String(req.body?.transactionReference || "").trim();
        const evidence = String(req.body?.evidence || "").trim();
        const notes = String(req.body?.notes || "").trim();

        if (!transactionReference) {
            return res.status(400).json({
                success: false,
                message: "A transaction reference is required to verify an installment."
            });
        }

        // Duplicate transaction reference guard.
        const duplicate = await PaymentPlan.findOne({
            _id: { $ne: id },
            "installments.transactionReference": transactionReference
        }).lean();
        const samePlanDuplicate = await PaymentPlan.findOne({
            _id: id,
            "installments.transactionReference": transactionReference,
            "installments.status": "paid"
        }).lean();
        if (duplicate || samePlanDuplicate) {
            return res.status(409).json({
                success: false,
                message: "This transaction reference has already been used for a verified payment."
            });
        }

        const plan = await PaymentPlan.findById(id);
        if (!plan) {
            return res.status(404).json({ success: false, message: "Payment plan not found." });
        }
        if (plan.status !== "active") {
            return res.status(400).json({ success: false, message: "Only active plans can be updated." });
        }
        const inst = plan.installments.id(installmentId);
        if (!inst) {
            return res.status(404).json({ success: false, message: "Installment not found." });
        }
        if (inst.status === "paid") {
            return res.status(409).json({ success: false, message: "This installment is already paid." });
        }

        inst.status = "paid";
        inst.paidAt = new Date();
        inst.transactionReference = transactionReference.slice(0, 120);
        inst.evidence = evidence.slice(0, 500);
        inst.verifiedBy = req.user._id;
        inst.verifiedAt = new Date();
        if (notes) inst.notes = notes.slice(0, 1000);

        const allPaid = plan.installments.every((i) => i.status === "paid");
        if (allPaid) {
            plan.status = "completed";
            plan.sellerPayout = {
                ...plan.sellerPayout,
                status: plan.sellerPayout.status === "paid" ? "paid" : "pending",
                amount: plan.totalAmount
            };
        }
        await plan.save();

        // Mirror into Payment collection for unified transaction history.
        await Payment.create({
            deal: plan.deal,
            property: plan.property,
            buyer: plan.buyer,
            seller: plan.seller,
            amount: inst.amount,
            currency: plan.currency,
            method: "bank_transfer",
            status: "paid",
            transactionReference,
            paidAt: inst.paidAt,
            notes: `Installment: ${inst.label || installmentId}`,
            createdBy: req.user._id
        }).catch((err) => console.error("Payment mirror failed:", err.message));

        const agentUid = await agentUserId(plan.agent);
        await notifyMany([...planStakeholders(plan), agentUid], {
            title: allPaid ? "Payment Plan Completed" : "Installment Verified",
            message: allPaid
                ? `All installments for "${plan.property?.title || "the property"}" are paid. Deal payment is complete.`
                : `Installment "${inst.label || ""}" of PKR ${Number(inst.amount).toLocaleString()} was verified as paid.`,
            type: "system",
            relatedProperty: plan.property
        });

        await logAdminActivity({
            actor: req.user,
            action: "installment_verified",
            targetUser: plan.buyer,
            details: `Plan ${plan._id} installment ${installmentId} PKR ${inst.amount} ref ${transactionReference}`,
            ipAddress: req.ip,
            userAgent: req.headers["user-agent"]
        }).catch(() => null);

        const populated = await PaymentPlan.findById(plan._id).populate(planPopulate).lean();
        return res.json({
            success: true,
            message: allPaid ? "Installment verified. Payment plan completed." : "Installment verified as paid.",
            plan: decoratePlan(populated)
        });
    } catch (error) {
        console.error("Installment verification failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to verify installment." });
    }
};

// Admin marks an installment failed / refunded / back to pending.
const updateInstallmentStatus = async (req, res) => {
    try {
        const { id, installmentId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(installmentId)) {
            return res.status(400).json({ success: false, message: "Invalid plan or installment ID." });
        }
        const status = String(req.body?.status || "").trim().toLowerCase();
        if (!["failed", "pending"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Status must be failed or pending. Buyer payments must be reviewed from Payments."
            });
        }
        const notes = String(req.body?.notes || "").trim();

        const plan = await PaymentPlan.findById(id);
        if (!plan) {
            return res.status(404).json({ success: false, message: "Payment plan not found." });
        }
        const inst = plan.installments.id(installmentId);
        if (!inst) {
            return res.status(404).json({ success: false, message: "Installment not found." });
        }
        if (inst.status === "paid") {
            return res.status(409).json({
                success: false,
                message: "Confirmed installments cannot be changed here."
            });
        }

        const previous = inst.status;
        inst.status = status;
        if (status !== "paid") {
            // paid handled via verify endpoint only
        }
        if (notes) inst.notes = notes.slice(0, 1000);
        if (status === "pending" || status === "failed") {
            inst.paidAt = null;
            inst.transactionReference = "";
            inst.verifiedBy = null;
            inst.verifiedAt = null;
        }

        if (plan.status === "completed" && plan.installments.some((i) => i.status !== "paid")) {
            plan.status = "active";
        }
        await plan.save();

        const agentUid = await agentUserId(plan.agent);
        await notifyMany([...planStakeholders(plan), agentUid], {
            title: `Installment ${status.charAt(0).toUpperCase() + status.slice(1)}`,
            message: `Installment "${inst.label || ""}" (PKR ${Number(inst.amount).toLocaleString()}) was marked as ${status}.`,
            type: "system",
            relatedProperty: plan.property
        });

        await logAdminActivity({
            actor: req.user,
            action: `installment_${status}`,
            targetUser: plan.buyer,
            details: `Plan ${plan._id} installment ${installmentId}: ${previous} -> ${status}`,
            ipAddress: req.ip,
            userAgent: req.headers["user-agent"]
        }).catch(() => null);

        const populated = await PaymentPlan.findById(plan._id).populate(planPopulate).lean();
        return res.json({
            success: true,
            message: `Installment marked as ${status}.`,
            plan: decoratePlan(populated)
        });
    } catch (error) {
        console.error("Installment status update failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to update installment." });
    }
};

// Admin manages seller payout.
const updatePayout = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: "Invalid plan ID." });
        }
        const status = String(req.body?.status || "").trim().toLowerCase();
        if (!PAYOUT_STATUSES.includes(status)) {
            return res.status(400).json({ success: false, message: "Invalid payout status." });
        }
        const transactionReference = String(req.body?.transactionReference || "").trim();
        const amount = req.body?.amount !== undefined ? Number(req.body.amount) : null;
        const notes = String(req.body?.notes || "").trim();

        if (status === "paid" && !transactionReference) {
            return res.status(400).json({
                success: false,
                message: "A transaction reference is required to mark a payout as paid."
            });
        }
        if (amount !== null && (!Number.isFinite(amount) || amount < 0)) {
            return res.status(400).json({ success: false, message: "Invalid payout amount." });
        }

        const plan = await PaymentPlan.findById(id);
        if (!plan) {
            return res.status(404).json({ success: false, message: "Payment plan not found." });
        }

        plan.sellerPayout.status = status;
        if (amount !== null) plan.sellerPayout.amount = amount;
        else if (plan.sellerPayout.amount === 0) plan.sellerPayout.amount = plan.totalAmount;
        if (transactionReference) {
            plan.sellerPayout.transactionReference = transactionReference.slice(0, 120);
        }
        if (notes) plan.sellerPayout.notes = notes.slice(0, 1000);
        plan.sellerPayout.paidAt = status === "paid" ? new Date() : null;
        await plan.save();

        const agentUid = await agentUserId(plan.agent);
        await notifyMany([...planStakeholders(plan), agentUid], {
            title: `Seller Payout ${status.charAt(0).toUpperCase() + status.slice(1)}`,
            message: `Seller payout of PKR ${Number(plan.sellerPayout.amount).toLocaleString()} for "${plan.property?.title || "the property"}" is now ${status}.`,
            type: "system",
            relatedProperty: plan.property
        });

        await logAdminActivity({
            actor: req.user,
            action: `seller_payout_${status}`,
            targetUser: plan.seller,
            details: `Plan ${plan._id} payout ${status} PKR ${plan.sellerPayout.amount} ref ${transactionReference || "-"}`,
            ipAddress: req.ip,
            userAgent: req.headers["user-agent"]
        }).catch(() => null);

        const populated = await PaymentPlan.findById(plan._id).populate(planPopulate).lean();
        return res.json({
            success: true,
            message: `Seller payout marked as ${status}.`,
            plan: decoratePlan(populated)
        });
    } catch (error) {
        console.error("Payout update failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to update payout." });
    }
};

// Admin report summary.
const getReportSummary = async (req, res) => {
    try {
        const [plans, payments] = await Promise.all([
            PaymentPlan.find({}).lean(),
            Payment.aggregate([
                { $group: { _id: "$status", total: { $sum: "$amount" }, count: { $sum: 1 } } }
            ])
        ]);

        const summary = {
            totalPlans: plans.length,
            activePlans: plans.filter((p) => p.status === "active").length,
            completedPlans: plans.filter((p) => p.status === "completed").length,
            cancelledPlans: plans.filter((p) => p.status === "cancelled").length,
            totalContracted: plans.reduce((s, p) => s + (Number(p.totalAmount) || 0), 0),
            totalCollected: 0,
            totalRemaining: 0,
            totalOverdue: 0,
            installments: { paid: 0, pending: 0, overdue: 0, failed: 0, refunded: 0 },
            payouts: { pending: 0, processing: 0, paid: 0 }
        };

        plans.forEach((plan) => {
            const s = summarizePlan(plan);
            summary.totalCollected += s.paidTotal;
            summary.totalRemaining += s.remainingBalance;
            summary.totalOverdue += s.overdueAmount;
            (plan.installments || []).forEach((inst) => {
                if (summary.installments[inst.status] !== undefined) {
                    summary.installments[inst.status] += 1;
                }
            });
            if (summary.payouts[plan.sellerPayout?.status] !== undefined) {
                summary.payouts[plan.sellerPayout.status] += Number(plan.sellerPayout.amount) || 0;
            }
        });

        const paymentTotals = {};
        payments.forEach((row) => {
            paymentTotals[row._id] = { total: row.total, count: row.count };
        });

        return res.json({
            success: true,
            summary,
            paymentRecords: paymentTotals
        });
    } catch (error) {
        console.error("Payment report failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to generate report." });
    }
};

// CSV export of plans + installments.
const exportPlansCsv = async (req, res) => {
    try {
        const filter = await buildPlanFilter(req);
        const plans = await PaymentPlan.find(filter)
            .populate(planPopulate)
            .sort({ createdAt: -1 })
            .limit(5000)
            .lean();

        const escape = (value) => {
            const str = String(value ?? "");
            if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
            return str;
        };

        const header = [
            "Plan ID",
            "Deal ID",
            "Property",
            "Buyer",
            "Seller",
            "Agent",
            "Plan Status",
            "Total Amount",
            "Paid Total",
            "Remaining",
            "Completion %",
            "Installment #",
            "Label",
            "Amount",
            "Due Date",
            "Status",
            "Paid At",
            "Transaction Ref",
            "Payout Status",
            "Payout Ref"
        ];

        const lines = [header.join(",")];
        plans.forEach((plan) => {
            const s = summarizePlan(plan);
            (plan.installments || []).forEach((inst, index) => {
                lines.push(
                    [
                        plan._id,
                        plan.deal?._id || plan.deal,
                        plan.property?.title || "",
                        plan.buyer?.name || "",
                        plan.seller?.name || "",
                        plan.agent?.name || "",
                        plan.status,
                        s.totalAmount,
                        s.paidTotal,
                        s.remainingBalance,
                        s.completionPercent,
                        index + 1,
                        inst.label || "",
                        inst.amount,
                        inst.dueDate ? new Date(inst.dueDate).toISOString().slice(0, 10) : "",
                        inst.status,
                        inst.paidAt ? new Date(inst.paidAt).toISOString() : "",
                        inst.transactionReference || "",
                        plan.sellerPayout?.status || "",
                        plan.sellerPayout?.transactionReference || ""
                    ]
                        .map(escape)
                        .join(",")
                );
            });
        });

        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="payment-plans-${new Date().toISOString().slice(0, 10)}.csv"`
        );
        return res.send(lines.join("\n"));
    } catch (error) {
        console.error("Payment export failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to export payment plans." });
    }
};

module.exports = {
    createPlan,
    listPlans,
    getPlan,
    updateInstallmentStatus,
    updatePayout,
    getReportSummary,
    exportPlansCsv,
    summarizePlan
};
