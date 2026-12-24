const mongoose = require("mongoose");
const multer = require("multer");
const XLSX = require("xlsx");
const Property = require("../models/Property");
const User = require("../models/User");

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const PROPERTY_TYPES = ["house", "apartment", "villa", "commercial", "plot", "farmhouse"];
const LISTING_TYPES = ["sale", "rent"];
const CONDITIONS = ["new", "excellent", "good", "fair", "needs_renovation"];
const AREA_UNITS = ["sqft", "sqm", "marla", "kanal"];
const FURNISHING = ["furnished", "unfurnished"];
const TENANT_PREFERENCE = ["family", "bachelor", "any"];
const OCCUPANCY = ["vacant", "occupied"];

const excelUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_FILE_SIZE, files: 1 },
    fileFilter: (req, file, cb) => {
        const name = (file.originalname || "").toLowerCase();
        const okType =
            file.mimetype === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
            file.mimetype === "application/vnd.ms-excel";
        const okExt = name.endsWith(".xlsx") || name.endsWith(".xls");
        if (okType || okExt) return cb(null, true);
        const error = new Error("Please upload an Excel file (.xlsx or .xls).");
        error.statusCode = 400;
        return cb(error);
    }
});

const excelUploadMiddleware = (req, res, next) => {
    excelUpload.single("file")(req, res, (error) => {
        if (!error) return next();
        const message =
            error.code === "LIMIT_FILE_SIZE"
                ? "Excel file must not exceed 5 MB."
                : error.message || "File upload failed.";
        return res.status(error.statusCode || 400).json({ success: false, message });
    });
};

const normalizeHeader = (value) =>
    String(value || "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");

const HEADER_ALIASES = {
    title: ["title", "propertytitle", "name", "listingtitle"],
    description: ["description", "details", "propertydescription"],
    propertyType: ["propertytype", "type", "category"],
    listingType: ["listingtype", "purpose", "salerent", "listing"],
    price: ["price", "amount", "rent", "monthlyrent", "saleprice"],
    city: ["city", "locationcity", "town"],
    areaLocation: ["area", "locationarea", "locality", "sectorblock"],
    address: ["address", "fulladdress", "locationaddress"],
    sectorBlock: ["sectorblock", "sector", "block"],
    bedrooms: ["bedrooms", "beds", "bed", "br"],
    bathrooms: ["bathrooms", "baths", "bath", "ba"],
    areaValue: ["areavalue", "size", "sqft", "sqftarea", "coveredarea", "marla", "kanal"],
    areaUnit: ["areaunit", "unit", "areatype"],
    condition: ["condition", "propertycondition"],
    furnishing: ["furnishing", "furnished"],
    parking: ["parking", "hasparking"],
    balcony: ["balcony", "hasbalcony"],
    garden: ["garden", "hasgarden"],
    kitchens: ["kitchens", "kitchen"],
    securityDeposit: ["securitydeposit", "deposit"],
    advanceRent: ["advancerent", "advance"],
    maintenanceCharges: ["maintenancecharges", "maintenance"],
    availableFrom: ["availablefrom", "availabledate"],
    tenantPreference: ["tenantpreference", "tenants"],
    petsAllowed: ["petsallowed", "pets"],
    occupancyStatus: ["occupancystatus", "occupancy", "statusoccupied"],
    contactName: ["contactname", "contactperson"],
    contactPhone: ["contactphone", "phone", "mobile", "contact"],
    sellerEmail: ["selleremail", "owneremail", "owner", "seller"],
    videoUrl: ["videourl", "video"]
};

const toNumber = (value) => {
    if (value === undefined || value === null || value === "") return null;
    const cleaned = String(value).replace(/[^0-9.\-]/g, "");
    if (!cleaned) return null;
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : null;
};

const toBoolean = (value) => {
    if (value === undefined || value === null || value === "") return undefined;
    const v = String(value).trim().toLowerCase();
    if (["true", "yes", "1", "y"].includes(v)) return true;
    if (["false", "no", "0", "n"].includes(v)) return false;
    return undefined;
};

const normalizeListingType = (value) => {
    const v = String(value || "").toLowerCase().trim();
    if (["sale", "for sale", "sell", "buy"].includes(v)) return "sale";
    if (["rent", "for rent", "rental", "lease"].includes(v)) return "rent";
    return "";
};

const normalizePropertyType = (value) => {
    const v = String(value || "").toLowerCase().trim().replace(/[\s-]+/g, "_");
    const map = {
        house: "house",
        home: "house",
        apartment: "apartment",
        flat: "apartment",
        villa: "villa",
        commercial: "commercial",
        commercialspace: "commercial",
        office: "commercial",
        plot: "plot",
        land: "plot",
        farmhouse: "farmhouse",
        farm: "farmhouse"
    };
    return map[v] || (PROPERTY_TYPES.includes(v) ? v : "");
};

const normalizeAreaUnit = (value) => {
    const v = String(value || "").toLowerCase().trim().replace(/\./g, "").replace(/\s+/g, " ");
    const map = {
        sqft: "sqft",
        "sq ft": "sqft",
        sqfts: "sqft",
        sqm: "sqm",
        "sq m": "sqm",
        marla: "marla",
        marlas: "marla",
        kanal: "kanal",
        kanals: "kanal"
    };
    return map[v] || (AREA_UNITS.includes(v) ? v : "");
};

const parseRows = (buffer) => {
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) return { headers: [], rows: [] };
    const sheet = workbook.Sheets[sheetName];
    const raw = XLSX.utils.sheet_to_json(sheet, { defval: "", raw: false });
    if (!raw.length) return { headers: [], rows: [] };

    const headers = Object.keys(raw[0]);
    const headerMap = {};
    headers.forEach((header) => {
        const normalized = normalizeHeader(header);
        Object.entries(HEADER_ALIASES).forEach(([field, aliases]) => {
            if (aliases.includes(normalized) && headerMap[field] === undefined) {
                headerMap[field] = header;
            }
        });
    });

    const rows = raw.map((row, index) => {
        const get = (field) => {
            const header = headerMap[field];
            return header ? row[header] : undefined;
        };
        return {
            rowNumber: index + 2, // +2: header row + 1-based
            title: String(get("title") || "").trim(),
            description: String(get("description") || "").trim(),
            propertyType: normalizePropertyType(get("propertyType")),
            listingType: normalizeListingType(get("listingType")),
            price: toNumber(get("price")),
            city: String(get("city") || "").trim(),
            areaLocation: String(get("areaLocation") || "").trim(),
            address: String(get("address") || "").trim(),
            sectorBlock: String(get("sectorBlock") || "").trim(),
            bedrooms: toNumber(get("bedrooms")),
            bathrooms: toNumber(get("bathrooms")),
            areaValue: toNumber(get("areaValue")),
            areaUnit: normalizeAreaUnit(get("areaUnit")),
            condition: CONDITIONS.includes(String(get("condition") || "").toLowerCase())
                ? String(get("condition")).toLowerCase()
                : "good",
            furnishing: FURNISHING.includes(String(get("furnishing") || "").toLowerCase())
                ? String(get("furnishing")).toLowerCase()
                : undefined,
            parking: toBoolean(get("parking")),
            balcony: toBoolean(get("balcony")),
            garden: toBoolean(get("garden")),
            kitchens: toNumber(get("kitchens")),
            securityDeposit: toNumber(get("securityDeposit")),
            advanceRent: toNumber(get("advanceRent")),
            maintenanceCharges: toNumber(get("maintenanceCharges")),
            availableFrom: get("availableFrom") || undefined,
            tenantPreference: TENANT_PREFERENCE.includes(String(get("tenantPreference") || "").toLowerCase())
                ? String(get("tenantPreference")).toLowerCase()
                : undefined,
            petsAllowed: toBoolean(get("petsAllowed")),
            occupancyStatus: OCCUPANCY.includes(String(get("occupancyStatus") || "").toLowerCase())
                ? String(get("occupancyStatus")).toLowerCase()
                : undefined,
            contactName: String(get("contactName") || "").trim(),
            contactPhone: String(get("contactPhone") || "").trim(),
            sellerEmail: String(get("sellerEmail") || "").trim().toLowerCase(),
            videoUrl: String(get("videoUrl") || "").trim()
        };
    });

    return { headers, rows };
};

const validateRow = (row) => {
    const errors = [];
    if (row.title.length < 5) errors.push("Title must be at least 5 characters.");
    if (row.description.length < 20) errors.push("Description must be at least 20 characters.");
    if (!PROPERTY_TYPES.includes(row.propertyType)) errors.push("Invalid or missing property type.");
    if (!LISTING_TYPES.includes(row.listingType)) errors.push("Listing type must be sale or rent.");
    if (row.price === null || row.price <= 0) errors.push("Price must be a positive number.");
    if (!row.city) errors.push("City is required.");
    if (!row.areaLocation) errors.push("Area/location is required.");
    if (!row.address) errors.push("Address is required.");
    if (row.areaValue === null || row.areaValue <= 0) errors.push("Area value must be a positive number.");
    if (!AREA_UNITS.includes(row.areaUnit)) errors.push("Area unit must be sqft, sqm, marla, or kanal.");
    if (row.bedrooms !== null && row.bedrooms < 0) errors.push("Bedrooms cannot be negative.");
    if (row.bathrooms !== null && row.bathrooms < 0) errors.push("Bathrooms cannot be negative.");
    if (row.listingType === "rent" && row.securityDeposit !== null && row.securityDeposit < 0) {
        errors.push("Security deposit cannot be negative.");
    }
    return errors;
};

const buildPropertyDoc = (row, sellerId) => {
    const doc = {
        title: row.title.slice(0, 150),
        description: row.description.slice(0, 10000),
        propertyType: row.propertyType,
        listingType: row.listingType,
        price: row.price,
        condition: row.condition,
        location: {
            city: row.city,
            area: row.areaLocation,
            sectorBlock: row.sectorBlock || "",
            address: row.address,
            googleMapsUrl: ""
        },
        bedrooms: row.bedrooms ?? 0,
        bathrooms: row.bathrooms ?? 0,
        area: { value: row.areaValue, unit: row.areaUnit },
        amenities: [],
        images: [],
        seller: sellerId,
        status: "pending"
    };

    const features = {};
    if (row.kitchens !== null) features.kitchens = row.kitchens;
    if (row.furnishing) features.furnishing = row.furnishing;
    if (row.parking !== undefined) features.parking = row.parking;
    if (row.balcony !== undefined) features.balcony = row.balcony;
    if (row.garden !== undefined) features.garden = row.garden;
    if (Object.keys(features).length) doc.propertyFeatures = features;

    if (row.listingType === "rent") {
        const rentalDetails = {};
        if (row.securityDeposit !== null) rentalDetails.securityDeposit = row.securityDeposit;
        if (row.advanceRent !== null) rentalDetails.advanceRent = row.advanceRent;
        if (row.maintenanceCharges !== null) rentalDetails.maintenanceCharges = row.maintenanceCharges;
        if (Object.keys(rentalDetails).length) doc.rentalDetails = rentalDetails;

        const rentalPreferences = {};
        if (row.tenantPreference) rentalPreferences.tenantPreference = row.tenantPreference;
        if (row.petsAllowed !== undefined) rentalPreferences.petsAllowed = row.petsAllowed;
        if (row.occupancyStatus) rentalPreferences.occupancyStatus = row.occupancyStatus;
        if (Object.keys(rentalPreferences).length) doc.rentalPreferences = rentalPreferences;
    }

    const contactDetails = {};
    if (row.contactName) contactDetails.name = row.contactName;
    if (row.contactPhone) contactDetails.phone = row.contactPhone;
    if (Object.keys(contactDetails).length) doc.contactDetails = contactDetails;

    if (row.videoUrl) doc.videoUrl = row.videoUrl;

    return doc;
};

const resolveSellers = async (rows, fallbackSellerId) => {
    const emails = [...new Set(rows.map((r) => r.sellerEmail).filter(Boolean))];
    const sellerMap = new Map();
    if (emails.length) {
        const users = await User.find({
            email: { $in: emails },
            role: "seller",
            accountStatus: "active"
        })
            .select("_id email")
            .lean();
        users.forEach((u) => sellerMap.set(u.email, u._id));
    }

    let fallbackSeller = null;
    if (fallbackSellerId && mongoose.Types.ObjectId.isValid(fallbackSellerId)) {
        fallbackSeller = await User.findOne({
            _id: fallbackSellerId,
            role: "seller",
            accountStatus: "active"
        })
            .select("_id")
            .lean();
    }

    return { sellerMap, fallbackSeller };
};

const findDuplicatesInDb = async (rows) => {
    const duplicates = new Set();
    const candidates = rows.filter((r) => r.title && r.city && r.price !== null);
    if (!candidates.length) return duplicates;

    const conditions = candidates.map((r) => ({
        title: new RegExp(`^${r.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
        "location.city": new RegExp(`^${r.city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
        price: r.price
    }));

    const existing = await Property.find({ $or: conditions })
        .select("title location.city price")
        .lean();

    const existingKeys = new Set(
        existing.map((p) =>
            `${String(p.title || "").toLowerCase()}|${String(p.location?.city || "").toLowerCase()}|${p.price}`
        )
    );

    candidates.forEach((r) => {
        const key = `${r.title.toLowerCase()}|${r.city.toLowerCase()}|${r.price}`;
        if (existingKeys.has(key)) duplicates.add(r.rowNumber);
    });

    return duplicates;
};

const analyzeWorkbook = async (buffer, fallbackSellerId) => {
    const { headers, rows } = parseRows(buffer);
    if (!rows.length) {
        return { error: "No data rows found in the Excel file." };
    }

    const requiredHeaders = ["title", "description", "propertyType", "listingType", "price", "city", "areaLocation", "address", "areaValue", "areaUnit"];
    const missingFields = requiredHeaders.filter((field) =>
        rows.every((r) => {
            const value = r[field];
            return value === undefined || value === null || value === "";
        })
    );

    const { sellerMap, fallbackSeller } = await resolveSellers(rows, fallbackSellerId);
    const dbDuplicates = await findDuplicatesInDb(rows);

    const seen = new Set();
    const analyzed = rows.map((row) => {
        const errors = validateRow(row);
        const key = `${row.title.toLowerCase()}|${row.city.toLowerCase()}|${row.price}`;
        let duplicate = dbDuplicates.has(row.rowNumber);
        if (seen.has(key)) {
            duplicate = true;
            errors.push("Duplicate row inside the file.");
        }
        seen.add(key);

        let sellerId = null;
        if (row.sellerEmail) {
            sellerId = sellerMap.get(row.sellerEmail) || null;
            if (!sellerId) errors.push(`Seller email "${row.sellerEmail}" not found or not an active seller.`);
        } else if (fallbackSeller) {
            sellerId = fallbackSeller._id;
        } else {
            errors.push("Seller email is required (or provide a default seller).");
        }

        return {
            rowNumber: row.rowNumber,
            valid: errors.length === 0 && !duplicate,
            duplicate,
            errors,
            sellerId,
            summary: {
                title: row.title,
                type: row.propertyType,
                listing: row.listingType,
                price: row.price,
                city: row.city,
                area: row.areaLocation,
                seller: row.sellerEmail || "(default)"
            },
            data: row
        };
    });

    return {
        totalRows: analyzed.length,
        validCount: analyzed.filter((r) => r.valid).length,
        errorCount: analyzed.filter((r) => !r.valid).length,
        duplicateCount: analyzed.filter((r) => r.duplicate).length,
        missingFields,
        rows: analyzed
    };
};

const previewImport = async (req, res) => {
    try {
        if (!req.file?.buffer) {
            return res.status(400).json({ success: false, message: "Please upload an Excel file." });
        }
        const result = await analyzeWorkbook(req.file.buffer, req.query.sellerId);
        if (result.error) {
            return res.status(400).json({ success: false, message: result.error });
        }
        return res.json({ success: true, ...result });
    } catch (error) {
        console.error("Excel preview failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to read the Excel file." });
    }
};

const importProperties = async (req, res) => {
    try {
        if (!req.file?.buffer) {
            return res.status(400).json({ success: false, message: "Please upload an Excel file." });
        }
        const analysis = await analyzeWorkbook(req.file.buffer, req.query.sellerId);
        if (analysis.error) {
            return res.status(400).json({ success: false, message: analysis.error });
        }

        const validRows = analysis.rows.filter((r) => r.valid);
        const docs = validRows.map((r) => buildPropertyDoc(r.data, r.sellerId));
        const created = await Property.insertMany(docs, { ordered: false });

        return res.json({
            success: true,
            message: `Imported ${created.length} propert${created.length === 1 ? "y" : "ies"}. All records are pending approval.`,
            imported: created.length,
            failed: analysis.rows.length - created.length,
            totalRows: analysis.totalRows,
            rows: analysis.rows.map((r) => ({
                rowNumber: r.rowNumber,
                valid: r.valid,
                duplicate: r.duplicate,
                errors: r.errors,
                summary: r.summary
            }))
        });
    } catch (error) {
        console.error("Excel import failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to import properties." });
    }
};

module.exports = {
    excelUploadMiddleware,
    previewImport,
    importProperties
};
