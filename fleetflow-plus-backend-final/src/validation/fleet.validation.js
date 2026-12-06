const Joi = require("joi");
const id = Joi.string().hex().length(24);
const point = Joi.object({
  lat: Joi.number().min(6).max(38).required(),
  lon: Joi.number().min(68).max(98).required(),
  label: Joi.string().trim().min(2).max(250).required(),
});
const gps = Joi.object({
  lat: Joi.number().min(-90).max(90).required(),
  lon: Joi.number().min(-180).max(180).required(),
  accuracy: Joi.number().min(0).max(10000).required(),
});
const fuel = Joi.number().min(0).max(2000);
const vehicle = Joi.object({
  registration: Joi.string()
    .trim()
    .uppercase()
    .pattern(/^[A-Z0-9 -]{4,20}$/)
    .required(),
  name: Joi.string().trim().min(2).max(60).required(),
  capacityKg: Joi.number().min(1).max(100000).required(),
  tankLitres: Joi.number().min(1).max(2000).required(),
  fuelLitres: fuel.required(),
  kmPerLitre: Joi.number().min(0.5).max(100).required(),
  branch: point.required(),
});
const fuelUpdate = Joi.object({
  fuelLitres: fuel.required(),
  note: Joi.string().trim().min(3).max(300).required(),
  tankLitres: Joi.number().min(1).max(2000),
  kmPerLitre: Joi.number().min(0.5).max(100),
});
const inspection = Joi.object({
  description: Joi.string().trim().min(3).max(500).required(),
  condition: Joi.string().valid("good", "damaged", "inadequate").required(),
  weight: Joi.number().positive().max(100).required(),
  length: Joi.number().positive().max(250).required(),
  width: Joi.number().positive().max(250).required(),
  height: Joi.number().positive().max(250).required(),
  imageData: Joi.string()
    .max(820000)
    .pattern(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/)
    .allow("")
    .optional(),
});
const assign = Joi.object({
  vehicleId: id.required(),
  driverId: id.required(),
  confirmRefuelPlan: Joi.boolean().default(false),
  plannedRefuelStops: Joi.number()
    .integer()
    .min(0)
    .max(Number.MAX_SAFE_INTEGER),
});
const event = Joi.object({
  eventId: Joi.string()
    .guid({ version: ["uuidv4"] })
    .required(),
  event: Joi.string()
    .valid("pickup", "depart", "stop", "out_for_delivery", "deliver")
    .required(),
  fuelLitres: fuel.required(),
  refuelCount: Joi.number()
    .integer()
    .min(0)
    .max(Number.MAX_SAFE_INTEGER)
    .optional(),
  note: Joi.string().trim().min(3).max(300).required(),
  manualReport: Joi.boolean().default(false),
  location: gps.when("manualReport", {
    is: true,
    then: Joi.forbidden(),
    otherwise: Joi.required(),
  }),
  manualLocation: point.when("manualReport", {
    is: true,
    then: Joi.optional(),
    otherwise: Joi.forbidden(),
  }),
  recipient: Joi.string().trim().min(2).max(80).when("event", {
    is: "deliver",
    then: Joi.required(),
    otherwise: Joi.forbidden(),
  }),
});
const tip = Joi.object({
  amount: Joi.number().integer().min(1000).max(100000).required(),
});
const verify = Joi.object({
  razorpay_order_id: Joi.string()
    .pattern(/^order_[A-Za-z0-9]+$/)
    .required(),
  razorpay_payment_id: Joi.string()
    .pattern(/^pay_[A-Za-z0-9]+$/)
    .required(),
  razorpay_signature: Joi.string().hex().length(64).required(),
});
const reposition = Joi.object({
  location: point.required(),
  note: Joi.string().trim().min(3).max(300).required(),
});
const plan = Joi.object({ vehicleId: id.required() });
const finalize = Joi.object({
  mode: Joi.string().valid("normal", "early").required(),
  reason: Joi.string().trim().min(3).max(300).when("mode", {
    is: "early",
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),
});
module.exports = {
  failure: Joi.object({
    reason: Joi.string().trim().min(5).max(300).required(),
  }),
  finalize,
  manualLocation: point,
  plan,
  reposition,
  vehicle,
  fuelUpdate,
  inspection,
  assign,
  event,
  gps: gps.keys({ resumeGps: Joi.boolean().optional() }),
  tip,
  verify,
};
