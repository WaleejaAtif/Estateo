const mongoose = require("mongoose");
const crypto = require("crypto");
const path = require("path");
const { cloudinary, assertConfigured } = require("../config/cloudinary");
const Agent = require("../models/Agent");
const Property = require("../models/Property");
const User = require("../models/User");
const AgentChangeRequest = require("../models/AgentChangeRequest");
const serializeProperty = require("../utils/propertySerializer");

// ---------------------------------------------------------------------
// Constants (form ki values se match karti hain)
// ---------------------------------------------------------------------
const PROPERTY_TYPES = [
    "house",
    "apartment",
    "villa",
    "commercial",
    "plot",
    "farmhouse"
];

const LISTING_TYPES = ["sale", "rent"];
const AREA_UNITS = ["sqft", "sqm", "marla", "kanal"];
const PROPERTY_CONDITIONS = ["new", "excellent", "good", "fair", "needs_renovation"];
const FURNISHING_TYPES = ["furnished", "unfurnished"];
const TENANT_PREFERENCES = ["family", "bachelor", "any"];
const OCCUPANCY_STATUSES = ["vacant", "occupied"];
const VERIFICATION_DOCUMENT_TYPES = [
    "cnicFront",
    "cnicBack",
    "registryFard",
    "allotmentTransferLetter",
    "ownershipRentalAuthorization"
];

// ---------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------
const escapeRegex = (value) =>
    String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const validateObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const parseBoolean = (value, fieldName) => {
    if (value === true || value === "true") return true;
    if (value === false || value === "false") return false;
    throw new Error(`Invalid ${fieldName} value.`);
};

const isValidWebUrl = (value) => {
    if (!value) return true;
    if (typeof value !== "string") return false;
    try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:";
    } catch {
        return false;
    }
};

const normalizePropertyFeatures = (value = {}) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new Error("Invalid property features.");
    }

    const kitchens = value.kitchens === "" || value.kitchens === undefined
        ? 0
        : Number(value.kitchens);
    const furnishing = value.furnishing || "unfurnished";

    if (!Number.isInteger(kitchens) || kitchens < 0) {
        throw new Error("Invalid kitchen count.");
    }
    if (!FURNISHING_TYPES.includes(furnishing)) {
        throw new Error("Invalid furnishing type.");
    }

    return {
        kitchens,
        furnishing,
        parking: parseBoolean(value.parking ?? false, "parking"),
        balcony: parseBoolean(value.balcony ?? false, "balcony"),
        garden: parseBoolean(value.garden ?? false, "garden"),
        utilities: {
            electricity: parseBoolean(value.utilities?.electricity ?? false, "electricity"),
            gas: parseBoolean(value.utilities?.gas ?? false, "gas"),
            water: parseBoolean(value.utilities?.water ?? false, "water")
        }
    };
};

const normalizeRentalDetails = (value = {}) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new Error("Invalid rental details.");
    }

    const amounts = ["securityDeposit", "advanceRent", "maintenanceCharges"];
    const normalized = {};

    for (const field of amounts) {
        const amount = Number(value[field]);
        if (value[field] === "" || value[field] === undefined || !Number.isFinite(amount) || amount < 0) {
            throw new Error(`Invalid rental ${field}.`);
        }
        normalized[field] = amount;
    }

    const availableFrom = new Date(value.availableFrom);
    if (!value.availableFrom || Number.isNaN(availableFrom.getTime())) {
        throw new Error("Invalid rental availability date.");
    }

    return {
        ...normalized,
        rentNegotiable: parseBoolean(value.rentNegotiable, "rent negotiable"),
        availableFrom
    };
};

const normalizeRentalPreferences = (value = {}) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new Error("Invalid rental preferences.");
    }

    if (!TENANT_PREFERENCES.includes(value.tenantPreference)) {
        throw new Error("Invalid tenant preference.");
    }
    if (!OCCUPANCY_STATUSES.includes(value.occupancyStatus)) {
        throw new Error("Invalid property occupancy status.");
    }

    return {
        tenantPreference: value.tenantPreference,
        petsAllowed: parseBoolean(value.petsAllowed, "pets allowed"),
        occupancyStatus: value.occupancyStatus
    };
};

const normalizeContactDetails = (value = {}) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new Error("Invalid contact details.");
    }

    const name = typeof value.name === "string" ? value.name.trim() : "";
    const phone = typeof value.phone === "string" ? value.phone.trim() : "";
    const visitAvailability =
        typeof value.visitAvailability === "string"
            ? value.visitAvailability.trim()
            : "";
    const phoneDigits = phone.replace(/\D/g, "");

    if (
        name.length < 2 ||
        name.length > 100 ||
        phone.length > 25 ||
        phoneDigits.length < 7 ||
        phoneDigits.length > 20
    ) {
        throw new Error("Invalid contact person name or phone number.");
    }

    return { name, phone, visitAvailability };
};

const normalizeLocation = (value = {}) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new Error("Invalid property location or Google Maps link.");
    }

    const city = typeof value.city === "string" ? value.city.trim() : "";
    const area = typeof value.area === "string" ? value.area.trim() : "";
    const sectorBlock =
        typeof value.sectorBlock === "string" ? value.sectorBlock.trim() : "";
    const address = typeof value.address === "string" ? value.address.trim() : "";
    const googleMapsUrl =
        typeof value.googleMapsUrl === "string" ? value.googleMapsUrl.trim() : "";

    if (!city || !area || !address || !isValidWebUrl(googleMapsUrl)) {
        throw new Error("Invalid property location or Google Maps link.");
    }

    return { city, area, sectorBlock, address, googleMapsUrl };
};

const uploadPrivateVerificationDocument = (buffer, propertyId, documentType) =>
    new Promise((resolve, reject) => {
        try {
            assertConfigured();
        } catch (error) {
            reject(error);
            return;
        }

        const publicId = `${propertyId}/${documentType}-${crypto.randomBytes(12).toString("hex")}`;
        const stream = cloudinary.uploader.upload_stream(
            {
                folder: "estateo/private-verification",
                public_id: publicId,
                resource_type: "raw",
                type: "private",
                overwrite: false
            },
            (error, result) => {
                if (error) reject(error);
                else resolve(result);
            }
        );
        stream.end(buffer);
    });

const destroyPrivateVerificationDocument = (publicId) => {
    assertConfigured();
    return cloudinary.uploader.destroy(publicId, {
        resource_type: "raw",
        type: "private"
    });
};

const validateDocumentSignature = (file) => {
    const extension = path.extname(file.originalname || "").toLowerCase();
    const buffer = file.buffer;
    if (!buffer) return false;
    if (extension === ".pdf") return buffer.subarray(0, 5).toString() === "%PDF-";
    if (extension === ".jpg" || extension === ".jpeg") {
        return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }
    if (extension === ".png") {
        return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    }
    return false;
};

const normalizeForComparison = (value) => {
    if (value && typeof value.toObject === "function") {
        return normalizeForComparison(value.toObject());
    }

    if (Array.isArray(value)) {
        return value.map(normalizeForComparison);
    }

    if (value && typeof value === "object") {
        return Object.keys(value)
            .filter(key => key !== "_id" && key !== "id")
            .sort()
            .reduce((normalized, key) => {
                normalized[key] = normalizeForComparison(value[key]);
                return normalized;
            }, {});
    }

    return value;
};

// FormData se JSON string aati hai, usay object/array banata hai
const parseJSONField = (value, fieldName) => {
    if (value === undefined || value === null || value === "") {
        return undefined;
    }

    if (typeof value !== "string") {
        return value;
    }

    try {
        return JSON.parse(value);
    } catch (error) {
        throw new Error(`Invalid ${fieldName} format.`);
    }
};

const uploadToCloudinary = (buffer) =>
    new Promise((resolve, reject) => {
        try {
            assertConfigured();
        } catch (error) {
            reject(error);
            return;
        }

        const stream = cloudinary.uploader.upload_stream(
            { folder: "trades-nexus/properties", resource_type: "image" },
            (error, result) => {
                if (error) return reject(error);
                resolve(result);
            }
        );

        stream.end(buffer);
    });

const destroyImage = (publicId) => {
    assertConfigured();
    return cloudinary.uploader.destroy(publicId);
};


// =====================================================================
// CREATE PROPERTY
// =====================================================================
const createProperty = async (req, res) => {
    const uploadedImages = [];

    console.log("\n========== PROPERTY SUBMISSION RECEIVED ==========");

    try {
        console.log("Authenticated User:", req.user?._id);
        console.log("User Role:", req.user?.role);
        console.log("Listing Type:", req.body.listingType);
        console.log("Property Title:", req.body.title);
        console.log("Images Received:", req.files?.length || 0);

        let {
            title,
            description,
            propertyType,
            listingType,
            price,
            location,
            condition = "good",
            propertyFeatures,
            rentalDetails,
            rentalPreferences,
            contactDetails,
            videoUrl = "",
            bedrooms,
            bathrooms,
            area,
            amenities,
            status: requestedStatus = "pending"
        } = req.body;

        // Parse JSON fields
        location = parseJSONField(location, "location");
        propertyFeatures = parseJSONField(propertyFeatures, "propertyFeatures");
        rentalDetails = parseJSONField(rentalDetails, "rentalDetails");
        rentalPreferences = parseJSONField(rentalPreferences, "rentalPreferences");
        contactDetails = parseJSONField(contactDetails, "contactDetails");
        area = parseJSONField(area, "area");
        amenities = parseJSONField(amenities, "amenities");

        if (amenities === undefined) amenities = [];

        title = typeof title === "string" ? title.trim() : "";
        description = typeof description === "string"
            ? description.trim()
            : "";

        const numericPrice = Number(price);
        const numericBedrooms = bedrooms === undefined || bedrooms === ""
            ? 0 : Number(bedrooms);
        const numericBathrooms = bathrooms === undefined || bathrooms === ""
            ? 0 : Number(bathrooms);

        // Required fields
        if (
            !title || !description || !propertyType ||
            !listingType || !location || !area
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required property details."
            });
        }

        if (title.length < 5 || title.length > 150 ||
            description.length < 20 || description.length > 10000) {
            return res.status(400).json({
                success: false,
                message: "Title must be 5-150 characters and description 20-10000 characters."
            });
        }

        if (!PROPERTY_TYPES.includes(propertyType)) {
            return res.status(400).json({
                success: false,
                message: "Invalid property type."
            });
        }

        if (!LISTING_TYPES.includes(listingType)) {
            return res.status(400).json({
                success: false,
                message: "Invalid listing type."
            });
        }

        if (!PROPERTY_CONDITIONS.includes(condition)) {
            return res.status(400).json({
                success: false,
                message: "Invalid property condition."
            });
        }

        if (!["draft", "pending"].includes(requestedStatus)) {
            return res.status(400).json({
                success: false,
                message: "A new property can only be saved as a draft or submitted for review."
            });
        }

        if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid property price."
            });
        }

        if (
            !Number.isInteger(numericBedrooms) ||
            numericBedrooms < 0 ||
            !Number.isInteger(numericBathrooms) ||
            numericBathrooms < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Bedrooms and bathrooms must be non-negative whole numbers."
            });
        }

        location = normalizeLocation(location);
        propertyFeatures = normalizePropertyFeatures(propertyFeatures);
        contactDetails = normalizeContactDetails(contactDetails);
        const normalizedRentalDetails = listingType === "rent"
            ? normalizeRentalDetails(rentalDetails)
            : undefined;
        const normalizedRentalPreferences = listingType === "rent"
            ? normalizeRentalPreferences(rentalPreferences)
            : undefined;

        if (!isValidWebUrl(videoUrl)) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid property video URL."
            });
        }

        if (
            typeof area !== "object" ||
            Array.isArray(area) ||
            !Number.isFinite(Number(area.value)) ||
            Number(area.value) <= 0 ||
            !AREA_UNITS.includes(area.unit)
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide valid property area and unit."
            });
        }

        if (
            !Array.isArray(amenities) ||
            amenities.some(item => typeof item !== "string")
        ) {
            return res.status(400).json({
                success: false,
                message: "Amenities must be a list of text values."
            });
        }

        if (amenities.length > 50) {
            return res.status(400).json({
                success: false,
                message: "Maximum 50 amenities are allowed."
            });
        }

        let sellerId = req.user._id;
        if (req.user.role === "super_admin" && req.body.sellerId) {
            if (!validateObjectId(req.body.sellerId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid seller ID."
                });
            }
            const seller = await User.findOne({
                _id: req.body.sellerId,
                role: "seller",
                accountStatus: "active"
            }).select("_id").lean();
            if (!seller) {
                return res.status(400).json({
                    success: false,
                    message: "Select an active seller account for this property."
                });
            }
            sellerId = seller._id;
        }

        if (!req.files || req.files.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Please upload at least one property image."
            });
        }

        console.log("Property validation successful.");
        console.log("Starting Cloudinary image uploads...");

        // Upload images to Cloudinary
        for (const file of req.files) {
            const result = await uploadToCloudinary(file.buffer);

            uploadedImages.push({
                url: result.secure_url,
                publicId: result.public_id
            });

            console.log("Image uploaded:", result.public_id);
        }

        console.log("All images uploaded successfully.");
        console.log("Saving property to MongoDB...");

        // Save property to MongoDB
        const property = await Property.create({
            title,
            description,
            propertyType,
            listingType,
            price: numericPrice,
            condition,
            location,
            bedrooms: numericBedrooms,
            bathrooms: numericBathrooms,
            propertyFeatures,
            rentalDetails: normalizedRentalDetails,
            rentalPreferences: normalizedRentalPreferences,
            contactDetails,
            videoUrl: videoUrl.trim(),
            area: {
                value: Number(area.value),
                unit: area.unit
            },
            amenities: amenities.map(item => item.trim()).filter(Boolean),
            images: uploadedImages,
            seller: sellerId,
            status: requestedStatus
        });

        console.log("========== PROPERTY SAVED TO MONGODB ==========");
        console.log("Property ID:", property._id);
        console.log("Property Title:", property.title);
        console.log("Property Status:", property.status);

        return res.status(201).json({
            success: true,
            message: property.status === "draft"
                ? "Property saved as a draft."
                : "Property submitted successfully. Waiting for admin approval.",
            property: serializeProperty(property, { includeVerificationDocuments: true })
        });

    } catch (error) {
        console.error("\n========== CREATE PROPERTY ERROR ==========");
        console.error("Error:", error.message);
        console.error("Full Error:", error);

        // Clean up uploaded Cloudinary images if saving fails
        await Promise.allSettled(
            uploadedImages.map(image => destroyImage(image.publicId))
        );

        const message = error.message || "Failed to create property.";

        const status =
            error.code === "CLOUDINARY_NOT_CONFIGURED"
                ? 503
                : message.startsWith("Invalid ")
                    ? 400
                    : 500;

        return res.status(status).json({
            success: false,
            message
        });
    }
};


// =====================================================================
// GET ALL APPROVED PROPERTIES
// =====================================================================
const getProperties = async (req, res) => {
    try {
        const {
            city,
            location,
            propertyType,
            listingType,
            minPrice,
            maxPrice,
            bedrooms,
            search,
            sortBy,
            page = 1,
            limit = 12
        } = req.query;

        const currentPage = Number(page);
        const pageSize = Number(limit);

        if (
            !Number.isInteger(currentPage) || currentPage < 1 ||
            !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination values."
            });
        }

        const filter = { status: "approved" };

        if (city) {
            filter["location.city"] = {
                $regex: escapeRegex(city),
                $options: "i"
            };
        }

        // Free-text location (E-11, DHA, F-7, Islamabad ...)
        if (location && location.trim()) {
            const rx = { $regex: escapeRegex(location.trim()), $options: "i" };
            filter.$or = [
                { "location.city": rx },
                { "location.area": rx },
                { "location.sectorBlock": rx },
                { "location.address": rx }
            ];
        }

        if (propertyType) {
            if (!PROPERTY_TYPES.includes(propertyType)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid property type."
                });
            }
            filter.propertyType = propertyType;
        }

        if (listingType) {
            if (!LISTING_TYPES.includes(listingType)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid listing type."
                });
            }
            filter.listingType = listingType;
        }

        const hasMin = minPrice !== undefined && minPrice !== "";
        const hasMax = maxPrice !== undefined && maxPrice !== "";

        if (hasMin || hasMax) {
            const min = hasMin ? Number(minPrice) : 0;
            const max = hasMax ? Number(maxPrice) : Infinity;

            if (
                !Number.isFinite(min) || min < 0 ||
                (hasMax && (!Number.isFinite(max) || max < 0)) ||
                min > max
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid price range."
                });
            }

            filter.price = {};
            if (hasMin) filter.price.$gte = min;
            if (hasMax) filter.price.$lte = max;
        }

        if (bedrooms !== undefined && bedrooms !== "") {
            const bedroomCount = Number(bedrooms);

            if (!Number.isInteger(bedroomCount) || bedroomCount < 0) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid bedroom filter."
                });
            }

            // "3" ka matlab 3 ya us se zyada
            filter.bedrooms = { $gte: bedroomCount };
        }

        if (search) {
            filter.$text = { $search: search };
        }

        let sort = { createdAt: -1 };
        if (sortBy === "price_asc") sort = { price: 1 };
        if (sortBy === "price_desc") sort = { price: -1 };

        const [properties, total] = await Promise.all([
            Property.find(filter)
                .populate("seller", "name email phone")
                .populate(
                    "assignedAgent",
                    "name email phone whatsapp agentType profileImage status isVerified rating"
                )
                .sort(sort)
                .skip((currentPage - 1) * pageSize)
                .limit(pageSize),

            Property.countDocuments(filter)
        ]);

        return res.status(200).json({
            success: true,
            count: properties.length,
            total,
            page: currentPage,
            limit: pageSize,
            totalPages: Math.ceil(total / pageSize),
            properties: properties.map(property => serializeProperty(property))
        });

    } catch (error) {
        console.error("Get Properties Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch properties."
        });
    }
};


// =====================================================================
// GET SINGLE APPROVED PROPERTY
// =====================================================================
const getPropertyById = async (req, res) => {
    try {
        if (!validateObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid property ID."
            });
        }

        const property = await Property.findOne({
            _id: req.params.id,
            status: "approved"
        })
            .populate("seller", "name email phone")
            .populate(
                "assignedAgent",
                "name email phone whatsapp agentType profileImage status isVerified rating"
            );

        if (!property) {
            return res.status(404).json({
                success: false,
                message: "Property not found."
            });
        }

        return res.status(200).json({
            success: true,
            property: serializeProperty(property)
        });

    } catch (error) {
        console.error("Get Property Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch property."
        });
    }
};


// =====================================================================
// GET SELLER'S PROPERTIES
// =====================================================================
const getMyProperties = async (req, res) => {
    try {
        const properties = await Property.find({
            seller: req.user._id
        })
            .select("+verificationDocuments")
            .populate(
                "assignedAgent",
                "name email phone whatsapp agentType profileImage status isVerified rating"
            )
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: properties.length,
            properties: properties.map(property =>
                serializeProperty(property, { includeVerificationDocuments: true })
            )
        });

    } catch (error) {
        console.error("Get My Properties Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch your properties."
        });
    }
};


// =====================================================================
// UPDATE PROPERTY DETAILS
// =====================================================================
const updateProperty = async (req, res) => {
    const uploadedImages = [];
    let replacedImages = [];
    let propertySaved = false;

    try {
        if (!validateObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid property ID."
            });
        }

        const canManageAnyProperty = req.user.role === "super_admin";
        const property = await Property.findOne(
            canManageAnyProperty
                ? { _id: req.params.id }
                : { _id: req.params.id, seller: req.user._id }
        ).select("+verificationDocuments");

        if (!property) {
            return res.status(404).json({
                success: false,
                message: "Property not found or access denied."
            });
        }

        const allowedFields = [
            "title",
            "description",
            "propertyType",
            "listingType",
            "condition",
            "price",
            "location",
            "bedrooms",
            "bathrooms",
            "propertyFeatures",
            "rentalDetails",
            "rentalPreferences",
            "contactDetails",
            "videoUrl",
            "area",
            "amenities"
        ];

        const updates = {};

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        }

        const hasReplacementImages = (req.files || []).length > 0;
        if (Object.keys(updates).length === 0 && !hasReplacementImages) {
            return res.status(400).json({
                success: false,
                message: "Please provide at least one field to update."
            });
        }

        for (const field of [
            "location",
            "area",
            "amenities",
            "propertyFeatures",
            "rentalDetails",
            "rentalPreferences",
            "contactDetails"
        ]) {
            if (updates[field] !== undefined) {
                updates[field] = parseJSONField(updates[field], field);
            }
        }

        if (updates.title !== undefined) {
            if (
                typeof updates.title !== "string" ||
                !updates.title.trim() ||
                updates.title.trim().length > 150
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide a valid property title."
                });
            }
            updates.title = updates.title.trim();
        }

        if (updates.description !== undefined) {
            if (
                typeof updates.description !== "string" ||
                !updates.description.trim() ||
                updates.description.trim().length > 10000
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide a valid description."
                });
            }
            updates.description = updates.description.trim();
        }

        if (
            updates.propertyType !== undefined &&
            !PROPERTY_TYPES.includes(updates.propertyType)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid property type."
            });
        }

        if (
            updates.listingType !== undefined &&
            !LISTING_TYPES.includes(updates.listingType)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid listing type."
            });
        }

        if (
            updates.condition !== undefined &&
            !PROPERTY_CONDITIONS.includes(updates.condition)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid property condition."
            });
        }

        if (updates.price !== undefined) {
            updates.price = Number(updates.price);

            if (!Number.isFinite(updates.price) || updates.price <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "Please enter a valid price."
                });
            }
        }

        for (const field of ["bedrooms", "bathrooms"]) {
            if (updates[field] !== undefined) {
                updates[field] = Number(updates[field]);

                if (!Number.isInteger(updates[field]) || updates[field] < 0) {
                    return res.status(400).json({
                        success: false,
                        message: `Invalid ${field} value.`
                    });
                }
            }
        }

        if (updates.location !== undefined) {
            updates.location = normalizeLocation(updates.location);
        }

        if (updates.propertyFeatures !== undefined) {
            updates.propertyFeatures = normalizePropertyFeatures(updates.propertyFeatures);
        }

        if (updates.contactDetails !== undefined) {
            updates.contactDetails = normalizeContactDetails(updates.contactDetails);
        }

        const effectiveListingType = updates.listingType || property.listingType;
        if (effectiveListingType === "rent") {
            const isChangingToRent =
                updates.listingType === "rent" && property.listingType !== "rent";

            if (updates.rentalDetails !== undefined) {
                updates.rentalDetails = normalizeRentalDetails(updates.rentalDetails);
            } else if (isChangingToRent) {
                return res.status(400).json({
                    success: false,
                    message: "Rental details are required for rental listings."
                });
            }

            if (updates.rentalPreferences !== undefined) {
                updates.rentalPreferences = normalizeRentalPreferences(updates.rentalPreferences);
            } else if (isChangingToRent) {
                return res.status(400).json({
                    success: false,
                    message: "Rental preferences are required for rental listings."
                });
            }
        } else if (updates.listingType === "sale") {
            updates.rentalDetails = undefined;
            updates.rentalPreferences = undefined;
        }

        if (updates.videoUrl !== undefined) {
            updates.videoUrl = String(updates.videoUrl).trim();
            if (!isValidWebUrl(updates.videoUrl)) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide a valid property video URL."
                });
            }
        }

        if (updates.area !== undefined) {
            const area = updates.area;

            if (
                !area ||
                Array.isArray(area) ||
                typeof area !== "object" ||
                !Number.isFinite(Number(area.value)) ||
                Number(area.value) <= 0 ||
                !AREA_UNITS.includes(area.unit)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide valid property area."
                });
            }

            updates.area = {
                value: Number(area.value),
                unit: area.unit
            };
        }

        if (updates.amenities !== undefined) {
            if (
                !Array.isArray(updates.amenities) ||
                updates.amenities.length > 50 ||
                updates.amenities.some(item => typeof item !== "string")
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid amenities list."
                });
            }

            updates.amenities = updates.amenities
                .map(item => item.trim())
                .filter(Boolean);
        }

        const hasListingDetailsChanges = Object.entries(updates).some(
            ([field, value]) => {
                if (field === "images") return false;

                return JSON.stringify(normalizeForComparison(property.get(field))) !==
                    JSON.stringify(normalizeForComparison(value));
            }
        );

        const nextListingType = updates.listingType || property.listingType;
        const listingTypeChanged = nextListingType !== property.listingType;
        let clearAssignedAgent = false;
        if (listingTypeChanged && property.assignedAgent) {
            const assignedAgent = await Agent.findById(property.assignedAgent)
                .select("agentType")
                .lean();
            clearAssignedAgent =
                !assignedAgent ||
                (assignedAgent.agentType || "sale") !== nextListingType;
        }

        if (hasReplacementImages) {
            replacedImages = property.images.map(image => ({
                publicId: image.publicId
            }));

            for (const file of req.files) {
                const result = await uploadToCloudinary(file.buffer);
                uploadedImages.push({
                    url: result.secure_url,
                    publicId: result.public_id
                });
            }

            updates.images = uploadedImages;
        }

        Object.assign(property, updates);
        if (clearAssignedAgent) {
            property.assignedAgent = null;
        }

        if (
            req.user.role !== "super_admin" &&
            property.status === "approved" &&
            hasListingDetailsChanges
        ) {
            property.status = "pending";
        }

        await property.save();
        propertySaved = true;

        if (listingTypeChanged) {
            await AgentChangeRequest.updateMany(
                { property: property._id, status: "pending" },
                {
                    $set: {
                        status: "rejected",
                        decisionNote: "Request closed because the listing type changed.",
                        reviewedAt: new Date()
                    }
                }
            );
        }

        if (replacedImages.length > 0) {
            const cleanupResults = await Promise.allSettled(
                replacedImages
                    .filter(image => image.publicId)
                    .map(image => destroyImage(image.publicId))
            );
            cleanupResults.forEach(result => {
                if (result.status === "rejected") {
                    console.error(
                        "Replaced property image cleanup error:",
                        result.reason
                    );
                }
            });
        }

        return res.status(200).json({
            success: true,
            message: property.status === "draft"
                ? "Draft updated successfully."
                : property.status === "approved"
                    ? "Property updated and remains live."
                : property.status === "pending"
                    ? "Property updated. It is waiting for admin approval."
                    : "Property updated successfully.",
            property: serializeProperty(property, { includeVerificationDocuments: true })
        });

    } catch (error) {
        console.error("Update Property Error:", error);

        if (!propertySaved) {
            const cleanupResults = await Promise.allSettled(
                uploadedImages.map(image => destroyImage(image.publicId))
            );
            cleanupResults.forEach(result => {
                if (result.status === "rejected") {
                    console.error(
                        "Failed property image upload cleanup error:",
                        result.reason
                    );
                }
            });
        }

        const statusCode =
            error.code === "CLOUDINARY_NOT_CONFIGURED" ? 503 : 400;
        return res.status(statusCode).json({
            success: false,
            message: error.message || "Failed to update property."
        });
    }
};

const uploadVerificationDocument = async (req, res) => {
    let uploadedPublicId;
    let saved = false;

    try {
        const { id, documentType } = req.params;
        if (!validateObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid property ID."
            });
        }
        if (!VERIFICATION_DOCUMENT_TYPES.includes(documentType)) {
            return res.status(400).json({
                success: false,
                message: "Invalid verification document type."
            });
        }
        if (!req.file || !validateDocumentSignature(req.file)) {
            return res.status(400).json({
                success: false,
                message: "Upload a valid PDF, JPG, or PNG verification document."
            });
        }

        const property = await Property.findById(id).select("+verificationDocuments");
        const isOwner =
            property && String(property.seller) === String(req.user._id);
        const isAdmin = ["admin", "super_admin"].includes(req.user.role);
        if (!property || (!isOwner && !isAdmin)) {
            return res.status(404).json({
                success: false,
                message: "Property not found or access denied."
            });
        }

        const result = await uploadPrivateVerificationDocument(
            req.file.buffer,
            property._id,
            documentType
        );
        uploadedPublicId = result.public_id;

        const existingDocumentIndex = property.verificationDocuments.findIndex(
            document => document.documentType === documentType
        );
        const previousDocument =
            existingDocumentIndex >= 0
                ? property.verificationDocuments[existingDocumentIndex]
                : null;
        const extension = path.extname(req.file.originalname).toLowerCase().slice(1);
        const labels = {
            cnicFront: "CNIC front",
            cnicBack: "CNIC back",
            registryFard: "Registry / Fard",
            allotmentTransferLetter: "Allotment / Transfer Letter",
            ownershipRentalAuthorization: "Ownership / Rental Authorization"
        };
        const documentRecord = {
            documentType,
            publicId: result.public_id,
            format: result.format || extension,
            originalName: `${labels[documentType]}.${result.format || extension}`,
            uploadedAt: new Date()
        };

        if (existingDocumentIndex >= 0) {
            property.verificationDocuments[existingDocumentIndex] = documentRecord;
        } else {
            property.verificationDocuments.push(documentRecord);
        }

        const requiresReview =
            property.status === "approved" && req.user.role !== "super_admin";
        if (requiresReview) {
            property.status = "pending";
        }

        await property.save();
        saved = true;

        if (previousDocument?.publicId) {
            try {
                await destroyPrivateVerificationDocument(previousDocument.publicId);
            } catch (cleanupError) {
                console.error("Previous private verification document cleanup failed:", cleanupError.message);
            }
        }

        return res.status(200).json({
            success: true,
            message: requiresReview
                ? "Document uploaded; the listing is awaiting admin review."
                : "Private verification document uploaded.",
            document: {
                documentType,
                uploadedAt: documentRecord.uploadedAt
            }
        });
    } catch (error) {
        if (uploadedPublicId && !saved) {
            try {
                await destroyPrivateVerificationDocument(uploadedPublicId);
            } catch (cleanupError) {
                console.error("Failed to clean up private verification upload:", cleanupError.message);
            }
        }

        console.error("Verification document upload failed:", error.message);
        const statusCode =
            error.code === "CLOUDINARY_NOT_CONFIGURED" ? 503 : 500;
        return res.status(statusCode).json({
            success: false,
            message: statusCode === 503
                ? "Private document storage is not configured."
                : "Failed to upload verification document."
        });
    }
};

const downloadVerificationDocument = async (req, res) => {
    try {
        const { id, documentType } = req.params;
        if (!validateObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid property ID."
            });
        }
        if (!VERIFICATION_DOCUMENT_TYPES.includes(documentType)) {
            return res.status(400).json({
                success: false,
                message: "Invalid verification document type."
            });
        }

        const property = await Property.findById(id).select("+verificationDocuments");
        const isOwner =
            property && String(property.seller) === String(req.user._id);
        const isAdmin = ["admin", "super_admin"].includes(req.user.role);
        if (!property || (!isOwner && !isAdmin)) {
            return res.status(404).json({
                success: false,
                message: "Property not found or access denied."
            });
        }

        const document = property.verificationDocuments.find(
            item => item.documentType === documentType
        );
        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Verification document not found."
            });
        }

        assertConfigured();
        const expiresAt = Math.floor(Date.now() / 1000) + 300;
        const downloadUrl = cloudinary.utils.private_download_url(
            document.publicId,
            document.format,
            {
                resource_type: "raw",
                type: "private",
                expires_at: expiresAt,
                attachment: true
            }
        );
        return res.redirect(302, downloadUrl);
    } catch (error) {
        console.error("Verification document download failed:", error.message);
        const statusCode =
            error.code === "CLOUDINARY_NOT_CONFIGURED" ? 503 : 500;
        return res.status(statusCode).json({
            success: false,
            message: statusCode === 503
                ? "Private document storage is not configured."
                : "Unable to access verification document."
        });
    }
};

// =====================================================================
// SUBMIT A DRAFT OR REJECTED PROPERTY FOR ADMIN REVIEW
// =====================================================================
const submitPropertyForApproval = async (req, res) => {
    try {
        if (!validateObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid property ID."
            });
        }

        const property = await Property.findOne({
            _id: req.params.id,
            seller: req.user._id
        });

        if (!property) {
            return res.status(404).json({
                success: false,
                message: "Property not found or access denied."
            });
        }

        if (!["draft", "rejected"].includes(property.status)) {
            return res.status(400).json({
                success: false,
                message: "Only draft or rejected properties can be submitted for review."
            });
        }

        property.status = "pending";
        await property.save();

        return res.status(200).json({
            success: true,
            message: "Property submitted for admin approval.",
            property
        });
    } catch (error) {
        console.error("Submit Property For Approval Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to submit property for approval."
        });
    }
};


// =====================================================================
// DELETE PROPERTY
// =====================================================================
const deleteProperty = async (req, res) => {
    try {
        if (!validateObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid property ID."
            });
        }

        const property = await Property.findById(req.params.id)
            .select("+verificationDocuments");

        const isOwner =
            property && String(property.seller) === String(req.user._id);
        const isAdmin = ["admin", "super_admin"].includes(req.user.role);

        if (!property || (!isOwner && !isAdmin)) {
            return res.status(404).json({
                success: false,
                message: "Property not found or access denied."
            });
        }

        const imagePublicIds = property.images
            .map(image => image.publicId)
            .filter(Boolean);
        const verificationDocumentIds = property.verificationDocuments
            .map(document => document.publicId)
            .filter(Boolean);

        await AgentChangeRequest.updateMany(
            { property: property._id, status: "pending" },
            {
                $set: {
                    status: "rejected",
                    decisionNote: "Request closed because the property was deleted.",
                    reviewedAt: new Date()
                }
            }
        );
        await property.deleteOne();

        const cleanupResults = await Promise.allSettled(
            [
                ...imagePublicIds.map(publicId => destroyImage(publicId)),
                ...verificationDocumentIds.map(publicId =>
                    destroyPrivateVerificationDocument(publicId)
                )
            ]
        );

        const cleanupFailed = cleanupResults.some(
            result => result.status === "rejected"
        );

        if (cleanupFailed) {
            console.error("Some Cloudinary images could not be deleted.");
        }

        return res.status(200).json({
            success: true,
            message: "Property deleted successfully.",
            imageCleanup: cleanupFailed
                ? "Some images may require manual cleanup."
                : "Completed"
        });

    } catch (error) {
        console.error("Delete Property Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete property."
        });
    }
};


// =====================================================================
// EXPORT ALL PROPERTY CONTROLLERS
// =====================================================================
module.exports = {
    createProperty,
    getProperties,
    getPropertyById,
    getMyProperties,
    updateProperty,
    uploadVerificationDocument,
    downloadVerificationDocument,
    submitPropertyForApproval,
    deleteProperty
};