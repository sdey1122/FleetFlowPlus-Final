const test = require("node:test"),
  assert = require("node:assert/strict");
const account = require("../src/services/account-status");
const { range, expiry, csvCell } = require("../src/services/audit-rules");
const { seal, verify } = require("../src/services/receipt-seal");
test("new pending and inactive staff cannot authenticate; existing staff and customers retain access", () => {
  for (const role of ["driver", "dispatcher"]) {
    assert.equal(account.allowed({ role, staffStatus: "pending" }), false);
    assert.equal(account.allowed({ role, staffStatus: "inactive" }), false);
    assert.equal(account.allowed({ role, staffStatus: "active" }), true);
    assert.equal(account.allowed({ role }), true);
  }
  assert.equal(account.allowed({ role: "customer" }), true);
  assert.equal(account.allowed({ role: "admin" }), true);
  assert.equal(
    account.allowed({ role: "customer", deletedAt: new Date() }),
    false,
  );
  assert.throws(
    () => account.assertActive({ role: "driver", staffStatus: "pending" }),
    (e) => e.code === "ACCOUNT_ON_HOLD",
  );
});
test("three calendar month TTL and six month export window", () => {
  const now = new Date("2026-12-06T12:00:00Z");
  assert.equal(
    expiry(new Date("2026-08-31T12:00:00Z")).toISOString(),
    "2026-11-30T12:00:00.000Z",
  );
  assert.equal(
    range({ from: "2026-06-06" }, now).at.$gte.toISOString(),
    "2026-09-06T12:00:00.000Z",
  );
  assert.throws(() => range({ from: "2026-06-01" }, now));
  assert.throws(() => range({ from: "bad" }, now));
});
test("CSV quotes and formula injection protection", () => {
  assert.equal(csvCell("=SUM(1,2)"), '"\'=SUM(1,2)"');
  assert.equal(csvCell('a,"b"'), '"a,""b"""');
});
test("receipt HMAC authenticates immutable transaction fields, rejects tampered price or code", () => {
  const o = {
      _id: "id",
      number: "FFP-1",
      trackingId: "trk",
      price: { total: 11800, delivery: 10000, platformFee: 0, tax: 1800 },
    },
    a = {
      paymentId: "pay",
      status: "captured",
      amount: 11800,
      at: "2026-12-06T00:00:00Z",
      method: "card",
    };
  const code = seal(o, a, "test-secret");
  assert.equal(code.length, 64);
  assert.equal(verify(o, a, code, "test-secret"), true);
  assert.equal(
    verify({ ...o, price: { ...o.price, total: 100 } }, a, code, "test-secret"),
    false,
  );
  assert.equal(verify(o, a, "wrong", "test-secret"), false);
});
