const mongoose = require("mongoose");
const schema = new mongoose.Schema(
  {
    shipment: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      unique: true,
    },
    customer: { type: mongoose.Schema.Types.ObjectId, required: true },
    driver: { type: mongoose.Schema.Types.ObjectId, required: true },
    amount: { type: Number, required: true },
    receipt: { type: String, required: true, unique: true },
    gatewayOrderId: String,
    state: {
      type: String,
      enum: ["new", "creating", "ready", "uncertain"],
      default: "new",
    },
    status: {
      type: String,
      enum: ["pending", "failed", "paid"],
      default: "pending",
    },
    paymentId: String,
    paidAt: Date,
  },
  { timestamps: true },
);
schema.index({ gatewayOrderId: 1 }, { unique: true, sparse: true });
schema.index({ driver: 1, status: 1, paidAt: -1 });
schema.index({ customer: 1, status: 1, paidAt: -1 });
schema.index({ status: 1, paidAt: -1 });
module.exports = mongoose.model("DriverTip", schema);
