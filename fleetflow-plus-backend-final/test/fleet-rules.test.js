const test = require("node:test");
const assert = require("node:assert/strict");
const r = require("../src/services/fleet-rules.service");
test("fuel estimates include reserve; no negative balances hidden", () => {
  const v = { tankLitres: 50, fuelLitres: 20, kmPerLitre: 10 };
  const short = r.fuelPlan(100, v);
  assert.equal(short.requiredLitres, 15);
  assert.equal(short.additionalLitres, 0);
  assert.equal(short.remainingLitres, 10);
  assert.equal(r.fuelPlan(160, v).feasible, true);
  const long = r.fuelPlan(400, v);
  assert.equal(long.additionalLitres, 25);
  assert.equal(long.estimatedRefuelStops, 1);
  assert.equal(long.remainingLitres, 5);
  assert.equal(long.estimatedRefuelCost, 250000);
  const veryLong = r.fuelPlan(1500, v);
  assert.equal(veryLong.additionalLitres, 135);
  assert.equal(veryLong.estimatedRefuelStops, 3);
  assert.equal(
    r.fuelPlan(100, { ...v, fuelLitres: 0 }).preDepartureRefuel,
    true,
  );
});
test("tank validation rejects invalid readings", () => {
  assert.throws(() => r.validateFuel(51, 50), { code: "INVALID_FUEL" });
  assert.throws(() => r.validateFuel(-1, 50), { code: "INVALID_FUEL" });
  assert.throws(() => r.validateFuel(NaN, 50), { code: "INVALID_FUEL" });
  assert.equal(r.validateFuel(0, 50), 0);
  assert.equal(r.validateFuel(3.145, 50), 3.15);
});
test("strict delivery lifecycle and maximum five stops", () => {
  let state = "driver_assigned";
  for (const e of ["pickup", "depart"]) state = r.nextStatus(state, e, 0);
  assert.equal(state, "in_transit");
  for (let i = 0; i < 5; i++)
    assert.equal(r.nextStatus(state, "stop", i), "in_transit");
  assert.throws(() => r.nextStatus(state, "stop", 5), { code: "STOP_LIMIT" });
  assert.throws(() => r.nextStatus(state, "deliver", 0), {
    code: "INVALID_TRANSITION",
  });
  assert.equal(
    r.nextStatus(r.nextStatus(state, "out_for_delivery", 0), "deliver", 0),
    "delivery_review",
  );
  assert.throws(() => r.nextStatus("delivered", "deliver", 0), {
    code: "INVALID_TRANSITION",
  });
});
test("driver earnings rounded to paise and calculated only from delivery charge", () => {
  assert.equal(r.driverPay(12345), 1235);
  assert.equal(r.driverPay(20000), 2000);
});
test("candidate rank uses geographic distance and recognizes stale location", () => {
  assert.equal(r.distanceKm({ lat: 22, lon: 88 }, { lat: 22, lon: 88 }), 0);
  assert.ok(r.distanceKm({ lat: 22, lon: 88 }, { lat: 23, lon: 88 }) > 110);
  assert.equal(r.distanceKm(null, { lat: 23, lon: 88 }), null);
  assert.ok(r.fresh({ lat: 22, lon: 88, at: new Date() }));
  assert.ok(
    !r.fresh({ lat: 22, lon: 88, at: new Date(Date.now() - 16 * 60000) }),
  );
});

test("manual availability expires after 12 hours, GPS after 15 minutes, future reports rejected", () => {
  const now = Date.now();
  const p = { lat: 22, lon: 88 };
  assert.equal(
    r.fresh({ ...p, source: "manual", at: new Date(now - 11 * 3600000) }, now),
    true,
  );
  assert.equal(
    r.fresh({ ...p, source: "manual", at: new Date(now - 13 * 3600000) }, now),
    false,
  );
  assert.equal(
    r.fresh({ ...p, source: "gps", at: new Date(now - 16 * 60000) }, now),
    false,
  );
  assert.equal(r.fresh({ ...p, at: new Date(now + 1000) }, now), false);
});

test("2–7 day window and explicit early approval", () => {
  const start = new Date("2026-11-27T00:00:00Z");
  const w = r.deliveryWindow(100, start);
  assert.equal(w.minDays, 2);
  assert.equal(w.maxDays, 3);
  assert.equal(r.deliveryWindow(4000, start).maxDays, 7);
  const op = { handoverAt: start, deliveryWindow: w };
  assert.throws(() => r.approvalMode({}, "early", "Actual delivery", start), {
    code: "DRIVER_CONFIRMATION_REQUIRED",
  });
  assert.throws(() => r.approvalMode(op, "normal", undefined, start), {
    code: "EARLY_APPROVAL_REQUIRED",
  });
  assert.throws(() => r.approvalMode(op, "early", "", start), {
    code: "EARLY_REASON_REQUIRED",
  });
  assert.equal(r.approvalMode(op, "early", "Actual handover", start), true);
  assert.equal(
    r.approvalMode(
      { ...op, handoverAt: w.earliestAt },
      "normal",
      undefined,
      w.earliestAt,
    ),
    false,
  );
});

test("early handover remains early even when dispatcher approves later", () => {
  const handoverAt = new Date("2026-11-29T00:00:00Z");
  const earliestAt = new Date("2026-12-01T00:00:00Z");
  const now = new Date("2026-12-03T00:00:00Z");
  assert.equal(
    r.approvalMode(
      { handoverAt, deliveryWindow: { earliestAt } },
      "early",
      "Earlier actual handover",
      now,
    ),
    true,
  );
});
