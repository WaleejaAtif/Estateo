
const { authorize } = require("./authMiddleware");

const sellerOnly = authorize("seller");
const sellerOrAdmin = authorize("seller", "admin", "super_admin");
const adminOnly = authorize("admin", "super_admin");
const superAdminOnly = authorize("super_admin");
const agentOnly = authorize("agent");
const agentOrAdmin = authorize("agent", "admin", "super_admin");

module.exports = {
    sellerOnly,
    sellerOrAdmin,
    adminOnly,
    superAdminOnly,
    agentOnly,
    agentOrAdmin
};
