const mongoose = require("mongoose");

const blogSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true, maxlength: 180 },
        slug: { type: String, required: true, unique: true, index: true },
        description: { type: String, required: true, trim: true, maxlength: 500 },
        content: { type: String, required: true, trim: true },
        author: { type: String, required: true, trim: true, maxlength: 120 },
        category: { type: String, required: true, trim: true, maxlength: 100 },
        tags: { type: [String], default: [] },
        coverImage: { type: String, default: "" },
        coverImagePublicId: { type: String, default: "" },
        readTime: { type: String, default: "" },
        takeaways: { type: [String], default: [] },
        status: {
            type: String,
            enum: ["draft", "published"],
            default: "draft",
            index: true
        },
        publishedAt: { type: Date, default: null }
    },
    { timestamps: true }
);

module.exports = mongoose.models.Blog || mongoose.model("Blog", blogSchema);
