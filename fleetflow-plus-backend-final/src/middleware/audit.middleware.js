const Audit = require("../model/audit.model");
const { expiry } = require("../services/audit-rules");

module.exports = (req, res, next) => {
  const path = req.originalUrl.split("?")[0];
  if (
    !/^(POST|PATCH|PUT|DELETE)$/.test(req.method) ||
    path === "/fleet/location" ||
    path === "/auth/refresh-token"
  )
    return next();
  const start = Date.now(),
    send = res.json.bind(res);
  res.json = function (body) {
    const actor = req.auditActor || req.user || req.auditSubject;
    const path = req.originalUrl.split("?")[0];
    const at = new Date();
    const details = {};
    for (const k of [
      "vehicleId",
      "driverId",
      "plannedRefuelStops",
      "fuelLitres",
      "tankLitres",
      "kmPerLitre",
      "mode",
      "event",
      "active",
      "amount",
      "capacityKg",
      "refuelCount",
      "condition",
      "weight",
      "length",
      "width",
      "height",
      "manualReport",
      "confirmRefuelPlan",
    ])
      if (["string", "number", "boolean"].includes(typeof req.body?.[k]))
        details[k] =
          typeof req.body[k] === "string"
            ? req.body[k].slice(0, 80)
            : req.body[k];
    if (body?.code && typeof body.code === "string")
      details.errorCode = body.code;
    if (req.auditDetails) Object.assign(details, req.auditDetails);
    const data = body?.data;
    if (/\/receipts\/verify$/.test(path) && typeof data?.valid === "boolean")
      details.receiptMatch = data.valid;
    if (/\/shipments\/orders(?:\/|$)/.test(path)) {
      const paymentStatus = data?.order?.paymentStatus || data?.paymentStatus;
      if (typeof paymentStatus === "string")
        details.paymentStatus = paymentStatus;
    }
    const created = /\/vehicles$/.test(path)
      ? data
      : /\/shipments\/orders$/.test(path)
        ? data?.order
        : /\/quotes$/.test(path)
          ? data
          : null;
    const target =
      created?.id ||
      created?._id ||
      path.match(
        /\/(?:orders|vehicles|users|notifications)\/([a-f0-9]{24})(?=\/|$)/i,
      )?.[1] ||
      (/\/receipts\/verify$/.test(path) &&
      /^[a-f0-9]{24}$/i.test(String(req.body?.orderId))
        ? req.body.orderId
        : undefined) ||
      (/\/auth\/|\/profile(?:\/|$)|\/location\/(?:manual|trip-manual)$/.test(
        path,
      )
        ? actor?.id
        : undefined) ||
      "";
    const targetLabel =
      created?.registration ||
      created?.number ||
      (/\/users\/[a-f0-9]{24}/i.test(path) ? data?.user?.name : undefined) ||
      (target && String(target) === String(actor?.id)
        ? actor?.name
        : undefined);
    const status = res.statusCode;
    void Audit.create({
      at,
      expiresAt: expiry(at),
      actorId: actor?.id,
      actorName: actor?.name,
      actorRole:
        actor?.role || (path.startsWith("/webhooks/") ? "system" : "public"),
      action: path.replace(/\/[a-f0-9]{24}(?=\/|$)/gi, "/:id"),
      method: req.method,
      target,
      scope: req.auditActor
        ? req.params?.dispatcherId ||
          [...path.matchAll(/\/dispatchers\/([a-f0-9]{24})/gi)].at(-1)?.[1] ||
          req.user?.id
        : undefined,
      scopeName:
        req.auditActor && req.user !== req.auditActor
          ? req.user?.name
          : undefined,
      targetLabel,
      status,
      outcome: status < 400 ? "success" : "failure",
      details,
      durationMs: Date.now() - start,
    })
      .catch((e) => console.error("Audit write failed", e.code || e.name))
      .then(() => {
        if (!res.destroyed && !res.writableEnded && !res.headersSent)
          send(body);
      })
      .catch((e) => {
        console.error("Response write failed", e.code || e.name);
        if (!res.destroyed && !res.writableEnded) next(e);
      });
    return res;
  };
  next();
};
