const { apiError } = require("../utils/apiResponse");
const staff = (u) => ["dispatcher", "driver"].includes(u.role);
const status = (u) =>
  u.deletedAt ? "deleted" : staff(u) ? u.staffStatus || "active" : "active";
const allowed = (u) =>
  !!u && !u.deletedAt && (!staff(u) || status(u) === "active");
const activeFilter = {
  deletedAt: null,
  $or: [{ staffStatus: "active" }, { staffStatus: { $exists: false } }],
};
function assertActive(u) {
  if (!allowed(u))
    throw apiError(
      403,
      "ACCOUNT_ON_HOLD",
      "Your account is on hold pending physical identity verification at an authorized branch, or has been deactivated. Please contact FleetFlow support.",
    );
}
module.exports = { staff, status, allowed, activeFilter, assertActive };
