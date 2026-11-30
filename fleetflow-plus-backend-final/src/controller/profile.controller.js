const { success } = require("../utils/apiResponse");
const email = require("../services/profile-email.service");
const { update } = require("../services/profile.service");
exports.update = async (req, res) =>
  success(res, 200, "Profile updated", await update(req.user, req.body));
exports.requestEmail = async (req, res) =>
  success(
    res,
    200,
    "Verification code sent",
    await email.request(req.user, req.body),
  );
exports.verifyEmail = async (req, res) =>
  success(res, 200, "Email updated", await email.verify(req.user, req.body));
