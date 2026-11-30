const { test } = require("node:test");
const assert = require("node:assert/strict");
const w = require("../src/services/wallet-rules.service");
const d = (n) => new Date(Date.UTC(2026, 0, 1) + n * 86400000);
test("wallet credits expire independently exactly 30 days after issuance", () => {
  const a = w.credit("a", 50000, d(0)),
    b = w.credit("b", 10000, d(10));
  assert.equal(w.balanceOf(w.active([a, b], d(29))), 60000);
  assert.equal(w.balanceOf(w.active([a, b], d(30))), 10000);
  assert.equal(w.balanceOf(w.active([a, b], d(40))), 0);
});
test("oldest credit spent first, never negative, new credit does not extend old expiry", () => {
  const credits = w.active(
    [w.credit("b", 10000, d(10)), w.credit("a", 50000, d(0))],
    d(20),
  );
  const rest = w.spend(credits, 45000);
  assert.equal(w.balanceOf(rest), 15000);
  assert.equal(rest[0].amount, 5000);
  assert.equal(w.balanceOf(w.active(rest, d(30))), 10000);
  assert.throws(() => w.spend(rest, 15001));
});
test("legacy credits use historical refund dates and debits before applying expiry", () => {
  const orders = [
    {
      _id: "a",
      createdAt: d(-1),
      refund: { status: "credited", amount: 50000, at: d(0) },
    },
    { _id: "b", createdAt: d(5), walletUsed: 45000 },
    { _id: "c", refund: { status: "credited", amount: 10000, at: d(10) } },
  ];
  const remaining = w.legacyCredits(15000, orders, d(30));
  assert.equal(w.balanceOf(remaining), 10000);
  assert.equal(remaining[0].id, "c");
});
test("unmatched legacy credit receives one migration grace window, not indefinite extension", () => {
  const credits = w.legacyCredits(5000, [], d(0));
  assert.equal(w.balanceOf(w.active(credits, d(30))), 0);
});

test("wallet reporting reconciles all issued, used, expired and available credit in paise", () => {
  assert.deepEqual(w.creditTotals(5000, 100000, 45000), {
    refundedCredit: 100000,
    usedCredit: 45000,
    expiredCredit: 50000,
  });
  assert.deepEqual(w.creditTotals(50000, 50000, 0), {
    refundedCredit: 50000,
    usedCredit: 0,
    expiredCredit: 0,
  });
  assert.deepEqual(w.creditTotals(0, 50000, 50000), {
    refundedCredit: 50000,
    usedCredit: 50000,
    expiredCredit: 0,
  });
  assert.deepEqual(w.creditTotals(0, 50000, 0), {
    refundedCredit: 50000,
    usedCredit: 0,
    expiredCredit: 50000,
  });
  assert.deepEqual(w.creditTotals(10000, 0, 0), {
    refundedCredit: 0,
    usedCredit: 0,
    expiredCredit: 0,
  });
});
