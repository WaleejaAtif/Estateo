const express = require("express");
const router = express.Router();

const {
    createInvitation,
    listInvitations,
    resendInvitation,
    cancelInvitation,
    verifyInvitation,
    activateInvitation
} = require("../controllers/adminInvitationController");
const { protect, authorize } = require("../middleware/authMiddleware");
const { superAdminOnly } = require("../middleware/roleMiddleware");
const { listAdminActivity } = require("../controllers/adminActivityController");

router.post("/activate", activateInvitation);
router.post("/verify", verifyInvitation);
router.post("/", protect, superAdminOnly, createInvitation);
router.get("/activity", protect, authorize("admin", "super_admin"), listAdminActivity);
router.get("/", protect, superAdminOnly, listInvitations);
router.post("/:id/resend", protect, superAdminOnly, resendInvitation);
router.delete("/:id", protect, superAdminOnly, cancelInvitation);

module.exports = router;
