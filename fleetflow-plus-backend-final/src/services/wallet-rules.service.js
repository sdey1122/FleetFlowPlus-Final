const TTL = 30 * 24 * 60 * 60 * 1000;
const balanceOf = (credits) => credits.reduce((sum, c) => sum + c.amount, 0);
function credit(id, amount, at) {
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw Error("Invalid wallet credit");
  return {
    id: String(id),
    amount,
    expiresAt: new Date(new Date(at).getTime() + TTL),
  };
}
function active(credits, at = new Date()) {
  return credits
    .filter(
      (c) =>
        Number.isSafeInteger(c.amount) &&
        c.amount > 0 &&
        new Date(c.expiresAt) > at,
    )
    .map((c) => ({
      id: String(c.id),
      amount: c.amount,
      expiresAt: new Date(c.expiresAt),
    }))
    .sort((a, b) => a.expiresAt - b.expiresAt);
}
function spend(credits, amount) {
  if (
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    amount > balanceOf(credits)
  )
    throw Error("Invalid wallet debit");
  return credits
    .map((c) => {
      const used = Math.min(c.amount, amount);
      amount -= used;
      return { ...c, amount: c.amount - used };
    })
    .filter((c) => c.amount > 0);
}
// Rebuild legacy balance from original chronological credits/debits (before expiry existed).
function legacyCredits(balance, orders, now) {
  let credits = [];
  const events = orders
    .flatMap((o) => [
      ...(o.walletUsed > 0
        ? [{ at: o.createdAt, amount: -o.walletUsed, id: o._id }]
        : []),
      ...(o.refund?.status === "credited"
        ? [{ at: o.refund.at, amount: o.refund.amount, id: o._id }]
        : []),
    ])
    .sort((a, b) => new Date(a.at) - new Date(b.at) || a.amount - b.amount);
  for (const e of events) {
    if (e.amount > 0) credits.push(credit(e.id, e.amount, e.at));
    else credits = spend(credits, Math.min(-e.amount, balanceOf(credits)));
  }
  const derived = balanceOf(credits);
  if (derived > balance) credits = spend(credits, derived - balance);
  if (derived < balance)
    credits.push(credit("legacy-unmatched", balance - derived, now));
  return active(credits, now);
}
// Refunds are the only source of credit; every wallet debit is persisted on its order.
// A debit on a pending checkout is already allocated and is included in used credit.
function creditTotals(balance, issued, used) {
  const refundedCredit = issued || 0,
    usedCredit = used || 0;
  return {
    refundedCredit,
    usedCredit,
    expiredCredit: Math.max(0, refundedCredit - usedCredit - balance),
  };
}
module.exports = {
  TTL,
  balanceOf,
  credit,
  active,
  spend,
  legacyCredits,
  creditTotals,
};
