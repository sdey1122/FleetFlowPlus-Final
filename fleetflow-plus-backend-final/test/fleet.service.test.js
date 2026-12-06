const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const crypto = require("node:crypto");
const ids = {
  order: "507f1f77bcf86cd799439011",
  vehicle: "507f1f77bcf86cd799439012",
  driver: "507f1f77bcf86cd799439013",
  dispatcher: "507f1f77bcf86cd799439014",
  customer: "507f1f77bcf86cd799439015",
  other: "507f1f77bcf86cd799439016",
};
let order,
  vehicle,
  orders = [],
  providerDown = false,
  busy = false,
  signals,
  notices,
  storedDriverLocation,
  walletCredit = 0,
  walletCredits = [],
  reserveDuringReverse = false,
  reverseCalls = 0,
  candidateUsers = [];
const p = { lat: 22.5, lon: 88.3, label: "Kolkata" },
  dest = { lat: 23.5, lon: 88.3, label: "Destination" };
const mkDoc = (x) =>
  Object.assign(x, {
    save: async () => {},
    markModified: () => {},
    toObject() {
      const { ...data } = this;
      delete data.save;
      delete data.markModified;
      delete data.toObject;
      return structuredClone(data);
    },
  });
function reset() {
  reserveDuringReverse = false;
  reverseCalls = 0;
  candidateUsers = [];
  providerDown = false;
  walletCredit = 0;
  walletCredits = [];
  storedDriverLocation = undefined;
  signals = [];
  notices = new Set();
  busy = false;
  order = mkDoc({
    _id: ids.order,
    id: ids.order,
    __v: 0,
    customer: ids.customer,
    dispatcher: ids.dispatcher,
    driver: null,
    number: "FFP-TEST",
    status: "awaiting_dispatch",
    paymentStatus: "paid",
    activeAssignment: false,
    shipment: { pickup: p, destination: dest, weight: 2 },
    route: {
      distance: 100000,
      coordinates: [
        [p.lat, p.lon],
        [dest.lat, dest.lon],
      ],
    },
    price: { delivery: 30000, total: 45000, chargeable: 2 },
    timeline: [],
    operations: {
      inspection: {
        condition: "good",
        weight: 2,
        length: 10,
        width: 10,
        height: 10,
      },
    },
  });
  vehicle = mkDoc({
    _id: ids.vehicle,
    id: ids.vehicle,
    owner: ids.dispatcher,
    registration: "WB-TEST",
    name: "Test van",
    capacityKg: 100,
    tankLitres: 50,
    fuelLitres: 30,
    kmPerLitre: 10,
    location: p,
    activeOrder: null,
    updatedAt: "same",
    fuelHistory: [],
  });
  orders = [order];
}
const match = (o, q) =>
  Object.entries(q).every(([k, v]) =>
    k === "$or"
      ? v.some((x) => match(o, x))
      : v && typeof v === "object" && "$ne" in v
        ? o[k] !== v.$ne
        : v && typeof v === "object" && "$in" in v
          ? v.$in.includes(o[k])
          : o[k] === v,
  );
const query = (o) => ({
  lean: async () =>
    Array.isArray(o)
      ? o.map((x) => (x.toObject ? x.toObject() : x))
      : o?.toObject
        ? o.toObject()
        : o,
  session: async () => o,
  slice() {
    return this;
  },
  select() {
    return this;
  },
});
const fakeOrder = {
  init: async () => {},
  findOne: (q) => query(orders.find((o) => match(o, q)) || null),
  find: (q) => query(orders.filter((o) => match(o, q))),
  exists: (q) =>
    query(busy || orders.some((o) => match(o, q)) ? { _id: "busy" } : null),
};
const fakeVehicle = {
  find: (q) => query(match(vehicle, q) ? [vehicle] : []),
  init: async () => {},
  findOne: (q) => query(match(vehicle, q) ? vehicle : null),
  findOneAndUpdate: async (q, b) => {
    if (!match(vehicle, q)) return null;
    Object.assign(vehicle, b.$set);
    return vehicle;
  },
  updateOne: async (q, b) => {
    if (b.$set) Object.assign(vehicle, b.$set);
    return { matchedCount: 1 };
  },
};
const fakeUser = {
  findById: () => query({ walletBalance: walletCredit, walletCredits }),
  findOne: (q) =>
    query(
      q._id === ids.driver
        ? {
            _id: ids.driver,
            name: "Driver",
            driverLocation: storedDriverLocation || { ...p, at: new Date() },
          }
        : null,
    ),
  updateOne: async (q, b) => {
    if (b.$set?.driverLocation) storedDriverLocation = b.$set.driverLocation;
    if (b.$set?.walletBalance !== undefined) {
      walletCredit = b.$set.walletBalance;
      walletCredits = structuredClone(b.$set.walletCredits);
    }
    return { matchedCount: 1 };
  },
  find: (q) =>
    query(q?.role === "driver" ? candidateUsers : [{ _id: ids.dispatcher }]),
};
let tipPipeline, tipFilter;
const fakeTip = {
  aggregate: async (pipeline) => {
    tipPipeline = pipeline;
    return [
      {
        _id: "tip",
        shipment: ids.order,
        amount: 5000,
        customerName: "Example customer",
        orderNumber: "FFP-TEST",
        paidAt: new Date(),
        paymentId: "pay_123",
      },
    ];
  },
  countDocuments: async (filter) => {
    tipFilter = filter;
    return 21;
  },
};
fakeOrder.collection = { name: "shipmentorders" };
const fakeMongoose = {
  Types: {
    ObjectId: class {
      constructor(id) {
        this.id = id;
      }
    },
  },
  startSession: async () => ({
    withTransaction: async (cb) => {
      const old = storedDriverLocation,
        oldWallet = walletCredit,
        oldCredits = structuredClone(walletCredits);
      try {
        return await cb();
      } catch (e) {
        storedDriverLocation = old;
        walletCredit = oldWallet;
        walletCredits = oldCredits;
        throw e;
      }
    },
    endSession: async () => {},
  }),
};
const old = Module._load;
Module._load = function (name, ...args) {
  if (name === "mongoose") return fakeMongoose;
  if (name === "../model/order.model") return fakeOrder;
  if (name === "../model/vehicle.model") return fakeVehicle;
  if (name === "../model/auth.model") return fakeUser;
  if (name === "../model/tip.model") return fakeTip;
  if (name === "./notification.service")
    return {
      safe: async (f) => f(),
      orderEvent: async (id, k) => notices.add(id + k),
      create: async (id, k) => notices.add(id + k),
    };
  if (name === "../config/socket")
    return { operationsChanged: (id) => signals.push(id) };
  if (name === "./routing.service")
    return {
      reverse: async (point) => {
        reverseCalls++;
        if (reserveDuringReverse) vehicle.activeOrder = ids.order;
        return { ...point, label: "Verified parking address" };
      },
      route: async () => {
        if (providerDown)
          throw Object.assign(new Error("Route limit"), { code: "NO_ROUTE" });
        return {
          distance: 100000,
          duration: 5000,
          coordinates: [
            [p.lat, p.lon],
            [dest.lat, dest.lon],
          ],
        };
      },
    };
  return old.call(this, name, ...args);
};
let fleet;
try {
  fleet = require("../src/services/fleet.service");
} finally {
  Module._load = old;
}
const dispatcher = { id: ids.dispatcher },
  driver = { id: ids.driver };
const assign = () =>
  fleet.assign(dispatcher, ids.order, {
    vehicleId: ids.vehicle,
    driverId: ids.driver,
  });
const event = (type, fuel, recipient) => ({
  eventId: crypto.randomUUID(),
  event: type,
  fuelLitres: fuel,
  location: { lat: 23, lon: 88, accuracy: 12 },
  note: "Actual report",
  ...(recipient ? { recipient } : {}),
});
test("assignment rejects nonowner, bad parcel condition, busy driver and unconfirmed refuel plan", async () => {
  reset();
  await assert.rejects(
    () =>
      fleet.assign({ id: ids.other }, ids.order, {
        vehicleId: ids.vehicle,
        driverId: ids.driver,
      }),
    { code: "ORDER_UNAVAILABLE" },
  );
  order.operations.inspection.condition = "damaged";
  await assert.rejects(assign, { code: "INSPECTION_REQUIRED" });
  order.operations.inspection.condition = "good";
  busy = true;
  await assert.rejects(assign, { code: "DRIVER_BUSY" });
  busy = false;
  vehicle.fuelLitres = 5;
  await assert.rejects(assign, { code: "REFUEL_PLAN_REQUIRED" });
  assert.equal(vehicle.activeOrder, null);
  assert.equal(order.status, "awaiting_dispatch");
  await fleet.assign(dispatcher, ids.order, {
    vehicleId: ids.vehicle,
    driverId: ids.driver,
    confirmRefuelPlan: true,
  });
  assert.ok(order.operations.plan.needsRefuel);
  assert.equal(order.operations.plan.additionalLitres, 10);
  assert.equal(vehicle.activeOrder, ids.order);
});
test("driver can update own trip only; completion releases vehicle, records earnings once, and duplicate stop is idempotent", async () => {
  reset();
  await assign();
  assert.equal(order.status, "driver_assigned");
  assert.equal(vehicle.activeOrder, ids.order);
  assert.ok(order.activeAssignment);
  await assert.rejects(
    () => fleet.advance({ id: ids.other }, ids.order, event("pickup", 28)),
    { code: "ORDER_NOT_FOUND" },
  );
  await fleet.advance(driver, ids.order, event("pickup", 28));
  await fleet.advance(driver, ids.order, event("depart", 27));
  const stop = event("stop", 23);
  await fleet.advance(driver, ids.order, stop);
  await fleet.advance(driver, ids.order, stop);
  assert.equal(order.operations.stops.length, 1);
  await fleet.advance(driver, ids.order, event("out_for_delivery", 20));
  const delivered = event("deliver", 18, "Recipient");
  await fleet.advance(driver, ids.order, delivered);
  assert.equal(order.status, "delivery_review");
  assert.equal(order.operations.driverEarning, 0);
  assert.equal(vehicle.activeOrder, ids.order);
  await assert.rejects(
    () => fleet.finalize(dispatcher, ids.order, { mode: "normal" }),
    { code: "EARLY_APPROVAL_REQUIRED" },
  );
  await fleet.finalize(dispatcher, ids.order, {
    mode: "early",
    reason: "Actual early handover",
  });
  assert.equal(vehicle.fuelLitres, 18);
  assert.equal(vehicle.activeOrder, null);
  assert.equal(order.status, "delivered");
  assert.equal(order.operations.driverEarning, 3000);
  assert.equal(order.operations.finalFuel, 18);
  assert.equal(order.activeAssignment, false);
  await fleet.advance(driver, ids.order, delivered);
  assert.equal(order.operations.events.length, 5);
  assert.equal(notices.size, 21);
  await fleet.finalize(dispatcher, ids.order, {
    mode: "early",
    reason: "duplicate",
  });
  assert.equal(notices.size, 21);
});

test("manual availability writes only driver record, invalidates dispatcher and rejects active trip without altering vehicle", async () => {
  reset();
  const b = { lat: 22.5, lon: 88.3, label: "Available near branch" };
  const loc = await fleet.manualLocation(driver, b);
  assert.equal(loc.source, "manual");
  assert.equal(loc.accuracy, undefined);
  assert.equal(storedDriverLocation.label, b.label);
  assert.equal(vehicle.location, p);
  assert.equal(order.operations.liveLocation, undefined);
  assert.ok(signals.includes(ids.dispatcher));
  await assign();
  await assert.rejects(() => fleet.manualLocation(driver, { ...b, lat: 23 }), {
    code: "DRIVER_BUSY",
  });
  assert.equal(storedDriverLocation.lat, b.lat);
  assert.equal(order.operations.liveLocation, undefined);
  assert.equal(vehicle.location, p);
});

test("driver must confirm; optional customer acknowledgement is idempotent; refuel count does not change payment or earnings", async () => {
  reset();
  await assign();
  const customer = { id: ids.customer };
  await assert.rejects(
    () =>
      fleet.finalize(dispatcher, ids.order, { mode: "early", reason: "demo" }),
    { code: "DRIVER_CONFIRMATION_REQUIRED" },
  );
  await assert.rejects(() => fleet.acknowledge(customer, ids.order), {
    code: "HANDOVER_PENDING",
  });
  await fleet.advance(driver, ids.order, event("pickup", 28));
  await fleet.advance(driver, ids.order, {
    ...event("depart", 30),
    refuelCount: 1,
  });
  await assert.rejects(
    () =>
      fleet.advance(driver, ids.order, {
        ...event("stop", 29),
        refuelCount: 0,
      }),
    { code: "INVALID_REFUEL_COUNT" },
  );
  await fleet.advance(driver, ids.order, {
    ...event("out_for_delivery", 27),
    refuelCount: 1,
  });
  await fleet.advance(driver, ids.order, {
    ...event("deliver", 25, "Recipient"),
    refuelCount: 2,
  });
  assert.equal(order.operations.refuelCount, 2);
  await assert.rejects(
    () =>
      fleet.finalize({ id: ids.other }, ids.order, {
        mode: "early",
        reason: "demo",
      }),
    { code: "ORDER_NOT_FOUND" },
  );
  await assert.rejects(() => fleet.acknowledge({ id: ids.other }, ids.order), {
    code: "ORDER_NOT_FOUND",
  });
  await fleet.acknowledge(customer, ids.order);
  const count = order.timeline.length;
  await fleet.acknowledge(customer, ids.order);
  assert.equal(order.timeline.length, count);
  await fleet.finalize(dispatcher, ids.order, {
    mode: "early",
    reason: "Actual handover",
  });
  assert.equal(order.operations.approval.customerConfirmedAtApproval, true);
  assert.equal(order.operations.driverEarning, 3000);
  assert.equal(order.price.delivery, 30000);
});

test("normal approval after estimated start and late optional customer receipt", async () => {
  reset();
  await assign();
  await fleet.advance(driver, ids.order, event("pickup", 28));
  await fleet.advance(driver, ids.order, event("depart", 27));
  await fleet.advance(driver, ids.order, event("out_for_delivery", 25));
  await fleet.advance(driver, ids.order, event("deliver", 23, "Recipient"));
  order.operations.deliveryWindow.earliestAt = new Date(Date.now() - 1000);
  await fleet.finalize(dispatcher, ids.order, { mode: "normal" });
  assert.equal(order.status, "delivered");
  assert.equal(order.operations.approval.customerConfirmedAtApproval, false);
  assert.equal(vehicle.activeOrder, null);
  await fleet.acknowledge({ id: ids.customer }, ids.order);
  assert.ok(order.operations.customerReceivedAt);
  assert.equal(order.operations.approval.customerConfirmedAtApproval, false);
});

function addOrder(number, pickup = p) {
  const data = order.toObject();
  const x = mkDoc({
    ...data,
    _id: "507f1f77bcf86cd7994390" + number,
    id: "507f1f77bcf86cd7994390" + number,
    number: "FFP-" + number,
    status: "awaiting_dispatch",
    driver: null,
    vehicle: null,
    activeAssignment: false,
    shipment: { ...data.shipment, pickup },
    operations: { inspection: data.operations.inspection },
    timeline: [],
  });
  orders.push(x);
  return x;
}
const assignOther = (o) =>
  fleet.assign(dispatcher, o.id, {
    vehicleId: ids.vehicle,
    driverId: ids.driver,
    confirmRefuelPlan: true,
  });
test("two parcels share a predeparture vehicle; all pickups required; release only after last parcel", async () => {
  reset();
  await assign();
  const second = addOrder("19");
  await assignOther(second);
  assert.equal(second.activeAssignment, true);
  assert.equal(vehicle.activeOrder, order.id);
  assert.equal(order.operations.plan.loadCount, 2);
  await fleet.advance(driver, order.id, event("pickup", 28));
  await assert.rejects(
    () => fleet.advance(driver, order.id, event("depart", 27)),
    { code: "LOAD_NOT_READY" },
  );
  await fleet.advance(driver, second.id, event("pickup", 28));
  await fleet.advance(driver, order.id, event("depart", 27));
  assert.equal(second.status, "in_transit");
  const third = addOrder("20");
  await assert.rejects(() => assignOther(third), { code: "VEHICLE_BUSY" });
  await fleet.tripLocation(driver, {
    lat: 23,
    lon: 88,
    label: "Manual position",
  });
  assert.equal(order.operations.liveLocation.source, "manual");
  assert.equal(second.operations.liveLocation.label, "Manual position");
  assert.equal(second.operations.lastGpsLocation.source, "gps");
  await fleet.advance(driver, order.id, event("out_for_delivery", 20));
  await fleet.advance(driver, order.id, event("deliver", 18, "Recipient"));
  await fleet.finalize(dispatcher, order.id, {
    mode: "early",
    reason: "Actual early handover",
  });
  assert.equal(vehicle.activeOrder, second.id);
  assert.equal(second.activeAssignment, true);
  await fleet.failDelivery(dispatcher, second.id, {
    reason: "Parcel safely recovered",
  });
  assert.equal(vehicle.activeOrder, null);
  assert.equal(walletCredit, 45000);
});
test("another pickup or excess aggregate payload cannot join load", async () => {
  reset();
  await assign();
  let next = addOrder("19", { lat: 24, lon: 88, label: "Other location" });
  await assert.rejects(() => assignOther(next), { code: "VEHICLE_BUSY" });
  next = addOrder("20");
  vehicle.capacityKg = 3;
  await assert.rejects(() => assignOther(next), { code: "CAPACITY_LIMIT" });
});
test("long journey can require more than 100 refuels; paid price unchanged", async () => {
  reset();
  order.route.distance = 3000000;
  vehicle.tankLitres = 1;
  vehicle.fuelLitres = 0.1;
  vehicle.kmPerLitre = 2;
  await fleet.assign(dispatcher, order.id, {
    vehicleId: ids.vehicle,
    driverId: ids.driver,
    confirmRefuelPlan: true,
  });
  assert.ok(order.operations.plan.estimatedRefuelStops > 100);
  assert.equal(order.price.total, 45000);
});
test("manual trip location rejected for idle driver and accepted after assignment without moving parked vehicle", async () => {
  reset();
  const pin = { lat: 23, lon: 88, label: "Actual manual position" };
  await assert.rejects(() => fleet.tripLocation(driver, pin), {
    code: "TRIP_LOCATION_UNAVAILABLE",
  });
  await assign();
  await fleet.tripLocation(driver, pin);
  assert.equal(order.operations.liveLocation.source, "manual");
  assert.equal(vehicle.location, p);
});
test("manual status updates do not fabricate GPS; early classification uses actual handover", async () => {
  reset();
  await assign();
  await fleet.advance(driver, ids.order, event("pickup", 28));
  const gps = structuredClone(order.operations.liveLocation);
  const depart = event("depart", 27);
  delete depart.location;
  await assert.rejects(() => fleet.advance(driver, ids.order, depart), {
    code: "LOCATION_REQUIRED",
  });
  await fleet.advance(driver, ids.order, { ...depart, manualReport: true });
  assert.deepEqual(order.operations.liveLocation, gps);
  assert.equal(order.operations.events.at(-1).locationUnreported, true);
  await fleet.advance(driver, ids.order, event("out_for_delivery", 26));
  const delivery = event("deliver", 24, "Recipient");
  delete delivery.location;
  await fleet.advance(driver, ids.order, { ...delivery, manualReport: true });
  assert.equal(order.status, "delivery_review");
  assert.equal(vehicle.activeOrder, ids.order);
  const handed = order.operations.handoverAt;
  order.operations.deliveryWindow.earliestAt = new Date(
    handed.getTime() + 1000,
  );
  await fleet.finalize(dispatcher, ids.order, {
    mode: "early",
    reason: "Actual handover ahead of schedule",
  });
  assert.equal(order.operations.handoverAt, handed);
  assert.equal(order.operations.approval.mode, "early");
  assert.equal(vehicle.activeOrder, null);
});

test("delivery failure credits wallet once and releases vehicle; only assigned dispatcher may fail", async () => {
  reset();
  await assign();
  await assert.rejects(
    () =>
      fleet.failDelivery({ id: ids.other }, ids.order, {
        reason: "Parcel returned safely",
      }),
    { code: "ORDER_NOT_FOUND" },
  );
  await fleet.failDelivery(dispatcher, ids.order, {
    reason: "Parcel returned safely",
  });
  assert.equal(order.status, "delivery_failed");
  assert.equal(order.paymentStatus, "paid");
  assert.equal(order.activeAssignment, false);
  assert.equal(vehicle.activeOrder, null);
  assert.equal(walletCredit, 45000);
  assert.equal(order.refund.amount, 45000);
  await fleet.failDelivery(dispatcher, ids.order, {
    reason: "Repeated request",
  });
  assert.equal(walletCredit, 45000);
  await assert.rejects(
    () =>
      fleet.finalize(dispatcher, ids.order, {
        mode: "early",
        reason: "Cannot approve failed",
      }),
    { code: "DRIVER_CONFIRMATION_REQUIRED" },
  );
});
test("dispatcher can plan extra refuels but not fewer than computed minimum", async () => {
  reset();
  vehicle.fuelLitres = 5;
  await assert.rejects(
    () =>
      fleet.assign(dispatcher, ids.order, {
        vehicleId: ids.vehicle,
        driverId: ids.driver,
        confirmRefuelPlan: true,
        plannedRefuelStops: 0,
      }),
    { code: "REFUEL_COUNT_INVALID" },
  );
  await fleet.assign(dispatcher, ids.order, {
    vehicleId: ids.vehicle,
    driverId: ids.driver,
    confirmRefuelPlan: true,
    plannedRefuelStops: 3,
  });
  assert.equal(order.operations.plan.plannedRefuelStops, 3);
  assert.equal(order.price.total, 45000);
});
test("driver issue report does not refund or release until dispatcher authorizes failure", async () => {
  reset();
  await assign();
  await assert.rejects(
    () =>
      fleet.reportFailure({ id: ids.other }, ids.order, {
        reason: "Unavailable recipient",
      }),
    { code: "ORDER_NOT_FOUND" },
  );
  await fleet.reportFailure(driver, ids.order, {
    reason: "Unavailable recipient",
  });
  assert.equal(order.operations.failureReport.reason, "Unavailable recipient");
  assert.equal(order.activeAssignment, true);
  assert.equal(walletCredit, 0);
  await fleet.reportFailure(driver, ids.order, {
    reason: "Duplicate issue report",
  });
  assert.equal(order.operations.failureReport.reason, "Unavailable recipient");
  await fleet.failDelivery(dispatcher, ids.order, {
    reason: "Parcel recovered at branch",
  });
  assert.equal(walletCredit, 45000);
  assert.equal(vehicle.activeOrder, null);
});

test("stored delivery route remains usable if deadhead routing is unavailable; estimate is explicitly labelled", async () => {
  reset();
  providerDown = true;
  vehicle.location = { lat: 24.5, lon: 88.3, label: "Distant branch" };
  const plan = await fleet.roadPlan(dispatcher, order.id, vehicle.id);
  assert.equal(plan.deadheadEstimated, true);
  assert.equal(plan.shipmentKm, 100);
  assert.ok(plan.deadheadKm > 200);
  await fleet.assign(dispatcher, order.id, {
    vehicleId: vehicle.id,
    driverId: ids.driver,
    confirmRefuelPlan: true,
  });
  assert.equal(order.operations.plan.deadheadEstimated, true);
});

test("manual trip pin persists through background GPS and progress until explicit GPS resume", async () => {
  reset();
  await assign();
  await fleet.advance(driver, order.id, event("pickup", 28));
  await fleet.advance(driver, order.id, event("depart", 27));
  const pin = { lat: 24, lon: 89, label: "Self-reported position" };
  await fleet.tripLocation(driver, pin);
  await fleet.location(driver, { lat: 21, lon: 82, accuracy: 20 });
  assert.equal(order.operations.liveLocation.lat, 24);
  assert.equal(order.operations.liveLocation.source, "manual");
  await fleet.advance(driver, order.id, event("out_for_delivery", 26));
  assert.equal(order.operations.liveLocation.lat, 24);
  assert.equal(order.operations.lastGpsLocation.source, "gps");
  await fleet.location(driver, {
    lat: 21,
    lon: 82,
    accuracy: 20,
    resumeGps: true,
  });
  assert.equal(order.operations.liveLocation.lat, 21);
  assert.equal(order.operations.liveLocation.source, "gps");
});

test("driver tip ledger is paginated and matches only paid tips owned by authenticated driver", async () => {
  const p = await fleet.driverTipHistory(
    { id: ids.driver, role: "driver" },
    { page: 1, limit: 20 },
  );
  assert.equal(p.total, 21);
  assert.equal(p.items[0].customerName, "Example customer");
  assert.equal(tipPipeline[0].$match.driver.id, ids.driver);
  assert.equal(tipPipeline[0].$match.status, "paid");
  assert.equal(tipPipeline[2].$skip, 20);
  assert.equal(tipPipeline[3].$limit, 20);
  assert.deepEqual(tipFilter, { driver: ids.driver, status: "paid" });
  await assert.rejects(
    () => fleet.driverTipHistory({ id: ids.dispatcher, role: "dispatcher" }),
    { code: "FORBIDDEN" },
  );
});

test("idle vehicle reposition returns success after actually updating its location", async () => {
  reset();
  const result = await fleet.reposition(dispatcher, vehicle.id, {
    location: dest,
    note: "Parked at branch",
  });
  assert.equal(result.activeOrder, null);
  assert.equal(result.location.lat, dest.lat);
  assert.equal(result.location.label, "Verified parking address");
  assert.equal(vehicle.locationNote, "Parked at branch");
  assert.equal(reverseCalls, 1);
});
test("reposition rejects foreign or reserved vehicles before reverse geocoding and leaves position unchanged", async () => {
  reset();
  const original = vehicle.location;
  await assert.rejects(
    () =>
      fleet.reposition({ id: ids.other }, vehicle.id, {
        location: dest,
        note: "Move",
      }),
    { code: "VEHICLE_UNAVAILABLE" },
  );
  vehicle.activeOrder = ids.order;
  await assert.rejects(
    () =>
      fleet.reposition(dispatcher, vehicle.id, {
        location: dest,
        note: "Move",
      }),
    { code: "VEHICLE_UNAVAILABLE" },
  );
  assert.equal(vehicle.location, original);
  assert.equal(reverseCalls, 0);
});
test("reposition checks ownership and idle state again after reverse geocoding", async () => {
  reset();
  reserveDuringReverse = true;
  const original = vehicle.location;
  await assert.rejects(
    () =>
      fleet.reposition(dispatcher, vehicle.id, {
        location: dest,
        note: "Move",
      }),
    { code: "VEHICLE_UNAVAILABLE" },
  );
  assert.equal(vehicle.location, original);
  assert.equal(reverseCalls, 1);
});
test("idle tank and mileage edits work, while reserved vehicles accept fuel readings but not specification changes", async () => {
  reset();
  const result = await fleet.updateFuel(dispatcher, vehicle.id, {
    fuelLitres: 42.5,
    tankLitres: 60,
    kmPerLitre: 12.5,
    note: "Driver report",
  });
  assert.equal(result.fuelLitres, 42.5);
  assert.equal(result.tankLitres, 60);
  assert.equal(result.kmPerLitre, 12.5);
  vehicle.activeOrder = ids.order;
  await assert.rejects(
    () =>
      fleet.updateFuel(dispatcher, vehicle.id, {
        fuelLitres: 25,
        tankLitres: 75,
        note: "Driver report",
      }),
    { code: "VEHICLE_BUSY" },
  );
  const busyResult = await fleet.updateFuel(dispatcher, vehicle.id, {
    fuelLitres: 25,
    note: "Driver report",
  });
  assert.equal(busyResult.fuelLitres, 25);
  assert.equal(busyResult.tankLitres, 60);
  await assert.rejects(
    () =>
      fleet.updateFuel({ id: ids.other }, vehicle.id, {
        fuelLitres: 25,
        note: "Driver report",
      }),
    { code: "VEHICLE_NOT_FOUND" },
  );
});

test("manual stop and handover pins update map, event history and shared vehicle without replacing GPS history", async () => {
  reset();
  await assign();
  await fleet.advance(driver, order.id, event("pickup", 28));
  await fleet.advance(driver, order.id, event("depart", 27));
  const gps = structuredClone(order.operations.lastGpsLocation);
  const pin = { lat: 24, lon: 89, label: "Selected manual stop" };
  const stop = event("stop", 26);
  delete stop.location;
  await fleet.advance(driver, order.id, {
    ...stop,
    manualReport: true,
    manualLocation: pin,
  });
  assert.equal(order.operations.stops.at(-1).location.label, pin.label);
  assert.equal(order.operations.liveLocation.lat, pin.lat);
  assert.deepEqual(order.operations.lastGpsLocation, gps);
  assert.equal(vehicle.location.source, "manual");
  assert.equal(storedDriverLocation.trackingMode, "manual-trip");
  await fleet.location(driver, { lat: 21, lon: 82, accuracy: 20 });
  assert.equal(order.operations.liveLocation.lat, 24);
  await fleet.advance(driver, order.id, event("out_for_delivery", 25));
  const delivery = event("deliver", 24, "Recipient");
  delete delivery.location;
  await fleet.advance(driver, order.id, {
    ...delivery,
    manualReport: true,
    manualLocation: { lat: 25, lon: 90, label: "Manual handover" },
  });
  assert.equal(order.status, "delivery_review");
  assert.equal(order.operations.liveLocation.label, "Manual handover");
  assert.equal(order.operations.events.at(-1).location.lat, 25);
  assert.deepEqual(order.operations.lastGpsLocation, gps);
  await fleet.location(driver, {
    lat: 21,
    lon: 82,
    accuracy: 20,
    resumeGps: true,
  });
  assert.equal(order.operations.liveLocation.label, "Manual handover");
});

test("candidate map exposes fresh and stale idle drivers and own busy drivers, not another dispatcher's busy drivers", async () => {
  reset();
  const uid = (n) => "507f1f77bcf86cd7994390" + n;
  const now = new Date();
  candidateUsers = [
    {
      _id: ids.driver,
      name: "Available",
      driverLocation: { ...p, at: now, source: "manual" },
    },
    {
      _id: uid("40"),
      name: "Stale",
      driverLocation: {
        ...dest,
        at: new Date(Date.now() - 16 * 60000),
        source: "gps",
      },
    },
    { _id: uid("41"), name: "Own busy", driverLocation: { ...p, at: now } },
    {
      _id: uid("42"),
      name: "Other fleet busy",
      driverLocation: { ...p, at: now },
    },
    { _id: uid("43"), name: "No report" },
  ];
  const own = addOrder("44");
  Object.assign(own, {
    driver: uid("41"),
    vehicle: uid("45"),
    status: "in_transit",
    activeAssignment: true,
  });
  const other = addOrder("46");
  Object.assign(other, {
    driver: uid("42"),
    vehicle: uid("47"),
    dispatcher: ids.other,
    status: "in_transit",
    activeAssignment: true,
  });
  const result = await fleet.candidates(dispatcher, order.id);
  assert.equal(result.drivers.length, 4);
  assert.ok(!result.drivers.some((d) => d.name === "Other fleet busy"));
  const stale = result.drivers.find((d) => d.name === "Stale");
  assert.equal(stale.fresh, false);
  assert.equal(stale.location.lat, dest.lat);
  assert.equal(stale.distanceToPickup, null);
  const owned = result.drivers.find((d) => d.name === "Own busy");
  assert.equal(owned.activeVehicleId, uid("45"));
  assert.equal(
    result.drivers.find((d) => d.name === "No report").location,
    undefined,
  );
  assert.equal(result.drivers.find((d) => d.name === "Available").fresh, true);
});
