const Blog = require("../models/Blog");
const Service = require("../models/Service");
const { defaultBlogs, defaultServices } = require("../content/defaultContent");
const {
    uploadContentImageToCloudinary,
    deleteCloudinaryImage
} = require("../middleware/uploadMiddleware");

const migrationId = "initial-public-content-v1";

const validationError = (message) => {
    const error = new Error(message);
    error.statusCode = 400;
    return error;
};

const insertDefaultIfMissing = async (model, record) => {
    try {
        await model.updateOne(
            { slug: record.slug },
            { $setOnInsert: record },
            { upsert: true }
        );
    } catch (error) {
        if (error.code !== 11000) throw error;
    }
};

const ensureDefaultContent = async () => {
    const migrations = Blog.db.collection("systemcontentmigrations");
    if (await migrations.findOne({ _id: migrationId })) return;

    await Promise.all([
        ...defaultBlogs.map((blog) => insertDefaultIfMissing(Blog, blog)),
        ...defaultServices.map((service) => insertDefaultIfMissing(Service, service))
    ]);

    try {
        await migrations.insertOne({ _id: migrationId, completedAt: new Date() });
    } catch (error) {
        if (error.code !== 11000) throw error;
    }
};

const parseTags = (value) => {
    if (Array.isArray(value)) return value.map((tag) => String(tag).trim()).filter(Boolean);
    return String(value || "")
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean);
};

const slugify = (value) =>
    String(value || "")
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

const parseBoolean = (value) =>
    value === true || value === "true" || value === "1";

const parseStringArray = (value) => {
    if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
    return String(value || "")
        .split(/\r?\n/)
        .map((item) => item.trim())
        .filter(Boolean);
};

const contentModels = {
    blog: { model: Blog, imageUrlField: "coverImage", imageIdField: "coverImagePublicId" },
    service: { model: Service, imageUrlField: "image", imageIdField: "imagePublicId" }
};

const respondWithError = (res, status, message) =>
    res.status(status).json({ success: false, message });

const removeUploadedImage = async (publicId, context) => {
    if (!publicId) return null;
    try {
        await deleteCloudinaryImage(publicId);
        return null;
    } catch (error) {
        console.error(`${context} image cleanup failed:`, error.message);
        return "Content was saved, but an older Cloudinary image could not be removed.";
    }
};

const getPublicBlogs = async (req, res, next) => {
    try {
        await ensureDefaultContent();
        const blogs = await Blog.find({ status: "published" })
            .sort({ publishedAt: -1, createdAt: -1 })
            .lean();
        return res.json({ success: true, blogs });
    } catch (error) {
        return next(error);
    }
};

const getPublicServices = async (req, res, next) => {
    try {
        await ensureDefaultContent();
        const services = await Service.find({ isActive: true })
            .sort({ displayOrder: 1, createdAt: 1 })
            .lean();
        return res.json({ success: true, services });
    } catch (error) {
        return next(error);
    }
};

const getAdminContent = (kind) => async (req, res, next) => {
    try {
        await ensureDefaultContent();
        const { model } = contentModels[kind];
        const sort = kind === "service"
            ? { displayOrder: 1, createdAt: 1 }
            : { updatedAt: -1 };
        const records = await model.find({}).sort(sort).lean();
        return res.json({ success: true, [kind === "blog" ? "blogs" : "services"]: records });
    } catch (error) {
        return next(error);
    }
};

const getBlogBySlug = async (req, res, next) => {
    try {
        await ensureDefaultContent();
        const blog = await Blog.findOne({ slug: req.params.slug, status: "published" }).lean();
        if (!blog) return respondWithError(res, 404, "Published blog not found.");
        return res.json({ success: true, blog });
    } catch (error) {
        return next(error);
    }
};

const buildContentPayload = (kind, body, existing = null) => {
    const payload = {};
    const assignString = (field, maxLength) => {
        if (body[field] !== undefined) {
            const value = String(body[field]).trim();
            if (value.length > maxLength) {
                throw validationError(`${field} must be ${maxLength} characters or fewer.`);
            }
            payload[field] = value;
        }
    };

    assignString("title", 180);
    if (payload.title) {
        payload.slug = slugify(payload.title);
        if (!payload.slug) throw validationError("Title must contain letters or numbers.");
    }
    assignString("description", kind === "blog" ? 500 : 1000);
    assignString("content", 100000);
    assignString("author", 120);
    assignString("category", 100);
    assignString("coverImage", 2000);
    assignString("image", 2000);
    assignString("tag", 100);
    assignString("ctaLabel", 100);
    assignString("ctaTo", 300);
    assignString("readTime", 40);

    if (body.tags !== undefined) payload.tags = parseTags(body.tags);
    if (body.takeaways !== undefined) payload.takeaways = parseStringArray(body.takeaways);
    if (body.deliverables !== undefined) payload.deliverables = parseStringArray(body.deliverables);
    if (body.displayOrder !== undefined) {
        const order = Number(body.displayOrder);
        if (!Number.isInteger(order) || order < 0) {
            throw validationError("Display order must be a non-negative whole number.");
        }
        payload.displayOrder = order;
    }
    if (body.isActive !== undefined) payload.isActive = parseBoolean(body.isActive);
    if (body.status !== undefined) {
        if (!["draft", "published"].includes(body.status)) {
            throw validationError("Blog status must be draft or published.");
        }
        payload.status = body.status;
        payload.publishedAt = body.status === "published"
            ? existing?.publishedAt || new Date()
            : null;
    }

    const requiredFields = kind === "blog"
        ? ["title", "description", "content", "author", "category"]
        : ["title", "description"];
    for (const field of requiredFields) {
        if (!existing && !payload[field]) throw validationError(`${field} is required.`);
    }
    return payload;
};

const createContent = (kind) => async (req, res, next) => {
    let uploadedImage;
    try {
        const { model, imageUrlField, imageIdField } = contentModels[kind];
        const payload = buildContentPayload(kind, req.body || {});
        if (req.file) {
            uploadedImage = await uploadContentImageToCloudinary(req.file.buffer, kind);
            payload[imageUrlField] = uploadedImage.secure_url;
            payload[imageIdField] = uploadedImage.public_id;
        }
        if (kind === "blog" && payload.status === undefined) payload.status = "draft";
        const record = await model.create(payload);
        return res.status(201).json({
            success: true,
            message: `${kind === "blog" ? "Blog" : "Service"} created.`,
            [kind]: record
        });
    } catch (error) {
        await removeUploadedImage(uploadedImage?.public_id, "Unused content");
        if (error.statusCode === 400) {
            return respondWithError(res, 400, error.message);
        }
        return next(error);
    }
};

const updateContent = (kind) => async (req, res, next) => {
    let uploadedImage;
    let saved = false;
    try {
        const { model, imageUrlField, imageIdField } = contentModels[kind];
        const record = await model.findById(req.params.id);
        if (!record) return respondWithError(res, 404, `${kind === "blog" ? "Blog" : "Service"} not found.`);
        const payload = buildContentPayload(kind, req.body || {}, record);
        const previousImageId = record[imageIdField];
        if (req.file) {
            uploadedImage = await uploadContentImageToCloudinary(req.file.buffer, kind);
            payload[imageUrlField] = uploadedImage.secure_url;
            payload[imageIdField] = uploadedImage.public_id;
        }
        Object.assign(record, payload);
        await record.save();
        saved = true;
        const warning = uploadedImage && previousImageId && previousImageId !== uploadedImage.public_id
            ? await removeUploadedImage(previousImageId, "Replaced content")
            : null;
        return res.json({
            success: true,
            message: `${kind === "blog" ? "Blog" : "Service"} updated.`,
            [kind]: record,
            ...(warning ? { warning } : {})
        });
    } catch (error) {
        if (!saved) await removeUploadedImage(uploadedImage?.public_id, "Unused content");
        if (error.statusCode === 400) {
            return respondWithError(res, 400, error.message);
        }
        return next(error);
    }
};

const updateContentState = (kind) => async (req, res, next) => {
    try {
        const { model } = contentModels[kind];
        let update;
        if (kind === "blog") {
            if (!["draft", "published"].includes(req.body?.status)) {
                return respondWithError(res, 400, "Blog status must be draft or published.");
            }
            const existing = await model.findById(req.params.id);
            if (!existing) return respondWithError(res, 404, "Blog not found.");
            update = {
                status: req.body.status,
                publishedAt: req.body.status === "published"
                    ? existing.publishedAt || new Date()
                    : null
            };
        } else {
            if (typeof req.body?.isActive !== "boolean") {
                return respondWithError(res, 400, "isActive must be true or false.");
            }
            update = { isActive: req.body.isActive };
        }
        const record = await model.findByIdAndUpdate(req.params.id, update, {
            new: true,
            runValidators: true
        });
        if (!record) return respondWithError(res, 404, `${kind === "blog" ? "Blog" : "Service"} not found.`);
        return res.json({ success: true, [kind]: record });
    } catch (error) {
        return next(error);
    }
};

const deleteContent = (kind) => async (req, res, next) => {
    try {
        const { model, imageIdField } = contentModels[kind];
        const record = await model.findByIdAndDelete(req.params.id);
        if (!record) return respondWithError(res, 404, `${kind === "blog" ? "Blog" : "Service"} not found.`);
        let warning;
        if (record[imageIdField]) {
            try {
                await deleteCloudinaryImage(record[imageIdField]);
            } catch (error) {
                console.error("Content image cleanup failed:", error.message);
                warning = "Content was deleted, but its Cloudinary image could not be removed.";
            }
        }
        return res.json({
            success: true,
            message: `${kind === "blog" ? "Blog" : "Service"} deleted.`,
            ...(warning ? { warning } : {})
        });
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    getPublicBlogs,
    getPublicServices,
    getBlogBySlug,
    getAdminBlogs: getAdminContent("blog"),
    getAdminServices: getAdminContent("service"),
    createBlog: createContent("blog"),
    updateBlog: updateContent("blog"),
    updateBlogStatus: updateContentState("blog"),
    deleteBlog: deleteContent("blog"),
    createService: createContent("service"),
    updateService: updateContent("service"),
    updateServiceStatus: updateContentState("service"),
    deleteService: deleteContent("service"),
    buildContentPayload,
    slugify,
    ensureDefaultContent
};
