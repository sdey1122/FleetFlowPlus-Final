const bcrypt = require("bcryptjs");
const User = require("../model/auth.model");
const { publicUser } = require("./auth.service");
const { apiError } = require("../utils/apiResponse");
const { issueOTP, consumeOTP, cancelOTP } = require("./otp.service");
const { sendOTP } = require("./mail.service");
const purposeFor = (user) =>
  `change-email:${user.id}:${user.email}:${user.sessionVersion}`;
async function checkTarget(user, email) {
  if (email === user.email)
    throw apiError(400, "EMAIL_UNCHANGED", "Enter a different email address.");
  if (
    email === process.env.ADMIN_EMAIL?.trim().toLowerCase() ||
    (await User.exists({ email }))
  )
    throw apiError(
      409,
      "EMAIL_ALREADY_EXISTS",
      "An account with this email already exists.",
    );
}
async function request(user, { email, password }) {
  const current = await User.findById(user.id).select(
    "+password +sessionVersion",
  );
  if (
    !current ||
    current.email !== user.email ||
    current.sessionVersion !== user.sessionVersion
  )
    throw apiError(
      409,
      "PROFILE_CHANGED",
      "Your account changed. Refresh and try again.",
    );
  if (
    Buffer.byteLength(password, "utf8") > 72 ||
    !(await bcrypt.compare(password, current.password))
  )
    throw apiError(
      400,
      "INVALID_PASSWORD",
      "Your current password is incorrect.",
    );
  await checkTarget(current, email);
  const purpose = purposeFor(current);
  const { otp, expiresIn } = await issueOTP(purpose, email);
  try {
    await sendOTP("change-email", { name: current.name, email }, otp);
  } catch {
    await cancelOTP(purpose, email, otp);
    throw apiError(
      503,
      "EMAIL_DELIVERY_FAILED",
      "Could not send the verification code. Please try again.",
    );
  }
  return { expiresIn };
}
async function verify(user, { email, otp }) {
  await checkTarget(user, email);
  await consumeOTP(purposeFor(user), email, otp);
  const updated = await User.findOneAndUpdate(
    { _id: user.id, email: user.email, sessionVersion: user.sessionVersion },
    { $set: { email, isEmailVerified: true, verifiedAt: new Date() } },
    { new: true, runValidators: true },
  );
  if (!updated)
    throw apiError(
      409,
      "PROFILE_CHANGED",
      "Your account changed. Request a new code.",
    );
  return publicUser(updated);
}
module.exports = { request, verify };
