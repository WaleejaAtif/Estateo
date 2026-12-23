const assert = require("node:assert/strict");
const { after, afterEach, test } = require("node:test");
const mongoose = require("mongoose");
const Agent = require("../models/Agent");
const Contact = require("../models/Contact");
const User = require("../models/User");
const notificationService = require("../services/notificationService");

const notifications = [];
const originalCreateNotification = notificationService.createNotification;
notificationService.createNotification = async (notification) => {
  notifications.push(notification);
  return notification;
};

const contactController = require("../controllers/contactController");
const { adminOnly, agentOnly } = require("../middleware/roleMiddleware");

const originalMethods = {
  agentFindOne: Agent.findOne,
  contactCreate: Contact.create,
  contactFind: Contact.find,
  contactFindById: Contact.findById,
  contactFindOneAndUpdate: Contact.findOneAndUpdate,
  contactCountDocuments: Contact.countDocuments,
  userFind: User.find,
};

afterEach(() => {
  Agent.findOne = originalMethods.agentFindOne;
  Contact.create = originalMethods.contactCreate;
  Contact.find = originalMethods.contactFind;
  Contact.findById = originalMethods.contactFindById;
  Contact.findOneAndUpdate = originalMethods.contactFindOneAndUpdate;
  Contact.countDocuments = originalMethods.contactCountDocuments;
  User.find = originalMethods.userFind;
  notifications.length = 0;
});

after(() => {
  notificationService.createNotification = originalCreateNotification;
});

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

const makeQuery = (value) => ({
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
  select() {
    return this;
  },
  async lean() {
    return value;
  },
});

const makeUserQuery = (value) => ({
  select() {
    return this;
  },
  async lean() {
    return value;
  },
});

test("contact form submissions are saved and notify active admins", async () => {
  const contactId = new mongoose.Types.ObjectId();
  const adminId = new mongoose.Types.ObjectId();
  const payload = {
    name: "Test Sender",
    email: "sender@example.test",
    phone: "+92 300 1234567",
    topic: "general",
    message: "Please contact me about your listings.",
  };
  let savedPayload;

  Contact.create = async (value) => {
    savedPayload = value;
    return {
      _id: contactId,
      ...value,
      status: "new",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    };
  };
  User.find = () => makeUserQuery([{ _id: adminId }]);

  const response = makeResponse();
  await contactController.createContact(
    { body: payload },
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 201);
  assert.deepEqual(savedPayload, payload);
  assert.equal(response.body.contact.status, "new");
  assert.match(response.body.message, /received/i);
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].userId, adminId);
  assert.equal(notifications[0].relatedContact, contactId);
});

test("admins can assign and unassign active linked agents", async () => {
  const contactId = new mongoose.Types.ObjectId();
  const agentId = new mongoose.Types.ObjectId();
  const agentUserId = new mongoose.Types.ObjectId();
  const adminId = new mongoose.Types.ObjectId();
  const contactMessage = {
    _id: contactId,
    assignedAgent: null,
    assignedBy: null,
    assignedAt: null,
    async save() {},
    async populate() {
      return this;
    },
  };
  let agentFilter;

  Agent.findOne = (filter) => {
    agentFilter = filter;
    return {
      select() {
        return this;
      },
      async lean() {
        return { _id: agentId, user: agentUserId };
      },
    };
  };
  Contact.findById = async () => contactMessage;

  const response = makeResponse();
  await contactController.assignContactAgent(
    {
      params: { id: String(contactId) },
      body: { agentId: String(agentId) },
      user: { _id: adminId },
    },
    response
  );

  assert.equal(response.statusCode, 200);
  assert.equal(contactMessage.assignedAgent, agentId);
  assert.equal(contactMessage.assignedBy, adminId);
  assert.equal(agentFilter.status, "active");
  assert.equal(agentFilter.user.$ne, null);
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].userId, agentUserId);
  assert.equal(notifications[0].relatedContact, contactId);
});

test("agents can only update messages assigned to their own profile", async () => {
  const agentId = new mongoose.Types.ObjectId();
  const userId = new mongoose.Types.ObjectId();
  const contactId = new mongoose.Types.ObjectId();
  let updateFilter;

  Agent.findOne = () => ({
    select() {
      return this;
    },
    async lean() {
      return { _id: agentId };
    },
  });
  Contact.findOneAndUpdate = (filter) => {
    updateFilter = filter;
    return makeQuery(null);
  };

  const response = makeResponse();
  await contactController.updateAssignedContactStatus(
    {
      params: { id: String(contactId) },
      body: { status: "resolved" },
      user: { _id: userId },
    },
    response
  );

  assert.equal(updateFilter._id, String(contactId));
  assert.equal(updateFilter.assignedAgent, agentId);
  assert.equal(response.statusCode, 404);
  assert.match(response.body.message, /assigned/i);
});

test("all admins have the same admin access while agents are denied", () => {
  const runGuard = (guard, user) => {
    const response = makeResponse();
    let passed = false;
    guard({ user }, response, () => {
      passed = true;
    });
    return { passed, response };
  };

  const firstAdmin = runGuard(adminOnly, {
    _id: new mongoose.Types.ObjectId(),
    role: "admin",
  });
  const secondAdmin = runGuard(adminOnly, {
    _id: new mongoose.Types.ObjectId(),
    role: "admin",
  });
  const agent = runGuard(adminOnly, { role: "agent" });
  const buyer = runGuard(agentOnly, { role: "buyer" });

  assert.equal(firstAdmin.passed, true);
  assert.equal(secondAdmin.passed, true);
  assert.equal(agent.response.statusCode, 403);
  assert.equal(buyer.response.statusCode, 403);
});
