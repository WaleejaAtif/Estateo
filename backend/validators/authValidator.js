
const Joi = require("joi");

const registerValidator = Joi.object({
  name: Joi.string().trim().min(2).max(50).required(),
  email: Joi.string().email().lowercase().required(),
  phone: Joi.string().trim().min(7).max(20).required(),
  role: Joi.string().valid("buyer", "seller", "admin").default("buyer"),
  whatsapp: Joi.string()
    .trim()
    .min(7)
    .max(20)
    .when("role", {
      is: "buyer",
      then: Joi.required(),
      otherwise: Joi.optional().allow("")
    }),
  city: Joi.string()
    .trim()
    .max(100)
    .when("role", {
      is: "buyer",
      then: Joi.required(),
      otherwise: Joi.optional().allow("")
    }),
  cnic: Joi.string()
    .trim()
    .pattern(/^(?:\d{13}|\d{5}-\d{7}-\d{1})$/)
    .allow("")
    .optional(),
  password: Joi.string()
    .min(8)
    .max(100)
    .pattern(/[A-Za-z]/)
    .pattern(/[0-9]/)
    .messages({
      "string.pattern.base":
        "Password must contain at least one letter and one number."
    })
    .required(),
  adminInviteCode: Joi.string().max(256).allow("").optional()
});

const loginValidator = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required()
});

const forgotPasswordValidator = Joi.object({
  email: Joi.string().email().lowercase().required()
});

const resetPasswordValidator = Joi.object({
  token: Joi.string().hex().length(64).required(),
  password: Joi.string()
    .min(8)
    .max(100)
    .pattern(/[A-Za-z]/)
    .pattern(/[0-9]/)
    .messages({
      "string.pattern.base":
        "Password must contain at least one letter and one number."
    })
    .required()
});

module.exports = {
  registerValidator,
  loginValidator,
  forgotPasswordValidator,
  resetPasswordValidator
};
