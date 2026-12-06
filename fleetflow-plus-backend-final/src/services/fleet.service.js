const mongoose = require("mongoose");
const Order = require("../model/order.model");
const Vehicle = require("../model/vehicle.model");
const User = require("../model/auth.model");
const Tip = require("../model/tip.model");
const { apiError } = require("../utils/apiResponse");
const n = require("./notification.service");
const { operationsChanged, trackingChanged } = require("../config/socket");
const routing = require("./routing.service");
const rules = require("./fleet-rules.service");
const load = require("./fleet-load.service");
const wallet = require("./wallet.service");
const activeFor = (vehicle, session) => {
  const q = Order.find({ vehicle, activeAssignment: true });
  return session ? q.session(session) : q.lean();
};
const { expenseWindow, expenseSeries } = require("./expense-series.service");
const err = (status, code, msg) => {
  throw apiError(status, code, msg);
};
const id = (x) => {
  if (!/^[a-f0-9]{24}$/i.test(String(x)))
    err(400, "INVALID_ID", "Invalid record ID.");
  return x;
};
const eq = (a, b) => String(a) === String(b);
const invalidate = (ids) =>
  [...new Set(ids.filter(Boolean).map(String))].forEach(operationsChanged);
const view = (o) => {
  const x = o.toObject ? o.toObject() : o;
  return { ...x, id: String(x._id) };
};
const safeOrder = (o) => {
  const x = view(o);
  delete x.customerSnapshot;
  delete x.__v;
  delete x.gatewayOrderId;
  delete x.attempts;
  delete x.paidPaymentId;
  delete x.gatewayState;
  delete x.quoteId;
  if (x.status === "delivered" && x.operations?.approval?.mode)
    x.deliveryTiming = x.operations.approval.mode;
  if (x.operations?.inspection?.imageData) {
    x.operations = {
      ...x.operations,
      inspection: {
        ...x.operations.inspection,
        imageData: undefined,
        hasImage: true,
      },
    };
  }
  return x;
};
const driverView = (o) => {
  const x = safeOrder(o);
  delete x.refund;
  delete x.walletUsed;
  delete x.gatewayDue;
  if (x.timeline)
    x.timeline = x.timeline.map((t) => ({
      ...t,
      event: /refund.*wallet/i.test(t.event)
        ? "Delivery closed — unsuccessful"
        : t.event,
    }));
  return x;
};
const queueView = (o) => ({
  id: String(o._id),
  number: o.number,
  status: o.status,
  createdAt: o.createdAt,
  route: o.route,
  price: o.price,
  shipment: {
    pickup: o.shipment.pickup,
    destination: o.shipment.destination,
    weight: o.shipment.weight,
    length: o.shipment.length,
    width: o.shipment.width,
    height: o.shipment.height,
    category: o.shipment.category,
  },
  operations: o.operations?.inspection
    ? {
        inspection: {
          ...o.operations.inspection,
          imageData: undefined,
          hasImage: !!o.operations.inspection.hasImage,
        },
      }
    : undefined,
});
const tx = async (fn) => {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => fn(session));
  } finally {
    await session.endSession();
  }
};
async function signal(o, key, title, message) {
  const ids = [o.customer, o.dispatcher, o.driver].filter(Boolean);
  ids.forEach(operationsChanged);
  await n.safe(async () => {
    await n.orderEvent(o.customer, key, title, message, "order");
    await Promise.all(
      ids.slice(1).map((x) => n.create(x, key, title, message, "order")),
    );
  });
}
async function ready(o) {
  await n.safe(async () => {
    const users = await User.find({ role: "dispatcher", isEmailVerified: true })
      .select("_id")
      .lean();
    await Promise.all(
      users.map((u) =>
        n.create(
          u._id,
          `shipment:${o.id}:queue`,
          "New paid shipment",
          `${o.number} is available for dispatch.`,
          "order",
        ),
      ),
    );
  });
}
async function createVehicle(user, b) {
  await Vehicle.init();
  const branch = await routing.reverse(b.branch);
  rules.validateFuel(b.fuelLitres, b.tankLitres);
  // A unique owner/slot index arbitrates concurrent registrations.
  // Only the authenticated administrator's own workspace gets unlimited slots.
  const unlimited = user.unlimitedFleet === true;
  for (let attempt = 0; attempt < 8; attempt++) {
    const slot = require("./fleet-slots").nextSlot(
      await Vehicle.find({ owner: user.id }).select("slot").lean(),
      unlimited,
    );
    if (slot === null)
      err(
        409,
        "VEHICLE_LIMIT",
        "Each dispatcher can register a maximum of five vehicles.",
      );
    try {
      return view(
        await Vehicle.create({
          ...b,
          branch,
          owner: user.id,
          slot,
          location: { ...branch, at: new Date() },
          fuelUpdatedAt: new Date(),
          fuelHistory: [
            { at: new Date(), litres: b.fuelLitres, note: "Initial reading" },
          ],
        }),
      );
    } catch (e) {
      if (e.code !== 11000) throw e;
      if (await Vehicle.exists({ registration: b.registration }))
        err(409, "DUPLICATE_VEHICLE", "Vehicle registration already exists.");
    }
  }
  err(409, "FLEET_CHANGED", "Fleet changed concurrently. Refresh and retry.");
}
async function updateFuel(user, vehicleId, b) {
  return tx(async (s) => {
    const v = await Vehicle.findOne({
      _id: id(vehicleId),
      owner: user.id,
    }).session(s);
    if (!v) err(404, "VEHICLE_NOT_FOUND", "Vehicle not found.");
    if (
      v.activeOrder &&
      (b.tankLitres !== undefined || b.kmPerLitre !== undefined)
    )
      err(
        409,
        "VEHICLE_BUSY",
        "Tank capacity and mileage can only be changed while idle.",
      );
    if (b.tankLitres !== undefined) v.tankLitres = b.tankLitres;
    if (b.kmPerLitre !== undefined) v.kmPerLitre = b.kmPerLitre;
    v.fuelLitres = rules.validateFuel(b.fuelLitres, v.tankLitres);
    v.fuelUpdatedAt = new Date();
    v.fuelHistory = [
      ...v.fuelHistory,
      { at: v.fuelUpdatedAt, litres: v.fuelLitres, note: b.note, by: user.id },
    ].slice(-100);
    await v.save({ session: s });
    return view(v);
  });
}
const driverTipRows = (userId, skip, limit) =>
  Tip.aggregate([
    { $match: { driver: new mongoose.Types.ObjectId(userId), status: "paid" } },
    { $sort: { paidAt: -1, _id: -1 } },
    { $skip: skip },
    { $limit: limit },
    {
      $lookup: {
        from: Order.collection.name,
        localField: "shipment",
        foreignField: "_id",
        as: "order",
      },
    },
    {
      $project: {
        shipment: 1,
        amount: 1,
        paidAt: 1,
        paymentId: 1,
        customerName: { $arrayElemAt: ["$order.customerSnapshot.name", 0] },
        orderNumber: { $arrayElemAt: ["$order.number", 0] },
      },
    },
  ]);
const publicTipRow = (t) => ({
  id: String(t._id),
  shipment: String(t.shipment),
  amount: t.amount,
  paidAt: t.paidAt,
  paymentId: t.paymentId,
  customerName: t.customerName || "Customer",
  orderNumber: t.orderNumber || String(t.shipment),
});
async function driverTipHistory(user, query = {}) {
  if (user.role !== "driver")
    err(403, "FORBIDDEN", "Only drivers can view their own tip ledger.");
  const page = Math.min(
    10000,
    Math.max(0, Math.floor(Number(query.page) || 0)),
  );
  const limit = Math.min(
    100,
    Math.max(1, Math.floor(Number(query.limit) || 20)),
  );
  const [items, total] = await Promise.all([
    driverTipRows(user.id, page * limit, limit),
    Tip.countDocuments({ driver: user.id, status: "paid" }),
  ]);
  return { items: items.map(publicTipRow), total, page, limit };
}
async function dashboard(user, filters = {}) {
  const dispatcher = user.role === "dispatcher";
  const own = dispatcher ? { dispatcher: user.id } : { driver: user.id };
  const today = new Date(
    Math.floor((Date.now() + 19800000) / 86400000) * 86400000 - 19800000,
  );
  const staffId = new mongoose.Types.ObjectId(user.id);
  const [
    active,
    history,
    summary,
    vehicles,
    driver,
    queue,
    tips,
    queueCount,
    recentTips,
    driverTips,
  ] = await Promise.all([
    Order.find({ ...own, activeAssignment: true })
      .select(
        "-operations.inspection.imageData -operations.plannedRoute.coordinates -operations.deadheadRoute.coordinates -route.coordinates -attempts",
      )
      .sort({ createdAt: -1 })
      .lean(),
    Order.find({ ...own, status: { $in: ["delivered", "delivery_failed"] } })
      .select(
        "-operations.inspection.imageData -operations.plannedRoute.coordinates -operations.deadheadRoute.coordinates -route.coordinates -attempts",
      )
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean(),
    Order.aggregate([
      {
        $match: {
          ...own,
          [dispatcher ? "dispatcher" : "driver"]: new mongoose.Types.ObjectId(
            user.id,
          ),
          status: "delivered",
        },
      },
      {
        $group: {
          _id: null,
          completed: { $sum: 1 },
          revenue: { $sum: "$price.delivery" },
          earnings: { $sum: "$operations.driverEarning" },
          fuel: { $sum: "$price.fuelCharge" },
          platform: { $sum: "$price.platformFee" },
          tax: { $sum: "$price.tax" },
          gross: { $sum: "$price.total" },
          today: {
            $sum: {
              $cond: [{ $gte: ["$operations.deliveredAt", today] }, 1, 0],
            },
          },
          todayRevenue: {
            $sum: {
              $cond: [
                { $gte: ["$operations.deliveredAt", today] },
                "$price.delivery",
                0,
              ],
            },
          },
          todayEarnings: {
            $sum: {
              $cond: [
                { $gte: ["$operations.deliveredAt", today] },
                "$operations.driverEarning",
                0,
              ],
            },
          },
        },
      },
    ]),
    dispatcher
      ? Vehicle.find({ owner: user.id })
          .select("-__v")
          .slice("fuelHistory", -3)
          .sort({ slot: 1 })
          .lean()
      : [],
    dispatcher ? null : User.findById(user.id).select("driverLocation").lean(),
    dispatcher
      ? Order.find({
          paymentStatus: "paid",
          status: "awaiting_dispatch",
          $or: [{ dispatcher: null }, { dispatcher: user.id }],
        })
          .select(
            "number status createdAt route.distance route.duration price shipment operations.inspection.description operations.inspection.condition operations.inspection.weight operations.inspection.length operations.inspection.width operations.inspection.height operations.inspection.notes operations.inspection.hasImage operations.inspection.at",
          )
          .sort({ createdAt: 1 })
          .limit(100)
          .lean()
      : [],
    dispatcher
      ? []
      : Tip.aggregate([
          {
            $match: {
              driver: new mongoose.Types.ObjectId(user.id),
              status: "paid",
            },
          },
          {
            $group: {
              _id: null,
              total: { $sum: "$amount" },
              count: { $sum: 1 },
            },
          },
        ]),
    dispatcher
      ? Order.countDocuments({
          paymentStatus: "paid",
          status: "awaiting_dispatch",
          $or: [{ dispatcher: null }, { dispatcher: user.id }],
        })
      : 0,
    dispatcher ? [] : driverTipRows(user.id, 0, 5),
    dispatcher
      ? Order.aggregate([
          // Start at the indexed dispatcher orders, not every paid tip in the database.
          { $match: { dispatcher: staffId } },
          {
            $lookup: {
              from: Tip.collection.name,
              localField: "_id",
              foreignField: "shipment",
              as: "tip",
              pipeline: [
                { $match: { status: "paid" } },
                { $project: { driver: 1, amount: 1 } },
              ],
            },
          },
          { $unwind: "$tip" },
          {
            $group: {
              _id: "$tip.driver",
              name: { $first: "$operations.driverName" },
              count: { $sum: 1 },
              total: { $sum: "$tip.amount" },
            },
          },
          {
            $lookup: {
              from: User.collection.name,
              localField: "_id",
              foreignField: "_id",
              as: "driverAccount",
            },
          },
          {
            $project: {
              _id: 0,
              driverId: { $toString: "$_id" },
              driverName: {
                $ifNull: [
                  { $arrayElemAt: ["$driverAccount.name", 0] },
                  { $ifNull: ["$name", "Driver"] },
                ],
              },
              count: 1,
              total: 1,
            },
          },
          { $sort: { total: -1, driverId: 1 } },
        ])
      : Promise.resolve([]),
  ]);
  const staffTips = dispatcher
    ? [
        driverTips.reduce(
          (acc, t) => ({
            count: acc.count + t.count,
            total: acc.total + t.total,
          }),
          { count: 0, total: 0 },
        ),
      ]
    : tips;
  const finance = summary[0];
  return {
    tipCount: staffTips[0]?.count || 0,
    driverTips,
    finance: {
      fuel: finance?.fuel || 0,
      platform: finance?.platform || 0,
      tax: finance?.tax || 0,
      gross: finance?.gross || 0,
    },
    queueCount,
    recentTips: recentTips.map(publicTipRow),
    active: active.map(dispatcher ? safeOrder : driverView),
    history: history.map(dispatcher ? safeOrder : driverView),
    vehicles: vehicles.map(view),
    queue: queue.map(queueView),
    summary: summary[0] || {
      completed: 0,
      revenue: 0,
      earnings: 0,
      today: 0,
      todayRevenue: 0,
      todayEarnings: 0,
    },
    tips: staffTips[0]?.total || 0,
    driverLocation: driver?.driverLocation,
  };
}
async function analytics(user, filters = {}) {
  const dispatcher = user.role === "dispatcher";
  const window = expenseWindow(filters.months, filters.year, filters.grouping);
  const staffId = new mongoose.Types.ObjectId(user.id);
  const staffMatch = { [dispatcher ? "dispatcher" : "driver"]: staffId };
  const dateGroup = (field) => ({
    $dateToString: {
      format: "%Y-%m-%d",
      date: field,
      timezone: "Asia/Kolkata",
    },
  });
  const [revenueRows, tipRows] = await Promise.all([
    Order.aggregate([
      {
        $match: {
          ...staffMatch,
          status: "delivered",
          "operations.deliveredAt": {
            $gte: window.matchFrom,
            $lt: window.matchUntil,
          },
        },
      },
      {
        $group: {
          _id: dateGroup("$operations.deliveredAt"),
          total: {
            $sum: dispatcher ? "$price.delivery" : "$operations.driverEarning",
          },
        },
      },
    ]),
    Tip.aggregate([
      {
        $match: {
          status: "paid",
          paidAt: { $gte: window.matchFrom, $lt: window.matchUntil },
          ...(dispatcher ? {} : { driver: staffId }),
        },
      },
      ...(dispatcher
        ? [
            {
              $lookup: {
                from: Order.collection.name,
                localField: "shipment",
                foreignField: "_id",
                as: "shipmentOrder",
              },
            },
            { $match: { "shipmentOrder.dispatcher": staffId } },
          ]
        : []),
      { $group: { _id: dateGroup("$paidAt"), total: { $sum: "$amount" } } },
    ]),
  ]);
  const main = expenseSeries(window, revenueRows).expenses;
  const tipSeries = expenseSeries(window, tipRows).expenses;
  const chart = {
    ...main,
    points: main.points.map((p, i) => ({
      ...p,
      tips: tipSeries.points[i]?.total || 0,
    })),
  };
  return { chart };
}
async function inspect(user, orderId, b) {
  const { imageData, ...rest } = b;
  if (imageData) {
    const [header, base64] = imageData.split(",");
    const d = Buffer.from(base64, "base64");
    const valid = header.includes("jpeg")
      ? d[0] === 255 && d[1] === 216 && d[2] === 255
      : header.includes("png")
        ? d
            .subarray(0, 8)
            .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        : d.subarray(0, 4).toString() === "RIFF" &&
          d.subarray(8, 12).toString() === "WEBP";
    if (!valid || d.length > 600 * 1024)
      err(400, "INVALID_IMAGE", "Use a valid JPEG, PNG or WebP under 600 KB.");
  }
  const fields = Object.fromEntries(
    Object.entries(rest).map(([k, v]) => [`operations.inspection.${k}`, v]),
  );
  const o = await Order.findOneAndUpdate(
    {
      _id: id(orderId),
      paymentStatus: "paid",
      status: "awaiting_dispatch",
      $or: [{ dispatcher: null }, { dispatcher: user.id }],
    },
    {
      $set: {
        ...fields,
        dispatcher: user.id,
        "operations.inspection.at": new Date(),
        "operations.inspectedBy": user.id,
        ...(imageData
          ? {
              "operations.inspection.imageData": imageData,
              "operations.inspection.hasImage": true,
            }
          : {}),
      },
      $inc: { __v: 1 },
    },
    { new: true },
  );
  if (!o) err(409, "ORDER_UNAVAILABLE", "Shipment is no longer available.");
  await signal(
    o,
    `shipment:${o.id}:inspected`,
    "Parcel inspected",
    `${o.number} — dispatcher recorded parcel details.`,
  );
  await refreshDispatchers();
  return safeOrder(o);
}
async function candidates(user, orderId) {
  const o = await Order.findOne({
    _id: id(orderId),
    paymentStatus: "paid",
    status: "awaiting_dispatch",
    $or: [{ dispatcher: null }, { dispatcher: user.id }],
  }).lean();
  if (!o) err(404, "ORDER_NOT_FOUND", "Shipment is unavailable.");
  const [vs, ds, busy] = await Promise.all([
    Vehicle.find({ owner: user.id }).slice("fuelHistory", -3).lean(),
    User.find({
      role: "driver",
      isEmailVerified: true,
      ...require("./account-status").activeFilter,
    })
      .select("name driverLocation")
      .lean(),
    Order.find({ activeAssignment: true })
      .select(
        "driver vehicle dispatcher status shipment.weight shipment.pickup operations.inspection.weight route.distance",
      )
      .lean(),
  ]);
  const a = o.shipment.pickup;
  const byVehicle = new Map(),
    byDriver = new Map();
  for (const row of busy) {
    for (const [map, key] of [
      [byVehicle, String(row.vehicle)],
      [byDriver, String(row.driver)],
    ]) {
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(row);
    }
  }
  const compatible = new Set();
  for (const v of vs) {
    const group = byVehicle.get(String(v._id)) || [];
    if (group.length && load.canLoad(v, group, o))
      compatible.add(String(group[0].driver));
  }
  return {
    vehicles: vs
      .flatMap((v) => {
        const group = byVehicle.get(String(v._id)) || [];
        if (!load.canLoad(v, group, o)) return [];
        const distance = rules.distanceKm(v.location, a);
        const payloadKg = load.payload(group, o);
        return [
          {
            ...view(v),
            distanceToPickup: distance,
            plan: rules.fuelPlan(load.loadDistance(group, o, distance), v),
            capacityOk: v.capacityKg >= payloadKg,
            loadCount: group.length,
            payloadKg,
            assignedDriverId: group.length
              ? String(group[0].driver)
              : undefined,
          },
        ];
      })
      .sort((a, b) => a.distanceToPickup - b.distanceToPickup),
    drivers: ds
      // Available drivers and this dispatcher's assigned drivers only.
      // Do not expose another dispatcher's ongoing trip locations.
      .filter(
        (d) =>
          !byDriver.has(String(d._id)) ||
          byDriver.get(String(d._id)).every((o) => eq(o.dispatcher, user.id)),
      )
      .map((d) => {
        const assignments = byDriver.get(String(d._id)) || [];
        const fresh = rules.fresh(d.driverLocation);
        return {
          id: String(d._id),
          name: d.name,
          loadCompatible: compatible.has(String(d._id)),
          location: d.driverLocation
            ? {
                at: d.driverLocation.at,
                source: d.driverLocation.source || "gps",
                lat: d.driverLocation.lat,
                lon: d.driverLocation.lon,
                label: d.driverLocation.label,
              }
            : undefined,
          fresh: !!fresh,
          distanceToPickup: fresh
            ? rules.distanceKm(d.driverLocation, a)
            : null,
          activeVehicleId: assignments.length
            ? String(assignments[0].vehicle)
            : undefined,
        };
      })
      .sort(
        (a, b) =>
          (a.distanceToPickup ?? Infinity) - (b.distanceToPickup ?? Infinity),
      ),
  };
}
// Reuse the verified shipment route from checkout. Only the deadhead leg needs another API call.
const routeCache = new Map();
async function roadRoutes(o, v) {
  const pickup = o.shipment.pickup;
  const route =
    o.route?.distance > 0
      ? o.route
      : await routing.route(pickup, o.shipment.destination);
  const straight = rules.distanceKm(v.location, pickup);
  if (straight < 0.05) return [route, { distance: 0, coordinates: [] }];
  const key = JSON.stringify([
    v.location.lat,
    v.location.lon,
    pickup.lat,
    pickup.lon,
  ]);
  let cached = routeCache.get(key);
  if (!cached || cached.until < Date.now()) {
    const promise = routing.route(v.location, pickup).catch((e) => {
      if (
        ![
          "NO_ROUTE",
          "MAP_UNAVAILABLE",
          "MAP_QUOTA_EXCEEDED",
          "MAP_KEY_REJECTED",
          "MAP_NOT_CONFIGURED",
        ].includes(e.code)
      )
        throw e;
      routeCache.delete(key);
      return {
        distance: Math.ceil(straight * 1.5 * 1000),
        coordinates: [],
        estimated: true,
      };
    });
    cached = { until: Date.now() + 5 * 60000, promise };
    routeCache.set(key, cached);
    if (routeCache.size > 200)
      routeCache.delete(routeCache.keys().next().value);
  }
  return [route, await cached.promise];
}
function combinedPlan(o, v, group, route, deadhead) {
  const km = load.loadDistance(
    group,
    { ...o, route },
    deadhead.distance / 1000,
  );
  return {
    ...rules.fuelPlan(km, v),
    prepaidFuelSurcharge: o.price.fuelCharge || 0,
    deadheadKm: rules.round(deadhead.distance / 1000),
    shipmentKm: rules.round(route.distance / 1000),
    deadheadEstimated: !!deadhead.estimated,
    loadCount: group.length + 1,
    payloadKg: load.payload(group, o),
  };
}
async function roadPlan(user, orderId, vehicleId) {
  const [o, v] = await Promise.all([
    Order.findOne({
      _id: id(orderId),
      dispatcher: user.id,
      status: "awaiting_dispatch",
      paymentStatus: "paid",
    }).lean(),
    Vehicle.findOne({ _id: id(vehicleId), owner: user.id }).lean(),
  ]);
  if (!o || !v)
    err(
      409,
      "ORDER_UNAVAILABLE",
      "Save inspection and choose a vehicle first.",
    );
  const group = await activeFor(v._id);
  if (!load.canLoad(v, group, o))
    err(
      409,
      "VEHICLE_BUSY",
      "Vehicle has departed or belongs to another pickup load.",
    );
  if (load.payload(group, o) > v.capacityKg)
    err(
      409,
      "CAPACITY_LIMIT",
      "Combined parcel weight exceeds the payload capacity.",
    );
  const [route, deadhead] = await roadRoutes(o, v);
  return combinedPlan(o, v, group, route, deadhead);
}
async function assign(user, orderId, b) {
  const [initial, v0] = await Promise.all([
    Order.findOne({
      _id: id(orderId),
      dispatcher: user.id,
      status: "awaiting_dispatch",
      paymentStatus: "paid",
    }).lean(),
    Vehicle.findOne({ _id: id(b.vehicleId), owner: user.id }).lean(),
  ]);
  if (!initial || !v0)
    err(
      409,
      "ORDER_UNAVAILABLE",
      "Inspect the shipment and choose a vehicle first.",
    );
  const inspection = initial.operations?.inspection;
  if (!inspection || inspection.condition !== "good")
    err(
      409,
      "INSPECTION_REQUIRED",
      "A good-condition inspection is required before assignment.",
    );
  if (
    Math.ceil(
      Math.max(
        inspection.weight,
        (inspection.length * inspection.width * inspection.height) / 5000,
      ) * 2,
    ) /
      2 >
    initial.price.chargeable
  )
    err(
      409,
      "MEASUREMENT_MISMATCH",
      "Inspected chargeable weight exceeds the paid quote.",
    );
  const [route, deadhead] = await roadRoutes(initial, v0);
  let o;
  try {
    o = await tx(async (s) => {
      const order = await Order.findOne({
        _id: initial._id,
        __v: initial.__v,
        dispatcher: user.id,
        status: "awaiting_dispatch",
        paymentStatus: "paid",
      }).session(s);
      const v = await Vehicle.findOne({
        _id: v0._id,
        owner: user.id,
        updatedAt: v0.updatedAt,
      }).session(s);
      const driver = await User.findOne({
        _id: id(b.driverId),
        role: "driver",
        isEmailVerified: true,
        ...require("./account-status").activeFilter,
      }).session(s);
      if (!order || !v || !driver)
        err(
          409,
          "ASSIGNMENT_CHANGED",
          "Shipment, vehicle or driver changed. Refresh and try again.",
        );
      // Serialize staff status changes with assignments. The scoped admin workspace can finish existing work but cannot assign for held staff.
      const ownerLock = await User.updateOne(
        { _id: user.id, ...require("./account-status").activeFilter },
        { $inc: { __v: 1 } },
        { session: s },
      );
      if (!ownerLock.matchedCount)
        err(
          409,
          "ACCOUNT_ON_HOLD",
          "Activate this dispatcher before assigning new shipments.",
        );
      // Write locks on BOTH resources serialize concurrent assignments, departure, GPS and releases.
      await User.updateOne(
        { _id: driver._id },
        { $inc: { __v: 1 } },
        { session: s },
      );
      await Vehicle.updateOne(
        { _id: v._id },
        { $inc: { loadRevision: 1 } },
        { session: s },
      );
      const group = await activeFor(v._id, s);
      if (!load.canLoad(v, group, order))
        err(
          409,
          "VEHICLE_BUSY",
          "Vehicle has departed or belongs to another pickup load.",
        );
      if (group.length && !eq(group[0].driver, driver._id))
        err(
          409,
          "DRIVER_BUSY",
          "Use the same driver for all parcels on this vehicle.",
        );
      if (!group.length && !rules.fresh(driver.driverLocation))
        err(
          409,
          "DRIVER_LOCATION_REQUIRED",
          "Ask the driver to update their available location.",
        );
      if (
        await Order.exists({
          driver: driver._id,
          activeAssignment: true,
          vehicle: { $ne: v._id },
        }).session(s)
      )
        err(409, "DRIVER_BUSY", "Driver is assigned to another vehicle.");
      if (load.payload(group, order) > v.capacityKg)
        err(
          409,
          "CAPACITY_LIMIT",
          "Combined parcel weight exceeds the payload capacity.",
        );
      const plan = combinedPlan(order, v, group, route, deadhead);
      if (plan.needsRefuel && b.confirmRefuelPlan !== true)
        err(
          409,
          "REFUEL_PLAN_REQUIRED",
          "Confirm refuelling plan and station availability.",
        );
      const plannedRefuelStops =
        b.plannedRefuelStops ?? plan.estimatedRefuelStops;
      if (
        !Number.isSafeInteger(plannedRefuelStops) ||
        plannedRefuelStops < plan.estimatedRefuelStops
      )
        err(
          400,
          "REFUEL_COUNT_INVALID",
          `Plan at least ${plan.estimatedRefuelStops} refuelling stops.`,
        );
      const at = new Date(),
        commonPlan = {
          ...plan,
          plannedRefuelStops,
          refuelPlanConfirmed: plan.needsRefuel && b.confirmRefuelPlan === true,
        };
      order.vehicle = v._id;
      order.driver = driver._id;
      order.activeAssignment = true;
      order.status = "driver_assigned";
      order.operations = {
        ...order.operations,
        vehicleSnapshot: {
          registration: v.registration,
          name: v.name,
          tankLitres: v.tankLitres,
          kmPerLitre: v.kmPerLitre,
        },
        driverName: driver.name,
        ...(group[0]?.operations?.liveLocation
          ? { liveLocation: group[0].operations.liveLocation }
          : {}),
        ...(group[0]?.operations?.lastGpsLocation
          ? { lastGpsLocation: group[0].operations.lastGpsLocation }
          : {}),
        plan: commonPlan,
        plannedRoute: route,
        deadheadRoute: deadhead,
        assignedAt: at,
        deliveryWindow: rules.deliveryWindow(route.distance / 1000, at),
        refuelCount: group[0]?.operations?.refuelCount || 0,
        initialFuel: v.fuelLitres,
        stops: [],
        events: [],
        driverEarning: 0,
      };
      order.timeline.push({
        event: "Driver and vehicle assigned — preparing for departure",
        at,
      });
      for (const member of group) {
        member.operations.plan = {
          ...commonPlan,
          prepaidFuelSurcharge: member.price.fuelCharge || 0,
        };
        member.markModified("operations");
        await member.save({ session: s });
      }
      v.activeOrder ||= order._id;
      await v.save({ session: s });
      await order.save({ session: s });
      return order;
    });
  } catch (e) {
    if (e.code === 11000)
      err(409, "ASSIGNMENT_CONFLICT", "Assignment changed. Refresh and retry.");
    throw e;
  }
  await signal(
    o,
    `shipment:${o.id}:assigned`,
    "Shipment assigned — preparing for departure",
    `${o.number} — ${o.operations.driverName} / ${o.operations.vehicleSnapshot.registration}.`,
  );
  await refreshDispatchers();
  return safeOrder(o);
}
async function publishLocation(user, b, manual = false) {
  const { resumeGps, ...point } = b;
  const loc = {
    ...point,
    source: manual ? "manual" : "gps",
    ...(manual ? { trackingMode: "manual-trip" } : {}),
    at: new Date(),
  };
  const result = await tx(async (s) => {
    const account = await User.findOne({ _id: user.id }).session(s);
    const group = await Order.find({
      driver: user.id,
      activeAssignment: true,
    }).session(s);
    if (
      !manual &&
      !resumeGps &&
      group.length &&
      account?.driverLocation?.trackingMode === "manual-trip"
    )
      return { group, loc: account.driverLocation, ignored: true };
    const moving = group.filter((o) =>
      ["picked_up", "in_transit", "out_for_delivery"].includes(o.status),
    );
    if (
      manual &&
      !group.some((o) =>
        [
          "driver_assigned",
          "picked_up",
          "in_transit",
          "out_for_delivery",
        ].includes(o.status),
      )
    )
      err(
        409,
        "TRIP_LOCATION_UNAVAILABLE",
        "Manual trip location is available after assignment and before handover.",
      );
    await User.updateOne(
      { _id: user.id },
      { $set: { driverLocation: loc } },
      { session: s },
    );
    for (const o of group.filter((o) => o.status !== "delivery_review")) {
      o.operations ||= {};
      if (
        manual &&
        o.operations.liveLocation?.source !== "manual" &&
        o.operations.liveLocation &&
        !o.operations.lastGpsLocation
      )
        o.operations.lastGpsLocation = o.operations.liveLocation;
      o.operations.liveLocation = loc;
      if (!manual) o.operations.lastGpsLocation = loc;
      o.markModified("operations");
      await o.save({ session: s });
    }
    if (moving.length)
      await Vehicle.updateOne(
        { _id: moving[0].vehicle },
        { $set: { location: loc }, $inc: { loadRevision: 1 } },
        { session: s },
      );
    return { group, loc };
  });
  if (!result.ignored) {
    const recipients = [
      user.id,
      ...result.group
        .filter((o) => o.status !== "delivery_review")
        .flatMap((o) => [o.customer, o.dispatcher, o.driver]),
    ];
    if (trackingChanged) trackingChanged(recipients, !result.group.length);
    else invalidate(recipients); // compatibility for test doubles
    if (!trackingChanged && !result.group.length) await refreshDispatchers();
  }
  return result.loc;
}
async function location(user, b) {
  return publishLocation(user, b);
}
async function tripLocation(user, b) {
  return publishLocation(user, b, true);
}
async function refreshDispatchers() {
  try {
    const dispatchers = await User.find({
      role: "dispatcher",
      isEmailVerified: true,
    })
      .select("_id")
      .lean();
    dispatchers.forEach((d) => operationsChanged(d._id));
  } catch (e) {
    console.warn("Dispatcher refresh deferred:", e.code || e.name);
  }
}
async function manualLocation(user, b) {
  // A manually selected availability pin must never change the shipment/vehicle GPS.
  const loc = {
    lat: b.lat,
    lon: b.lon,
    label: b.label,
    source: "manual",
    at: new Date(),
  };
  await tx(async (s) => {
    await User.updateOne(
      { _id: user.id, role: "driver" },
      { $set: { driverLocation: loc } },
      { session: s },
    );
    if (
      await Order.exists({ driver: user.id, activeAssignment: true }).session(s)
    )
      err(
        409,
        "DRIVER_BUSY",
        "Manual availability location is only available between assignments. Use GPS during an active trip.",
      );
  });
  operationsChanged(user.id);
  // Invalidation only, not a broadcast of the coordinates or a bell notification.
  try {
    const dispatchers = await User.find({
      role: "dispatcher",
      isEmailVerified: true,
    })
      .select("_id")
      .lean();
    dispatchers.forEach((d) => operationsChanged(d._id));
  } catch (e) {
    console.warn("Driver availability refresh deferred:", e.code || e.name);
  }
  return loc;
}
async function advance(user, orderId, b) {
  const result = await tx(async (s) => {
    const o = await Order.findOne({
      _id: id(orderId),
      driver: user.id,
      paymentStatus: "paid",
    }).session(s);
    if (!o) err(404, "ORDER_NOT_FOUND", "Assignment not found.");
    if (o.operations?.events?.some((e) => e.eventId === b.eventId))
      return { order: o, duplicate: true };
    if (!o.activeAssignment)
      err(409, "ASSIGNMENT_COMPLETE", "This assignment is no longer active.");
    const v = await Vehicle.findOne({
      _id: o.vehicle,
      owner: o.dispatcher,
    }).session(s);
    if (!v || !v.activeOrder)
      err(409, "VEHICLE_UNAVAILABLE", "Assigned vehicle unavailable.");
    if (!b.location && b.manualReport !== true)
      err(
        400,
        "LOCATION_REQUIRED",
        "Share GPS or explicitly submit a manual status report without location.",
      );
    await Vehicle.updateOne(
      { _id: v._id },
      { $inc: { loadRevision: 1 } },
      { session: s },
    );
    const group = await activeFor(v._id, s);
    if (
      b.event === "depart" &&
      group.some((x) => !eq(x._id, o._id) && x.status !== "picked_up")
    )
      err(
        409,
        "LOAD_NOT_READY",
        "Confirm pickup of every parcel on this vehicle before starting the journey.",
      );
    const op = o.operations;
    const next = rules.nextStatus(o.status, b.event, op.stops.length);
    const at = new Date();
    // A stop/handover can carry an explicit manual map pin. Never replace an
    // active manual pin with an incidental GPS reading from a progress form.
    const newManual = b.manualReport === true && b.manualLocation;
    const priorManual =
      op.liveLocation?.source === "manual" ? op.liveLocation : undefined;
    const loc = newManual
      ? {
          ...b.manualLocation,
          source: "manual",
          trackingMode: "manual-trip",
          at,
        }
      : priorManual ||
        (b.location ? { ...b.location, source: "gps", at } : undefined);
    const updatedLocation = !!newManual || (!!loc && loc.source === "gps");
    const fuel = rules.validateFuel(b.fuelLitres, v.tankLitres);
    const refuelCount = b.refuelCount ?? op.refuelCount ?? 0;
    if (
      !Number.isInteger(refuelCount) ||
      refuelCount < (op.refuelCount || 0) ||
      !Number.isSafeInteger(refuelCount)
    )
      err(
        400,
        "INVALID_REFUEL_COUNT",
        "Total refuelling count cannot decrease and must be a non-negative safe integer.",
      );
    op.refuelCount = refuelCount;
    const event = {
      refuelCount,
      eventId: b.eventId,
      type: b.event,
      at,
      ...(loc ? { location: loc } : { locationUnreported: true }),
      fuelLitres: fuel,
      note: b.note,
      ...(b.recipient ? { recipient: b.recipient } : {}),
    };
    op.events.push(event);
    if (b.event === "stop") op.stops.push(event);
    if (loc) {
      if (
        loc.source === "manual" &&
        op.liveLocation?.source === "gps" &&
        !op.lastGpsLocation
      )
        op.lastGpsLocation = op.liveLocation;
      op.liveLocation = loc;
      if (loc.source === "gps") op.lastGpsLocation = loc;
      v.location = loc;
    }
    v.fuelLitres = fuel;
    v.fuelUpdatedAt = at;
    v.fuelHistory = [
      ...v.fuelHistory,
      { at, litres: fuel, note: b.note, by: user.id, order: o.number },
    ].slice(-100);
    o.status = next;
    const labels = {
      pickup: "Parcel picked up",
      depart: "Shipment in transit",
      stop: `Stop ${op.stops.length} recorded`,
      out_for_delivery: "Out for delivery",
      deliver: "Driver confirmed handover — awaiting dispatcher approval",
    };
    o.timeline.push({ event: labels[b.event], at });
    if (next === "delivery_review") {
      op.handoverAt = at;
      op.deliveryWindow ||= rules.deliveryWindow(
        (op.plannedRoute?.distance || o.route?.distance || 0) / 1000,
        op.assignedAt || o.createdAt || at,
      );
      op.finalFuel = fuel;
      // Net change is not actual consumption when refuelling occurred.
      op.netFuelChange = rules.round(op.initialFuel - fuel);
    }
    const changed = [];
    for (const member of group.filter(
      (x) => !eq(x._id, o._id) && x.status !== "delivery_review",
    )) {
      const m = member.operations;
      m.refuelCount = refuelCount;
      if (loc) {
        if (
          loc.source === "manual" &&
          m.liveLocation?.source === "gps" &&
          !m.lastGpsLocation
        )
          m.lastGpsLocation = m.liveLocation;
        m.liveLocation = loc;
        if (loc.source === "gps") m.lastGpsLocation = loc;
      }
      if (b.event === "depart") {
        member.status = "in_transit";
        m.events.push({ ...event, note: "Shared vehicle departed" });
        member.timeline.push({
          event: "Shipment in transit — shared vehicle departed",
          at,
        });
        changed.push(member);
      }
      member.markModified("operations");
      await member.save({ session: s });
    }
    o.markModified("operations");
    await v.save({ session: s });
    await o.save({ session: s });
    if (updatedLocation)
      await User.updateOne(
        { _id: user.id },
        { $set: { driverLocation: loc } },
        { session: s },
      );
    return { order: o, duplicate: false, changed, group };
  });
  const o = result.order;
  if (result.duplicate) return safeOrder(o);
  await signal(
    o,
    `shipment:${o.id}:event:${b.eventId}`,
    o.timeline.at(-1).event,
    `${o.number} — ${o.timeline.at(-1).event}.`,
  );
  for (const member of result.changed || [])
    await signal(
      member,
      `shipment:${member.id}:event:${b.eventId}`,
      "Shipment in transit",
      `${member.number} — shared vehicle departed.`,
    );
  invalidate(
    (result.group || []).flatMap((member) => [
      member.customer,
      member.dispatcher,
      member.driver,
    ]),
  );
  await refreshDispatchers();
  return safeOrder(o);
}
async function detail(user, orderId) {
  const filter = {
    _id: id(orderId),
    ...(user.role === "customer"
      ? { customer: user.id }
      : user.role === "dispatcher"
        ? { dispatcher: user.id }
        : { driver: user.id }),
  };
  const o = await Order.findOne(filter).select(
    "-operations.inspection.imageData",
  );
  if (!o) err(404, "ORDER_NOT_FOUND", "Shipment not found.");
  const [tip, vehicle] = await Promise.all([
    Tip.findOne({ shipment: o._id })
      .select("amount status paidAt paymentId")
      .lean(),
    o.activeAssignment && o.vehicle && user.role !== "customer"
      ? Vehicle.findById(o.vehicle)
          .select("fuelLitres tankLitres fuelUpdatedAt")
          .lean()
      : null,
  ]);
  const result = user.role === "driver" ? driverView(o) : safeOrder(o);
  if (user.role === "customer" && result.operations) {
    const op = result.operations;
    result.operations = {
      driverName: op.driverName,
      vehicleSnapshot: op.vehicleSnapshot
        ? {
            registration: op.vehicleSnapshot.registration,
            name: op.vehicleSnapshot.name,
          }
        : undefined,
      plannedRoute: op.plannedRoute,
      liveLocation: op.liveLocation,
      lastGpsLocation: op.lastGpsLocation,
      inspection: op.inspection,
      failure: op.failure,
      deliveredAt: op.deliveredAt,
      handoverAt: op.handoverAt,
      customerReceivedAt: op.customerReceivedAt,
      deliveryWindow: op.deliveryWindow,
      approval: op.approval
        ? {
            mode: op.approval.mode,
            at: op.approval.at,
            ...(op.approval.mode === "early"
              ? { reason: op.approval.reason }
              : {}),
          }
        : undefined,
      stops: (op.stops || []).map(
        ({ at, location, locationUnreported, note }) => ({
          at,
          location,
          locationUnreported,
          note,
        }),
      ),
      events: (op.events || []).map(
        ({ type, at, location, locationUnreported, note }) => ({
          type,
          at,
          location,
          locationUnreported,
          note,
        }),
      ),
    };
  }
  if (user.role !== "customer") delete result.customerSnapshot;
  return {
    ...result,
    tip:
      user.role === "dispatcher"
        ? tip?.status === "paid"
          ? { amount: tip.amount, status: "paid" }
          : null
        : tip,
    vehicleFuel: vehicle,
  };
}
async function image(user, orderId) {
  const filter = {
    _id: id(orderId),
    [user.role === "customer"
      ? "customer"
      : user.role === "dispatcher"
        ? "dispatcher"
        : "driver"]: user.id,
  };
  const o = await Order.findOne(filter)
    .select("operations.inspection.imageData")
    .lean();
  const data = o?.operations?.inspection?.imageData;
  if (!data) err(404, "IMAGE_NOT_FOUND", "No inspection photograph.");
  return { imageData: data };
}
async function reposition(user, vehicleId, b) {
  const filter = { _id: id(vehicleId), owner: user.id, activeOrder: null };
  // Reject unavailable vehicles before using the routing provider, then recheck atomically on write.
  if (!(await Vehicle.findOne(filter).lean()))
    err(
      409,
      "VEHICLE_UNAVAILABLE",
      "Only an idle vehicle you own can be repositioned.",
    );
  const location = await routing.reverse(b.location);
  const v = await Vehicle.findOneAndUpdate(
    filter,
    {
      $set: { location: { ...location, at: new Date() }, locationNote: b.note },
    },
    { new: true },
  );
  if (!v)
    err(
      409,
      "VEHICLE_UNAVAILABLE",
      "Vehicle is no longer idle or available. Refresh and try again.",
    );
  return view(v);
}
async function release(user, orderId) {
  const o = await Order.findOneAndUpdate(
    {
      _id: id(orderId),
      dispatcher: user.id,
      status: "awaiting_dispatch",
      paymentStatus: "paid",
    },
    {
      $unset: { "operations.inspection": 1, "operations.inspectedBy": 1 },
      $set: { dispatcher: null },
      $inc: { __v: 1 },
    },
    { new: true },
  );
  if (!o)
    err(
      409,
      "ORDER_UNAVAILABLE",
      "Only an unassigned inspected shipment can be returned to the queue.",
    );
  await signal(
    o,
    `shipment:${o.id}:released:${o.__v}`,
    "Shipment returned to queue",
    `${o.number} is awaiting inspection and assignment.`,
  );
  await refreshDispatchers();
  return { id: o.id };
}
// Customer acknowledgement is optional, including after final approval. No payment changes.
async function acknowledge(user, orderId) {
  const result = await tx(async (s) => {
    const o = await Order.findOne({
      _id: id(orderId),
      customer: user.id,
      paymentStatus: "paid",
    }).session(s);
    if (!o) err(404, "ORDER_NOT_FOUND", "Shipment not found.");
    if (!["delivery_review", "delivered"].includes(o.status))
      err(409, "HANDOVER_PENDING", "Wait for the driver to confirm handover.");
    if (o.operations?.customerReceivedAt) return { o, changed: false };
    o.operations ||= {};
    const at = new Date();
    o.operations.customerReceivedAt = at;
    o.timeline.push({ event: "Customer confirmed receipt", at });
    o.markModified("operations");
    await o.save({ session: s });
    return { o, changed: true };
  });
  if (result.changed)
    await signal(
      result.o,
      `shipment:${result.o.id}:customer-received`,
      "Customer confirmed receipt",
      `${result.o.number} — customer confirmed receipt.`,
    );
  return {
    id: result.o.id,
    status: result.o.status,
    customerReceivedAt: result.o.operations?.customerReceivedAt,
  };
}
async function finalize(user, orderId, b) {
  const result = await tx(async (s) => {
    const o = await Order.findOne({
      _id: id(orderId),
      dispatcher: user.id,
      paymentStatus: "paid",
    }).session(s);
    if (!o) err(404, "ORDER_NOT_FOUND", "Shipment not found.");
    if (o.status === "delivered") return { o, changed: false };
    if (
      o.status !== "delivery_review" ||
      !o.activeAssignment ||
      !o.operations?.handoverAt
    )
      err(
        409,
        "DRIVER_CONFIRMATION_REQUIRED",
        "Driver must confirm actual handover first.",
      );
    const op = o.operations;
    const at = new Date();
    const early = rules.approvalMode(op, b.mode, b.reason, at);
    const v = await Vehicle.findOne({ _id: o.vehicle }).session(s);
    if (!v || !v.activeOrder)
      err(409, "VEHICLE_UNAVAILABLE", "Assigned vehicle unavailable.");
    op.approval = {
      mode: b.mode,
      reason: b.reason?.trim(),
      at,
      customerConfirmedAtApproval: !!op.customerReceivedAt,
    };
    op.deliveredAt = at;
    op.driverEarning = rules.driverPay(o.price.delivery);
    await Vehicle.updateOne(
      { _id: v._id },
      { $inc: { loadRevision: 1 } },
      { session: s },
    );
    const remaining = (await activeFor(v._id, s)).filter(
      (x) => !eq(x._id, o._id),
    );
    o.status = "delivered";
    o.activeAssignment = false;
    load.releaseAnchor(v, remaining);
    o.timeline.push({
      event: early
        ? "Delivered ahead of schedule — dispatcher confirmed"
        : "Delivered — dispatcher confirmed",
      at,
    });
    o.markModified("operations");
    await v.save({ session: s });
    await o.save({ session: s });
    return { o, changed: true };
  });
  if (result.changed) {
    await signal(
      result.o,
      `shipment:${result.o.id}:final-delivery`,
      result.o.timeline.at(-1).event,
      `${result.o.number} — ${result.o.timeline.at(-1).event}.`,
    );
    await refreshDispatchers();
  }
  return safeOrder(result.o);
}
async function reportFailure(user, orderId, b) {
  const result = await tx(async (s) => {
    const o = await Order.findOne({
      _id: id(orderId),
      driver: user.id,
      activeAssignment: true,
      paymentStatus: "paid",
    }).session(s);
    if (!o) err(404, "ORDER_NOT_FOUND", "Active assigned shipment not found.");
    if (
      ![
        "driver_assigned",
        "picked_up",
        "in_transit",
        "out_for_delivery",
      ].includes(o.status)
    )
      err(409, "FAILURE_NOT_ALLOWED", "Handover has already been reported.");
    if (o.operations?.failureReport) return { o, changed: false };
    o.operations ||= {};
    o.operations.failureReport = { reason: b.reason, at: new Date() };
    o.markModified("operations");
    await o.save({ session: s });
    return { o, changed: true };
  });
  if (result.changed) {
    const o = result.o;
    const key = `shipment:${o.id}:driver-failure-report`;
    [o.driver, o.dispatcher].filter(Boolean).forEach(operationsChanged);
    await n.safe(async () => {
      await n.create(
        o.dispatcher,
        key,
        "Driver reported delivery issue",
        `${o.number} — review the driver report before closing the shipment.`,
        "order",
      );
      await n.create(
        o.driver,
        key,
        "Delivery issue reported",
        `${o.number} — dispatcher review requested.`,
        "order",
      );
      await n.admins?.(
        key,
        "Driver reported delivery issue",
        `${o.number} — dispatcher review requested.`,
        "order",
      );
    });
  }
  return safeOrder(result.o);
}
async function failDelivery(user, orderId, b) {
  const result = await tx(async (s) => {
    const o = await Order.findOne({
      _id: id(orderId),
      dispatcher: user.id,
      paymentStatus: "paid",
    }).session(s);
    if (!o) err(404, "ORDER_NOT_FOUND", "Shipment not found.");
    if (o.status === "delivery_failed" && o.refund?.status === "credited")
      return { o, changed: false };
    if (
      ![
        "awaiting_dispatch",
        "driver_assigned",
        "picked_up",
        "in_transit",
        "out_for_delivery",
      ].includes(o.status)
    )
      err(
        409,
        "FAILURE_NOT_ALLOWED",
        "Only an uncompleted shipment before handover may be marked failed.",
      );
    const at = new Date();
    if (o.activeAssignment) {
      const v = await Vehicle.findOne({ _id: o.vehicle }).session(s);
      if (!v || !v.activeOrder)
        err(409, "VEHICLE_UNAVAILABLE", "Assigned vehicle not found.");
      await Vehicle.updateOne(
        { _id: v._id },
        { $inc: { loadRevision: 1 } },
        { session: s },
      );
      load.releaseAnchor(
        v,
        (await activeFor(v._id, s)).filter((x) => !eq(x._id, o._id)),
      );
      await v.save({ session: s });
    }
    const expiresAt = await wallet.refund(
      o.customer,
      o.id,
      o.price.total,
      s,
      at,
    );
    const previousStatus = o.status;
    o.status = "delivery_failed";
    o.activeAssignment = false;
    o.operations ||= {};
    o.operations.failure = { reason: b.reason, at, previousStatus };
    o.operations.driverEarning = 0;
    o.refund = {
      status: "credited",
      method: "wallet",
      amount: o.price.total,
      at,
      expiresAt,
    };
    o.timeline.push({
      event: "Delivery failed — refund credited to wallet",
      at,
    });
    o.markModified("operations");
    await o.save({ session: s });
    return { o, changed: true };
  });
  if (result.changed) {
    const o = result.o;
    const key = `shipment:${o.id}:failed-refunded`;
    invalidate([o.customer, o.dispatcher, o.driver]);
    await n.safe(async () => {
      await n.orderEvent(
        o.customer,
        key,
        "Delivery failed — wallet refunded",
        `${o.number} — shipment amount refunded to customer wallet. Credit expires in 30 days.`,
        "order",
      );
      if (o.dispatcher)
        await n.create(
          o.dispatcher,
          key,
          "Delivery failed — wallet refunded",
          `${o.number} — shipment amount refunded to customer wallet.`,
          "order",
        );
      if (o.driver)
        await n.create(
          o.driver,
          `shipment:${o.id}:failed`,
          "Delivery closed — unsuccessful",
          `${o.number} — dispatcher closed the delivery as unsuccessful.`,
          "order",
        );
    });
    await refreshDispatchers();
  }
  return safeOrder(result.o);
}
module.exports = {
  driverTipHistory,
  analytics,
  reportFailure,
  failDelivery,
  acknowledge,
  finalize,
  createVehicle,
  updateFuel,
  dashboard,
  inspect,
  candidates,
  assign,
  location,
  manualLocation,
  tripLocation,
  advance,
  detail,
  image,
  ready,
  roadPlan,
  reposition,
  release,
};
