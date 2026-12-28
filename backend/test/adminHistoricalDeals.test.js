const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const mongoose = require("mongoose");
const XLSX = require("xlsx");
const Deal = require("../models/Deal");
const Agent = require("../models/Agent");
const Property = require("../models/Property");
const Payment = require("../models/Payment");
const PaymentPlan = require("../models/PaymentPlan");
const PaymentAgreement = require("../models/PaymentAgreement");
const User = require("../models/User");
const { superAdminOnly } = require("../middleware/roleMiddleware");
const adminRoutes = require("../routes/adminRoutes");
const adminDealController = require("../controllers/adminDealController");

const original = {
  dealFind: Deal.find,
  dealCountDocuments: Deal.countDocuments,
  paymentFind: Payment.find,
  planFind: PaymentPlan.find,
  agreementFind: PaymentAgreement.find,
  propertyFind: Property.find,
  userFind: User.find,
  agentFind: Agent.find,
};

const makeResponse = () => ({
  statusCode: 200,
  headers: {},
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  setHeader(name, value) {
    this.headers[name] = value;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
  send(body) {
    this.body = body;
    return this;
  },
});

const makeQuery = (value) => ({
  populate() { return this; },
  sort() { return this; },
  skip() { return this; },
  limit() { return this; },
  select() { return this; },
  async lean() { return value; },
});

afterEach(() => {
  Deal.find = original.dealFind;
  Deal.countDocuments = original.dealCountDocuments;
  Payment.find = original.paymentFind;
  PaymentPlan.find = original.planFind;
  PaymentAgreement.find = original.agreementFind;
  Property.find = original.propertyFind;
  User.find = original.userFind;
  Agent.find = original.agentFind;
});

test("admin deal history query is restricted to completed deals from the last two months", async () => {
  let capturedFilter;
  Deal.find = (filter) => {
    capturedFilter = filter;
    return makeQuery([]);
  };
  Deal.countDocuments = async () => 0;

  const response = makeResponse();
  await adminDealController.getAdminDeals({ query: { status: "all" } }, response);

  assert.equal(response.statusCode, 200);
  assert.equal(capturedFilter.status, "completed");
  assert.ok(capturedFilter.$expr);
  const completionRange = capturedFilter.$expr.$and;
  assert.ok(completionRange[0].$gte[0].$ifNull);
  assert.ok(completionRange[0].$gte[1] instanceof Date);
  assert.ok(completionRange[1].$lte[1] instanceof Date);
  assert.equal(completionRange[1].$lte[0], completionRange[0].$gte[0]);
  const expectedFrom = new Date(completionRange[1].$lte[1]);
  const expectedDay = expectedFrom.getDate();
  expectedFrom.setDate(1);
  expectedFrom.setMonth(expectedFrom.getMonth() - 2);
  expectedFrom.setDate(Math.min(
    expectedDay,
    new Date(expectedFrom.getFullYear(), expectedFrom.getMonth() + 1, 0).getDate()
  ));
  assert.equal(completionRange[0].$gte[1].getTime(), expectedFrom.getTime());
});

test("super-admin workbook exports every status and keeps linked documents on the correct sheet", async () => {
  const dealIds = [new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId()];
  const propertyId = new mongoose.Types.ObjectId();
  const agentId = new mongoose.Types.ObjectId();
  const buyerId = new mongoose.Types.ObjectId();
  const sellerId = new mongoose.Types.ObjectId();
  const documents = [
    { _id: new mongoose.Types.ObjectId(), name: "Sale agreement.pdf", url: "https://res.cloudinary.com/estateo/agreement.pdf", uploadedAt: new Date("2026-10-01T10:00:00Z") },
    { _id: new mongoose.Types.ObjectId(), name: "Receipt.png", url: "https://res.cloudinary.com/estateo/receipt.png", uploadedAt: new Date("2026-10-02T10:00:00Z") },
  ];
  const deals = [
    {
      _id: dealIds[0], property: { _id: propertyId, title: "Green House", propertyType: "house", listingType: "sale", price: 5000000, area: { value: 10, unit: "marla" }, location: { city: "Lahore" } },
      agent: { _id: agentId, name: "Agent A" }, buyer: { _id: buyerId, name: "Buyer A" }, seller: { _id: sellerId, name: "Seller A" },
      status: "completed", createdAt: new Date("2026-09-01T10:00:00Z"), reviewedAt: new Date("2026-10-01T10:00:00Z"), dealValue: 4800000,
      documents, offers: [], history: [{ status: "completed", changedAt: new Date("2026-10-01T10:00:00Z"), note: "Approved" }],
    },
    { _id: dealIds[1], property: { _id: propertyId, title: "Flat", propertyType: "apartment", listingType: "rent" }, status: "cancelled", offers: [], history: [{ status: "cancelled", changedAt: new Date("2025-01-01"), note: "Withdrawn" }] },
    { _id: dealIds[2], property: { _id: propertyId, title: "Pending plot", propertyType: "plot" }, status: "pending_approval", offers: [], history: [] },
  ];
  const additionalDeals = Array.from({ length: 247 }, (_, index) => ({
    _id: new mongoose.Types.ObjectId(),
    property: { _id: propertyId, title: `Historical property ${index}` },
    status: ["rejected", "pending", "negotiation", "accepted", "in_progress"][index % 5],
    offers: [],
    history: [],
  }));
  const lastDealId = new mongoose.Types.ObjectId();
  const lastBatchDocument = {
    _id: new mongoose.Types.ObjectId(),
    name: "Archived title.pdf",
    url: "https://res.cloudinary.com/estateo/archived.pdf",
    uploadedAt: new Date("2024-01-02T10:00:00Z"),
  };
  const allDeals = [
    ...deals,
    ...additionalDeals,
    {
      _id: lastDealId,
      property: { _id: propertyId, title: "Archived property" },
      status: "archived_status",
      documents: [lastBatchDocument],
      offers: [],
      history: [],
    },
  ];

  Deal.find = () => ({
    populate() { return this; },
    lean() { return this; },
    cursor() {
      return {
        async *[Symbol.asyncIterator]() {
          for (const deal of allDeals) yield deal;
        },
      };
    },
  });
  Payment.find = (filter) => makeQuery([
    { deal: dealIds[0], method: "bank_transfer", amount: 4800000, currency: "PKR", status: "paid", transactionReference: "BANK-001" },
  ]);
  PaymentPlan.find = () => makeQuery([]);
  PaymentAgreement.find = (filter) => makeQuery([
    { deal: dealIds[0], status: "agreed", agreedProposal: { type: "full_payment", totalAmount: 4800000 } },
  ]);

  const response = makeResponse();
  await adminDealController.exportHistoricalDeals({}, response);

  assert.equal(response.statusCode, 200);
  assert.equal(response.headers["Content-Type"], "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  assert.match(response.headers["Content-Disposition"], /attachment; filename="estateo-historical-deals-/);
  assert.equal(response.headers["X-Export-Deal-Count"], "251");
  assert.equal(response.headers["X-Export-Document-Count"], "3");
  assert.ok(Buffer.isBuffer(response.body));

  const workbook = XLSX.read(response.body, { type: "buffer", cellStyles: true });
  assert.deepEqual(workbook.SheetNames, ["Deals", "Documents"]);
  const dealRows = XLSX.utils.sheet_to_json(workbook.Sheets.Deals, { header: 1 });
  const documentRows = XLSX.utils.sheet_to_json(workbook.Sheets.Documents, { header: 1 });
  assert.equal(dealRows.length, 252);
  assert.deepEqual(
    dealRows.slice(1).map((row) => row[22]),
    allDeals.map((deal) => deal.status)
  );
  assert.equal(dealRows[1][2], "Green House");
  assert.equal(dealRows[1][10], 5000000);
  assert.equal(dealRows[1][11], 4800000);
  assert.equal(dealRows[1][12], "Agent A");
  assert.equal(dealRows[1][15], "Buyer A");
  assert.equal(dealRows[1][18], "Seller A");
  assert.match(dealRows[1][21], /bank_transfer/);
  assert.match(dealRows[1][25], /BANK-001/);
  assert.equal(documentRows.length, 4);
  assert.equal(documentRows[1][0], String(dealIds[0]));
  assert.equal(documentRows[2][0], String(dealIds[0]));
  assert.equal(documentRows[3][0], String(lastDealId));
  assert.equal(workbook.Sheets.Documents.D2.l.Target, documents[0].url);
  assert.equal(workbook.Sheets.Documents.D3.l.Target, documents[1].url);
  assert.equal(workbook.Sheets.Documents.D4.l.Target, lastBatchDocument.url);
  assert.equal(workbook.Sheets.Deals["!autofilter"].ref, "A1:AG252");
  assert.ok(workbook.Sheets.Documents["!autofilter"]);
  assert.ok(workbook.Sheets.Deals["!cols"][0].wch > 0);
});

test("historical export permission denies regular admins and allows super admins", () => {
  const authorizeRole = (role) => {
    const response = makeResponse();
    let passed = false;
    superAdminOnly({ user: { role } }, response, () => { passed = true; });
    return { passed, response };
  };

  assert.equal(authorizeRole("admin").passed, false);
  assert.equal(authorizeRole("admin").response.statusCode, 403);
  assert.equal(authorizeRole("super_admin").passed, true);

  const exportRoute = adminRoutes.stack.find(
    (layer) => layer.route?.path === "/deals/export.xlsx"
  );
  assert.ok(exportRoute);
  assert.ok(exportRoute.route.stack.some((layer) => layer.handle === superAdminOnly));
});
