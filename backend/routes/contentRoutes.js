const express = require("express");
const router = express.Router();
const {
    getPublicBlogs,
    getPublicServices,
    getBlogBySlug
} = require("../controllers/contentController");

router.get("/blogs", getPublicBlogs);
router.get("/blogs/:slug", getBlogBySlug);
router.get("/services", getPublicServices);

module.exports = router;
