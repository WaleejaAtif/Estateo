const express = require("express");
const router = express.Router();

router.use("/agreements", require("./paymentAgreementRoutes"));
router.use("/plans", require("./paymentPlanRoutes"));

module.exports = router;
