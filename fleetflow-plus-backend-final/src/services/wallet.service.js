const mongoose = require("mongoose");
const User = require("../model/auth.model");
const Order = require("../model/order.model");
const rules = require("./wallet-rules.service");
const { walletSplit } = require("./billing-rules.service");
const { apiError } = require("../utils/apiResponse");
async function load(id, session, now) {
  const account = await User.findById(id)
    .select("+walletBalance +walletCredits")
    .session(session);
  if (!account || account.deletedAt)
    throw apiError(404, "CUSTOMER_NOT_FOUND", "Customer not found.");
  const stored = account.walletBalance || 0;
  let credits = account.walletCredits;
  if (!Array.isArray(credits)) {
    const history =
      stored > 0
        ? await Order.find({
            customer: id,
            $or: [{ walletUsed: { $gt: 0 } }, { "refund.status": "credited" }],
          })
            .select("walletUsed refund createdAt")
            .session(session)
            .lean()
        : [];
    credits = rules.legacyCredits(stored, history, now);
  }
  const current = rules.active(credits, now);
  return {
    account,
    current,
    changed:
      !Array.isArray(account.walletCredits) ||
      stored !== rules.balanceOf(current) ||
      current.length !== credits.length,
  };
}
async function save(id, credits, session) {
  const result = await User.updateOne(
    { _id: id, deletedAt: null },
    {
      $set: { walletCredits: credits, walletBalance: rules.balanceOf(credits) },
      $inc: { __v: 1 },
    },
    { session },
  );
  if (!result.matchedCount)
    throw apiError(409, "CUSTOMER_NOT_FOUND", "Wallet customer unavailable.");
}
async function debit(id, total, useWallet, session, now = new Date()) {
  const { current } = await load(id, session, now);
  const split = walletSplit(total, useWallet ? rules.balanceOf(current) : 0);
  // Always write the user record to serialize checkout against admin removal.
  await save(id, rules.spend(current, split.walletUsed), session);
  return split;
}
async function refund(id, orderId, amount, session, now = new Date()) {
  const { current } = await load(id, session, now);
  const next = [...current, rules.credit(orderId, amount, now)];
  await save(id, next, session);
  return rules.credit(orderId, amount, now).expiresAt;
}
async function summary(id) {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const { current, changed } = await load(id, session, new Date());
      if (changed) await save(id, current, session);
      const balance = rules.balanceOf(current);
      const [totals] = await Order.aggregate([
        {
          $match: {
            customer: new mongoose.Types.ObjectId(id),
            $or: [{ walletUsed: { $gt: 0 } }, { "refund.status": "credited" }],
          },
        },
        {
          $group: {
            _id: null,
            issued: {
              $sum: {
                $cond: [
                  { $eq: ["$refund.status", "credited"] },
                  "$refund.amount",
                  0,
                ],
              },
            },
            used: { $sum: { $ifNull: ["$walletUsed", 0] } },
          },
        },
      ]).session(session);
      return {
        balance,
        credits: current,
        nextExpiry: current[0]?.expiresAt || null,
        ...rules.creditTotals(balance, totals?.issued, totals?.used),
      };
    });
  } finally {
    await session.endSession();
  }
}
module.exports = { debit, refund, summary };
