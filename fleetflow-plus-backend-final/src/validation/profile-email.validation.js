const Joi = require("joi");
const email = Joi.string()
  .trim()
  .lowercase()
  .max(254)
  .email({ tlds: { allow: false } })
  .pattern(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)
  .required();
module.exports = {
  request: Joi.object({ email, password: Joi.string().max(72).required() }),
  verify: Joi.object({
    email,
    otp: Joi.string()
      .pattern(/^\d{6}$/)
      .required(),
  }),
};
