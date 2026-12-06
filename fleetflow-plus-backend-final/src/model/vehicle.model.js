const mongoose = require("mongoose");
const schema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    slot: {
      type: Number,
      min: 1,
      required: true,
      validate: Number.isSafeInteger,
    },
    registration: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    capacityKg: { type: Number, required: true },
    tankLitres: { type: Number, required: true },
    fuelLitres: { type: Number, required: true },
    kmPerLitre: { type: Number, required: true },
    branch: { type: mongoose.Schema.Types.Mixed, required: true },
    location: { type: mongoose.Schema.Types.Mixed, required: true },
    locationNote: String,
    loadRevision: { type: Number, default: 0 },
    activeOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ShipmentOrder",
      default: null,
    },
    fuelUpdatedAt: Date,
    fuelHistory: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  { timestamps: true },
);
schema.index({ owner: 1, slot: 1 }, { unique: true });
module.exports = mongoose.model("FleetVehicle", schema);
