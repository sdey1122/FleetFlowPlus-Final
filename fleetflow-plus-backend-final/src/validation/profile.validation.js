const Joi = require("joi");
module.exports = Joi.object({
  bio: Joi.string().trim().max(500).allow("").optional(),
  dob: Joi.string()
    .pattern(/^\d{4}-\d{2}-\d{2}$/)
    .allow(null)
    .optional(),
  imageData: Joi.string()
    .max(820000)
    .pattern(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/)
    .optional(),
  removeImage: Joi.boolean().valid(true).optional(),
})
  .oxor("imageData", "removeImage")
  .min(1);
