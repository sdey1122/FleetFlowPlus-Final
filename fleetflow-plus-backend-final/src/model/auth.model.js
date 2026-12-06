const mongoose = require("mongoose");
const { ROLES } = require("../constants/roles");

const schema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 32,
    },

    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
    },

    phone: {
      type: String,
      trim: true,
      default: null,
      required: function () {
        return this.role !== ROLES.ADMIN;
      },
    },

    password: {
      type: String,
      required: true,
      select: false,
    },

    role: {
      type: String,
      enum: Object.values(ROLES),
      default: ROLES.CUSTOMER,
      required: true,
    },

    // Existing staff retain access; new staff are explicitly placed on hold at registration.
    staffStatus: { type: String, enum: ["pending", "active", "inactive"] },
    deletedAt: { type: Date, default: null },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },

    verifiedAt: {
      type: Date,
      default: null,
    },

    sessionVersion: {
      type: Number,
      default: 0,
      select: false,
    },

    profileImage: {
      type: String,
      default: () => process.env.DEFAULT_PROFILE_IMAGE_URL || "",
    },

    profileImagePublicId: {
      type: String,
      default: null,
      select: false,
    },

    profileImageCleanup: { type: [String], default: [], select: false },
    walletCredits: {
      type: [
        new mongoose.Schema(
          { id: String, amount: Number, expiresAt: Date },
          { _id: false },
        ),
      ],
      default: undefined,
      select: false,
    },
    walletBalance: { type: Number, default: 0, min: 0, select: false },
    driverLocation: { type: mongoose.Schema.Types.Mixed },
    bio: {
      type: String,
      default: "",
      maxlength: 500,
    },

    dob: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

// Prevent duplicate phone numbers
schema.index(
  { phone: 1 },
  {
    unique: true,
    partialFilterExpression: {
      phone: { $type: "string" },
    },
  },
);

schema.index({ role: 1, deletedAt: 1, createdAt: -1, _id: -1 });
module.exports = mongoose.model("User", schema);
