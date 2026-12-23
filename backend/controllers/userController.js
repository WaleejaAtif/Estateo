
const User = require("../models/User");
const bcrypt = require("bcryptjs");

// @desc    Get logged-in user's profile
// @route   GET /api/users/profile
// @access  Private
const getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    res.status(200).json({
      success: true,
      user
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch profile.",
      error: error.message
    });
  }
};

// @desc    Update logged-in user's profile
// @route   PUT /api/users/profile
// @access  Private
const updateUserProfile = async (req, res) => {
  try {
    const { name, phone, whatsapp, city, bio, profileImage } = req.body;

    if (
      (name !== undefined &&
        (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 50)) ||
      (phone !== undefined &&
        (typeof phone !== "string" || phone.trim().length < 7 || phone.trim().length > 20)) ||
      (whatsapp !== undefined &&
        (typeof whatsapp !== "string" ||
          (whatsapp.trim().length > 0 && whatsapp.trim().length < 7) ||
          whatsapp.trim().length > 20)) ||
      (city !== undefined &&
        (typeof city !== "string" || city.trim().length > 100)) ||
      (bio !== undefined &&
        (typeof bio !== "string" || bio.trim().length > 500)) ||
      (profileImage !== undefined && typeof profileImage !== "string")
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid profile details."
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    if (name !== undefined) user.name = name.trim();
    if (phone !== undefined) user.phone = phone.trim();
    if (whatsapp !== undefined) user.whatsapp = whatsapp.trim();
    if (city !== undefined) user.city = city.trim();
    if (bio !== undefined) user.bio = bio.trim();
    if (profileImage !== undefined) user.profileImage = profileImage;

    await user.save();

    res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      user
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to update profile.",
      error: error.message
    });
  }
};

// @desc    Change account password
// @route   PATCH /api/users/change-password
// @access  Private
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (
      typeof currentPassword !== "string" ||
      typeof newPassword !== "string" ||
      !currentPassword.trim() ||
      newPassword.length < 8 ||
      newPassword.length > 100 ||
      !/[A-Za-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword)
    ) {
      return res.status(400).json({
        success: false,
        message: "Provide your current password and a new password of at least 8 characters containing a letter and a number."
      });
    }

    const user = await User.findById(req.user._id).select("+password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Current password is incorrect."
      });
    }

    user.password = newPassword;
    await user.save();

    res.status(200).json({
      success: true,
      message: "Password changed successfully."
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to change password.",
      error: error.message
    });
  }
};

module.exports = {
  getUserProfile,
  updateUserProfile,
  changePassword
};
