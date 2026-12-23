const BuyerPreferences = require("../models/BuyerPreferences");
const Property = require("../models/Property");

const PROPERTY_TYPES = [
    "any",
    "house",
    "apartment",
    "villa",
    "commercial",
    "plot",
    "farmhouse"
];
const SIZE_UNITS = ["sqft", "sqm", "marla", "kanal"];
const TIMELINES = [
    "immediately",
    "within_1_month",
    "1_3_months",
    "3_6_months",
    "flexible"
];
const FURNISHING_TYPES = ["any", "furnished", "unfurnished"];
const TENANT_TYPES = ["any", "family", "bachelor"];
const AGENT_FIELDS =
    "name email phone whatsapp agentType profileImage status isVerified rating";

const defaultPreferences = () => ({
    intent: "both",
    buying: {
        propertyType: "any",
        location: "",
        minBudget: null,
        maxBudget: null,
        bedrooms: null,
        bathrooms: null,
        minSize: null,
        maxSize: null,
        sizeUnit: "marla",
        timeline: "flexible"
    },
    rental: {
        propertyType: "any",
        location: "",
        minMonthlyRent: null,
        maxMonthlyRent: null,
        bedrooms: null,
        bathrooms: null,
        furnishing: "any",
        tenantType: "any",
        moveInDate: null
    }
});

const isPlainObject = (value) =>
    value !== null && typeof value === "object" && !Array.isArray(value);

const normalizeText = (value, label, maxLength) => {
    if (value === undefined || value === null) return "";
    if (typeof value !== "string" || value.trim().length > maxLength) {
        throw new Error(`Invalid ${label}.`);
    }
    return value.trim();
};

const optionalNumber = (value, label, { integer = false, max = 1e12 } = {}) => {
    if (value === undefined || value === null || value === "") return null;
    if (typeof value === "string" && !value.trim()) return null;

    const number = Number(value);
    if (
        !Number.isFinite(number) ||
        number < 0 ||
        number > max ||
        (integer && !Number.isInteger(number))
    ) {
        throw new Error(`Invalid ${label}.`);
    }
    return number;
};

const normalizeChoice = (value, allowed, label, fallback) => {
    const choice = value === undefined || value === "" ? fallback : value;
    if (!allowed.includes(choice)) throw new Error(`Invalid ${label}.`);
    return choice;
};

const normalizeSection = (value, sectionName) => {
    if (value !== undefined && !isPlainObject(value)) {
        throw new Error(`Invalid ${sectionName} preferences.`);
    }
    return value || {};
};

const normalizePreferencePayload = (payload) => {
    if (!isPlainObject(payload)) throw new Error("Invalid buyer preferences.");

    const intent = normalizeChoice(
        payload.intent,
        ["buy", "rent", "both"],
        "property intent",
        "both"
    );
    const buying = normalizeSection(payload.buying, "buying");
    const rental = normalizeSection(payload.rental, "rental");

    const normalizedBuying = {
        propertyType: normalizeChoice(
            buying.propertyType,
            PROPERTY_TYPES,
            "buying property type",
            "any"
        ),
        location: normalizeText(buying.location, "buying location", 120),
        minBudget: optionalNumber(buying.minBudget, "minimum buying budget"),
        maxBudget: optionalNumber(buying.maxBudget, "maximum buying budget"),
        bedrooms: optionalNumber(buying.bedrooms, "buying bedrooms", {
            integer: true,
            max: 50
        }),
        bathrooms: optionalNumber(buying.bathrooms, "buying bathrooms", {
            integer: true,
            max: 50
        }),
        minSize: optionalNumber(buying.minSize, "minimum property size"),
        maxSize: optionalNumber(buying.maxSize, "maximum property size"),
        sizeUnit: normalizeChoice(
            buying.sizeUnit,
            SIZE_UNITS,
            "property size unit",
            "marla"
        ),
        timeline: normalizeChoice(
            buying.timeline,
            TIMELINES,
            "buying timeline",
            "flexible"
        )
    };

    const normalizedRental = {
        propertyType: normalizeChoice(
            rental.propertyType,
            PROPERTY_TYPES,
            "rental property type",
            "any"
        ),
        location: normalizeText(rental.location, "rental location", 120),
        minMonthlyRent: optionalNumber(
            rental.minMonthlyRent,
            "minimum monthly rent"
        ),
        maxMonthlyRent: optionalNumber(
            rental.maxMonthlyRent,
            "maximum monthly rent"
        ),
        bedrooms: optionalNumber(rental.bedrooms, "rental bedrooms", {
            integer: true,
            max: 50
        }),
        bathrooms: optionalNumber(rental.bathrooms, "rental bathrooms", {
            integer: true,
            max: 50
        }),
        furnishing: normalizeChoice(
            rental.furnishing,
            FURNISHING_TYPES,
            "furnishing preference",
            "any"
        ),
        tenantType: normalizeChoice(
            rental.tenantType,
            TENANT_TYPES,
            "tenant preference",
            "any"
        ),
        moveInDate: null
    };

    for (const [minimum, maximum, label] of [
        [normalizedBuying.minBudget, normalizedBuying.maxBudget, "buying budget"],
        [normalizedBuying.minSize, normalizedBuying.maxSize, "property size"],
        [
            normalizedRental.minMonthlyRent,
            normalizedRental.maxMonthlyRent,
            "monthly rent"
        ]
    ]) {
        if (minimum !== null && maximum !== null && minimum > maximum) {
            throw new Error(`Invalid ${label} range.`);
        }
    }

    if (rental.moveInDate !== undefined && rental.moveInDate !== null && rental.moveInDate !== "") {
        const moveInDate = new Date(rental.moveInDate);
        if (Number.isNaN(moveInDate.getTime())) {
            throw new Error("Invalid move-in date.");
        }
        normalizedRental.moveInDate = moveInDate;
    }

    return { intent, buying: normalizedBuying, rental: normalizedRental };
};

const getBuyerPreferences = async (req, res) => {
    try {
        const preferences = await BuyerPreferences.findOne({ user: req.user._id });
        return res.status(200).json({
            success: true,
            hasPreferences: Boolean(preferences),
            preferences: preferences || defaultPreferences()
        });
    } catch (error) {
        console.error("Get Buyer Preferences Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch buyer preferences."
        });
    }
};

const saveBuyerPreferences = async (req, res) => {
    try {
        const preferences = normalizePreferencePayload(req.body);
        let record = await BuyerPreferences.findOne({ user: req.user._id });

        if (!record) {
            record = new BuyerPreferences({ user: req.user._id });
        }

        record.set(preferences);
        await record.save();

        return res.status(200).json({
            success: true,
            message: "Buyer preferences saved.",
            hasPreferences: true,
            preferences: record
        });
    } catch (error) {
        if (error.message.startsWith("Invalid ")) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }
        console.error("Save Buyer Preferences Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to save buyer preferences."
        });
    }
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const addLocationMatch = (filter, location) => {
    const term = location.trim();
    if (!term) return;
    const expression = { $regex: escapeRegex(term), $options: "i" };
    filter.$or = [
        { "location.city": expression },
        { "location.area": expression },
        { "location.sectorBlock": expression },
        { "location.address": expression }
    ];
};

const addRange = (filter, field, minimum, maximum) => {
    if (minimum === null && maximum === null) return;
    filter[field] = {};
    if (minimum !== null) filter[field].$gte = minimum;
    if (maximum !== null) filter[field].$lte = maximum;
};

const findMatches = async (listingType, criteria) => {
    const filter = { status: "approved", listingType };
    if (criteria.propertyType !== "any") {
        filter.propertyType = criteria.propertyType;
    }
    addLocationMatch(filter, criteria.location);

    if (listingType === "sale") {
        addRange(filter, "price", criteria.minBudget, criteria.maxBudget);
        addRange(filter, "area.value", criteria.minSize, criteria.maxSize);
        if (criteria.minSize !== null || criteria.maxSize !== null) {
            filter["area.unit"] = criteria.sizeUnit;
        }
    } else {
        addRange(
            filter,
            "price",
            criteria.minMonthlyRent,
            criteria.maxMonthlyRent
        );
        if (criteria.furnishing !== "any") {
            filter["propertyFeatures.furnishing"] = criteria.furnishing;
        }
        if (criteria.tenantType !== "any") {
            filter["rentalPreferences.tenantPreference"] = criteria.tenantType;
        }
        if (criteria.moveInDate) {
            filter["rentalDetails.availableFrom"] = { $lte: criteria.moveInDate };
        }
    }

    if (criteria.bedrooms !== null) {
        filter.bedrooms = { $gte: criteria.bedrooms };
    }
    if (criteria.bathrooms !== null) {
        filter.bathrooms = { $gte: criteria.bathrooms };
    }

    return Property.find(filter)
        .populate("assignedAgent", AGENT_FIELDS)
        .sort({ createdAt: -1 })
        .limit(4)
        .lean();
};

const getBuyerMatches = async (req, res) => {
    try {
        const preferences = await BuyerPreferences.findOne({ user: req.user._id });
        if (!preferences) {
            return res.status(200).json({
                success: true,
                hasPreferences: false,
                intent: null,
                buying: [],
                renting: []
            });
        }

        const [buying, renting] = await Promise.all([
            ["buy", "both"].includes(preferences.intent)
                ? findMatches("sale", preferences.buying)
                : Promise.resolve([]),
            ["rent", "both"].includes(preferences.intent)
                ? findMatches("rent", preferences.rental)
                : Promise.resolve([])
        ]);

        return res.status(200).json({
            success: true,
            hasPreferences: true,
            intent: preferences.intent,
            buying,
            renting
        });
    } catch (error) {
        console.error("Get Buyer Matches Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to find matching properties."
        });
    }
};

module.exports = {
    getBuyerPreferences,
    saveBuyerPreferences,
    getBuyerMatches
};
