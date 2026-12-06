const mongoose = require("mongoose");
const User = require("../model/auth.model");
const Tip = require("../model/tip.model");
const Order = require("../model/order.model");
const { gateway, credentials } = require("../config/razorpay");
const { signature } = require("./payment.service");
const { apiError } = require("../utils/apiResponse");
const n = require("./notification.service");
const { operationsChanged } = require("../config/socket");
const fail = (s, c, m) => {
  throw apiError(s, c, m);
};
const publicTip = (t) => ({
  amount: t.amount,
  status: t.status,
  paymentId: t.paymentId,
  paidAt: t.paidAt,
});
async function own(user, orderId) {
  if (!/^[a-f0-9]{24}$/i.test(orderId))
    fail(400, "INVALID_ID", "Invalid shipment ID.");
  const o = await Order.findOne({
    _id: orderId,
    customer: user.id,
    status: "delivered",
    paymentStatus: "paid",
    driver: { $ne: null },
  });
  if (!o)
    fail(
      404,
      "ORDER_NOT_FOUND",
      "Only your delivered shipments can be tipped.",
    );
  return o;
}
async function publish(t) {
  const key = `tip:${t.id}:paid`;
  [t.customer, t.driver].filter(Boolean).map(String).forEach(operationsChanged);
  await n.safe(async () => {
    const shipment = await Order.findOne({ _id: t.shipment });
    if (shipment?.dispatcher) operationsChanged(String(shipment.dispatcher));
  });
  await n.safe(async () => {
    await Promise.all([
      n.orderEvent(
        t.customer,
        key,
        "Driver tip paid",
        "Your optional driver tip has been confirmed.",
        "payment",
      ),
      n.create(
        t.driver,
        key,
        "Tip received",
        "A customer sent you a tip. Your earnings have been updated.",
        "payment",
      ),
    ]);
  });
}
async function apply(t, p) {
  if (
    p.order_id !== t.gatewayOrderId ||
    p.amount !== t.amount ||
    p.currency !== "INR" ||
    !/^pay_[A-Za-z0-9]+$/.test(p.id)
  )
    fail(409, "TIP_MISMATCH", "Payment does not match the tip.");
  if (p.status === "captured") {
    const r = await gateway(`/orders/${t.gatewayOrderId}`);
    if (
      r.id !== t.gatewayOrderId ||
      r.amount !== t.amount ||
      r.amount_paid !== t.amount ||
      r.currency !== "INR" ||
      r.status !== "paid"
    )
      fail(409, "TIP_CAPTURE_PENDING", "Tip capture pending. Refresh status.");
    t =
      (await Tip.findOneAndUpdate(
        { _id: t._id, status: { $ne: "paid" } },
        { $set: { status: "paid", paymentId: p.id, paidAt: new Date() } },
        { new: true },
      )) || (await Tip.findById(t._id));
    await publish(t);
  } else if (p.status === "failed") {
    t =
      (await Tip.findOneAndUpdate(
        { _id: t._id, status: { $ne: "paid" } },
        { $set: { status: "failed" } },
        { new: true },
      )) || (await Tip.findById(t._id));
    if (t.status !== "paid") {
      await n.safe(() =>
        n.orderEvent(
          t.customer,
          `tip:${t.id}:failed:${p.id}`,
          "Driver tip payment failed",
          "Your optional tip was not captured. Your shipment remains delivered.",
          "payment",
        ),
      );
      operationsChanged(t.customer);
    }
  } else if (p.status === "authorized") {
    t =
      (await Tip.findOneAndUpdate(
        { _id: t._id, status: { $ne: "paid" } },
        { $set: { status: "pending" } },
        { new: true },
      )) || (await Tip.findById(t._id));
    operationsChanged(t.customer);
  }
  return t;
}
async function reconcile(t) {
  if (!t.gatewayOrderId) return t;
  const items = [];
  for (let skip = 0; skip < 1000; skip += 100) {
    const r = await gateway(
      `/orders/${t.gatewayOrderId}/payments?count=100${skip ? `&skip=${skip}` : ""}`,
    );
    const batch = r.items || [];
    items.push(...batch);
    if (batch.length < 100) break;
  }
  for (const p of items.filter((x) => x.status === "failed"))
    t = await apply(t, p);
  for (const p of items.filter((x) => x.status === "authorized"))
    t = await apply(t, p);
  for (const p of items.filter((x) => x.status === "captured"))
    t = await apply(t, p);
  return t;
}
async function checkout(user, id, amount) {
  const o = await own(user, id);
  const { id: key } = credentials();
  if (!process.env.RAZORPAY_WEBHOOK_SECRET)
    fail(503, "PAYMENT_NOT_CONFIGURED", "Configure webhook secret.");
  await Tip.init();
  let t;
  const session = await mongoose.startSession();
  try {
    t = await session.withTransaction(async () => {
      // Lock both account documents before creating/retrying an external payment.
      // Admin deletion and tip initiation cannot commit against the same account concurrently.
      for (const id of [o.customer, o.driver].map(String).sort()) {
        const lock = await User.updateOne(
          { _id: id, deletedAt: null },
          { $inc: { __v: 1 } },
          { session },
        );
        if (!lock.matchedCount)
          fail(
            409,
            "TIP_ACCOUNT_REMOVED",
            "This account is no longer available for new tips.",
          );
      }
      return Tip.findOneAndUpdate(
        { shipment: o._id },
        {
          $setOnInsert: {
            shipment: o._id,
            customer: o.customer,
            driver: o.driver,
            amount,
            receipt: `TIP-${o.id}`,
            state: "new",
            status: "pending",
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true, session },
      );
    });
  } catch (e) {
    if (e.code !== 11000) throw e;
    fail(
      409,
      "TIP_CHECKOUT_CONFLICT",
      "Tip checkout changed concurrently. Refresh and retry.",
    );
  } finally {
    await session.endSession();
  }
  if (t.amount !== amount)
    fail(
      409,
      "TIP_AMOUNT_LOCKED",
      `Existing tip amount is ₹${t.amount / 100}. Retry with that amount.`,
    );
  if (t.gatewayOrderId) t = await reconcile(t);
  if (t.status === "paid") return { tip: publicTip(t), key };
  if (!t.gatewayOrderId) {
    const claimed = await Tip.findOneAndUpdate(
      { _id: t._id, state: "new" },
      { $set: { state: "creating" } },
      { new: true },
    );
    if (claimed) {
      try {
        const r = await gateway("/orders", {
          amount: t.amount,
          currency: "INR",
          receipt: t.receipt,
          partial_payment: false,
          notes: { fleetflow_tip: t.id },
        });
        if (
          r.amount !== t.amount ||
          r.currency !== "INR" ||
          !/^order_[A-Za-z0-9]+$/.test(r.id)
        )
          throw Error("Unexpected tip gateway response");
        t = await Tip.findOneAndUpdate(
          { _id: t._id, state: "creating" },
          { $set: { state: "ready", gatewayOrderId: r.id } },
          { new: true },
        );
      } catch (e) {
        await Tip.updateOne(
          { _id: t._id, state: "creating" },
          { $set: { state: "uncertain" } },
        );
        throw e;
      }
    } else {
      const r = await gateway(
        `/orders?receipt=${encodeURIComponent(t.receipt)}&count=10`,
      );
      const matches = (r.items || []).filter(
        (x) =>
          x.receipt === t.receipt &&
          x.notes?.fleetflow_tip === t.id &&
          x.amount === t.amount &&
          x.currency === "INR" &&
          /^order_[A-Za-z0-9]+$/.test(x.id),
      );
      if (matches.length !== 1)
        fail(
          409,
          "TIP_CHECKOUT_UNCERTAIN",
          "Tip checkout is pending reconciliation. Do not pay twice.",
        );
      t =
        (await Tip.findOneAndUpdate(
          { _id: t._id, gatewayOrderId: { $exists: false } },
          { $set: { state: "ready", gatewayOrderId: matches[0].id } },
          { new: true },
        )) || (await Tip.findById(t._id));
    }
  }
  t = await reconcile(t);
  if (t.status === "paid") return { tip: publicTip(t), key };
  const remote = await gateway(
    `/orders/${t.gatewayOrderId}/payments?count=100`,
  );
  if ((remote.items || []).some((x) => x.status === "captured")) {
    t = await reconcile(t);
    return { tip: publicTip(t), key };
  }
  if ((remote.items || []).some((x) => x.status === "authorized"))
    fail(
      409,
      "TIP_CAPTURE_PENDING",
      "Tip payment is awaiting capture. Refresh status.",
    );
  return { tip: publicTip(t), key, gatewayOrderId: t.gatewayOrderId };
}
async function verify(user, id, b) {
  const o = await own(user, id);
  const t = await Tip.findOne({ shipment: o._id });
  const { secret } = credentials();
  if (
    !t ||
    b.razorpay_order_id !== t.gatewayOrderId ||
    !signature(
      secret,
      `${t.gatewayOrderId}|${b.razorpay_payment_id}`,
      b.razorpay_signature,
    )
  )
    fail(400, "INVALID_PAYMENT_SIGNATURE", "Tip payment signature invalid.");
  return publicTip(
    await apply(t, await gateway(`/payments/${b.razorpay_payment_id}`)),
  );
}
async function sync(user, id) {
  const o = await own(user, id);
  const t = await Tip.findOne({ shipment: o._id });
  return t ? publicTip(await reconcile(t)) : null;
}
async function webhook(gatewayId, p) {
  const t = await Tip.findOne({ gatewayOrderId: gatewayId });
  if (!t) return;
  if (p?.id && /^pay_[A-Za-z0-9]+$/.test(p.id))
    await apply(t, await gateway(`/payments/${p.id}`));
  else await reconcile(t);
}
module.exports = { checkout, verify, sync, webhook };
