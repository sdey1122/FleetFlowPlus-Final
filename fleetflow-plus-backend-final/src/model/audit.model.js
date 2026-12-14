const mongoose = require("mongoose");
const schema = new mongoose.Schema(
  {
    at: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    actorId: String,
    actorName: String,
    actorRole: String,
    action: String,
    method: String,
    target: String,
    scope: String,
    scopeName: String,
    targetLabel: String,
    status: Number,
    outcome: String,
    details: mongoose.Schema.Types.Mixed,
    durationMs: Number,
  },
  { versionKey: false },
);
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
schema.index({ at: -1, _id: -1 });
schema.index({ actorRole: 1, at: -1, _id: -1 });
schema.index({ outcome: 1, at: -1, _id: -1 });
module.exports = mongoose.model("AuditEvent", schema);
