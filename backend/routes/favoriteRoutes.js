
const express = require("express");
const router = express.Router();

const {
    addFavorite,
    getMyFavorites,
    removeFavorite
} = require("../controllers/favoriteController");

const { protect, authorize } = require("../middleware/authMiddleware");

router.use(protect, authorize("buyer"));

router.post("/", addFavorite);
router.get("/", getMyFavorites);
router.delete("/:propertyId", removeFavorite);

module.exports = router;
