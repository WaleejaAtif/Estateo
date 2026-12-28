const mongoose = require("mongoose");
const Agent = require("../models/Agent");
const AgentReview = require("../models/AgentReview");
const Deal = require("../models/Deal");
const Inquiry = require("../models/Inquiry");
const Property = require("../models/Property");
const User = require("../models/User");
const Payment = require("../models/Payment");
const PaymentPlan = require("../models/PaymentPlan");
const PaymentAgreement = require("../models/PaymentAgreement");
const XLSX = require("xlsx");
const PropertyVisit = require("../models/PropertyVisit");
const { createNotification } = require("../services/notificationService");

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

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);
const EXPORT_BATCH_SIZE = 250;
const MAX_EXCEL_DATA_ROWS = 1048575;
const EXCEL_MIME_TYPE =
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const subtractCalendarMonths = (date, months) => {
    const result = new Date(date);
    const day = result.getDate();
    result.setDate(1);
    result.setMonth(result.getMonth() - months);
    const lastDay = new Date(
        result.getFullYear(),
        result.getMonth() + 1,
        0
    ).getDate();
    result.setDate(Math.min(day, lastDay));
    return result;
};

const completionDateExpression = {
    $ifNull: [
        "$reviewedAt",
        {
            $ifNull: [
                {
                    $arrayElemAt: [
                        {
                            $map: {
                                input: {
                                    $filter: {
                                        input: "$history",
                                        as: "entry",
                                        cond: { $eq: ["$$entry.status", "completed"] }
                                    }
                                },
                                as: "entry",
                                in: "$$entry.changedAt"
                            }
                        },
                        -1
                    ]
                },
                "$updatedAt"
            ]
        }
    ]
};

const latestHistoryEntry = (deal, statuses) =>
    [...(deal.history || [])]
        .reverse()
        .find((entry) => statuses.includes(entry.status));

const addExcelDateFormat = (sheet, columnIndexes, startRow, rowCount) => {
    for (let row = startRow; row < startRow + rowCount; row += 1) {
        for (const column of columnIndexes) {
            const cell = sheet[XLSX.utils.encode_cell({ r: row, c: column })];
            if (cell) cell.z = "yyyy-mm-dd hh:mm";
        }
    }
};

const appendExcelRows = (sheet, rows) => {
    if (rows.length === 0) return;
    const firstDataRow = sheet["!ref"]
        ? XLSX.utils.decode_range(sheet["!ref"]).e.r + 1
        : 1;
    XLSX.utils.sheet_add_aoa(sheet, rows, { origin: -1 });
    return firstDataRow;
};

const paymentMethodsForDeal = (deal, payments, agreement, plans) => {
    const methods = new Set(
        payments.map((payment) => payment.method).filter(Boolean)
    );
    if (
        agreement?.agreedProposal?.type === "installments" ||
        plans.some((plan) => (plan.installments || []).length > 1)
    ) {
        methods.add("Installments");
    }
    if (deal.property?.listingType === "rent") methods.add("Rent");
    if (methods.size === 0 && agreement?.agreedProposal?.type === "full_payment") {
        methods.add("Not recorded (full-payment agreement)");
    }
    return [...methods].join(", ") || "Not recorded";
};

const enrichDealsWithPaymentData = async (deals) => {
    if (!deals.length) return deals;
    const dealIds = deals.map((deal) => deal._id);
    const [payments, plans, agreements] = await Promise.all([
        Payment.find({ deal: { $in: dealIds } })
            .select("deal method amount currency status transactionReference createdAt")
            .lean(),
        PaymentPlan.find({ deal: { $in: dealIds } })
            .select("deal agreement totalAmount currency status installments")
            .populate("agreement", "agreedProposal agreedAt")
            .lean(),
        PaymentAgreement.find({ deal: { $in: dealIds }, status: "agreed" })
            .select("deal agreedProposal agreedAt")
            .lean()
    ]);
    const groupByDeal = (records) => {
        const grouped = new Map();
        records.forEach((record) => {
            const key = String(record.deal);
            if (!grouped.has(key)) grouped.set(key, []);
            grouped.get(key).push(record);
        });
        return grouped;
    };
    const paymentsByDeal = groupByDeal(payments);
    const plansByDeal = groupByDeal(plans);
    const agreementsByDeal = groupByDeal(agreements);
    return deals.map((deal) => {
        const dealPayments = paymentsByDeal.get(String(deal._id)) || [];
        const dealPlans = plansByDeal.get(String(deal._id)) || [];
        const agreement = (agreementsByDeal.get(String(deal._id)) || [])[0] || null;
        return {
            ...deal,
            paymentMethods: paymentMethodsForDeal(deal, dealPayments, agreement, dealPlans),
            paymentRecords: dealPayments,
            paymentPlans: dealPlans,
            agreedPaymentProposal: agreement?.agreedProposal || null
        };
    });
};

const setDocumentHyperlink = (sheet, cellAddress, rawUrl, label) => {
    try {
        const url = new URL(rawUrl);
        if (
            url.protocol === "https:" &&
            !url.username &&
            !url.password &&
            (url.hostname === "cloudinary.com" || url.hostname.endsWith(".cloudinary.com"))
        ) {
            sheet[cellAddress].l = { Target: url.toString(), Tooltip: label };
        }
    } catch {
        // Keep invalid or non-HTTPS references as plain text in the workbook.
    }
};

const appendExportBatch = async (workbook, deals) => {
    const dealIds = deals.map((deal) => deal._id);
    const [payments, plans, agreements] = await Promise.all([
        Payment.find({ deal: { $in: dealIds } })
            .select("deal method amount currency status transactionReference createdAt")
            .lean(),
        PaymentPlan.find({ deal: { $in: dealIds } })
            .select("deal agreement totalAmount currency status installments")
            .lean(),
        PaymentAgreement.find({ deal: { $in: dealIds }, status: "agreed" })
            .select("deal agreedProposal")
            .lean()
    ]);

    const groupByDeal = (records) => {
        const grouped = new Map();
        records.forEach((record) => {
            const key = String(record.deal);
            if (!grouped.has(key)) grouped.set(key, []);
            grouped.get(key).push(record);
        });
        return grouped;
    };
    const paymentsByDeal = groupByDeal(payments);
    const plansByDeal = groupByDeal(plans);
    const agreementsByDeal = groupByDeal(agreements);
    const dealRows = [];
    const documentRows = [];
    const documentLinks = [];

    for (const deal of deals) {
        const property = deal.property || {};
        const buyer = deal.buyer || {};
        const seller = deal.seller || {};
        const agent = deal.agent || {};
        const dealPayments = paymentsByDeal.get(String(deal._id)) || [];
        const dealPlans = plansByDeal.get(String(deal._id)) || [];
        const agreement = (agreementsByDeal.get(String(deal._id)) || [])[0];
        const cancelledEntry = latestHistoryEntry(deal, ["cancelled", "rejected"]);
        const completedEntry = latestHistoryEntry(deal, ["completed"]);
        const completionDate =
            deal.reviewedAt ||
            completedEntry?.changedAt ||
            (deal.status === "completed" ? deal.updatedAt || null : null);

        dealRows.push([
            String(deal._id),
            property._id ? String(property._id) : String(deal.property || ""),
            property.title || "",
            property.propertyType || "",
            property.listingType || "",
            [
                property.location?.address,
                property.location?.area,
                property.location?.sectorBlock,
                property.location?.city
            ]
                .filter(Boolean)
                .join(", "),
            property.area?.value ?? "",
            property.area?.unit || "",
            deal.createdAt || null,
            completionDate,
            property.price ?? "",
            deal.dealValue ?? "",
            agent.name || "",
            agent.email || "",
            agent.phone || "",
            buyer.name || "",
            buyer.email || "",
            buyer.phone || "",
            seller.name || "",
            seller.email || "",
            seller.phone || "",
            paymentMethodsForDeal(deal, dealPayments, agreement, dealPlans),
            deal.status || "",
            cancelledEntry?.changedAt || (deal.status === "cancelled" ? deal.reviewedAt || null : null),
            cancelledEntry?.note || deal.reviewNote || "",
            dealPayments
                .map((payment) => `${payment.method || "unknown"}: ${payment.amount ?? ""} ${payment.currency || ""} [${payment.status || ""}] ref ${payment.transactionReference || ""}`)
                .join(" | "),
            [
                agreement?.agreedProposal
                    ? `${agreement.agreedProposal.type || ""}, total ${agreement.agreedProposal.totalAmount ?? ""}, down ${agreement.agreedProposal.downPayment ?? 0}, ${agreement.agreedProposal.installmentCount || 0} x ${agreement.agreedProposal.installmentAmount || 0} ${agreement.agreedProposal.frequency || ""}`
                    : "",
                ...dealPlans.map((plan) =>
                    `${plan.status || ""}: ${plan.totalAmount ?? ""} ${plan.currency || ""}; ${(plan.installments || []).map((installment) => `${installment.label || ""} ${installment.amount ?? ""} due ${installment.dueDate ? new Date(installment.dueDate).toISOString().slice(0, 10) : ""} [${installment.status || ""}] ref ${installment.transactionReference || ""}`).join(", ")}`
                )
            ].filter(Boolean).join(" | "),
            (deal.documents || []).map((document) => document.name).filter(Boolean).join(" | "),
            deal.notes || "",
            deal.negotiationDetails || "",
            deal.reviewNote || "",
            (deal.offers || []).map((offer) =>
                `${offer.amount ?? ""} ${offer.proposedByRole || ""} [${offer.status || ""}] ${offer.createdAt ? new Date(offer.createdAt).toISOString() : ""} ${offer.note || ""}`
            ).join(" | "),
            (deal.history || []).map((entry) =>
                `${entry.status || ""} ${entry.changedAt ? new Date(entry.changedAt).toISOString() : ""} ${entry.note || ""}`
            ).join(" | ")
        ]);

        for (const document of deal.documents || []) {
            documentRows.push([
                String(deal._id),
                property._id ? String(property._id) : String(deal.property || ""),
                document.name || "",
                document.url || document.publicId || "",
                document.uploadedAt || null
            ]);
            if (document.url) {
                documentLinks.push({
                    row: documentRows.length,
                    url: document.url,
                    label: document.name || "Deal document"
                });
            }
        }
    }

    const dealsSheet = workbook.Sheets.Deals;
    const documentsSheet = workbook.Sheets.Documents;
    if (
        XLSX.utils.decode_range(dealsSheet["!ref"]).e.r + dealRows.length > MAX_EXCEL_DATA_ROWS ||
        XLSX.utils.decode_range(documentsSheet["!ref"]).e.r + documentRows.length > MAX_EXCEL_DATA_ROWS
    ) {
        const error = new Error("The historical deal export exceeds Excel's worksheet row limit.");
        error.statusCode = 413;
        throw error;
    }

    const dealDataStart = appendExcelRows(dealsSheet, dealRows);
    const documentDataStart = appendExcelRows(documentsSheet, documentRows);
    addExcelDateFormat(dealsSheet, [8, 9], dealDataStart, dealRows.length);
    addExcelDateFormat(documentsSheet, [4], documentDataStart, documentRows.length);
    documentLinks.forEach(({ row, url, label }) => {
        setDocumentHyperlink(
            documentsSheet,
            XLSX.utils.encode_cell({ r: documentDataStart + row - 1, c: 3 }),
            url,
            label
        );
    });
    return {
        dealRows: dealRows.length,
        documentRows: documentRows.length,
        dealDataStart,
        documentDataStart
    };
};

exports.getAdminDealApprovals = async (req, res) => {
    try {
        const page = Number.parseInt(req.query.page, 10) || 1;
        const limit = Number.parseInt(req.query.limit, 10) || 10;
        if (page < 1 || limit < 1 || limit > 100) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination parameters."
            });
        }

        const filter = {};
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
        const agentId = String(req.query.agentId || "").trim();
        if (agentId) {
            if (!isValidId(agentId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid agent ID."
                });
            }
            filter.agent = agentId;
        }
        const search = String(req.query.search || "").trim();
        if (search) {
            const matchingProperties = await Property.find({
                title: new RegExp(escapeRegex(search), "i")
            })
                .select("_id")
                .lean();
            filter.property = {
                $in: matchingProperties.map((property) => property._id)
            };
        }

        const [deals, total] = await Promise.all([
            Deal.find(filter)
                .populate("property", "title price location listingType status")
                .populate("agent", "name email phone agentType city")
                .populate("buyer", "name email phone")
                .populate("seller", "name email phone")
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
        console.error("Admin deals lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load deals."
        });
    }
};

exports.getAdminDeals = async (req, res) => {
    try {
        const page = Number.parseInt(req.query.page, 10) || 1;
        const limit = Number.parseInt(req.query.limit, 10) || 10;
        if (page < 1 || limit < 1 || limit > 100) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination parameters."
            });
        }

        const now = new Date();
        const from = subtractCalendarMonths(now, 2);
        const filter = {
            status: "completed",
            $expr: {
                $and: [
                    { $gte: [completionDateExpression, from] },
                    { $lte: [completionDateExpression, now] }
                ]
            }
        };
        const propertyFilter = {};
        const propertyType = String(req.query.propertyType || "").trim();
        const propertyTypes = ["house", "apartment", "villa", "commercial", "plot", "farmhouse"];
        if (propertyType && !propertyTypes.includes(propertyType)) {
            return res.status(400).json({ success: false, message: "Invalid property type filter." });
        }
        if (propertyType) propertyFilter.propertyType = propertyType;
        const listingType = String(req.query.listingType || "").trim();
        if (listingType && !["sale", "rent"].includes(listingType)) {
            return res.status(400).json({ success: false, message: "Invalid listing type filter." });
        }
        if (listingType) propertyFilter.listingType = listingType;
        if (Object.keys(propertyFilter).length) {
            filter.property = { $in: await Property.find(propertyFilter).distinct("_id") };
        }

        const search = String(req.query.search || "").trim();
        if (search) {
            const searchRegex = new RegExp(escapeRegex(search), "i");
            const [properties, users, agents] = await Promise.all([
                Property.find({
                    $or: [
                        { title: searchRegex },
                        { "location.city": searchRegex },
                        { "location.area": searchRegex },
                        { "location.address": searchRegex }
                    ]
                }).distinct("_id"),
                User.find({
                    $or: [{ name: searchRegex }, { email: searchRegex }, { phone: searchRegex }]
                }).distinct("_id"),
                Agent.find({
                    $or: [{ name: searchRegex }, { email: searchRegex }, { phone: searchRegex }]
                }).distinct("_id")
            ]);
            const conditions = [{ property: { $in: properties } }];
            if (isValidId(search)) conditions.push({ _id: search });
            if (users.length) conditions.push({ buyer: { $in: users } }, { seller: { $in: users } });
            if (agents.length) conditions.push({ agent: { $in: agents } });
            filter.$or = conditions;
        }

        const sortFields = {
            completedAt: "reviewedAt",
            createdAt: "createdAt",
            dealValue: "dealValue",
            status: "status"
        };
        const sortField = sortFields[String(req.query.sort || "completedAt")] || "reviewedAt";
        const sortDirection = String(req.query.order || "desc").toLowerCase() === "asc" ? 1 : -1;
        const sort = { [sortField]: sortDirection, _id: sortDirection };

        const [queriedDeals, total] = await Promise.all([
            Deal.find(filter)
                .populate("property", "title price location listingType propertyType area status")
                .populate("agent", "name email phone agentType city")
                .populate("buyer", "name email phone")
                .populate("seller", "name email phone")
                .sort(sort)
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Deal.countDocuments(filter)
        ]);
        const deals = await enrichDealsWithPaymentData(queriedDeals);

        return res.json({
            success: true,
            deals,
            range: { from, to: now },
            pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
        });
    } catch (error) {
        console.error("Completed historical deals lookup failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to load completed deals." });
    }
};

exports.exportHistoricalDeals = async (req, res) => {
    try {
        const headers = [
            "Deal ID", "Property ID", "Property Title", "Property Type", "Listing Type",
            "Location", "Property Size", "Size Unit", "Deal Creation Date", "Completion Date",
            "Original Price", "Final Closing Deal Price", "Agent Name", "Agent Email",
            "Agent Phone", "Buyer Name", "Buyer Email", "Buyer Phone", "Seller Name",
            "Seller Email", "Seller Phone", "Payment Method", "Deal Status", "Cancellation Date",
            "Cancellation / Review Reason", "Payment Records", "Agreed Payment Plans", "Deal Documents",
            "Deal Notes", "Negotiation Details", "Review Note", "Offer History", "Status History"
        ];
        const documentHeaders = [
            "Deal ID", "Property ID", "Document Name/Type", "Document URL / Secure Reference",
            "Upload Date"
        ];
        const workbook = XLSX.utils.book_new();
        workbook.Sheets = {
            Deals: XLSX.utils.aoa_to_sheet([headers]),
            Documents: XLSX.utils.aoa_to_sheet([documentHeaders])
        };
        workbook.SheetNames = ["Deals", "Documents"];
        workbook.Sheets.Deals["!cols"] = headers.map((header) => ({
            wch: Math.min(42, Math.max(16, header.length + 2))
        }));
        workbook.Sheets.Documents["!cols"] = documentHeaders.map((header) => ({
            wch: Math.min(54, Math.max(18, header.length + 2))
        }));
        workbook.Sheets.Deals["!autofilter"] = {
            ref: XLSX.utils.encode_range({
                s: { r: 0, c: 0 },
                e: { r: 0, c: headers.length - 1 }
            })
        };
        workbook.Sheets.Documents["!autofilter"] = { ref: "A1:E1" };
        let dealCount = 0;
        let documentCount = 0;
        const cursor = Deal.find({})
            .populate("property", "title price location listingType propertyType area")
            .populate("agent", "name email phone agentType city")
            .populate("buyer", "name email phone")
            .populate("seller", "name email phone")
            .lean()
            .cursor({ batchSize: EXPORT_BATCH_SIZE });
        let batch = [];
        for await (const deal of cursor) {
            batch.push(deal);
            if (batch.length === EXPORT_BATCH_SIZE) {
                const counts = await appendExportBatch(workbook, batch);
                dealCount += counts.dealRows;
                documentCount += counts.documentRows;
                batch = [];
            }
        }
        if (batch.length) {
            const counts = await appendExportBatch(workbook, batch);
            dealCount += counts.dealRows;
            documentCount += counts.documentRows;
        }

        for (const sheet of Object.values(workbook.Sheets)) {
            const range = XLSX.utils.decode_range(sheet["!ref"]);
            sheet["!autofilter"].ref = XLSX.utils.encode_range({
                s: { r: 0, c: 0 },
                e: { r: range.e.r, c: range.e.c }
            });
        }
        const output = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
        res.setHeader("Content-Type", EXCEL_MIME_TYPE);
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="estateo-historical-deals-${new Date().toISOString().slice(0, 10)}.xlsx"`
        );
        res.setHeader("X-Export-Deal-Count", String(dealCount));
        res.setHeader("X-Export-Document-Count", String(documentCount));
        return res.send(output);
    } catch (error) {
        if (error.statusCode === 413) {
            return res.status(413).json({ success: false, message: error.message });
        }
        console.error("Historical deals Excel export failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to export historical deals." });
    }
};

exports.getAdminDealById = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid deal ID."
            });
        }
        const deal = await Deal.findById(req.params.id)
            .populate("property")
            .populate("agent", "name email phone agentType city profileImage")
            .populate("buyer", "name email phone")
            .populate("seller", "name email phone")
            .populate("inquiry")
            .populate("offers.proposedBy", "name role")
            .populate("documents.uploadedBy", "name role")
            .lean();
        if (!deal) {
            return res.status(404).json({
                success: false,
                message: "Deal not found."
            });
        }
        const [enrichedDeal] = await enrichDealsWithPaymentData([deal]);
        return res.json({ success: true, deal: enrichedDeal });
    } catch (error) {
        console.error("Admin deal lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load deal details."
        });
    }
};

exports.decideDeal = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid deal ID."
            });
        }

        const decision = String(req.body?.decision || "").trim();
        if (!["approved", "rejected"].includes(decision)) {
            return res.status(400).json({
                success: false,
                message: "Decision must be approved or rejected."
            });
        }
        const note = String(req.body?.note || "").trim().slice(0, 500);

        const deal = await Deal.findById(req.params.id);
        if (!deal) {
            return res.status(404).json({
                success: false,
                message: "Deal not found."
            });
        }
        if (deal.status !== "pending_approval") {
            return res.status(409).json({
                success: false,
                message: "Only deals awaiting approval can be reviewed."
            });
        }

        deal.status = decision === "approved" ? "completed" : "cancelled";
        deal.reviewedBy = req.user._id;
        deal.reviewedAt = new Date();
        deal.reviewNote = note;
        deal.history.push({
            status: deal.status,
            note: note || `Deal ${decision} by admin`,
            changedBy: req.user._id
        });
        await deal.save();

        const agentDoc = await mongoose
            .model("Agent")
            .findById(deal.agent)
            .select("user name")
            .lean();
        const property = await Property.findById(deal.property)
            .select("title")
            .lean();

        if (agentDoc?.user) {
            await createNotification({
                userId: agentDoc.user,
                title:
                    decision === "approved"
                        ? "Deal Approved"
                        : "Deal Rejected",
                message: `Your deal for "${property?.title || "a property"}" was ${decision}.${note ? ` Note: ${note}` : ""}`,
                type: "system",
                relatedProperty: deal.property
            }).catch(() => {});
        }

        const outcome =
            decision === "approved"
                ? "was approved and completed"
                : "was rejected";
        for (const userId of [deal.buyer, deal.seller]) {
            if (!userId) continue;
            await createNotification({
                userId,
                title: decision === "approved" ? "Deal Completed" : "Deal Rejected",
                message: `The deal for "${property?.title || "a property"}" ${outcome}.${note ? ` Note: ${note}` : ""}`,
                type: "system",
                relatedProperty: deal.property
            }).catch(() => {});
        }

        return res.json({
            success: true,
            message: `Deal ${decision}.`,
            deal
        });
    } catch (error) {
        console.error("Admin deal decision failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to review the deal."
        });
    }
};

exports.getAgentAnalytics = async (req, res) => {
    try {
        const filter = {};
        const agentType = String(req.query.agentType || "").trim();
        if (["sale", "rent", "both"].includes(agentType)) {
            filter.agentType = agentType;
        }
        const status = String(req.query.status || "").trim();
        if (status) filter.status = status;
        const city = String(req.query.city || "").trim();
        if (city) {
            filter.city = new RegExp(
                city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
                "i"
            );
        }

        const agents = await Agent.find(filter)
            .select(
                "name email phone agentType city status availability rating isVerified experience commissionPercent"
            )
            .sort({ createdAt: -1 })
            .lean();

        const agentIds = agents.map((agent) => agent._id);

        const [propertyStats, dealStats, inquiryStats, reviewStats, visitStats] =
            await Promise.all([
                Property.aggregate([
                    { $match: { assignedAgent: { $in: agentIds } } },
                    {
                        $group: {
                            _id: "$assignedAgent",
                            total: { $sum: 1 },
                            sale: {
                                $sum: {
                                    $cond: [
                                        { $eq: ["$listingType", "sale"] },
                                        1,
                                        0
                                    ]
                                }
                            },
                            rent: {
                                $sum: {
                                    $cond: [
                                        { $eq: ["$listingType", "rent"] },
                                        1,
                                        0
                                    ]
                                }
                            },
                            pending: {
                                $sum: {
                                    $cond: [
                                        { $in: ["$status", ["pending", "review"]] },
                                        1,
                                        0
                                    ]
                                }
                            }
                        }
                    }
                ]),
                Deal.aggregate([
                    { $match: { agent: { $in: agentIds } } },
                    {
                        $group: {
                            _id: "$agent",
                            total: { $sum: 1 },
                            completed: {
                                $sum: {
                                    $cond: [
                                        {
                                            $in: [
                                                "$status",
                                                ["approved", "completed"]
                                            ]
                                        },
                                        1,
                                        0
                                    ]
                                }
                            },
                            cancelled: {
                                $sum: {
                                    $cond: [
                                        { $eq: ["$status", "cancelled"] },
                                        1,
                                        0
                                    ]
                                }
                            },
                            pendingApproval: {
                                $sum: {
                                    $cond: [
                                        { $eq: ["$status", "pending_approval"] },
                                        1,
                                        0
                                    ]
                                }
                            }
                        }
                    }
                ]),
                Inquiry.aggregate([
                    { $match: { agent: { $in: agentIds } } },
                    {
                        $group: {
                            _id: "$agent",
                            total: { $sum: 1 },
                            resolved: {
                                $sum: {
                                    $cond: [
                                        { $eq: ["$status", "resolved"] },
                                        1,
                                        0
                                    ]
                                }
                            }
                        }
                    }
                ]),
                AgentReview.aggregate([
                    { $match: { agent: { $in: agentIds } } },
                    {
                        $group: {
                            _id: "$agent",
                            averageRating: { $avg: "$rating" },
                            reviewCount: { $sum: 1 }
                        }
                    }
                ]),
                PropertyVisit.aggregate([
                    { $match: { agent: { $in: agentIds } } },
                    {
                        $group: {
                            _id: "$agent",
                            total: { $sum: 1 },
                            upcoming: {
                                $sum: {
                                    $cond: [
                                        {
                                            $and: [
                                                { $gte: ["$scheduledAt", new Date()] },
                                                {
                                                    $in: [
                                                        "$status",
                                                        ["scheduled", "confirmed"]
                                                    ]
                                                }
                                            ]
                                        },
                                        1,
                                        0
                                    ]
                                }
                            },
                            completed: {
                                $sum: {
                                    $cond: [
                                        { $eq: ["$status", "completed"] },
                                        1,
                                        0
                                    ]
                                }
                            }
                        }
                    }
                ])
            ]);

        const toMap = (rows) =>
            new Map(rows.map((row) => [String(row._id), row]));
        const propertyMap = toMap(propertyStats);
        const dealMap = toMap(dealStats);
        const inquiryMap = toMap(inquiryStats);
        const reviewMap = toMap(reviewStats);
        const visitMap = toMap(visitStats);

        const rows = agents.map((agent) => {
            const id = String(agent._id);
            const properties = propertyMap.get(id) || {};
            const deals = dealMap.get(id) || {};
            const inquiries = inquiryMap.get(id) || {};
            const reviews = reviewMap.get(id) || {};
            const visits = visitMap.get(id) || {};
            return {
                _id: agent._id,
                name: agent.name,
                email: agent.email,
                phone: agent.phone,
                agentType: agent.agentType,
                city: agent.city,
                status: agent.status,
                availability: agent.availability,
                experience: agent.experience,
                isVerified: agent.isVerified,
                commissionPercent: agent.commissionPercent,
                assignedProperties: properties.total || 0,
                saleProperties: properties.sale || 0,
                rentProperties: properties.rent || 0,
                pendingProperties: properties.pending || 0,
                totalDeals: deals.total || 0,
                completedDeals: deals.completed || 0,
                cancelledDeals: deals.cancelled || 0,
                pendingApprovals: deals.pendingApproval || 0,
                totalInquiries: inquiries.total || 0,
                resolvedInquiries: inquiries.resolved || 0,
                totalVisits: visits.total || 0,
                upcomingVisits: visits.upcoming || 0,
                completedVisits: visits.completed || 0,
                conversionRate:
                    inquiries.total > 0
                        ? Number(
                              (
                                  ((inquiries.resolved || 0) / inquiries.total) *
                                  100
                              ).toFixed(1)
                          )
                        : 0,
                averageRating:
                    reviews.reviewCount > 0
                        ? Number(reviews.averageRating.toFixed(1))
                        : agent.rating || null,
                reviewCount: reviews.reviewCount || 0
            };
        });

        const totals = rows.reduce(
            (acc, row) => ({
                totalAgents: acc.totalAgents + 1,
                activeAgents:
                    acc.activeAgents +
                    (["verified", "active"].includes(row.status) ? 1 : 0),
                pendingVerification:
                    acc.pendingVerification +
                    (row.status === "pending_verification" ? 1 : 0),
                suspendedAgents:
                    acc.suspendedAgents + (row.status === "suspended" ? 1 : 0),
                assignedProperties: acc.assignedProperties + row.assignedProperties,
                activeDeals:
                    acc.activeDeals +
                    (row.totalDeals - row.completedDeals - row.cancelledDeals),
                completedDeals: acc.completedDeals + row.completedDeals,
                cancelledDeals: acc.cancelledDeals + row.cancelledDeals,
                totalInquiries: acc.totalInquiries + row.totalInquiries,
                totalVisits: acc.totalVisits + row.totalVisits,
                upcomingVisits: acc.upcomingVisits + row.upcomingVisits
            }),
            {
                totalAgents: 0,
                activeAgents: 0,
                pendingVerification: 0,
                suspendedAgents: 0,
                assignedProperties: 0,
                activeDeals: 0,
                completedDeals: 0,
                cancelledDeals: 0,
                totalInquiries: 0,
                totalVisits: 0,
                upcomingVisits: 0
            }
        );

        return res.json({
            success: true,
            analytics: { totals, agents: rows }
        });
    } catch (error) {
        console.error("Agent analytics failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load agent analytics."
        });
    }
};
