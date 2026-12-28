const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  buildSchedule,
  validateProposal,
} = require("../controllers/paymentAgreementController");

test("approved installment schedule reconciles one-cent rounding to the agreed total", () => {
  const { proposal, error } = validateProposal({
    type: "installments",
    totalAmount: 1000,
    downPayment: 0,
    installmentCount: 3,
    installmentAmount: 333.33,
    frequency: "monthly",
  });

  assert.equal(error, undefined);
  const schedule = buildSchedule(proposal);

  assert.deepEqual(
    schedule.map((installment) => installment.amount),
    [333.33, 333.33, 333.34]
  );
  assert.equal(
    Math.round(schedule.reduce((total, installment) => total + installment.amount, 0) * 100),
    100000
  );
});

test("full-payment agreement produces a single installment for the full deal amount", () => {
  const { proposal, error } = validateProposal({
    type: "full_payment",
    totalAmount: 1250000,
  });

  assert.equal(error, undefined);
  assert.deepEqual(buildSchedule(proposal).map((installment) => ({
    label: installment.label,
    amount: installment.amount,
  })), [{ label: "Full Payment", amount: 1250000 }]);
});

test("installment proposal cannot differ from the agreed financed amount by more than one cent", () => {
  const { error } = validateProposal({
    type: "installments",
    totalAmount: 1000,
    downPayment: 0,
    installmentCount: 3,
    installmentAmount: 333.32,
    frequency: "monthly",
  });

  assert.match(error, /must equal total minus down payment/);
});
