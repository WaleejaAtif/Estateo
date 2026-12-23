
const { authorize } = require("./authMiddleware");

const sellerOnly = authorize("seller");
const sellerOrAdmin = authorize("seller", "admin");
const adminOnly = authorize("admin");
const agentOnly = authorize("agent");
const agentOrAdmin = authorize("agent", "admin");

module.exports = {
    sellerOnly,
    sellerOrAdmin,
    adminOnly,
    agentOnly,
    agentOrAdmin
};
