const test = require("node:test");
const assert = require("node:assert/strict");
const { nextSlot } = require("../src/services/fleet-slots");
const { describe } = require("../src/services/audit-description");
test("admin fleet allocates more than five unique slots, dispatcher does not", () => {
  const vehicles = Array.from({ length: 80 }, (_, i) => ({ slot: i + 1 }));
  assert.equal(nextSlot(vehicles), null);
  assert.equal(nextSlot(vehicles, true), 81);
  assert.equal(nextSlot([{ slot: 1 }, { slot: 3 }]), 2);
  assert.equal(nextSlot([], true), 1);
});
test("audit descriptions are readable and preserve status transitions", () => {
  const r = describe({
    action: "/admin-api/users/:id/status",
    outcome: "success",
    details: { before: "pending", after: "active", target: "abc" },
  });
  assert.equal(r.description, "Staff status change completed successfully.");
  assert.match(r.detailsText, /changed from Pending to Active/);
  assert.match(r.detailsText, /Target account: abc/);
  assert.doesNotMatch(r.detailsText, /\{|\}/);
});
test("empty audit details show a dash; failed payment has readable reason", () => {
  assert.equal(
    describe({ action: "/auth/logout", outcome: "success" }).detailsText,
    "-",
  );
  const r = describe({
    action: "/fleet/orders/:id/assign",
    outcome: "failure",
    details: {
      errorCode: "VEHICLE_BUSY",
      plannedRefuelStops: 0,
      active: false,
    },
  });
  assert.match(r.description, /unsuccessful/);
  assert.match(r.detailsText, /vehicle is already reserved/);
  assert.match(r.detailsText, /Planned refuelling stops: 0/);
  assert.match(r.detailsText, /Active: No/);
  assert.match(
    describe({ action: "/admin-api/receipts/verify", outcome: "success" })
      .description,
    /Receipt integrity verification/,
  );
});
