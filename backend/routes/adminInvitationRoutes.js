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
const { listAdminActivity } = require("../controllers/adminActivityController");

router.post("/activate", activateInvitation);
router.post("/verify", verifyInvitation);
router.post("/", protect, authorize("admin"), createInvitation);
router.get("/activity", protect, authorize("admin"), listAdminActivity);
router.get("/", protect, authorize("admin"), listInvitations);
router.post("/:id/resend", protect, authorize("admin"), resendInvitation);
router.delete("/:id", protect, authorize("admin"), cancelInvitation);

module.exports = router;
