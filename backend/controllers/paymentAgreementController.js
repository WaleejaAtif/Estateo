const mongoose = require("mongoose");
const PaymentAgreement = require("../models/PaymentAgreement");
const PaymentPlan = require("../models/PaymentPlan");
const Deal = require("../models/Deal");
const Property = require("../models/Property");
const User = require("../models/User");
const Agent = require("../models/Agent");
const AgentAssignment = require("../models/AgentAssignment");
const { createNotification } = require("../services/notificationService");
const { logAdminActivity } = require("./adminActivityController");

const PROPOSAL_TYPES = ["full_payment", "installments"];
const FREQUENCIES = ["weekly", "biweekly", "monthly"];
const SELLER_PREFERENCES = ["full_only", "installments_only", "both"];
const OPEN_STATUSES = [
    "awaiting_seller_response",
    "counter_offer_received",
    "awaiting_buyer_approval"
];
const AGREEMENT_DAYS = 7;
const ALLOWED_DEAL_STATUSES = ["approved", "documentation", "completed", "negotiation"];

const parsePagination = (query) => {
    const page = Number.parseInt(query.page, 10) || 1;
    const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
    return { page, limit };
};

const agreementPopulate = [
    { path: "property", select: "title price listingType location.city status" },
    { path: "buyer", select: "name email phone" },
    { path: "seller", select: "name email phone" },
    { path: "agent", select: "name email phone agencyName" },
    { path: "deal", select: "status dealValue" },
    { path: "proposedBy", select: "name email role" }
];

const notifyMany = async (userIds, payload) => {
    const unique = [...new Set((userIds || []).filter(Boolean).map(String))];
    await Promise.all(
        unique.map((userId) =>
            createNotification({ userId, ...payload }).catch(() => null)
        )
    );
};

const notifyAdmins = async (payload) => {
    const admins = await User.find({
        role: { $in: ["admin", "super_admin"] },
        accountStatus: "active"
    })
        .select("_id")
        .lean();
    await notifyMany(admins.map((a) => a._id), payload);
};

const agentUserId = async (agentId) => {
    if (!agentId) return null;
    const agent = await Agent.findById(agentId).select("user").lean();
    return agent?.user || null;
};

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

// Validate + normalize a proposal payload. Returns { proposal } or { error }.
const validateProposal = (body, { partial = false } = {}) => {
    const type = String(body?.type || "").trim();
    if (!PROPOSAL_TYPES.includes(type)) {
        return { error: "Proposal type must be full_payment or installments." };
    }
    const totalAmount = Number(body?.totalAmount);
    if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
        return { error: "A valid total amount is required." };
    }

    const proposal = {
        type,
        totalAmount: Math.round(totalAmount * 100) / 100,
        downPayment: 0,
        installmentCount: 0,
        installmentAmount: 0,
        frequency: "monthly",
        preferredDates: [],
        notes: String(body?.notes || "").slice(0, 1000)
    };

    if (type === "installments") {
        const downPayment = Number(body?.downPayment ?? 0);
        const installmentCount = Number(body?.installmentCount);
        const installmentAmount = Number(body?.installmentAmount);
        const frequency = String(body?.frequency || "monthly").trim();

        if (!Number.isFinite(downPayment) || downPayment < 0) {
            return { error: "Down payment must be zero or a positive amount." };
        }
        if (!Number.isInteger(installmentCount) || installmentCount < 1 || installmentCount > 60) {
            return { error: "Installment count must be between 1 and 60." };
        }
        if (!Number.isFinite(installmentAmount) || installmentAmount <= 0) {
            return { error: "A valid installment amount is required." };
        }
        if (!FREQUENCIES.includes(frequency)) {
            return { error: "Frequency must be weekly, biweekly, or monthly." };
        }
        const preferredDates = Array.isArray(body?.preferredDates)
            ? body.preferredDates.map((d) => new Date(d)).filter((d) => !Number.isNaN(d.getTime()))
            : [];

        const normalizedDownPayment = Math.round(downPayment * 100) / 100;
        const normalizedInstallmentAmount = Math.round(installmentAmount * 100) / 100;
        const financed =
            Math.round((proposal.totalAmount - normalizedDownPayment) * 100) / 100;
        if (financed <= 0) {
            return { error: "Down payment cannot equal or exceed the total amount." };
        }
        const expected =
            Math.round(normalizedInstallmentAmount * installmentCount * 100) / 100;
        if (Math.abs(expected - financed) > 0.01) {
            return {
                error: `Installment amount × count (${expected.toFixed(2)}) must equal total minus down payment (${financed.toFixed(2)}).`
            };
        }

        proposal.downPayment = normalizedDownPayment;
        proposal.installmentCount = installmentCount;
        proposal.installmentAmount = normalizedInstallmentAmount;
        proposal.frequency = frequency;
        proposal.preferredDates = preferredDates.slice(0, 60);
    }

    return { proposal };
};

const preferenceAllows = (preference, type) => {
    if (preference === "both") return true;
    if (preference === "full_only") return type === "full_payment";
    return type === "installments";
};

// Build PaymentPlan installments from an agreed proposal.
const buildSchedule = (proposal) => {
    const installments = [];
    if (proposal.type === "full_payment") {
        const due = proposal.preferredDates?.[0] || new Date();
        installments.push({
            label: "Full Payment",
            amount: proposal.totalAmount,
            dueDate: due,
            status: "pending"
        });
        return installments;
    }

    const start = proposal.preferredDates?.[0] || new Date();
    if (proposal.downPayment > 0) {
        installments.push({
            label: "Down Payment",
            amount: proposal.downPayment,
            dueDate: start,
            status: "pending"
        });
    }
    let allocated = proposal.downPayment;
    for (let i = 0; i < proposal.installmentCount; i += 1) {
        const preferred = proposal.preferredDates?.[i + (proposal.downPayment > 0 ? 1 : 0)];
        let dueDate;
        if (preferred) {
            dueDate = preferred;
        } else if (proposal.frequency === "weekly") {
            dueDate = addDays(start, (i + 1) * 7);
        } else if (proposal.frequency === "biweekly") {
            dueDate = addDays(start, (i + 1) * 14);
        } else {
            dueDate = addMonths(start, i + 1);
        }
        const amount = i === proposal.installmentCount - 1
            ? Math.round((proposal.totalAmount - allocated) * 100) / 100
            : proposal.installmentAmount;
        allocated += amount;
        installments.push({
            label: `Installment ${i + 1} of ${proposal.installmentCount}`,
            amount,
            dueDate,
            status: "pending"
        });
    }
    return installments;
};

const generatePaymentPlan = async (agreement) => {
    const proposal = agreement.agreedProposal || agreement.currentProposal;
    const installments = buildSchedule(proposal);
    const plan = await PaymentPlan.create({
        deal: agreement.deal,
        agreement: agreement._id,
        property: agreement.property,
        buyer: agreement.buyer,
        seller: agreement.seller,
        agent: agreement.agent || null,
        totalAmount: proposal.totalAmount,
        currency: "PKR",
        status: "active",
        installments,
        sellerPayout: { status: "pending", amount: 0 },
        createdBy: agreement.proposedBy
    });
    agreement.paymentPlan = plan._id;
    return plan;
};

const expireIfNeeded = async (agreement) => {
    if (
        OPEN_STATUSES.includes(agreement.status) &&
        agreement.expiresAt &&
        new Date(agreement.expiresAt) < new Date()
    ) {
        agreement.status = "expired";
        agreement.history.push({
            action: "expired",
            actor: agreement.seller,
            actorRole: "system",
            reason: "Agreement expired after 7 days without mutual approval.",
            createdAt: new Date()
        });
        await agreement.save();
        const agentUid = await agentUserId(agreement.agent);
        await notifyMany([...agreementStakeholders(agreement), agentUid], {
            title: "Payment Agreement Expired",
            message: `The payment agreement for "${agreement.property?.title || "the property"}" expired without mutual approval.`,
            type: "system",
            relatedProperty: agreement.property?._id || agreement.property
        });
    }
    return agreement;
};

const agreementStakeholders = (agreement) => [agreement.buyer, agreement.seller].filter(Boolean);

const pushHistory = (agreement, action, actor, actorRole, { proposal = null, reason = "" } = {}) => {
    agreement.history.push({
        action,
        actor,
        actorRole,
        proposal: proposal ? JSON.parse(JSON.stringify(proposal)) : null,
        reason: String(reason || "").slice(0, 1000),
        createdAt: new Date()
    });
};

const loadAgreementForUser = async (req, res) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
        res.status(400).json({ success: false, message: "Invalid agreement ID." });
        return null;
    }
    const agreement = await PaymentAgreement.findById(id);
    if (!agreement) {
        res.status(404).json({ success: false, message: "Payment agreement not found." });
        return null;
    }
    await expireIfNeeded(agreement);

    const role = req.user.role;
    let allowed = ["admin", "super_admin"].includes(role);
    if (!allowed && role === "buyer") allowed = String(agreement.buyer) === String(req.user._id);
    if (!allowed && role === "seller") allowed = String(agreement.seller) === String(req.user._id);
    if (!allowed && role === "agent") {
        const agentDocs = await Agent.find({ user: req.user._id }).select("_id").lean();
        const agentIds = agentDocs.map((a) => a._id);
        if (agreement.agent && agentIds.some((aid) => String(aid) === String(agreement.agent))) {
            allowed = true;
        } else {
            const assignment = await AgentAssignment.findOne({
                property: agreement.property,
                agent: { $in: agentIds },
                status: "active"
            }).lean();
            allowed = Boolean(assignment);
        }
    }
    if (!allowed) {
        res.status(403).json({ success: false, message: "Access denied." });
        return null;
    }
    return agreement;
};

const buildFilter = async (req) => {
    const role = req.user.role;
    const filter = {};
    if (role === "buyer") filter.buyer = req.user._id;
    else if (role === "seller") filter.seller = req.user._id;
    else if (role === "agent") {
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
        if (agentIds.length === 0 && propertyIds.length === 0) filter._id = null;
    }
    const status = String(req.query.status || "").trim();
    if (status) filter.status = status;
    return filter;
};

// Buyer proposes payment terms for an accepted deal.
const propose = async (req, res) => {
    try {
        const { deal } = req.body || {};
        if (!mongoose.Types.ObjectId.isValid(deal)) {
            return res.status(400).json({ success: false, message: "A valid deal is required." });
        }
        const dealDoc = await Deal.findById(deal).lean();
        if (!dealDoc) {
            return res.status(404).json({ success: false, message: "Deal not found." });
        }
        if (String(dealDoc.buyer) !== String(req.user._id)) {
            return res.status(403).json({ success: false, message: "This deal does not belong to you." });
        }
        if (!ALLOWED_DEAL_STATUSES.includes(dealDoc.status)) {
            return res.status(400).json({
                success: false,
                message: "Payment proposals are only allowed after the deal is accepted."
            });
        }

        const { proposal, error } = validateProposal(req.body);
        if (error) {
            return res.status(400).json({ success: false, message: error });
        }

        const prop = await Property.findById(dealDoc.property).select("title price seller").lean();
        if (!prop) {
            return res.status(404).json({ success: false, message: "Property not found." });
        }

        const open = await PaymentAgreement.findOne({
            deal: dealDoc._id,
            status: { $in: OPEN_STATUSES }
        }).lean();
        if (open) {
            return res.status(409).json({
                success: false,
                message: "An open payment agreement already exists for this deal."
            });
        }

        const existingAny = await PaymentAgreement.findOne({
            deal: dealDoc._id,
            status: { $in: ["agreed", "rejected", "expired"] }
        }).sort({ createdAt: -1 }).lean();
        if (existingAny?.status === "agreed") {
            return res.status(409).json({
                success: false,
                message: "A payment agreement was already reached for this deal."
            });
        }

        const agreement = await PaymentAgreement.create({
            deal: dealDoc._id,
            property: dealDoc.property,
            buyer: dealDoc.buyer,
            seller: dealDoc.seller,
            agent: dealDoc.agent || null,
            status: "awaiting_seller_response",
            sellerPreference: existingAny?.sellerPreference || "both",
            currentProposal: proposal,
            proposedBy: req.user._id,
            proposedByRole: "buyer",
            expiresAt: addDays(new Date(), AGREEMENT_DAYS),
            history: [
                {
                    action: "proposed",
                    actor: req.user._id,
                    actorRole: "buyer",
                    proposal: JSON.parse(JSON.stringify(proposal)),
                    reason: "",
                    createdAt: new Date()
                }
            ]
        });

        const agentUid = await agentUserId(dealDoc.agent);
        await notifyMany([dealDoc.seller, agentUid], {
            title: "New Payment Proposal",
            message: `${req.user.name || "The buyer"} proposed ${proposal.type === "full_payment" ? "a full payment" : "an installment plan"} of PKR ${proposal.totalAmount.toLocaleString()} for "${prop.title}".`,
            type: "system",
            relatedProperty: dealDoc.property
        });
        await notifyAdmins({
            title: "Payment Proposal Submitted",
            message: `A payment proposal was submitted for deal ${dealDoc._id} (${prop.title}).`,
            type: "system",
            relatedProperty: dealDoc.property
        });

        await logAdminActivity({
            actor: req.user,
            action: "payment_proposal_created",
            targetUser: dealDoc.buyer,
            details: `Agreement ${agreement._id} for deal ${dealDoc._id}, type ${proposal.type}, PKR ${proposal.totalAmount}`,
            ipAddress: req.ip,
            userAgent: req.headers["user-agent"]
        }).catch(() => null);

        const populated = await PaymentAgreement.findById(agreement._id).populate(agreementPopulate).lean();
        return res.status(201).json({
            success: true,
            message: "Payment proposal submitted. Awaiting seller response.",
            agreement: populated
        });
    } catch (error) {
        console.error("Payment proposal failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to submit payment proposal." });
    }
};

const listAgreements = async (req, res) => {
    try {
        const { page, limit } = parsePagination(req.query);
        const filter = await buildFilter(req);
        const [agreements, total] = await Promise.all([
            PaymentAgreement.find(filter)
                .populate(agreementPopulate)
                .sort({ updatedAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            PaymentAgreement.countDocuments(filter)
        ]);
        return res.json({
            success: true,
            agreements,
            pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
        });
    } catch (error) {
        console.error("Agreement listing failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to load payment agreements." });
    }
};

const getAgreement = async (req, res) => {
    try {
        const agreement = await loadAgreementForUser(req, res);
        if (!agreement) return;
        const populated = await PaymentAgreement.findById(agreement._id).populate(agreementPopulate).lean();
        return res.json({ success: true, agreement: populated });
    } catch (error) {
        console.error("Agreement lookup failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to load payment agreement." });
    }
};

// Seller responds: accept / reject / counter.
const sellerRespond = async (req, res) => {
    try {
        const agreement = await loadAgreementForUser(req, res);
        if (!agreement) return;
        if (String(agreement.seller) !== String(req.user._id)) {
            return res.status(403).json({ success: false, message: "Only the seller can respond." });
        }
        if (agreement.status !== "awaiting_seller_response") {
            return res.status(409).json({
                success: false,
                message: `This agreement is not awaiting a seller response (status: ${agreement.status}).`
            });
        }

        const action = String(req.body?.action || "").trim();
        const reason = String(req.body?.reason || "").trim();

        if (action === "reject") {
            if (!reason) {
                return res.status(400).json({ success: false, message: "A reason is required to reject." });
            }
            agreement.status = "rejected";
            pushHistory(agreement, "rejected", req.user._id, "seller", { reason });
            await agreement.save();

            const agentUid = await agentUserId(agreement.agent);
            await notifyMany([...agreementStakeholders(agreement), agentUid], {
                title: "Payment Proposal Rejected",
                message: `The seller rejected the payment proposal for "${agreement.property?.title || "the property"}": ${reason}`,
                type: "system",
                relatedProperty: agreement.property
            });
            await notifyAdmins({
                title: "Payment Proposal Rejected",
                message: `Seller rejected payment agreement ${agreement._id}. Reason: ${reason}`,
                type: "system",
                relatedProperty: agreement.property
            });

            const populated = await PaymentAgreement.findById(agreement._id).populate(agreementPopulate).lean();
            return res.json({ success: true, message: "Proposal rejected.", agreement: populated });
        }

        if (action === "accept") {
            if (!preferenceAllows(agreement.sellerPreference, agreement.currentProposal.type)) {
                return res.status(400).json({
                    success: false,
                    message: `You set your preference to ${agreement.sellerPreference.replace("_", " ")}; this proposal type is not allowed.`
                });
            }
            if (agreement.currentProposal.type === "installments") {
                // Mutual approval step: seller accepted terms, buyer must approve
                // the final installment schedule before the plan is generated.
                agreement.status = "awaiting_buyer_approval";
                pushHistory(agreement, "accepted", req.user._id, "seller", {
                    reason: reason || "Seller accepted installment terms pending buyer schedule approval."
                });
                await agreement.save();

                const agentUid = await agentUserId(agreement.agent);
                await notifyMany([...agreementStakeholders(agreement), agentUid], {
                    title: "Awaiting Buyer Approval",
                    message: `The seller accepted your installment proposal for "${agreement.property?.title || "the property"}". Please approve the final schedule to generate the payment plan.`,
                    type: "system",
                    relatedProperty: agreement.property
                });

                const populated = await PaymentAgreement.findById(agreement._id).populate(agreementPopulate).lean();
                return res.json({
                    success: true,
                    message: "Terms accepted. Awaiting buyer approval of the schedule.",
                    agreement: populated
                });
            }

            agreement.status = "agreed";
            agreement.agreedProposal = JSON.parse(JSON.stringify(agreement.currentProposal));
            agreement.agreedAt = new Date();
            pushHistory(agreement, "accepted", req.user._id, "seller", { reason });
            await agreement.save();
            await generatePaymentPlan(agreement);
            await agreement.save();

            const agentUid = await agentUserId(agreement.agent);
            await notifyMany([...agreementStakeholders(agreement), agentUid], {
                title: "Payment Plan Agreed",
                message: `Both parties agreed on ${agreement.agreedProposal.type === "full_payment" ? "a full payment" : "an installment plan"} of PKR ${agreement.agreedProposal.totalAmount.toLocaleString()} for "${agreement.property?.title || "the property"}". Payment schedule generated.`,
                type: "system",
                relatedProperty: agreement.property
            });
            await notifyAdmins({
                title: "Payment Agreement Reached",
                message: `Buyer and seller agreed on payment terms for deal ${agreement.deal}.`,
                type: "system",
                relatedProperty: agreement.property
            });
            await logAdminActivity({
                actor: req.user,
                action: "payment_agreement_reached",
                targetUser: agreement.buyer,
                details: `Agreement ${agreement._id} agreed, type ${agreement.agreedProposal.type}, PKR ${agreement.agreedProposal.totalAmount}`,
                ipAddress: req.ip,
                userAgent: req.headers["user-agent"]
            }).catch(() => null);

            const populated = await PaymentAgreement.findById(agreement._id).populate(agreementPopulate).lean();
            return res.json({ success: true, message: "Proposal accepted. Payment plan generated.", agreement: populated });
        }

        if (action === "counter") {
            const { proposal, error } = validateProposal(req.body);
            if (error) {
                return res.status(400).json({ success: false, message: error });
            }
            agreement.currentProposal = proposal;
            agreement.proposedBy = req.user._id;
            agreement.proposedByRole = "seller";
            agreement.status = "counter_offer_received";
            agreement.expiresAt = addDays(new Date(), AGREEMENT_DAYS);
            pushHistory(agreement, "countered", req.user._id, "seller", {
                proposal,
                reason
            });
            await agreement.save();

            const agentUid = await agentUserId(agreement.agent);
            await notifyMany([...agreementStakeholders(agreement), agentUid], {
                title: "Counter Offer Received",
                message: `The seller counter-proposed ${proposal.type === "full_payment" ? "a full payment" : "an installment plan"} of PKR ${proposal.totalAmount.toLocaleString()} for "${agreement.property?.title || "the property"}".`,
                type: "system",
                relatedProperty: agreement.property
            });

            const populated = await PaymentAgreement.findById(agreement._id).populate(agreementPopulate).lean();
            return res.json({ success: true, message: "Counter offer sent to buyer.", agreement: populated });
        }

        return res.status(400).json({
            success: false,
            message: "Action must be accept, reject, or counter."
        });
    } catch (error) {
        console.error("Seller response failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to process seller response." });
    }
};

// Buyer responds to a counter offer, or approves a seller-proposed schedule.
const buyerRespond = async (req, res) => {
    try {
        const agreement = await loadAgreementForUser(req, res);
        if (!agreement) return;
        if (String(agreement.buyer) !== String(req.user._id)) {
            return res.status(403).json({ success: false, message: "Only the buyer can respond." });
        }
        if (!["counter_offer_received", "awaiting_buyer_approval"].includes(agreement.status)) {
            return res.status(409).json({
                success: false,
                message: `This agreement is not awaiting a buyer response (status: ${agreement.status}).`
            });
        }

        const action = String(req.body?.action || "").trim();
        const reason = String(req.body?.reason || "").trim();

        if (action === "reject") {
            agreement.status = "rejected";
            pushHistory(agreement, "rejected", req.user._id, "buyer", { reason });
            await agreement.save();

            const agentUid = await agentUserId(agreement.agent);
            await notifyMany([...agreementStakeholders(agreement), agentUid], {
                title: "Payment Proposal Rejected",
                message: `The buyer rejected the counter offer for "${agreement.property?.title || "the property"}"${reason ? `: ${reason}` : ""}.`,
                type: "system",
                relatedProperty: agreement.property
            });

            const populated = await PaymentAgreement.findById(agreement._id).populate(agreementPopulate).lean();
            return res.json({ success: true, message: "Counter offer rejected.", agreement: populated });
        }

        if (action === "approve") {
            agreement.status = "agreed";
            agreement.agreedProposal = JSON.parse(JSON.stringify(agreement.currentProposal));
            agreement.agreedAt = new Date();
            pushHistory(agreement, "accepted", req.user._id, "buyer", { reason });
            await agreement.save();
            await generatePaymentPlan(agreement);
            await agreement.save();

            const agentUid = await agentUserId(agreement.agent);
            await notifyMany([...agreementStakeholders(agreement), agentUid], {
                title: "Payment Plan Agreed",
                message: `Both parties agreed on ${agreement.agreedProposal.type === "full_payment" ? "a full payment" : "an installment plan"} of PKR ${agreement.agreedProposal.totalAmount.toLocaleString()} for "${agreement.property?.title || "the property"}". Payment schedule generated.`,
                type: "system",
                relatedProperty: agreement.property
            });
            await notifyAdmins({
                title: "Payment Agreement Reached",
                message: `Buyer and seller agreed on payment terms for deal ${agreement.deal}.`,
                type: "system",
                relatedProperty: agreement.property
            });

            const populated = await PaymentAgreement.findById(agreement._id).populate(agreementPopulate).lean();
            return res.json({ success: true, message: "Counter offer approved. Payment plan generated.", agreement: populated });
        }

        if (action === "counter") {
            const { proposal, error } = validateProposal(req.body);
            if (error) {
                return res.status(400).json({ success: false, message: error });
            }
            agreement.currentProposal = proposal;
            agreement.proposedBy = req.user._id;
            agreement.proposedByRole = "buyer";
            agreement.status = "awaiting_seller_response";
            agreement.expiresAt = addDays(new Date(), AGREEMENT_DAYS);
            pushHistory(agreement, "countered", req.user._id, "buyer", {
                proposal,
                reason
            });
            await agreement.save();

            const agentUid = await agentUserId(agreement.agent);
            await notifyMany([agreement.seller, agentUid], {
                title: "Revised Payment Proposal",
                message: `The buyer sent revised terms: ${proposal.type === "full_payment" ? "full payment" : "installments"} of PKR ${proposal.totalAmount.toLocaleString()} for "${agreement.property?.title || "the property"}".`,
                type: "system",
                relatedProperty: agreement.property
            });

            const populated = await PaymentAgreement.findById(agreement._id).populate(agreementPopulate).lean();
            return res.json({ success: true, message: "Revised proposal sent to seller.", agreement: populated });
        }

        return res.status(400).json({
            success: false,
            message: "Action must be approve, reject, or counter."
        });
    } catch (error) {
        console.error("Buyer response failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to process buyer response." });
    }
};

// Seller sets payment preference: full_only / installments_only / both.
const updatePreference = async (req, res) => {
    try {
        const agreement = await loadAgreementForUser(req, res);
        if (!agreement) return;
        if (String(agreement.seller) !== String(req.user._id)) {
            return res.status(403).json({ success: false, message: "Only the seller can set the preference." });
        }
        if (agreement.status === "agreed" || agreement.status === "rejected" || agreement.status === "expired") {
            return res.status(409).json({ success: false, message: "Preference cannot be changed for a closed agreement." });
        }
        const preference = String(req.body?.preference || "").trim();
        if (!SELLER_PREFERENCES.includes(preference)) {
            return res.status(400).json({
                success: false,
                message: "Preference must be full_only, installments_only, or both."
            });
        }
        agreement.sellerPreference = preference;
        pushHistory(agreement, "preference_updated", req.user._id, "seller", {
            reason: `Seller accepts: ${preference.replace("_", " ")}`
        });
        await agreement.save();

        const populated = await PaymentAgreement.findById(agreement._id).populate(agreementPopulate).lean();
        return res.json({ success: true, message: "Payment preference updated.", agreement: populated });
    } catch (error) {
        console.error("Preference update failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to update preference." });
    }
};

module.exports = {
    propose,
    listAgreements,
    getAgreement,
    sellerRespond,
    buyerRespond,
    updatePreference,
    validateProposal,
    buildSchedule
};
