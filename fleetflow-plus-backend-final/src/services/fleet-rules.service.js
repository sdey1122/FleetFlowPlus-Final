const { apiError } = require("../utils/apiResponse");
const { REFERENCE_FUEL_PAISE_PER_LITRE } = require("../constants/shipping");
const fail = (code, msg) => {
  throw apiError(400, code, msg);
};
function distanceKm(a, b) {
  if (!a || !b) return null;
  const r = Math.PI / 180;
  const dlat = (b.lat - a.lat) * r,
    dlon = (b.lon - a.lon) * r;
  const h =
    Math.sin(dlat / 2) ** 2 +
    Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dlon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}
const round = (n) => Math.round(n * 100) / 100;
function fuelPlan(km, vehicle) {
  const { tankLitres: tank, fuelLitres: fuel, kmPerLitre: mileage } = vehicle;
  if (
    ![km, tank, fuel, mileage].every(Number.isFinite) ||
    km < 0 ||
    tank <= 0 ||
    mileage <= 0 ||
    fuel < 0 ||
    fuel > tank
  )
    fail("INVALID_FUEL_PLAN", "Invalid route or vehicle fuel data.");
  const estimated = km / mileage,
    reserve = tank * 0.1,
    usable = tank - reserve;
  const required = estimated + reserve;
  const additional = Math.max(0, required - fuel);

  const preDeparture = fuel <= reserve && additional > 0;
  const departureFuel = preDeparture ? tank : fuel;
  const enRoute = Math.max(
    0,
    Math.ceil(
      (estimated - Math.max(0, departureFuel - reserve) - 1e-9) / usable,
    ),
  );
  const stops = (preDeparture ? 1 : 0) + enRoute;
  return {
    distanceKm: round(km),
    estimatedLitres: round(estimated),
    reserveLitres: round(reserve),
    requiredLitres: round(required),
    remainingLitres: round(Math.max(reserve, fuel - estimated)),
    additionalLitres: Math.max(0, Math.ceil(additional * 100 - 1e-8)) / 100,
    estimatedRefuelStops: stops,
    preDepartureRefuel: preDeparture,
    maxLegKm: round(usable * mileage),
    estimatedFuelCost: Math.round(estimated * REFERENCE_FUEL_PAISE_PER_LITRE),
    estimatedRefuelCost: Math.max(
      0,
      Math.ceil(additional * REFERENCE_FUEL_PAISE_PER_LITRE - 1e-8),
    ),
    referenceFuelPaisePerLitre: REFERENCE_FUEL_PAISE_PER_LITRE,
    needsRefuel: additional > 1e-9,
    feasible: true,
  };
}
function validateFuel(value, tank) {
  if (!Number.isFinite(value) || value < 0 || value > tank)
    fail("INVALID_FUEL", "Fuel must be between zero and tank capacity.");
  return round(value);
}
function nextStatus(status, event, stopCount) {
  const transitions = {
    driver_assigned: { pickup: "picked_up" },
    picked_up: { depart: "in_transit" },
    in_transit: { stop: "in_transit", out_for_delivery: "out_for_delivery" },
    out_for_delivery: { deliver: "delivery_review" },
  };
  const next = transitions[status]?.[event];
  if (!next)
    fail(
      "INVALID_TRANSITION",
      "This action is not available at the current shipment stage.",
    );
  if (event === "stop" && stopCount >= 5)
    fail("STOP_LIMIT", "A maximum of five intermediate stops is allowed.");
  return next;
}
const driverPay = (delivery) => Math.round(delivery * 0.1);
const fresh = (loc, now = Date.now()) => {
  if (!loc || !Number.isFinite(loc.lat) || !Number.isFinite(loc.lon))
    return false;
  const age = now - new Date(loc.at).getTime();
  return age >= 0 && age <= (loc.source === "manual" ? 12 * 60 : 15) * 60000;
};
// Calendar-duration estimate from assignment; not a promise or automatic delivery.
function deliveryWindow(km, assignedAt) {
  const minDays = Math.min(6, Math.max(2, Math.ceil(km / 350)));
  const maxDays = Math.min(7, minDays + 1);
  const start = new Date(assignedAt).getTime();
  return {
    minDays,
    maxDays,
    earliestAt: new Date(start + minDays * 86400000),
    latestAt: new Date(start + maxDays * 86400000),
  };
}
function approvalMode(op, mode, reason, at = new Date()) {
  if (!op?.handoverAt || !op.deliveryWindow?.earliestAt)
    fail(
      "DRIVER_CONFIRMATION_REQUIRED",
      "Driver handover confirmation is required.",
    );
  const handover = new Date(op.handoverAt);
  if (!Number.isFinite(handover.getTime()) || handover > new Date(at))
    fail("INVALID_HANDOVER_TIME", "Invalid driver handover timestamp.");
  const early = handover < new Date(op.deliveryWindow.earliestAt);
  if (early && mode !== "early")
    fail(
      "EARLY_APPROVAL_REQUIRED",
      "Use early delivery approval with a reason before the estimated delivery window.",
    );
  if (!early && mode !== "normal")
    fail(
      "NORMAL_APPROVAL_REQUIRED",
      "Use normal approval for handovers occurring within or after the estimated window.",
    );
  if (
    mode === "early" &&
    (typeof reason !== "string" || reason.trim().length < 3)
  )
    fail("EARLY_REASON_REQUIRED", "Provide an early delivery reason.");
  return early;
}
module.exports = {
  deliveryWindow,
  approvalMode,
  distanceKm,
  fuelPlan,
  validateFuel,
  nextStatus,
  driverPay,
  fresh,
  round,
};
