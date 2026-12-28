
const express = require("express");
const router = express.Router();

const {
  registerUser,
  loginUser,
  logoutUser,
  getMe,
  refreshAuthSession,
  forgotPassword,
  resetPassword
} = require("../controllers/authController");

const { protect } = require("../middleware/authMiddleware");

const validate = require("../middleware/validateMiddleware");

const {
  registerValidator,
  loginValidator,
  forgotPasswordValidator,
  resetPasswordValidator
} = require("../validators/authValidator");

// Register a new buyer or seller
router.post("/register", validate(registerValidator), registerUser);

// Login user
router.post("/login", validate(loginValidator), loginUser);

router.post(
  "/forgot-password",
  validate(forgotPasswordValidator),
  forgotPassword
);
router.post(
  "/reset-password",
  validate(resetPasswordValidator),
  resetPassword
);

// Logout user
router.post("/logout", logoutUser);
router.post("/activity", protect, refreshAuthSession);

// Get logged-in user
router.get("/me", protect, getMe);

module.exports = router;
