const Joi = require("joi");

const createInquiryValidator = Joi.object({
    propertyId: Joi.string()
        .pattern(/^[a-f\d]{24}$/i)
        .required(),
    name: Joi.string().trim().min(2).max(100).required(),
    phone: Joi.string().trim().min(7).max(20).required(),
    email: Joi.string()
        .trim()
        .lowercase()
        .email()
        .max(254)
        .allow(""),
    message: Joi.string().trim().min(5).max(2000).required(),
    inquiryType: Joi.string()
        .valid("private_tour", "pricing", "lease_buy", "general")
        .default("general")
});

const updateInquiryStatusValidator = Joi.object({
    status: Joi.string()
        .valid("pending", "scheduled", "resolved")
        .required()
});

module.exports = {
    createInquiryValidator,
    updateInquiryStatusValidator
};
