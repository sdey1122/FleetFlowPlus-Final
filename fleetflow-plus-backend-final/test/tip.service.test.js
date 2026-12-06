const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const crypto = require("node:crypto");
const orderId = "507f1f77bcf86cd799439011",
  customer = "customer",
  driver = "driver";
let record, remote, payment, created, notices, signals;
const reset = () => {
  record = null;
  remote = null;
  payment = null;
  created = 0;
  notices = new Set();
  signals = new Set();
};
const order = {
  _id: orderId,
  id: orderId,
  customer,
  driver,
  dispatcher: "dispatcher",
  status: "delivered",
  paymentStatus: "paid",
};
const model = {
  init: async () => {},
  findOne: async (q) =>
    record &&
    (q.gatewayOrderId === undefined ||
      record.gatewayOrderId === q.gatewayOrderId)
      ? record
      : null,
  findById: async () => record,
  findOneAndUpdate: async (q, u, opts) => {
    if (opts?.upsert) {
      if (!record) record = { ...u.$setOnInsert, _id: "tipid", id: "tipid" };
      return record;
    }
    if (!record) return null;
    if (typeof q.state === "string" && q.state !== record.state) return null;
    if (q.status?.$ne === record.status) return null;
    if (q.gatewayOrderId?.$exists === false && record.gatewayOrderId)
      return null;
    Object.assign(record, u.$set);
    return record;
  },
  updateOne: async (q, u) => Object.assign(record, u.$set),
};
const gateway = async (path, b) => {
  if (path === "/orders" && b) {
    created++;
    remote = { ...b, id: "order_TIP123", status: "created", amount_paid: 0 };
    return remote;
  }
  if (path.startsWith("/orders?")) return { items: remote ? [remote] : [] };
  if (path.includes("/payments?")) return { items: payment ? [payment] : [] };
  if (path.startsWith("/payments/")) return payment;
  if (path === "/orders/order_TIP123") return remote;
  throw Error(path);
};
const hmac = (body) =>
  crypto.createHmac("sha256", "secret").update(body).digest("hex");
const old = Module._load;
Module._load = function (name, ...args) {
  if (name === "mongoose")
    return {
      startSession: async () => ({
        withTransaction: async (fn) => fn(),
        endSession: async () => {},
      }),
    };
  if (name === "../model/auth.model")
    return { updateOne: async () => ({ matchedCount: 1 }) };
  if (name === "../model/tip.model") return model;
  if (name === "../model/order.model")
    return {
      findOne: async (q) =>
        q._id === orderId &&
        (q.customer === undefined || q.customer === customer)
          ? order
          : null,
    };
  if (name === "../config/razorpay")
    return {
      gateway,
      credentials: () => ({ id: "rzp_test_abc", secret: "secret" }),
    };
  if (name === "./notification.service")
    return {
      safe: async (f) => f(),
      orderEvent: async (id, key) => notices.add(id + key),
      create: async (id, key) => notices.add(id + key),
    };
  if (name === "../config/socket")
    return { operationsChanged: (id) => signals.add(String(id)) };
  if (name === "./payment.service")
    return { signature: (secret, b, s) => hmac(b) === s };
  return old.call(this, name, ...args);
};
let tips;
try {
  tips = require("../src/services/tip.service");
} finally {
  Module._load = old;
}
process.env.RAZORPAY_WEBHOOK_SECRET = "webhook";
const u = { id: customer };
const result = {
  razorpay_order_id: "order_TIP123",
  razorpay_payment_id: "pay_TIP123",
  razorpay_signature: hmac("order_TIP123|pay_TIP123"),
};
const p = (status, amount = 5000) => ({
  id: "pay_TIP123",
  order_id: "order_TIP123",
  status,
  amount,
  currency: "INR",
});
test("one tip gateway order per delivery, amount locked, ownership required", async () => {
  reset();
  await assert.rejects(() => tips.checkout({ id: "other" }, orderId, 5000), {
    code: "ORDER_NOT_FOUND",
  });
  const a = await tips.checkout(u, orderId, 5000);
  const b = await tips.checkout(u, orderId, 5000);
  assert.equal(a.gatewayOrderId, b.gatewayOrderId);
  assert.equal(created, 1);
  await assert.rejects(() => tips.checkout(u, orderId, 10000), {
    code: "TIP_AMOUNT_LOCKED",
  });
});
test("tip signature, amount and capture independently verified; duplicate callback and late failure cannot demote", async () => {
  reset();
  await tips.checkout(u, orderId, 5000);
  payment = p("captured", 100);
  await assert.rejects(() => tips.verify(u, orderId, result), {
    code: "TIP_MISMATCH",
  });
  await assert.rejects(
    () => tips.verify(u, orderId, { ...result, razorpay_signature: "bad" }),
    { code: "INVALID_PAYMENT_SIGNATURE" },
  );
  payment = p("captured");
  await assert.rejects(() => tips.verify(u, orderId, result), {
    code: "TIP_CAPTURE_PENDING",
  });
  remote.status = "paid";
  remote.amount_paid = 5000;
  assert.equal((await tips.verify(u, orderId, result)).status, "paid");
  await tips.webhook("order_TIP123", payment);
  assert.equal(notices.size, 2);
  payment = p("failed");
  assert.equal((await tips.sync(u, orderId)).status, "paid");
  assert.equal(created, 1);
});
test("authorized tip cannot trigger another checkout", async () => {
  reset();
  await tips.checkout(u, orderId, 5000);
  payment = p("authorized");
  await assert.rejects(() => tips.checkout(u, orderId, 5000), {
    code: "TIP_CAPTURE_PENDING",
  });
  assert.equal(created, 1);
});

test("captured tip invalidates customer, driver and assigned dispatcher dashboards", async () => {
  reset();
  await tips.checkout(u, orderId, 5000);
  payment = p("captured");
  remote.status = "paid";
  remote.amount_paid = 5000;
  await tips.verify(u, orderId, result);
  assert.ok(signals.has(customer));
  assert.ok(signals.has(driver));
  assert.ok(signals.has("dispatcher"));
});
