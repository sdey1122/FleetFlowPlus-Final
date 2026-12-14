const { accountReference } = require("../utils/accountReference");
const { describe } = require("./audit-description");
const valid = (id) => /^[a-f0-9]{24}$/i.test(String(id || ""));
const human = (s) =>
  String(s || "")
    .replace(/[_-]+/g, " ")
    .replace(/^./, (c) => c.toUpperCase());
function reference(id) {
  return valid(id) ? accountReference(id) : "";
}
function kind(row) {
  const path = String(row.action || "");
  if (/\/users(?:\/|$)/.test(path)) return "account";
  if (/\/vehicles(?:\/|$)/.test(path)) return "vehicle";
  if (/\/orders(?:\/|$)|\/receipts\/verify$/.test(path)) return "shipment";
  if (/\/notifications(?:\/|$)/.test(path)) return "notification";
  if (/\/quotes$/.test(path)) return "quotation";
  if (
    /\/auth\//.test(path) ||
    /\/profile(?:\/|$)/.test(path) ||
    /\/location\/(?:manual|trip-manual)$/.test(path)
  )
    return "account";
  return "";
}
function targetId(row) {
  if (
    kind(row) === "vehicle" &&
    /\/vehicles$/.test(row.action || "") &&
    row.scope &&
    String(row.scope) === String(row.target)
  )
    return "";
  return (
    row.target ||
    row.details?.target ||
    (kind(row) === "account" ? row.actorId : "")
  );
}
function collect(rows) {
  const ids = { account: new Set(), vehicle: new Set(), shipment: new Set() };
  const add = (type, id) => {
    if (ids[type] && valid(id)) ids[type].add(String(id));
  };
  for (const r of rows) {
    add(kind(r), targetId(r));
    add("account", r.scope);
    for (const k of ["driverId", "oldOwner", "newOwner"])
      add("account", r.details?.[k]);
    add("vehicle", r.details?.vehicleId);
  }
  return ids;
}
function label(type, id, maps, snapshot) {
  const ref = reference(id),
    record = maps[type]?.get(String(id));
  if (type === "account") {
    const name = snapshot || record?.name;
    return name
      ? `${name}${record?.role ? ` (${human(record.role)})` : ""}${ref ? ` · ${ref}` : ""}`
      : ref
        ? `Account ${ref} (name unavailable)`
        : "Account (not recorded)";
  }
  if (type === "vehicle") {
    const registration = snapshot || record?.registration;
    return registration
      ? `Vehicle ${registration}${record?.name ? ` · ${record.name}` : ""}`
      : ref
        ? `Vehicle record ${ref}`
        : "Vehicle (not recorded)";
  }
  if (type === "shipment") {
    const number = snapshot || record?.number;
    return number
      ? `Shipment ${number}`
      : ref
        ? `Shipment record ${ref}`
        : "Shipment (not recorded)";
  }
  return type
    ? `${human(type)}${ref ? ` record ${ref}` : " (not recorded)"}`
    : "-";
}
function present(row, maps = {}) {
  const type = kind(row),
    id = targetId(row),
    d = { ...(row.details || {}) };
  const targetText =
    type && (id || row.targetLabel)
      ? label(
          type,
          id,
          maps,
          row.targetLabel ||
            (type === "account" && id && String(id) === String(row.actorId)
              ? row.actorName
              : ""),
        )
      : "-";
  let scopeText = "-";
  if (row.scope) {
    scopeText = `${String(row.scope) === String(row.actorId) ? "Admin fleet" : "Supervised fleet"}: ${label("account", row.scope, maps, row.scopeName)}`;
  } else if (
    row.actorRole === "dispatcher" &&
    /\/fleet\//.test(row.action || "")
  )
    scopeText = `Own fleet: ${row.actorName || "Dispatcher"}`;
  else if (row.actorRole === "admin") scopeText = "Administration";
  else if (row.actorRole === "customer") scopeText = "Customer account";
  else if (row.actorRole === "driver") scopeText = "Driver workspace";
  else if (row.actorRole === "system") scopeText = "Automated system";
  else if (row.actorRole === "public") scopeText = "Public access";
  delete d.target;
  delete d.id;
  for (const k of ["driverId", "oldOwner", "newOwner", "vehicleId"])
    if (d[k])
      d[k] = label(k === "vehicleId" ? "vehicle" : "account", d[k], maps);
  const presentation = describe({ ...row, details: d });
  return {
    ...row,
    ...presentation,
    targetText,
    scopeText,
    actorReference: reference(row.actorId),
    actorDisplay:
      row.actorName ||
      (row.actorRole === "system"
        ? "Automated system"
        : "Unauthenticated visitor"),
    roleText: human(row.actorRole) || "Unknown",
    outcomeText:
      row.outcome === "success"
        ? "Successful"
        : row.outcome === "failure"
          ? "Unsuccessful"
          : "Unknown",
  };
}
async function enrich(rows, models) {
  if (!rows.length) return [];
  const ids = collect(rows),
    maps = {};
  const fields = {
    account: "name role",
    vehicle: "registration name",
    shipment: "number",
  };
  await Promise.all(
    Object.keys(ids).map(async (type) => {
      maps[type] = new Map();
      const arr = [...ids[type]];
      for (let i = 0; i < arr.length; i += 500) {
        const found = await models[type]
          .find({ _id: { $in: arr.slice(i, i + 500) } })
          .select(fields[type])
          .lean();
        for (const item of found) maps[type].set(String(item._id), item);
      }
    }),
  );
  return rows.map((row) => present(row, maps));
}
module.exports = { present, enrich, kind, targetId, collect };
