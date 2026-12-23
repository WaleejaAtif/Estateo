
const Joi = require("joi");

const createPropertyValidator = Joi.object({
  title: Joi.string().trim().min(5).max(150).required(),
  description: Joi.string().trim().min(20).max(5000).required(),

  propertyType: Joi.string()
    .valid("house", "apartment", "villa", "commercial", "plot", "farmhouse")
    .required(),

  listingType: Joi.string()
    .valid("sale", "rent")
    .required(),

  status: Joi.string().valid("draft", "pending").default("pending"),

  price: Joi.number().positive().required(),

  location: Joi.object({
    country: Joi.string().required(),
    city: Joi.string().required(),
    area: Joi.string().required(),
    address: Joi.string().allow("").default("")
  }).required(),

  bedrooms: Joi.number().integer().min(0).default(0),
  bathrooms: Joi.number().integer().min(0).default(0),

  area: Joi.object({
    value: Joi.number().positive().required(),
    unit: Joi.string().valid("sqft", "sqm", "marla", "kanal").required()
  }).required(),

  amenities: Joi.array().items(Joi.string()).default([])
});

module.exports = {
  createPropertyValidator
};
