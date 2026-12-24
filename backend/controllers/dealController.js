const mongoose = require("mongoose");
const { cloudinary, assertConfigured } = require("../config/cloudinary");
const { Readable } = require("stream");
const Agent = require("../models/Agent");
const Deal = require("../models/Deal");
const Property = require("../models/Property");
const { createNotification } = require("../services/notificationService");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const DEAL_STATUSES = [
    "new_lead",
    "contacted",
    "visit_scheduled",
    "negotiation",
    "documentation",
    "pending_approval",
    "approved",
    "completed",
    "cancelled"
];
const FINAL_STATUSES = ["approved", "completed", "cancelled"];
const NEGOTIABLE_STATUSES = [
    "new_lead",
    "contacted",
    "visit_scheduled",
    "negotiation",
    "documentation"
];

const parsePagination = (query, defaultLimit = 10) => {
    const page = Number.parseInt(query.page, 10) || 1;
    const limit = Number.parseInt(query.limit, 10) || defaultLimit;
    if (page < 1 || limit < 1 || limit > 100) return null;
    return { page, limit };
};

const DEAL_POPULATE = [
    { path: "property", select: "title price location listingType images status" },
    { path: "agent", select: "name email phone whatsapp profileImage agentType city" },
    { path: "buyer", select: "name email phone" },
    { path: "seller", select: "name email phone" },
    { path: "inquiry", select: "name phone message status" }
];

const serializeDeal = (deal) => {
    const plain = deal.toObject ? deal.toObject() : deal;
    return {
        ...plain,
        offers: (plain.offers || []).map((offer) => ({
            ...offer,
            proposedByName: offer.proposedByName || null
        }))
    };
};

const notifyUsers = async (userIds, payload) => {
    const unique = [...new Set(userIds.filter(Boolean).map(String))];
    await Promise.all(
        unique.map((userId) =>
            createNotification({ userId, ...payload }).catch(() => {})
        )
    );
};

const resolveAgentUserId = async (deal) => {
    if (!deal?.agent) return null;
    const agentDoc = await Agent.findById(deal.agent).select("user").lean();
    return agentDoc?.user || null;
};

const counterpartyIds = async (deal, role) => {
    const ids = [];
    const agentUserId = await resolveAgentUserId(deal);
    if (role === "buyer") {
        ids.push(deal.seller, agentUserId);
    } else if (role === "seller") {
        ids.push(deal.buyer, agentUserId);
    } else if (role === "agent") {
        ids.push(deal.buyer, deal.seller);
    }
    return ids.filter(Boolean);
};

const loadDealForUser = async (req, res) => {
    if (!isValidId(req.params.id)) {
        res.status(400).json({ success: false, message: "Invalid deal ID." });
        return null;
    }
    const deal = await Deal.findById(req.params.id);
    if (!deal) {
        res.status(404).json({ success: false, message: "Deal not found." });
        return null;
    }

    const role = req.user.role;
    if (["admin", "super_admin"].includes(role)) return deal;

    if (role === "buyer" && String(deal.buyer) !== String(req.user._id)) {
        res.status(403).json({ success: false, message: "Access denied." });
        return null;
    }
    if (role === "seller" && String(deal.seller) !== String(req.user._id)) {
        res.status(403).json({ success: false, message: "Access denied." });
        return null;
    }
    if (role === "agent") {
        const agent = await Agent.findOne({ user: req.user._id }).select("_id").lean();
        const assignedProperty = agent
            ? await Property.findOne({
                  _id: deal.property,
                  assignedAgent: agent._id
              }).select("_id").lean()
            : null;
        if (!assignedProperty) {
            res.status(403).json({ success: false, message: "Access denied." });
            return null;
        }
    }
    return deal;
};

const pushHistory = (deal, status, note, userId) => {
    deal.history.push({
        status: status || deal.status,
        note: String(note || "").slice(0, 500),
        changedBy: userId
    });
};

exports.getMyDeals = async (req, res) => {
    try {
        const role = req.user.role;
        const filter = {};
        if (role === "buyer") filter.buyer = req.user._id;
        else if (role === "seller") filter.seller = req.user._id;
        else {
            return res.status(403).json({
                success: false,
                message: "Only buyers and sellers can list their deals."
            });
        }

        const pagination = parsePagination(req.query);
        if (!pagination) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination parameters."
            });
        }
        const status = String(req.query.status || "").trim();
        if (status && status !== "all") {
            if (!DEAL_STATUSES.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid deal status filter."
                });
            }
            filter.status = status;
        }

        const { page, limit } = pagination;
        const [deals, total] = await Promise.all([
            Deal.find(filter)
                .populate(DEAL_POPULATE)
                .sort({ updatedAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Deal.countDocuments(filter)
        ]);

        return res.json({
            success: true,
            deals,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        console.error("My deals lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load deals."
        });
    }
};

exports.getDeal = async (req, res) => {
    try {
        const deal = await loadDealForUser(req, res);
        if (!deal) return;

        const populated = await Deal.findById(deal._id)
            .populate(DEAL_POPULATE)
            .populate("offers.proposedBy", "name role")
            .populate("documents.uploadedBy", "name role")
            .lean();

        return res.json({ success: true, deal: populated });
    } catch (error) {
        console.error("Deal lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load the deal."
        });
    }
};

exports.submitOffer = async (req, res) => {
    try {
        const deal = await loadDealForUser(req, res);
        if (!deal) return;

        if (FINAL_STATUSES.includes(deal.status)) {
            return res.status(409).json({
                success: false,
                message: "This deal is already finalized."
            });
        }

        const amount = Number(req.body?.amount);
        const note = String(req.body?.note || "").trim().slice(0, 500);
        if (!Number.isFinite(amount) || amount <= 0) {
            return res.status(400).json({
                success: false,
                message: "A valid offer amount is required."
            });
        }

        const role = req.user.role;
        deal.offers.push({
            amount,
            note,
            proposedBy: req.user._id,
            proposedByRole: role === "agent" ? "agent" : role,
            status: "pending"
        });
        if (deal.status === "new_lead" || deal.status === "contacted") {
            pushHistory(deal, "negotiation", "Offer submitted — negotiation started", req.user._id);
            deal.status = "negotiation";
        } else {
            pushHistory(deal, null, `New offer of ${amount} submitted`, req.user._id);
        }
        await deal.save();

        const property = await Property.findById(deal.property).select("title").lean();
        await notifyUsers(await counterpartyIds(deal, role), {
            title: "New Deal Offer",
            message: `A new offer of PKR ${amount.toLocaleString()} was made on "${property?.title || "a property"}".`,
            type: "system",
            relatedProperty: deal.property
        });

        return res.status(201).json({
            success: true,
            message: "Offer submitted.",
            deal
        });
    } catch (error) {
        console.error("Offer submission failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to submit the offer."
        });
    }
};

exports.respondToOffer = async (req, res) => {
    try {
        const deal = await loadDealForUser(req, res);
        if (!deal) return;

        if (FINAL_STATUSES.includes(deal.status)) {
            return res.status(409).json({
                success: false,
                message: "This deal is already finalized."
            });
        }

        const offerId = String(req.params.offerId || "");
        if (!isValidId(offerId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid offer ID."
            });
        }
        const offer = deal.offers.id(offerId);
        if (!offer) {
            return res.status(404).json({
                success: false,
                message: "Offer not found."
            });
        }
        if (offer.status !== "pending") {
            return res.status(409).json({
                success: false,
                message: "This offer has already been answered."
            });
        }
        if (String(offer.proposedBy) === String(req.user._id)) {
            return res.status(400).json({
                success: false,
                message: "You cannot respond to your own offer."
            });
        }

        const action = String(req.body?.action || "").trim();
        const note = String(req.body?.note || "").trim().slice(0, 500);
        const role = req.user.role;

        if (action === "accept") {
            offer.status = "accepted";
            deal.dealValue = offer.amount;
            deal.offers.forEach((item) => {
                if (item._id.toString() !== offer._id.toString() && item.status === "pending") {
                    item.status = "rejected";
                }
            });
            pushHistory(deal, "negotiation", `Offer of ${offer.amount} accepted`, req.user._id);
            await deal.save();

            const property = await Property.findById(deal.property).select("title").lean();
            await notifyUsers(await counterpartyIds(deal, role), {
                title: "Offer Accepted",
                message: `An offer of PKR ${offer.amount.toLocaleString()} on "${property?.title || "a property"}" was accepted. Deal value updated.`,
                type: "system",
                relatedProperty: deal.property
            });

            return res.json({
                success: true,
                message: "Offer accepted.",
                deal
            });
        }

        if (action === "reject") {
            offer.status = "rejected";
            pushHistory(deal, null, `Offer of ${offer.amount} rejected${note ? `: ${note}` : ""}`, req.user._id);
            await deal.save();

            const property = await Property.findById(deal.property).select("title").lean();
            await notifyUsers(await counterpartyIds(deal, role), {
                title: "Offer Rejected",
                message: `An offer of PKR ${offer.amount.toLocaleString()} on "${property?.title || "a property"}" was rejected.`,
                type: "system",
                relatedProperty: deal.property
            });

            return res.json({
                success: true,
                message: "Offer rejected.",
                deal
            });
        }

        if (action === "counter") {
            const counterAmount = Number(req.body?.counterAmount);
            if (!Number.isFinite(counterAmount) || counterAmount <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "A valid counter offer amount is required."
                });
            }
            offer.status = "countered";
            deal.offers.push({
                amount: counterAmount,
                note: note || `Counter to offer of ${offer.amount}`,
                proposedBy: req.user._id,
                proposedByRole: role === "agent" ? "agent" : role,
                status: "pending"
            });
            pushHistory(deal, "negotiation", `Counter offer of ${counterAmount} made`, req.user._id);
            await deal.save();

            const property = await Property.findById(deal.property).select("title").lean();
            await notifyUsers(await counterpartyIds(deal, role), {
                title: "Counter Offer",
                message: `A counter offer of PKR ${counterAmount.toLocaleString()} was made on "${property?.title || "a property"}".`,
                type: "system",
                relatedProperty: deal.property
            });

            return res.status(201).json({
                success: true,
                message: "Counter offer submitted.",
                deal
            });
        }

        return res.status(400).json({
            success: false,
            message: "Action must be accept, reject, or counter."
        });
    } catch (error) {
        console.error("Offer response failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to respond to the offer."
        });
    }
};

exports.confirmTerms = async (req, res) => {
    try {
        const deal = await loadDealForUser(req, res);
        if (!deal) return;

        const role = req.user.role;
        if (role !== "buyer" && role !== "seller") {
            return res.status(403).json({
                success: false,
                message: "Only the buyer and seller can confirm deal terms."
            });
        }
        if (FINAL_STATUSES.includes(deal.status)) {
            return res.status(409).json({
                success: false,
                message: "This deal is already finalized."
            });
        }
        if (!deal.dealValue && deal.offers.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Agree on a deal value or accept an offer before confirming."
            });
        }

        const flag = role === "buyer" ? "buyerConfirmed" : "sellerConfirmed";
        if (deal[flag]) {
            return res.status(400).json({
                success: false,
                message: "You have already confirmed this deal."
            });
        }

        deal[flag] = true;
        pushHistory(deal, null, `${role === "buyer" ? "Buyer" : "Seller"} confirmed deal terms`, req.user._id);
        await deal.save();

        const property = await Property.findById(deal.property).select("title").lean();
        const bothConfirmed = deal.buyerConfirmed && deal.sellerConfirmed;

        if (bothConfirmed) {
            const agentDoc = await Agent.findById(deal.agent).select("user name").lean();
            await notifyUsers([agentDoc?.user, deal.buyer, deal.seller], {
                title: "Deal Terms Confirmed",
                message: `Both parties confirmed the terms for "${property?.title || "a property"}". The deal is ready to be submitted for admin approval.`,
                type: "system",
                relatedProperty: deal.property
            });
        } else {
            await notifyUsers(await counterpartyIds(deal, role), {
                title: "Deal Terms Confirmed",
                message: `${role === "buyer" ? "The buyer" : "The seller"} confirmed the terms for "${property?.title || "a property"}". Waiting for the other party.`,
                type: "system",
                relatedProperty: deal.property
            });
        }

        return res.json({
            success: true,
            message: bothConfirmed
                ? "Both parties confirmed. The agent can now submit for admin approval."
                : "Terms confirmed. Waiting for the other party.",
            deal,
            bothConfirmed
        });
    } catch (error) {
        console.error("Deal confirmation failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to confirm the deal."
        });
    }
};

const uploadDealDocumentToCloudinary = (fileBuffer, fileName) =>
    new Promise((resolve, reject) => {
        try {
            assertConfigured();
        } catch (error) {
            reject(error);
            return;
        }
        const stream = cloudinary.uploader.upload_stream(
            {
                folder: "estateo/deals",
                public_id: `deal-doc-${Date.now()}-${Math.round(Math.random() * 1e6)}`,
                resource_type: "auto"
            },
            (error, result) => {
                if (error) reject(error);
                else resolve(result);
            }
        );
        stream.end(fileBuffer);
    });

exports.uploadDealDocument = async (req, res) => {
    try {
        const deal = await loadDealForUser(req, res);
        if (!deal) return;

        if (!["buyer", "seller", "agent"].includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Only deal participants can upload documents."
            });
        }
        if (FINAL_STATUSES.includes(deal.status)) {
            return res.status(409).json({
                success: false,
                message: "This deal is already finalized."
            });
        }
        if (!req.file?.buffer) {
            return res.status(400).json({
                success: false,
                message: "A document file is required."
            });
        }

        const result = await uploadDealDocumentToCloudinary(
            req.file.buffer,
            req.file.originalname
        );

        deal.documents.push({
            name: String(req.file.originalname || "document").slice(0, 200),
            url: result.secure_url,
            publicId: result.public_id || "",
            uploadedBy: req.user._id,
            uploadedByRole: req.user.role
        });
        pushHistory(deal, null, `Document uploaded: ${req.file.originalname}`, req.user._id);
        await deal.save();

        const property = await Property.findById(deal.property).select("title").lean();
        await notifyUsers(await counterpartyIds(deal, req.user.role), {
            title: "Deal Document Uploaded",
            message: `A supporting document was uploaded for "${property?.title || "a property"}".`,
            type: "system",
            relatedProperty: deal.property
        });

        return res.status(201).json({
            success: true,
            message: "Document uploaded.",
            document: deal.documents[deal.documents.length - 1]
        });
    } catch (error) {
        console.error("Deal document upload failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to upload the document."
        });
    }
};

exports.deleteDealDocument = async (req, res) => {
    try {
        const deal = await loadDealForUser(req, res);
        if (!deal) return;

        const documentId = String(req.params.documentId || "");
        if (!isValidId(documentId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document ID."
            });
        }
        const index = deal.documents.findIndex(
            (doc) => String(doc._id) === documentId
        );
        if (index === -1) {
            return res.status(404).json({
                success: false,
                message: "Document not found."
            });
        }

        const [removed] = deal.documents.splice(index, 1);
        pushHistory(deal, null, `Document removed: ${removed.name}`, req.user._id);
        await deal.save();

        if (removed.publicId) {
            cloudinary.uploader
                .destroy(removed.publicId, { resource_type: "auto" })
                .catch(() => {});
        }

        return res.json({
            success: true,
            message: "Document removed."
        });
    } catch (error) {
        console.error("Deal document delete failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to remove the document."
        });
    }
};
