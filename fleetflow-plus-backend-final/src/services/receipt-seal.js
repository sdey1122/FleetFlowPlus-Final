const { createHmac, timingSafeEqual } = require("node:crypto");
function seal(
  order,
  attempt,
  secret = process.env.RECEIPT_SIGNING_SECRET ||
    process.env.JWT_REVERIFY_SECRET,
) {
  if (!secret) throw new Error("Receipt signing secret unavailable");
  const key = createHmac("sha256", secret)
    .update("FleetFlowPlus/receipt-integrity/v1")
    .digest();
  const payload = JSON.stringify([
    "v1",
    String(order._id || order.id),
    order.number,
    order.trackingId,
    attempt.paymentId,
    attempt.status,
    attempt.amount,
    new Date(attempt.at).toISOString(),
    attempt.method || "",
    order.price.total,
    order.price.delivery,
    order.price.fuelCharge || 0,
    order.price.platformFee,
    order.price.tax,
    order.walletUsed || 0,
    order.gatewayDue ?? order.price.total,
  ]);
  return createHmac("sha256", key).update(payload).digest("hex");
}
function verify(order, attempt, code, secret) {
  const expected = seal(order, attempt, secret);
  return (
    typeof code === "string" &&
    /^[a-f0-9]{64}$/i.test(code) &&
    timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(code, "hex"))
  );
}
module.exports = { seal, verify };
