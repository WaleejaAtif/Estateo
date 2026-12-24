const mongoose = require("mongoose");
const Agent = require("../models/Agent");
const Contact = require("../models/Contact");
const User = require("../models/User");
const { createNotification } = require("../services/notificationService");

const CONTACT_STATUSES = ["new", "contacted", "resolved"];
const ASSIGNEE_FIELDS = "name email status";
const PAGE_LIMIT = 100;

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const parseListOptions = (query) => {
  const parsePositiveInteger = (value, fallback, max, label) => {
    if (value === undefined) return fallback;

    const text = String(value);
    const parsed = Number(text);

    if (!/^\d+$/.test(text) || !Number.isInteger(parsed) || parsed < 1 || parsed > max) {
      const error = new Error(
        `${label} must be a whole number between 1 and ${max}.`
      );
      error.statusCode = 400;
      throw error;
    }

    return parsed;
  };

  const status = String(query.status || "all").trim().toLowerCase();
  if (status !== "all" && !CONTACT_STATUSES.includes(status)) {
    const error = new Error("Status must be new, contacted, or resolved.");
    error.statusCode = 400;
    throw error;
  }

  return {
    page: parsePositiveInteger(query.page, 1, 1000000, "Page"),
    limit: parsePositiveInteger(query.limit, 10, PAGE_LIMIT, "Limit"),
    status,
    search: String(query.search || "").trim().slice(0, 100),
  };
};

const buildContactFilter = ({ status, search, assignedAgent }) => {
  const filter = {};
  if (status !== "all") filter.status = status;
  if (assignedAgent) filter.assignedAgent = assignedAgent;

  if (search) {
    const expression = new RegExp(escapeRegex(search), "i");
    filter.$or = [
      { name: expression },
      { email: expression },
      { phone: expression },
      { topic: expression },
      { message: expression },
    ];
  }

  return filter;
};

const findAgentProfile = async (userId) =>
  Agent.findOne({ user: userId, status: "active" })
    .select("_id")
    .lean();

const populateContactAssignees = (query) =>
  query
    .populate("assignedAgent", ASSIGNEE_FIELDS)
    .populate("assignedBy", "name email");

const createContact = async (req, res, next) => {
  try {
    const { name, email, phone, topic, message } = req.body || {};

    if (!name || !email || !phone || !topic || !message) {
      return res.status(400).json({
        success: false,
        message: "Please fill in all required fields.",
      });
    }

    const contact = await Contact.create({
      name,
      email,
      phone,
      topic,
      message,
    });

    try {
      const admins = await User.find({
        role: { $in: ["admin", "super_admin"] },
        accountStatus: "active",
      })
        .select("_id")
        .lean();

      await Promise.all(
        admins.map((admin) =>
          createNotification({
            userId: admin._id,
            title: "New Contact Message",
            message: "A new message has been submitted through the Contact form.",
            type: "inquiry",
            relatedContact: contact._id,
          })
        )
      );
    } catch (notificationError) {
      console.error(
        "Contact message admin notification failed:",
        notificationError.message
      );
    }

    return res.status(201).json({
      success: true,
      message: "Your message has been received. Our team will be in touch soon.",
      contact: {
        id: contact._id,
        name: contact.name,
        email: contact.email,
        topic: contact.topic,
        status: contact.status,
        createdAt: contact.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

const getAdminContactMessages = async (req, res) => {
  try {
    const options = parseListOptions(req.query);
    const filter = buildContactFilter(options);
    const skip = (options.page - 1) * options.limit;
    const [contactMessages, total] = await Promise.all([
      populateContactAssignees(Contact.find(filter))
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(options.limit)
        .lean(),
      Contact.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      contactMessages,
      pagination: {
        page: options.page,
        limit: options.limit,
        total,
        totalPages: Math.ceil(total / options.limit),
      },
    });
  } catch (error) {
    console.error("Admin contact message lookup failed:", error.message);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode ? error.message : "Unable to load contact messages.",
    });
  }
};

const getContactAssignees = async (req, res) => {
  try {
    const agents = await Agent.find({
      status: "active",
      user: { $ne: null },
    })
      .select("name email")
      .sort({ name: 1 })
      .limit(PAGE_LIMIT)
      .lean();

    return res.json({ success: true, agents });
  } catch (error) {
    console.error("Contact message assignee lookup failed:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to load active agents.",
    });
  }
};

const updateAdminContactStatus = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid contact message ID.",
      });
    }

    const status = String(req.body?.status || "").trim().toLowerCase();
    if (!CONTACT_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be new, contacted, or resolved.",
      });
    }

    const contactMessage = await populateContactAssignees(
      Contact.findByIdAndUpdate(
        req.params.id,
        { status },
        { returnDocument: "after", runValidators: true }
      )
    ).lean();

    if (!contactMessage) {
      return res.status(404).json({
        success: false,
        message: "Contact message not found.",
      });
    }

    return res.json({
      success: true,
      message: "Contact message status updated.",
      contactMessage,
    });
  } catch (error) {
    console.error("Admin contact message status update failed:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to update contact message status.",
    });
  }
};

const assignContactAgent = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid contact message ID.",
      });
    }

    if (!Object.prototype.hasOwnProperty.call(req.body || {}, "agentId")) {
      return res.status(400).json({
        success: false,
        message: "An agent ID or null is required.",
      });
    }

    const agentId = req.body.agentId;
    let agent = null;
    if (agentId !== null) {
      if (!mongoose.Types.ObjectId.isValid(agentId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid agent ID.",
        });
      }

      agent = await Agent.findOne({
        _id: agentId,
        status: "active",
        user: { $ne: null },
      })
        .select("_id name user")
        .lean();

      if (!agent) {
        return res.status(404).json({
          success: false,
          message: "Active agent not found.",
        });
      }
    }

    const contactMessage = await Contact.findById(req.params.id);
    if (!contactMessage) {
      return res.status(404).json({
        success: false,
        message: "Contact message not found.",
      });
    }

    const previousAgentId = contactMessage.assignedAgent?.toString() || "";
    const nextAgentId = agent?._id.toString() || "";

    contactMessage.assignedAgent = agent?._id || null;
    contactMessage.assignedBy = agent ? req.user._id : null;
    contactMessage.assignedAt = agent ? new Date() : null;
    await contactMessage.save();

    if (agent && previousAgentId !== nextAgentId) {
      try {
        await createNotification({
          userId: agent.user,
          title: "Contact Message Assigned",
          message: "A new contact inquiry has been assigned to you.",
          type: "inquiry",
          relatedContact: contactMessage._id,
        });
      } catch (notificationError) {
        console.error(
          "Contact message agent notification failed:",
          notificationError.message
        );
      }
    }

    await contactMessage.populate([
      { path: "assignedAgent", select: ASSIGNEE_FIELDS },
      { path: "assignedBy", select: "name email" },
    ]);

    return res.json({
      success: true,
      message: agent ? "Contact message assigned to agent." : "Agent assignment removed.",
      contactMessage,
    });
  } catch (error) {
    console.error("Contact message assignment failed:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to assign contact message.",
    });
  }
};

const getAssignedContactMessages = async (req, res) => {
  try {
    const agent = await findAgentProfile(req.user._id);
    if (!agent) {
      return res.status(404).json({
        success: false,
        message: "No active agent profile is linked to this account.",
      });
    }

    const options = parseListOptions(req.query);
    const filter = buildContactFilter({
      ...options,
      assignedAgent: agent._id,
    });
    const skip = (options.page - 1) * options.limit;
    const [contactMessages, total] = await Promise.all([
      populateContactAssignees(Contact.find(filter))
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(options.limit)
        .lean(),
      Contact.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      contactMessages,
      pagination: {
        page: options.page,
        limit: options.limit,
        total,
        totalPages: Math.ceil(total / options.limit),
      },
    });
  } catch (error) {
    console.error("Assigned contact message lookup failed:", error.message);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode ? error.message : "Unable to load assigned messages.",
    });
  }
};

const updateAssignedContactStatus = async (req, res) => {
  try {
    const agent = await findAgentProfile(req.user._id);
    if (!agent) {
      return res.status(404).json({
        success: false,
        message: "No active agent profile is linked to this account.",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid contact message ID.",
      });
    }

    const status = String(req.body?.status || "").trim().toLowerCase();
    if (!CONTACT_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be new, contacted, or resolved.",
      });
    }

    const contactMessage = await populateContactAssignees(
      Contact.findOneAndUpdate(
        { _id: req.params.id, assignedAgent: agent._id },
        { status },
        { returnDocument: "after", runValidators: true }
      )
    ).lean();

    if (!contactMessage) {
      return res.status(404).json({
        success: false,
        message: "Assigned contact message not found.",
      });
    }

    return res.json({
      success: true,
      message: "Contact message status updated.",
      contactMessage,
    });
  } catch (error) {
    console.error("Agent contact message status update failed:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to update contact message status.",
    });
  }
};

module.exports = {
  createContact,
  getAdminContactMessages,
  getContactAssignees,
  updateAdminContactStatus,
  assignContactAgent,
  getAssignedContactMessages,
  updateAssignedContactStatus,
};
