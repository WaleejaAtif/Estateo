const express = require("express");
const {
    getMyConversations,
    getConversationMessages,
    sendMessage,
    startConversation
} = require("../controllers/messageController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.post("/", startConversation);
router.get("/", getMyConversations);
router.get("/:id/messages", getConversationMessages);
router.post("/:id/messages", sendMessage);

module.exports = router;
