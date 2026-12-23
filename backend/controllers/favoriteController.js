
const Favorite = require("../models/Favorite");
const Property = require("../models/Property");

// ADD PROPERTY TO FAVORITES
const addFavorite = async (req, res) => {
    try {
        const { propertyId } = req.body;

        if (!propertyId) {
            return res.status(400).json({
                success: false,
                message: "Property ID is required."
            });
        }

        const property = await Property.findOne({
            _id: propertyId,
            status: "approved"
        });

        if (!property) {
            return res.status(404).json({
                success: false,
                message: "Property not found or unavailable."
            });
        }

        const existing = await Favorite.findOne({
            user: req.user._id,
            property: propertyId
        });

        if (existing) {
            return res.status(409).json({
                success: false,
                message: "Property is already in your favorites."
            });
        }

        const favorite = await Favorite.create({
            user: req.user._id,
            property: propertyId
        });

        res.status(201).json({
            success: true,
            message: "Property added to favorites.",
            favorite
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// GET MY FAVORITES
const getMyFavorites = async (req, res) => {
    try {
        const favorites = await Favorite.find({
            user: req.user._id
        })
            .populate({
                path: "property",
                match: { status: "approved" },
                populate: [
                    {
                        path: "seller",
                        select: "name email phone"
                    },
                    {
                        path: "assignedAgent",
                        select: "name email phone whatsapp agentType profileImage status isVerified rating"
                    }
                ]
            })
            .sort({ createdAt: -1 });

        const visibleFavorites = favorites.filter(
            (favorite) => favorite.property !== null
        );

        res.status(200).json({
            success: true,
            count: visibleFavorites.length,
            favorites: visibleFavorites
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// REMOVE FROM FAVORITES
const removeFavorite = async (req, res) => {
    try {
        const favorite = await Favorite.findOneAndDelete({
            user: req.user._id,
            property: req.params.propertyId
        });

        if (!favorite) {
            return res.status(404).json({
                success: false,
                message: "Favorite property not found."
            });
        }

        res.status(200).json({
            success: true,
            message: "Property removed from favorites."
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

module.exports = {
    addFavorite,
    getMyFavorites,
    removeFavorite
};
