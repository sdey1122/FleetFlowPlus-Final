const Audit = require("../model/audit.model");
const { expiry } = require("../services/audit-rules");
// Only mutation metadata, never passwords, tokens, OTPs, card details, uploaded images or raw request bodies.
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
    ])
      if (["string", "number", "boolean"].includes(typeof req.body?.[k]))
        details[k] =
          typeof req.body[k] === "string"
            ? req.body[k].slice(0, 80)
            : req.body[k];
    if (body?.code && typeof body.code === "string")
      details.errorCode = body.code;
    if (req.auditDetails) Object.assign(details, req.auditDetails);
    const target =
      req.params?.id ||
      [...path.matchAll(/\/([a-f0-9]{24})(?=\/|$)/gi)].at(-1)?.[1] ||
      "";
    const status = res.statusCode;
    // Keep API behavior intact on audit database outage; surface failure to server logs.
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
      scope: req.auditActor ? req.user?.id : undefined,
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
