const mongoose = require("mongoose");
const path = require("path");
const crypto = require("crypto");
const Agent = require("../models/Agent");
const Property = require("../models/Property");
const AgentChangeRequest = require("../models/AgentChangeRequest");
const User = require("../models/User");
const {
    uploadAgentImageToCloudinary,
    deleteCloudinaryImage
} = require("../middleware/uploadMiddleware");
const { sendAgentInvitationEmail } = require("../services/emailService");
const getFrontendUrl = require("../utils/frontendUrl");

const AGENT_STATUSES = [
    "pending_verification",
    "verified",
    "active",
    "inactive",
    "suspended",
    "rejected"
];
const AGENT_TYPES = ["sale", "rent", "both"];
const AGENT_AVAILABILITY = ["available", "busy", "away"];
const ASSIGNABLE_STATUSES = ["verified", "active"];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CNIC_PATTERN = /^(?:\d{13}|\d{5}-\d{7}-\d{1})$/;
const AGENT_IMAGE_FIELDS =
    "name email phone whatsapp agentType cnic agencyName commissionPercent operatingAreas city officeLabel officeLocation position badgeTitle desk experience languages specialties rating isVerified listingCount advisoryCount bio status availability profileImage documents user createdAt";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const parsePagination = (query) => {
    const page = Number.parseInt(query.page, 10) || 1;
    const limit = Number.parseInt(query.limit, 10) || 10;

    if (page < 1 || limit < 1 || limit > 100) {
        return null;
    }

    return { page, limit };
};

const validateAgent = (body) => {
    const source =
        body && typeof body === "object" && !Array.isArray(body) ? body : {};
    const errors = {};
    const name = String(source.name || "").trim();
    const email = String(source.email || "").trim().toLowerCase();
    const phone = String(source.phone || "").trim();
    const whatsapp = String(source.whatsapp || "").trim();
    const agentType = String(source.agentType || "sale").trim().toLowerCase();
    const cnic = String(source.cnic || "").trim();
    const agencyName = String(source.agencyName || "").trim();
    const commissionInput = String(source.commissionPercent ?? "").trim();
    const commissionPercent = commissionInput ? Number(commissionInput) : null;
    const city = String(source.city || "").trim();
    const officeLabel = String(source.officeLabel || "").trim();
    const officeLocation = String(source.officeLocation || "").trim();
    const position = String(source.position || "").trim();
    const badgeTitle = String(source.badgeTitle || "").trim();
    const desk = String(source.desk || "").trim();
    const experience = Number(source.experience);
    const ratingInput = String(source.rating ?? "").trim();
    const rating = ratingInput ? Number(ratingInput) : null;
    const isVerifiedInput = source.isVerified;
    const isVerified =
        isVerifiedInput === true || isVerifiedInput === "true";
    const listingCount = Number(source.listingCount ?? 0);
    const advisoryCount = Number(source.advisoryCount ?? 0);
    const bio = String(source.bio || "").trim();
    const status = String(source.status || "active").trim().toLowerCase();
    const availability = String(source.availability || "available")
        .trim()
        .toLowerCase();

    const operatingAreasInput = source.operatingAreas;
    const operatingAreas = Array.isArray(operatingAreasInput)
        ? operatingAreasInput
        : typeof operatingAreasInput === "string"
            ? operatingAreasInput.split(",")
            : [];
    const normalizedOperatingAreas = operatingAreas
        .map((area) => String(area).trim())
        .filter(Boolean);

    const languagesInput = source.languages;
    const languages = Array.isArray(languagesInput)
        ? languagesInput
        : typeof languagesInput === "string"
            ? languagesInput.split(",")
            : [];
    const normalizedLanguages = languages
        .map((language) => String(language).trim())
        .filter(Boolean);

    const specialtiesInput = source.specialties;
    const specialties = Array.isArray(specialtiesInput)
        ? specialtiesInput
        : typeof specialtiesInput === "string"
            ? specialtiesInput.split(",")
            : [];
    const normalizedSpecialties = specialties
        .map((specialty) => String(specialty).trim())
        .filter(Boolean);

    if (name.length < 2 || name.length > 80) {
        errors.name = "Name must be between 2 and 80 characters.";
    }
    if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
        errors.email = "Enter a valid email address.";
    }
    if (phone.length < 7 || phone.length > 30) {
        errors.phone = "Phone number must be between 7 and 30 characters.";
    }
    if (
        whatsapp &&
        (whatsapp.length < 7 ||
            whatsapp.length > 30 ||
            !/^[+\d][\d\s()-]+$/.test(whatsapp))
    ) {
        errors.whatsapp = "Enter a valid WhatsApp number.";
    }
    if (!AGENT_TYPES.includes(agentType)) {
        errors.agentType = "Agent type must be sale, rent, or both.";
    }
    if (cnic && !CNIC_PATTERN.test(cnic)) {
        errors.cnic = "Enter a valid CNIC (13 digits or XXXXX-XXXXXXX-X).";
    }
    if (agencyName.length > 120) {
        errors.agencyName = "Agency name must be 120 characters or fewer.";
    }
    if (
        commissionPercent !== null &&
        (!Number.isFinite(commissionPercent) ||
            commissionPercent < 0 ||
            commissionPercent > 100)
    ) {
        errors.commissionPercent = "Commission must be between 0 and 100.";
    }
    if (
        normalizedOperatingAreas.length > 20 ||
        normalizedOperatingAreas.some((area) => area.length > 80)
    ) {
        errors.operatingAreas =
            "Enter up to 20 operating areas, each no longer than 80 characters.";
    }
    if (city.length < 1 || city.length > 100) {
        errors.city = "City is required and must be at most 100 characters.";
    }
    if (officeLabel.length > 100) {
        errors.officeLabel = "Office label must be 100 characters or fewer.";
    }
    if (officeLocation.length > 100) {
        errors.officeLocation = "Office location must be 100 characters or fewer.";
    }
    if (position.length < 2 || position.length > 100) {
        errors.position = "Position must be between 2 and 100 characters.";
    }
    if (badgeTitle.length > 60) {
        errors.badgeTitle = "Advisor badge must be 60 characters or fewer.";
    }
    if (desk.length > 80) {
        errors.desk = "Desk must be 80 characters or fewer.";
    }
    if (!Number.isInteger(experience) || experience < 0 || experience > 60) {
        errors.experience = "Experience must be a whole number between 0 and 60.";
    }
    if (
        normalizedLanguages.length > 10 ||
        normalizedLanguages.some((item) => item.length > 40)
    ) {
        errors.languages = "Enter up to 10 languages, each no longer than 40 characters.";
    }
    if (normalizedSpecialties.length > 10 || normalizedSpecialties.some((item) => item.length > 50)) {
        errors.specialties = "Enter up to 10 specialties, each no longer than 50 characters.";
    }
    if (rating !== null && (!Number.isFinite(rating) || rating < 0 || rating > 5)) {
        errors.rating = "Rating must be between 0 and 5.";
    }
    if (
        isVerifiedInput !== undefined &&
        ![true, false, "true", "false"].includes(isVerifiedInput)
    ) {
        errors.isVerified = "Verification status must be true or false.";
    }
    if (!Number.isInteger(listingCount) || listingCount < 0 || listingCount > 1000000) {
        errors.listingCount = "Listings must be a whole number between 0 and 1,000,000.";
    }
    if (!Number.isInteger(advisoryCount) || advisoryCount < 0 || advisoryCount > 1000000) {
        errors.advisoryCount = "Advisory count must be a whole number between 0 and 1,000,000.";
    }
    if (bio.length > 1000) {
        errors.bio = "Bio must be 1000 characters or fewer.";
    }
    if (!AGENT_STATUSES.includes(status)) {
        errors.status = "Status must be active or inactive.";
    }
    if (!AGENT_AVAILABILITY.includes(availability)) {
        errors.availability = "Availability must be available, busy, or away.";
    }

    return {
        errors,
        agent: {
            name,
            email,
            phone,
            whatsapp,
            agentType,
            cnic,
            agencyName,
            commissionPercent,
            operatingAreas: normalizedOperatingAreas,
            city,
            officeLabel,
            officeLocation,
            position,
            badgeTitle,
            desk,
            experience,
            languages: normalizedLanguages,
            specialties: normalizedSpecialties,
            rating,
            ...(isVerifiedInput !== undefined ? { isVerified } : {}),
            listingCount,
            advisoryCount,
            bio,
            status,
            availability
        }
    };
};

const isValidAgentImage = (file) => {
    if (!file?.buffer) {
        return false;
    }

    const extension = path.extname(file.originalname || "").toLowerCase();
    const isJpeg =
        file.mimetype === "image/jpeg" &&
        (extension === ".jpg" || extension === ".jpeg") &&
        file.buffer.length >= 3 &&
        file.buffer[0] === 0xff &&
        file.buffer[1] === 0xd8 &&
        file.buffer[2] === 0xff;
    const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const isPng =
        file.mimetype === "image/png" &&
        extension === ".png" &&
        file.buffer.length >= pngSignature.length &&
        file.buffer.subarray(0, pngSignature.length).equals(pngSignature);

    return isJpeg || isPng;
};

const respondWithValidationErrors = (res, errors) =>
    res.status(400).json({
        success: false,
        message: "Please correct the highlighted agent details.",
        errors
    });

const respondToDuplicateEmail = (error, res, cleanupFailed = false) => {
    if (error.code !== 11000) {
        return false;
    }

    res.status(409).json({
        success: false,
        message: cleanupFailed
            ? "An agent with this email already exists, and the uploaded image could not be removed from Cloudinary."
            : "An agent with this email address already exists.",
        errors: { email: "This email address is already in use." }
    });
    return true;
};

const generateInviteToken = () => crypto.randomBytes(32).toString("hex");
const hashInviteToken = (token) =>
    crypto.createHash("sha256").update(token).digest("hex");

const buildActivationUrl = (token) => {
    return `${getFrontendUrl()}/activate-agent?token=${token}`;
};

const createAgentAccount = async (agent, adminId) => {
    const existingUser = await User.findOne({ email: agent.email });
    if (existingUser) {
        if (existingUser.role === "agent" && agent.user) {
            return { user: existingUser, invited: false };
        }
        throw new Error("An account with this email already exists.");
    }

    const temporaryPassword = `Agent@${crypto.randomBytes(8).toString("hex")}`;
    const user = await User.create({
        name: agent.name,
        email: agent.email,
        phone: agent.phone,
        whatsapp: agent.whatsapp || agent.phone,
        city: agent.city,
        password: temporaryPassword,
        role: "agent",
        isEmailVerified: false
    });

    agent.user = user._id;
    return { user, invited: true };
};

const sendAgentInvite = async (agent) => {
    const token = generateInviteToken();
    agent.inviteTokenHash = hashInviteToken(token);
    agent.inviteExpires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await agent.save();

    try {
        await sendAgentInvitationEmail(agent, buildActivationUrl(token));
        return true;
    } catch (error) {
        console.error("Agent invitation email failed:", error.message);
        return false;
    }
};

exports.getAgents = async (req, res) => {
    try {
        const pagination = parsePagination(req.query);
        if (!pagination) {
            return res.status(400).json({
                success: false,
                message: "Page must be positive and limit must be between 1 and 100."
            });
        }

        const status = String(req.query.status || "").trim().toLowerCase();
        if (status && status !== "all" && !AGENT_STATUSES.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid agent status filter."
            });
        }

        const agentType = String(req.query.agentType || "")
            .trim()
            .toLowerCase();
        if (agentType && agentType !== "all" && !AGENT_TYPES.includes(agentType)) {
            return res.status(400).json({
                success: false,
                message: "Invalid agent type filter."
            });
        }

        const availability = String(req.query.availability || "")
            .trim()
            .toLowerCase();
        if (
            availability &&
            availability !== "all" &&
            !AGENT_AVAILABILITY.includes(availability)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid availability filter."
            });
        }

        const minRating = Number(req.query.minRating);
        const maxWorkload = Number(req.query.maxWorkload);

        const filter = {};
        if (status && status !== "all") {
            filter.status = status;
        }
        if (agentType && agentType !== "all") {
            filter.agentType = agentType;
        }
        if (availability && availability !== "all") {
            filter.availability = availability;
        }
        if (Number.isFinite(minRating) && minRating > 0) {
            filter.rating = { $gte: Math.min(minRating, 5) };
        }

        const city = String(req.query.city || "").trim();
        if (city) {
            filter.city = new RegExp(escapeRegex(city), "i");
        }

        const search = String(req.query.search || "").trim().slice(0, 100);
        if (search) {
            const expression = new RegExp(escapeRegex(search), "i");
            filter.$or = [
                { name: expression },
                { email: expression },
                { phone: expression },
                { city: expression },
                { officeLabel: expression },
                { officeLocation: expression },
                { position: expression },
                { badgeTitle: expression },
                { desk: expression },
                { languages: expression }
            ];
        }

        const sortBy = String(req.query.sortBy || "").trim().toLowerCase();
        const sortStage =
            sortBy === "rating"
                ? { rating: -1, experience: -1 }
                : sortBy === "experience"
                    ? { experience: -1, rating: -1 }
                    : sortBy === "name"
                        ? { name: 1 }
                        : { createdAt: -1 };

        const { page, limit } = pagination;

        const [agents, total] = await Promise.all([
            Agent.aggregate([
                { $match: filter },
                {
                    $lookup: {
                        from: "properties",
                        let: { agentId: "$_id" },
                        pipeline: [
                            {
                                $match: {
                                    $expr: { $eq: ["$assignedAgent", "$$agentId"] }
                                }
                            },
                            {
                                $group: {
                                    _id: null,
                                    assignedProperties: { $sum: 1 },
                                    activeDeals: {
                                        $sum: {
                                            $cond: [
                                                {
                                                    $in: [
                                                        "$status",
                                                        ["pending", "approved"]
                                                    ]
                                                },
                                                1,
                                                0
                                            ]
                                        }
                                    }
                                }
                            }
                        ],
                        as: "workload"
                    }
                },
                {
                    $addFields: {
                        assignedProperties: {
                            $ifNull: [
                                { $arrayElemAt: ["$workload.assignedProperties", 0] },
                                0
                            ]
                        },
                        activeDeals: {
                            $ifNull: [
                                { $arrayElemAt: ["$workload.activeDeals", 0] },
                                0
                            ]
                        }
                    }
                },
                { $sort: sortStage },
                { $skip: (page - 1) * limit },
                { $limit: limit },
                {
                    $lookup: {
                        from: "users",
                        localField: "createdBy",
                        foreignField: "_id",
                        as: "createdBy",
                        pipeline: [{ $project: { name: 1, email: 1 } }]
                    }
                },
                {
                    $unwind: {
                        path: "$createdBy",
                        preserveNullAndEmptyArrays: true
                    }
                },
                { $project: { workload: 0 } }
            ]),
            Agent.countDocuments(filter)
        ]);

        let filteredAgents = agents;
        if (Number.isFinite(maxWorkload) && maxWorkload >= 0) {
            filteredAgents = filteredAgents.filter(
                (agent) => (agent.assignedProperties || 0) <= maxWorkload
            );
        }

        return res.json({
            success: true,
            agents: filteredAgents,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        console.error("Admin agent listing failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load agents."
        });
    }
};

exports.getPublicAgents = async (req, res) => {
    try {
        const agents = await Agent.find({
            status: { $in: ["verified", "active"] }
        })
            .select(AGENT_IMAGE_FIELDS)
            .sort({ createdAt: -1 })
            .lean();

        return res.json({ success: true, agents });
    } catch (error) {
        console.error("Public agent listing failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load agents."
        });
    }
};

exports.getAgentById = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid agent ID."
            });
        }

        const agent = await Agent.findById(req.params.id)
            .select("+cnic")
            .populate("createdBy", "name email")
            .populate("user", "email isEmailVerified")
            .lean();

        if (!agent) {
            return res.status(404).json({
                success: false,
                message: "Agent not found."
            });
        }

        return res.json({ success: true, agent });
    } catch (error) {
        console.error("Admin agent lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load agent details."
        });
    }
};

exports.createAgent = async (req, res) => {
    const { errors, agent: agentData } = validateAgent(req.body);
    if (Object.keys(errors).length > 0) {
        return respondWithValidationErrors(res, errors);
    }

    if (!req.file) {
        return res.status(400).json({
            success: false,
            message: "Please upload an agent profile image.",
            errors: { profileImage: "A profile image is required." }
        });
    }
    if (!isValidAgentImage(req.file)) {
        return res.status(400).json({
            success: false,
            message: "Profile image must be a valid JPG, JPEG, or PNG file.",
            errors: { profileImage: "Choose a valid JPG, JPEG, or PNG image." }
        });
    }

    let uploadedImage = null;
    try {
        if (agentData.cnic) {
            const cnicTaken = await Agent.exists({
                cnic: agentData.cnic,
                _id: { $ne: req.params.id || null }
            });
            if (cnicTaken) {
                return res.status(409).json({
                    success: false,
                    message: "An agent with this CNIC already exists.",
                    errors: { cnic: "This CNIC is already registered." }
                });
            }
        }

        uploadedImage = await uploadAgentImageToCloudinary(req.file.buffer);
        if (!uploadedImage?.secure_url || !uploadedImage.public_id) {
            throw new Error("Cloudinary did not return the uploaded agent image.");
        }
        const agent = await Agent.create({
            ...agentData,
            createdBy: req.user._id,
            profileImage: uploadedImage.secure_url,
            profileImagePublicId: uploadedImage.public_id
        });

        let accountCreated = false;
        let invitationSent = false;
        try {
            await createAgentAccount(agent, req.user._id);
            await agent.save();
            accountCreated = true;
            invitationSent = await sendAgentInvite(agent);
        } catch (accountError) {
            console.error("Agent account creation failed:", accountError.message);
        }

        return res.status(201).json({
            success: true,
            message: accountCreated
                ? invitationSent
                    ? "Agent created and invitation email sent."
                    : "Agent created and account created, but the invitation email could not be sent."
                : "Agent created successfully.",
            agent,
            accountCreated,
            invitationSent
        });
    } catch (error) {
        let cleanupFailed = false;
        if (uploadedImage?.public_id) {
            try {
                await deleteCloudinaryImage(uploadedImage.public_id);
            } catch (cleanupError) {
                cleanupFailed = true;
                console.error("Failed to clean up agent image:", cleanupError.message);
            }
        }
        if (respondToDuplicateEmail(error, res, cleanupFailed)) {
            return;
        }
        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: cleanupFailed
                    ? "Agent details are invalid, and the uploaded image could not be removed from Cloudinary."
                    : "Agent details are invalid."
            });
        }
        console.error("Admin agent creation failed:", error.message);
        const statusCode =
            error.code === "CLOUDINARY_NOT_CONFIGURED" ? 503 : 500;
        return res.status(statusCode).json({
            success: false,
            message: cleanupFailed
                ? "Agent could not be saved, and its uploaded image could not be removed from Cloudinary."
                : error.code === "CLOUDINARY_NOT_CONFIGURED"
                    ? error.message
                    : uploadedImage
                        ? "Unable to save agent details."
                        : "Unable to upload the agent profile image."
        });
    }
};

exports.updateAgent = async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid agent ID."
        });
    }

    const { errors, agent: agentData } = validateAgent(req.body);
    if (Object.keys(errors).length > 0) {
        return respondWithValidationErrors(res, errors);
    }
    if (req.file && !isValidAgentImage(req.file)) {
        return res.status(400).json({
            success: false,
            message: "Profile image must be a valid JPG, JPEG, or PNG file.",
            errors: { profileImage: "Choose a valid JPG, JPEG, or PNG image." }
        });
    }

    let uploadedImage = null;
    let agentSaved = false;
    try {
        const agent = await Agent.findById(req.params.id);
        if (!agent) {
            return res.status(404).json({
                success: false,
                message: "Agent not found."
            });
        }

        if (agentData.cnic) {
            const cnicTaken = await Agent.exists({
                cnic: agentData.cnic,
                _id: { $ne: agent._id }
            });
            if (cnicTaken) {
                return res.status(409).json({
                    success: false,
                    message: "An agent with this CNIC already exists.",
                    errors: { cnic: "This CNIC is already registered." }
                });
            }
        }

        const nextType = agentData.agentType;
        const typeChanged = agent.agentType !== nextType;
        const becomesRestrictive =
            typeChanged &&
            nextType !== "both" &&
            agent.agentType === "both";
        const typeMismatch =
            typeChanged &&
            nextType !== "both" &&
            agent.agentType !== nextType;

        if (becomesRestrictive || typeMismatch) {
            const hasMismatchedAssignments = await Property.exists({
                assignedAgent: agent._id,
                listingType: { $ne: nextType }
            });
            if (hasMismatchedAssignments) {
                return res.status(409).json({
                    success: false,
                    message: "Reassign this agent's properties before changing their agent type."
                });
            }
        }

        const previousImagePublicId = agent.profileImagePublicId;
        if (req.file) {
            uploadedImage = await uploadAgentImageToCloudinary(req.file.buffer);
            if (!uploadedImage?.secure_url || !uploadedImage.public_id) {
                throw new Error("Cloudinary did not return the uploaded agent image.");
            }
        }

        Object.assign(agent, agentData);
        if (uploadedImage) {
            agent.profileImage = uploadedImage.secure_url;
            agent.profileImagePublicId = uploadedImage.public_id;
        }
        await agent.save();
        agentSaved = true;

        let warning;
        if (uploadedImage && previousImagePublicId) {
            try {
                await deleteCloudinaryImage(previousImagePublicId);
            } catch (cleanupError) {
                warning = "The previous profile image could not be removed from Cloudinary.";
                console.error("Replaced agent image cleanup failed:", cleanupError.message);
            }
        }

        return res.json({
            success: true,
            message: warning
                ? `Agent updated successfully. ${warning}`
                : "Agent updated successfully.",
            agent,
            ...(warning ? { warning } : {})
        });
    } catch (error) {
        let cleanupFailed = false;
        if (!agentSaved && uploadedImage?.public_id) {
            try {
                await deleteCloudinaryImage(uploadedImage.public_id);
            } catch (cleanupError) {
                cleanupFailed = true;
                console.error("Failed to clean up replacement agent image:", cleanupError.message);
            }
        }
        if (respondToDuplicateEmail(error, res, cleanupFailed)) {
            return;
        }
        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: cleanupFailed
                    ? "Agent details are invalid, and the replacement image could not be removed from Cloudinary."
                    : "Agent details are invalid."
            });
        }
        console.error("Admin agent update failed:", error.message);
        const statusCode =
            error.code === "CLOUDINARY_NOT_CONFIGURED" ? 503 : 500;
        return res.status(statusCode).json({
            success: false,
            message: cleanupFailed
                ? "Agent update failed, and the uploaded replacement image could not be removed from Cloudinary."
                : error.code === "CLOUDINARY_NOT_CONFIGURED"
                    ? error.message
                    : uploadedImage
                        ? "Unable to save agent changes."
                        : "Unable to update agent."
        });
    }
};

exports.updateAgentStatus = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid agent ID."
            });
        }

        const status = String((req.body || {}).status || "").trim().toLowerCase();
        if (!AGENT_STATUSES.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Status must be one of: pending_verification, verified, active, inactive, suspended, rejected."
            });
        }

        const agent = await Agent.findByIdAndUpdate(
            req.params.id,
            { $set: { status } },
            { new: true, runValidators: true }
        )
            .populate("createdBy", "name email")
            .lean();

        if (!agent) {
            return res.status(404).json({
                success: false,
                message: "Agent not found."
            });
        }

        return res.json({
            success: true,
            message: `Agent status updated to ${status}.`,
            agent
        });
    } catch (error) {
        console.error("Admin agent status update failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to update agent status."
        });
    }
};

exports.deleteAgent = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid agent ID."
            });
        }

        const agent = await Agent.findById(req.params.id);
        if (!agent) {
            return res.status(404).json({
                success: false,
                message: "Agent not found."
            });
        }

        const [hasAssignments, hasPendingRequests] = await Promise.all([
            Property.exists({ assignedAgent: agent._id }),
            AgentChangeRequest.exists({
                status: "pending",
                $or: [
                    { currentAgent: agent._id },
                    { requestedAgent: agent._id }
                ]
            })
        ]);
        if (hasAssignments || hasPendingRequests) {
            return res.status(409).json({
                success: false,
                message: "Reassign properties and resolve pending change requests before deleting this agent."
            });
        }

        await agent.deleteOne();
        let warning;
        if (agent.profileImagePublicId) {
            try {
                await deleteCloudinaryImage(agent.profileImagePublicId);
            } catch (cleanupError) {
                warning = "The agent was deleted, but its Cloudinary image could not be removed.";
                console.error("Deleted agent image cleanup failed:", cleanupError.message);
            }
        }

        return res.json({
            success: true,
            message: warning ? `Agent deleted successfully. ${warning}` : "Agent deleted successfully.",
            ...(warning ? { warning } : {})
        });
    } catch (error) {
        console.error("Admin agent deletion failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to delete agent."
        });
    }
};

exports.resendAgentInvitation = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid agent ID."
            });
        }

        const agent = await Agent.findById(req.params.id);
        if (!agent) {
            return res.status(404).json({
                success: false,
                message: "Agent not found."
            });
        }
        if (!agent.user) {
            return res.status(400).json({
                success: false,
                message: "This agent does not have a linked account yet."
            });
        }

        const sent = await sendAgentInvite(agent);
        if (!sent) {
            return res.status(502).json({
                success: false,
                message: "The invitation email could not be sent. Check SMTP configuration."
            });
        }

        return res.json({
            success: true,
            message: "Invitation email sent."
        });
    } catch (error) {
        console.error("Agent invitation resend failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to resend the agent invitation."
        });
    }
};

exports.activateAgentAccount = async (req, res) => {
    const token = String(req.body?.token || "").trim();
    const password = String(req.body?.password || "");

    if (!token || token.length > 128) {
        return res.status(400).json({
            success: false,
            message: "A valid activation token is required."
        });
    }
    if (password.length < 8 || password.length > 128) {
        return res.status(400).json({
            success: false,
            message: "Password must be between 8 and 128 characters."
        });
    }
    if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
        return res.status(400).json({
            success: false,
            message: "Password must contain at least one letter and one number."
        });
    }

    try {
        const agent = await Agent.findOne({
            inviteTokenHash: hashInviteToken(token),
            inviteExpires: { $gt: new Date() }
        }).select("+inviteTokenHash +inviteExpires user status");

        if (!agent || !agent.user) {
            return res.status(400).json({
                success: false,
                message: "This activation link is invalid or has expired."
            });
        }

        const user = await User.findById(agent.user).select("+password");
        if (!user || user.role !== "agent") {
            return res.status(400).json({
                success: false,
                message: "This activation link is invalid or has expired."
            });
        }
        if (user.isEmailVerified) {
            return res.status(409).json({
                success: false,
                message: "This account has already been activated. Please log in."
            });
        }

        user.password = password;
        user.isEmailVerified = true;
        await user.save();

        agent.inviteTokenHash = "";
        agent.inviteExpires = null;
        if (["pending_verification", "verified"].includes(agent.status)) {
            agent.status = "active";
        }
        await agent.save();

        return res.json({
            success: true,
            message: "Account activated successfully. You can now log in."
        });
    } catch (error) {
        console.error("Agent account activation failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to activate the account."
        });
    }
};
