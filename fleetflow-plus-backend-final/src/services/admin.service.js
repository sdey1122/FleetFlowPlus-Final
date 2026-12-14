const mongoose = require("mongoose");
const User = require("../model/auth.model");
const Order = require("../model/order.model");
const Vehicle = require("../model/vehicle.model");
const Tip = require("../model/tip.model");
const Audit = require("../model/audit.model");
const account = require("./account-status");
const n = require("./notification.service");
const { apiError } = require("../utils/apiResponse");
const { operationsChanged, disconnectUser } = require("../config/socket");
const { randomUUID, randomBytes } = require("node:crypto");
const { range, csvCell } = require("./audit-rules");
const { enrich } = require("./audit-display");
const { buildWorkbook, fmtDate } = require("./audit-workbook");
const auditModels = { account: User, vehicle: Vehicle, shipment: Order };
const { accountReference } = require("../utils/accountReference");
const roles = ["customer", "dispatcher", "driver"];
const oid = (id) => {
  if (!/^[a-f0-9]{24}$/i.test(String(id)))
    throw apiError(400, "INVALID_ID", "Invalid account ID.");
  return new mongoose.Types.ObjectId(id);
};
const err = (code, message) => {
  throw apiError(409, code, message);
};
const safeUser = (u) => ({
  id: String(u._id),
  accountReference: accountReference(u._id),
  name: u.name,
  email: u.email,
  phone: u.phone,
  role: u.role,
  staffStatus: account.status(u),
  isEmailVerified: u.isEmailVerified,
  createdAt: u.createdAt,
  dob: u.dob,
  bio: u.bio,
  profileImage: u.profileImage,
  deletedAt: u.deletedAt,
});
const paging = (q) => ({
  page: Math.max(0, Math.min(10000, Math.floor(Number(q.page) || 0))),
  limit: Math.min(100, Math.max(1, Math.floor(Number(q.limit) || 25))),
});
const safeText = (s) =>
  String(s || "")
    .slice(0, 100)
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
async function users(q) {
  const { page, limit } = paging(q);
  const filter = {
    role: roles.includes(q.role) ? q.role : { $in: roles },
    deletedAt: null,
  };
  if (q.search) {
    const re = new RegExp(safeText(q.search), "i");
    filter.$or = [{ name: re }, { email: re }, { phone: re }];
  }
  const [rows, total] = await Promise.all([
    User.find(filter)
      .select(
        "name email phone role staffStatus isEmailVerified createdAt dob bio profileImage",
      )
      .sort({ createdAt: -1, _id: -1 })
      .skip(page * limit)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);
  return { items: rows.map(safeUser), total, page, limit };
}
const sums = {
  count: { $sum: 1 },
  gross: {
    $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$price.total", 0] },
  },
  delivery: {
    $sum: { $cond: [{ $eq: ["$status", "delivered"] }, "$price.delivery", 0] },
  },
  fuel: {
    $sum: {
      $cond: [
        { $eq: ["$status", "delivered"] },
        { $ifNull: ["$price.fuelCharge", 0] },
        0,
      ],
    },
  },
  platform: {
    $sum: {
      $cond: [{ $eq: ["$status", "delivered"] }, "$price.platformFee", 0],
    },
  },
  gst: {
    $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$price.tax", 0] },
  },
  refunds: {
    $sum: {
      $cond: [{ $eq: ["$refund.status", "credited"] }, "$refund.amount", 0],
    },
  },
  wallet: { $sum: { $ifNull: ["$walletUsed", 0] } },
  earnings: { $sum: { $ifNull: ["$operations.driverEarning", 0] } },
};
const orderFields =
  "number status paymentStatus createdAt paidAt price walletUsed refund dispatcher driver customer operations.deliveredAt operations.driverEarning operations.driverName operations.vehicleSnapshot";
async function summary(match = {}) {
  const [r] = await Order.aggregate([
    { $match: match },
    { $group: { _id: null, ...sums } },
  ]);
  return r || {};
}
function fillSeries(rows, count, hourly = false, now = new Date()) {
  const map = new Map(rows.map((r) => [r._id, r]));
  return Array.from({ length: count }, (_, i) => {
    const at = new Date(
      +now - (count - 1 - i) * (hourly ? 3600000 : 86400000) + 19800000,
    );
    const key = hourly
      ? at.toISOString().slice(0, 13).replace("T", " ") + ":00"
      : at.toISOString().slice(0, 10);
    return map.get(key) || { _id: key, count: 0 };
  });
}
async function dispatchers() {
  return (
    await User.find({ role: "dispatcher", deletedAt: null })
      .select("name role staffStatus isEmailVerified")
      .sort({ name: 1, _id: 1 })
      .limit(1000)
      .lean()
  ).map(safeUser);
}
async function overview() {
  const since = new Date(Date.now() - 30 * 86400000),
    hour = new Date(Date.now() - 24 * 3600000);
  const [
    accounts,
    statuses,
    finance,
    tips,
    vehicles,
    daily,
    hourly,
    recent,
    dispatchers,
  ] = await Promise.all([
    User.aggregate([
      { $match: { role: { $in: roles }, deletedAt: null } },
      {
        $group: {
          _id: {
            role: "$role",
            status: { $ifNull: ["$staffStatus", "active"] },
          },
          count: { $sum: 1 },
        },
      },
    ]),
    Order.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    summary(),
    Tip.aggregate([
      { $match: { status: "paid" } },
      {
        $group: { _id: null, count: { $sum: 1 }, amount: { $sum: "$amount" } },
      },
    ]),
    Vehicle.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          busy: {
            $sum: {
              $cond: [
                { $ne: [{ $ifNull: ["$activeOrder", null] }, null] },
                1,
                0,
              ],
            },
          },
          fuel: { $sum: "$fuelLitres" },
          capacity: { $sum: "$tankLitres" },
        },
      },
    ]),
    Order.aggregate([
      { $match: { createdAt: { $gte: since } } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: "$createdAt",
              timezone: "Asia/Kolkata",
            },
          },
          ...sums,
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Audit.aggregate([
      { $match: { at: { $gte: hour }, expiresAt: { $gt: new Date() } } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d %H:00",
              date: "$at",
              timezone: "Asia/Kolkata",
            },
          },
          count: { $sum: 1 },
          errors: { $sum: { $cond: [{ $gte: ["$status", 400] }, 1, 0] } },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Order.find({}).select(orderFields).sort({ createdAt: -1 }).limit(12).lean(),
    User.find({ role: "dispatcher", deletedAt: null })
      .select("name role staffStatus isEmailVerified")
      .sort({ name: 1 })
      .limit(1000)
      .lean(),
  ]);
  return {
    accounts,
    statuses,
    finance,
    tips: tips[0] || {},
    vehicles: vehicles[0] || {},
    daily: fillSeries(daily, 30),
    hourly: fillSeries(hourly, 24, true),
    recent,
    dispatchers: dispatchers.map(safeUser),
    at: new Date(),
  };
}
async function detail(id, q = {}) {
  const u = await User.findOne({
    _id: oid(id),
    role: { $in: roles },
    deletedAt: null,
  }).lean();
  if (!u) throw apiError(404, "NOT_FOUND", "Account not found.");
  const match = { [u.role]: u._id };
  const { page, limit } = paging(q);
  const tipMatch =
    u.role === "dispatcher" ? null : { [u.role]: u._id, status: "paid" };
  const tipPipeline = tipMatch
    ? [{ $match: tipMatch }]
    : [
        { $match: { status: "paid" } },
        {
          $lookup: {
            from: Order.collection.name,
            localField: "shipment",
            foreignField: "_id",
            as: "order",
          },
        },
        { $match: { "order.dispatcher": u._id } },
      ];
  const [finance, orders, total, vehicles, tips, statuses, daily] =
    await Promise.all([
      summary(match),
      Order.find(match)
        .select(orderFields)
        .sort({ createdAt: -1 })
        .skip(page * limit)
        .limit(limit)
        .lean(),
      Order.countDocuments(match),
      u.role === "dispatcher"
        ? Vehicle.find({ owner: u._id }).select("-fuelHistory").lean()
        : [],
      Tip.aggregate([
        ...tipPipeline,
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            amount: { $sum: "$amount" },
          },
        },
      ]),
      Order.aggregate([
        { $match: match },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Order.aggregate([
        {
          $match: {
            ...match,
            createdAt: { $gte: new Date(Date.now() - 30 * 86400000) },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$createdAt",
                timezone: "Asia/Kolkata",
              },
            },
            ...sums,
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);
  const wallet =
    u.role === "customer"
      ? await require("./wallet.service").summary(String(u._id))
      : undefined;
  return {
    user: safeUser(u),
    finance,
    orders,
    total,
    page,
    limit,
    vehicles,
    tips: tips[0] || {},
    statuses,
    daily: fillSeries(daily, 30),
    wallet,
  };
}
async function change(actor, id, action) {
  if (actor?.role !== "admin")
    throw apiError(403, "FORBIDDEN", "Admin access required.");
  if (!["active", "inactive", "delete"].includes(action))
    throw apiError(400, "INVALID_STATUS", "Invalid account operation.");
  const session = await mongoose.startSession();
  let before,
    updated,
    originalName,
    cleanupIds = [];
  try {
    await session.withTransaction(async () => {
      const u = await User.findOne({
        _id: oid(id),
        role: { $in: roles },
        deletedAt: null,
      })
        .select(
          "+walletBalance +walletCredits +profileImagePublicId +profileImageCleanup",
        )
        .session(session);
      if (!u) throw apiError(404, "NOT_FOUND", "Account not found.");
      before = account.status(u);
      originalName = u.name;
      if (action !== "delete" && !account.staff(u))
        throw apiError(
          403,
          "FORBIDDEN",
          "Customer activation cannot be changed.",
        );
      if (action === "active" && !u.isEmailVerified)
        err("EMAIL_NOT_VERIFIED", "Staff must verify their email first.");
      if (action === before) {
        updated = u;
        return;
      }
      if (
        action === "delete" ||
        (action === "inactive" && u.role === "driver")
      ) {
        const active = await Order.exists({
          [u.role]: u._id,
          activeAssignment: true,
        }).session(session);
        if (active)
          err(
            "ACTIVE_SHIPMENTS",
            "Complete or resolve active shipments before removing or deactivating this account.",
          );
      }
      if (action === "delete") {
        if (
          u.role === "dispatcher" &&
          (await Vehicle.exists({ owner: u._id }).session(session))
        )
          err(
            "OWNED_VEHICLES",
            "Transfer all owned vehicles to another active dispatcher or the admin fleet before removing this account.",
          );
        if (
          await Order.exists({
            [u.role]: u._id,
            status: { $nin: ["delivered", "delivery_failed", "cancelled"] },
          }).session(session)
        )
          err(
            "OPEN_SHIPMENTS",
            "Resolve pending shipments and payments before deleting this account.",
          );
        if (
          await Tip.exists({
            [u.role]: u._id,
            status: { $ne: "paid" },
          }).session(session)
        )
          err(
            "PENDING_TIPS",
            "Resolve pending tip payments before deleting this account.",
          );
        if (
          u.role === "customer" &&
          (Array.isArray(u.walletCredits)
            ? u.walletCredits.some(
                (c) => c.amount > 0 && new Date(c.expiresAt) > new Date(),
              )
            : u.walletBalance > 0)
        )
          err(
            "WALLET_CREDIT",
            "Resolve remaining valid refund credit before deleting this account.",
          );

        cleanupIds = [
          ...new Set(
            [...(u.profileImageCleanup || []), u.profileImagePublicId].filter(
              Boolean,
            ),
          ),
        ];
        u.deletedAt = new Date();
        u.staffStatus = account.staff(u) ? "inactive" : undefined;
        u.isEmailVerified = false;
        u.email = `deleted-${u.id}@deleted.invalid`;
        u.phone = null;
        u.name = "Deleted account";
        u.bio = "";
        u.dob = null;
        u.profileImage = "";
        u.driverLocation = undefined;
      } else u.staffStatus = action;

      const set =
        action === "delete"
          ? {
              deletedAt: u.deletedAt,
              staffStatus: u.staffStatus || "inactive",
              isEmailVerified: false,
              email: u.email,
              phone: null,
              name: u.name,
              bio: "",
              dob: null,
              profileImage: "",
              profileImagePublicId: null,
              profileImageCleanup: cleanupIds,
              password: randomBytes(32).toString("hex"),
              driverLocation: null,
            }
          : { staffStatus: action };
      await User.updateOne(
        { _id: u._id, deletedAt: null },
        { $set: set, $inc: { sessionVersion: 1, __v: 1 } },
        { session },
      );
      updated = u;
    });
  } finally {
    await session.endSession();
  }
  const event = `account:${id}:${randomUUID()}`;
  if (action !== before) {
    disconnectUser?.(id);
    await n.safe(async () => {
      if (action !== "delete")
        await n.create(
          id,
          event,
          "Account " + action,
          action === "active"
            ? "Physical verification approved. Your account is now active."
            : "Your staff account has been deactivated. Contact your branch.",
          "account",
        );
      await n.admins(
        event,
        "Account " + (action === "delete" ? "removed" : action),
        `${actor.name} changed ${originalName} (${updated.role}) from ${before} to ${action === "delete" ? "removed" : action}.`,
        "account",
      );
    });
    operationsChanged(id);
  }
  const imageCleanupPending =
    action === "delete" && cleanupIds.length
      ? await require("./profile.service").cleanup(id, cleanupIds)
      : false;
  return {
    user: safeUser(updated),
    before,
    after: action === "delete" ? "deleted" : action,
    ...(imageCleanupPending ? { imageCleanupPending: true } : {}),
  };
}
function auditFilter(q) {
  const f = range(q);
  if (roles.concat("admin", "public", "system").includes(q.role))
    f.actorRole = q.role;
  if (["success", "failure"].includes(q.outcome)) f.outcome = q.outcome;
  if (q.search) {
    const re = new RegExp(safeText(q.search), "i");
    f.$or = [
      { actorName: re },
      { action: re },
      { target: re },
      { actorId: re },
    ];
  }
  return f;
}
async function logs(q) {
  const { page, limit } = paging(q),
    f = auditFilter(q);
  const [items, total] = await Promise.all([
    Audit.find(f)
      .sort({ at: -1, _id: -1 })
      .skip(page * limit)
      .limit(limit)
      .lean(),
    Audit.countDocuments(f),
  ]);
  return {
    items: await enrich(items, auditModels),
    total,
    page,
    limit,
  };
}
const EXCEL_LIMIT = 20000;
const XLSX_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
async function recordExport(actor, q, format, count) {
  const at = new Date();
  await Audit.create({
    at,
    expiresAt: require("./audit-rules").expiry(at),
    actorId: actor.id,
    actorName: actor.name,
    actorRole: "admin",
    action: "/admin-api/logs/export",
    method: "GET",
    status: 200,
    outcome: "success",
    details: {
      format: format.toUpperCase(),
      records: count,
      from: q.from || "Default retained period",
      to: q.to || "Current time",
    },
    durationMs: 0,
  }).catch((e) =>
    console.error("Audit export logging failed", e.code || e.name),
  );
}
async function exportLogs(q, res, actor) {
  const f = auditFilter(q);
  const format = q.format || "csv";
  if (!["xlsx", "csv"].includes(format))
    throw apiError(400, "INVALID_EXPORT_FORMAT", "Choose Excel or CSV.");
  const name = `fleetflow-audit-${new Date().toISOString().slice(0, 10)}`;
  if (format === "xlsx") {
    const rows = await Audit.find(f)
      .sort({ at: -1, _id: -1 })
      .limit(EXCEL_LIMIT + 1)
      .lean();
    if (rows.length > EXCEL_LIMIT)
      throw apiError(
        413,
        "AUDIT_EXPORT_LIMIT",
        "Excel exports support up to 20,000 events. Narrow your date range or use CSV for the full export.",
      );
    const records = await enrich(rows, auditModels);
    const workbook = buildWorkbook(records, {
      from: f.at.$gte,
      to: f.at.$lte,
      filters: {
        role: String(q.role || "").slice(0, 100),
        outcome: String(q.outcome || "").slice(0, 100),
        search: String(q.search || "").slice(0, 100),
      },
    });
    await recordExport(actor, q, format, records.length);
    if (res.destroyed) return;
    res.set({
      "Content-Type": XLSX_TYPE,
      "Content-Disposition": `attachment; filename="${name}.xlsx"`,
      "Cache-Control": "no-store",
    });
    return res.send(workbook);
  }

  res.set({
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${name}.csv"`,
    "Cache-Control": "no-store",
  });
  const headers = [
    "Time (IST)",
    "Actor",
    "Role",
    "Account reference",
    "Activity",
    "Target",
    "Scope",
    "Outcome",
    "HTTP status",
    "Details",
    "Duration (ms)",
  ];
  const write = async (line) => {
    if (res.destroyed) return false;
    if (!res.write(line))
      await new Promise((resolve) => {
        const done = () => {
          res.off("drain", done);
          res.off("close", done);
          resolve();
        };
        res.once("drain", done);
        res.once("close", done);
        if (res.destroyed) done();
      });
    return !res.destroyed;
  };
  const cursor = Audit.find(f).sort({ at: -1, _id: -1 }).lean().cursor();
  let count = 0,
    batch = [];
  const flush = async () => {
    for (const r of await enrich(batch, auditModels)) {
      if (
        !(await write(
          [
            fmtDate(r.at),
            r.actorDisplay,
            r.roleText,
            r.actorReference || "-",
            r.activity,
            r.targetText,
            r.scopeText,
            r.outcomeText,
            r.status,
            r.detailsText,
            r.durationMs,
          ]
            .map(csvCell)
            .join(",") + "\r\n",
        ))
      )
        return false;
      count++;
    }
    batch = [];
    return true;
  };
  try {
    if (!(await write("\uFEFF" + headers.map(csvCell).join(",") + "\r\n")))
      return;
    for await (const r of cursor) {
      if (res.destroyed) return;
      batch.push(r);
      if (batch.length >= 250 && !(await flush())) return;
    }
    if (batch.length && !(await flush())) return;
    await recordExport(actor, q, format, count);
    if (!res.destroyed) res.end();
  } catch (error) {
    if (res.headersSent) res.destroy(error);
    else throw error;
  } finally {
    await cursor.close();
  }
}

async function orders(q = {}) {
  const { page, limit } = paging(q),
    filter = {};
  if (
    q.status &&
    [
      "payment_pending",
      "awaiting_dispatch",
      "dispatcher_assigned",
      "driver_assigned",
      "picked_up",
      "in_transit",
      "out_for_delivery",
      "delivery_review",
      "delivered",
      "cancelled",
      "delivery_failed",
    ].includes(q.status)
  )
    filter.status = q.status;
  if (q.search) {
    const re = new RegExp(safeText(q.search), "i");
    filter.$or = [
      { number: re },
      { trackingId: re },
      { "customerSnapshot.name": re },
      { "operations.driverName": re },
    ];
  }
  const [items, total] = await Promise.all([
    Order.find(filter)
      .select(orderFields)
      .sort({ createdAt: -1, _id: -1 })
      .skip(page * limit)
      .limit(limit)
      .lean(),
    Order.countDocuments(filter),
  ]);
  return { items, total, page, limit };
}
async function orderDetail(id) {
  const o = await Order.findById(oid(id))
    .select("-operations.inspection.imageData -__v")
    .lean();
  if (!o) throw apiError(404, "ORDER_NOT_FOUND", "Shipment not found.");
  const tip = await Tip.findOne({ shipment: o._id })
    .select("amount status paidAt paymentId")
    .lean();
  const dispatcher = o.dispatcher
    ? await User.findById(o.dispatcher).select("name role").lean()
    : null;
  return {
    ...o,
    id: String(o._id),
    dispatcherName: dispatcher?.name || null,
    deliveryTiming: o.operations?.approval?.mode,
    tip,
  };
}
async function transferVehicle(actor, vehicleId, targetId) {
  if (actor?.role !== "admin")
    throw apiError(403, "FORBIDDEN", "Admin access required.");
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const v = await Vehicle.findById(oid(vehicleId)).session(session);
      if (!v) throw apiError(404, "VEHICLE_NOT_FOUND", "Vehicle not found.");
      if (
        v.activeOrder ||
        (await Order.exists({ vehicle: v._id, activeAssignment: true }).session(
          session,
        ))
      )
        err(
          "VEHICLE_BUSY",
          "Finish the active vehicle load before transferring ownership.",
        );
      const target = await User.findOne({
        _id: oid(targetId),
        role: { $in: ["dispatcher", "admin"] },
        isEmailVerified: true,
        ...account.activeFilter,
      }).session(session);
      if (
        !target ||
        (target.role === "admin" && String(target._id) !== actor.id)
      )
        err(
          "INVALID_OWNER",
          "Choose an active verified dispatcher or your own admin fleet.",
        );
      if (String(v.owner) === String(target._id))
        err("SAME_OWNER", "Choose a different fleet.");
      const used = await Vehicle.find({ owner: target._id })
        .select("slot")
        .session(session);
      const slot = require("./fleet-slots").nextSlot(
        used,
        target.role === "admin",
      );
      if (!slot)
        err("VEHICLE_LIMIT", "Destination fleet already has five vehicles.");
      const oldOwner = String(v.owner);
      await User.updateOne({ _id: v.owner }, { $inc: { __v: 1 } }, { session });
      await User.updateOne(
        { _id: target._id },
        { $inc: { __v: 1 } },
        { session },
      );
      v.owner = target._id;
      v.slot = slot;
      await v.save({ session });
      return {
        id: String(v._id),
        oldOwner,
        newOwner: String(target._id),
        registration: v.registration,
      };
    });
  } catch (e) {
    if (e.code === 11000)
      err("VEHICLE_LIMIT", "Fleet changed concurrently; refresh and retry.");
    throw e;
  } finally {
    await session.endSession();
  }
}
module.exports = {
  users,
  overview,
  dispatchers,
  detail,
  change,
  logs,
  exportLogs,
  orders,
  orderDetail,
  transferVehicle,
};
