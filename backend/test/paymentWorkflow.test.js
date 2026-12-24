const assert = require("node:assert/strict");
const { after, afterEach, test } = require("node:test");
const mongoose = require("mongoose");
const Payment = require("../models/Payment");
const PaymentPlan = require("../models/PaymentPlan");
const PaymentAgreement = require("../models/PaymentAgreement");
const SellerReceivingDetails = require("../models/SellerReceivingDetails");
const Agent = require("../models/Agent");
const AgentAssignment = require("../models/AgentAssignment");
const User = require("../models/User");
const notificationService = require("../services/notificationService");

let activeNotifications = [];
notificationService.createNotification = async (payload) => {
  activeNotifications.push(payload);
  return payload;
};
const paymentController = require("../controllers/paymentController");

const originalMethods = {
  paymentCreate: Payment.create,
  paymentFindById: Payment.findById,
  paymentFindOne: Payment.findOne,
  paymentPlanFindById: PaymentPlan.findById,
  agreementFindOne: PaymentAgreement.findOne,
  receivingFindOne: SellerReceivingDetails.findOne,
  agentFind: Agent.find,
  assignmentFind: AgentAssignment.find,
  userFind: User.find,
  startSession: mongoose.startSession,
  createNotification: notificationService.createNotification,
};

const makeQuery = (getValue) => {
  const query = {
    select() {
      return this;
    },
    populate() {
      return this;
    },
    sort() {
      return this;
    },
    skip() {
      return this;
    },
    limit() {
      return this;
    },
    async lean() {
      return getValue();
    },
    async session() {
      return getValue();
    },
    then(resolve, reject) {
      return Promise.resolve(getValue()).then(resolve, reject);
    },
  };
  return query;
};

const makeResponse = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

const makeHarness = () => {
  const buyerId = new mongoose.Types.ObjectId();
  const sellerId = new mongoose.Types.ObjectId();
  const agentId = new mongoose.Types.ObjectId();
  const agentUserId = new mongoose.Types.ObjectId();
  const propertyId = new mongoose.Types.ObjectId();
  const dealId = new mongoose.Types.ObjectId();
  const planId = new mongoose.Types.ObjectId();
  const agreementId = new mongoose.Types.ObjectId();
  const installments = [
    { _id: new mongoose.Types.ObjectId(), label: "Down Payment", amount: 400, dueDate: new Date("2026-01-01"), status: "pending" },
    { _id: new mongoose.Types.ObjectId(), label: "Installment 1", amount: 600, dueDate: new Date("2026-02-01"), status: "pending" },
  ];
  installments.id = (id) => installments.find((item) => String(item._id) === String(id));
  const plan = {
    _id: planId,
    agreement: agreementId,
    deal: dealId,
    property: propertyId,
    buyer: buyerId,
    seller: sellerId,
    agent: agentId,
    totalAmount: 1000,
    currency: "PKR",
    status: "active",
    installments,
    sellerPayout: { status: "pending", amount: 0 },
    async save() {},
  };
  const agreement = {
    _id: agreementId,
    paymentPlan: planId,
    buyer: buyerId,
    seller: sellerId,
    status: "agreed",
    agreedProposal: { type: "installments", totalAmount: 1000 },
  };
  const payments = [];
  const notifications = [];
  activeNotifications = notifications;

  Payment.create = async (data) => {
    const payment = {
      _id: new mongoose.Types.ObjectId(),
      ...data,
      async save() {},
    };
    payments.push(payment);
    return payment;
  };
  Payment.findOne = (filter) =>
    makeQuery(() => {
      if (filter.$or) {
        return payments.find((item) =>
          filter.$or.some((condition) => {
            if (condition.referenceKey) {
              return item.referenceKey === condition.referenceKey;
            }
            const pattern = new RegExp(
              condition.transactionReference.$regex,
              condition.transactionReference.$options
            );
            return pattern.test(item.transactionReference || "");
          })
        ) || null;
      }
      if (filter.referenceKey) {
        return payments.find((item) => item.referenceKey === filter.referenceKey) || null;
      }
      if (filter._id) {
        return payments.find(
          (item) => String(item._id) === String(filter._id) && item.status === filter.status
        ) || null;
      }
      return payments.find(
        (item) =>
          String(item.paymentPlan) === String(filter.paymentPlan) &&
          String(item.installment) === String(filter.installment) &&
          item.status === filter.status
      ) || null;
    });
  Payment.findById = (id) =>
    makeQuery(() => payments.find((item) => String(item._id) === String(id)) || null);
  PaymentPlan.findById = () => makeQuery(() => plan);
  PaymentAgreement.findOne = () => makeQuery(() => agreement);
  SellerReceivingDetails.findOne = () =>
    makeQuery(() => ({
      methods: [{
        method: "bank_transfer",
        accountTitle: "Estate Seller",
        bankName: "Example Bank",
        accountNumber: "123",
        isActive: true,
      }],
    }));
  Agent.find = () => makeQuery(() => [{ user: agentUserId }]);
  AgentAssignment.find = () => makeQuery(() => []);
  User.find = () => makeQuery(() => [{ _id: new mongoose.Types.ObjectId() }]);
  mongoose.startSession = async () => ({
    async withTransaction(callback) {
      await callback();
    },
    async endSession() {},
  });
  return {
    buyerId,
    sellerId,
    agentUserId,
    plan,
    payments,
    notifications,
  };
};

afterEach(() => {
  Payment.create = originalMethods.paymentCreate;
  Payment.findById = originalMethods.paymentFindById;
  Payment.findOne = originalMethods.paymentFindOne;
  PaymentPlan.findById = originalMethods.paymentPlanFindById;
  PaymentAgreement.findOne = originalMethods.agreementFindOne;
  SellerReceivingDetails.findOne = originalMethods.receivingFindOne;
  Agent.find = originalMethods.agentFind;
  AgentAssignment.find = originalMethods.assignmentFind;
  User.find = originalMethods.userFind;
  mongoose.startSession = originalMethods.startSession;
  notificationService.createNotification = originalMethods.createNotification;
});

after(() => {
  notificationService.createNotification = originalMethods.createNotification;
});

test("buyer proof is pending and uses the agreed installment amount", async () => {
  const harness = makeHarness();
  const outOfOrder = makeResponse();
  await paymentController.createPayment(
    {
      user: { _id: harness.buyerId, role: "buyer" },
      body: {
        paymentPlan: String(harness.plan._id),
        installment: String(harness.plan.installments[1]._id),
        method: "bank_transfer",
        transactionReference: "TXN-LATER",
      },
    },
    outOfOrder
  );
  assert.equal(outOfOrder.statusCode, 409);

  const response = makeResponse();

  await paymentController.createPayment(
    {
      user: { _id: harness.buyerId, role: "buyer" },
      body: {
        paymentPlan: String(harness.plan._id),
        installment: String(harness.plan.installments[0]._id),
        amount: 1,
        method: "bank_transfer",
        transactionReference: "TXN-100",
      },
    },
    response
  );

  assert.equal(response.statusCode, 201);
  assert.equal(harness.payments.length, 1);
  assert.equal(harness.payments[0].amount, 400);
  assert.equal(harness.payments[0].status, "pending");
  assert.equal(harness.plan.installments[0].status, "pending");
  assert.equal(harness.notifications.length, 4);
});

test("seller confirmation settles the installment; rejection leaves balance unchanged", async () => {
  const harness = makeHarness();
  const submit = async (installmentIndex, reference) => {
    const response = makeResponse();
    await paymentController.createPayment(
      {
        user: { _id: harness.buyerId, role: "buyer" },
        body: {
          paymentPlan: String(harness.plan._id),
          installment: String(harness.plan.installments[installmentIndex]._id),
          method: "bank_transfer",
          transactionReference: reference,
        },
      },
      response
    );
    assert.equal(response.statusCode, 201);
    return response.body.payment;
  };

  const firstPayment = await submit(0, "TXN-FIRST");
  const confirmResponse = makeResponse();
  await paymentController.reviewPayment(
    {
      params: { id: String(firstPayment._id) },
      user: { _id: harness.sellerId, role: "seller" },
      body: { action: "confirm" },
    },
    confirmResponse
  );
  assert.equal(confirmResponse.statusCode, 200);
  assert.equal(harness.plan.installments[0].status, "paid");
  assert.equal(harness.plan.installments[1].status, "pending");
  assert.equal(harness.payments[0].status, "paid");

  const duplicateReference = makeResponse();
  await paymentController.createPayment(
    {
      user: { _id: harness.buyerId, role: "buyer" },
      body: {
        paymentPlan: String(harness.plan._id),
        installment: String(harness.plan.installments[1]._id),
        method: "bank_transfer",
        transactionReference: "txn-first",
      },
    },
    duplicateReference
  );
  assert.equal(duplicateReference.statusCode, 409);

  const secondPayment = await submit(1, "TXN-SECOND");
  const rejectResponse = makeResponse();
  await paymentController.reviewPayment(
    {
      params: { id: String(secondPayment._id) },
      user: { _id: harness.sellerId, role: "seller" },
      body: { action: "reject", notes: "Receipt could not be matched." },
    },
    rejectResponse
  );
  assert.equal(rejectResponse.statusCode, 200);
  assert.equal(harness.payments[1].status, "failed");
  assert.equal(harness.plan.installments[1].status, "pending");
  assert.equal(harness.plan.status, "active");

  const retry = await submit(1, "TXN-RETRY");
  const adminConfirm = makeResponse();
  await paymentController.reviewPayment(
    {
      params: { id: String(retry._id) },
      user: { _id: new mongoose.Types.ObjectId(), role: "admin" },
      body: { action: "confirm" },
    },
    adminConfirm
  );
  assert.equal(adminConfirm.statusCode, 200);
  assert.equal(harness.plan.installments[1].status, "paid");
  assert.equal(harness.plan.status, "completed");
  assert.equal(harness.plan.sellerPayout.amount, harness.plan.totalAmount);
});

test("payment proof cannot be confirmed by another seller", async () => {
  const harness = makeHarness();
  const payment = {
    _id: new mongoose.Types.ObjectId(),
    paymentPlan: harness.plan._id,
    installment: harness.plan.installments[0]._id,
    seller: harness.sellerId,
    status: "pending",
    amount: 400,
    async save() {},
  };
  harness.payments.push(payment);

  const response = makeResponse();
  await paymentController.reviewPayment(
    {
      params: { id: String(payment._id) },
      user: { _id: new mongoose.Types.ObjectId(), role: "seller" },
      body: { action: "confirm" },
    },
    response
  );

  assert.equal(response.statusCode, 403);
  assert.equal(payment.status, "pending");
  assert.equal(harness.plan.installments[0].status, "pending");
});

test("seller receiving details are visible only to the buyer on the agreed plan", async () => {
  const harness = makeHarness();
  const allowed = makeResponse();
  await paymentController.getReceivingDetailsForPlan(
    {
      params: { planId: String(harness.plan._id) },
      user: { _id: harness.buyerId, role: "buyer" },
    },
    allowed
  );
  assert.equal(allowed.statusCode, 200);
  assert.equal(allowed.body.methods.length, 1);

  const denied = makeResponse();
  await paymentController.getReceivingDetailsForPlan(
    {
      params: { planId: String(harness.plan._id) },
      user: { _id: new mongoose.Types.ObjectId(), role: "buyer" },
    },
    denied
  );
  assert.equal(denied.statusCode, 403);
});
