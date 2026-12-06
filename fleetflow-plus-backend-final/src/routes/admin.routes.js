const router = require("express").Router();
const auth = require("../middleware/auth.middleware");
const role = require("../middleware/role.middleware");
const rate = require("../middleware/rateLimit.middleware");
const { success, apiError } = require("../utils/apiResponse");
const s = require("../services/admin.service");
router.use(
  auth,
  role("admin"),
  rate("admin", 180, 60, (r) => r.user.id),
);
const handle = (fn) => async (r, res) =>
  success(res, 200, "Request completed", await fn(r));
router.get(
  "/overview",
  handle(() => s.overview()),
);
router.get(
  "/dispatchers",
  handle(() => s.dispatchers()),
);
router.get(
  "/users",
  handle((r) => s.users(r.query)),
);
router.get(
  "/users/:id",
  handle((r) => s.detail(r.params.id, r.query)),
);
router.patch("/users/:id/status", async (r, res) => {
  if (!["active", "inactive"].includes(r.body?.status))
    throw apiError(400, "INVALID_STATUS", "Choose active or inactive.");
  const data = await s.change(r.user, r.params.id, r.body.status);
  r.auditDetails = {
    before: data.before,
    after: data.after,
    target: r.params.id,
  };
  return success(res, 200, "Staff status updated", data);
});
router.delete("/users/:id", async (r, res) => {
  const data = await s.change(r.user, r.params.id, "delete");
  r.auditDetails = {
    before: data.before,
    after: data.after,
    target: r.params.id,
  };
  return success(res, 200, "Account removed", data);
});
router.get(
  "/orders",
  handle((r) => s.orders(r.query)),
);
router.get(
  "/orders/:id",
  handle((r) => s.orderDetail(r.params.id)),
);
router.get(
  "/orders/:id/image",
  handle(async (r) => {
    if (!/^[a-f0-9]{24}$/i.test(r.params.id))
      throw apiError(400, "INVALID_ID", "Invalid shipment ID.");
    const o = await require("../model/order.model")
      .findById(r.params.id)
      .select("operations.inspection.imageData")
      .lean();
    const imageData = o?.operations?.inspection?.imageData;
    if (!imageData)
      throw apiError(404, "IMAGE_NOT_FOUND", "No inspection photograph.");
    return { imageData };
  }),
);
router.get("/orders/:id/receipts/:paymentId", async (r, res) => {
  const o = await s.orderDetail(r.params.id);
  require("../services/receipt.service").receipt(o, r.params.paymentId, res);
});
router.patch("/vehicles/:id/owner", async (r, res) => {
  const data = await s.transferVehicle(r.user, r.params.id, r.body?.ownerId);
  r.auditDetails = data;
  require("../config/socket").operationsChanged(data.oldOwner);
  require("../config/socket").operationsChanged(data.newOwner);
  return success(res, 200, "Vehicle transferred", data);
});
router.get(
  "/logs",
  handle((r) => s.logs(r.query)),
);
router.post(
  "/receipts/verify",
  handle(async (r) => {
    const { orderId, paymentId, code } = r.body || {};
    if (
      !/^[a-f0-9]{24}$/i.test(String(orderId)) ||
      typeof paymentId !== "string" ||
      typeof code !== "string"
    )
      throw apiError(
        400,
        "INVALID_RECEIPT",
        "Provide order ID, payment reference and integrity code.",
      );
    const order = await require("../model/order.model").findById(orderId);
    const attempt = order?.attempts.find(
      (a) =>
        a.paymentId === paymentId && ["captured", "failed"].includes(a.status),
    );
    return {
      valid:
        !!attempt &&
        require("../services/receipt-seal").verify(
          order,
          attempt,
          code.replace(/\s/g, ""),
        ),
    };
  }),
);
router.get(
  "/logs/export",
  rate("admin-export", 5, 60, (r) => r.user.id),
  async (r, res) => s.exportLogs(r.query, res, r.user),
);
router.use(
  "/dispatchers/:dispatcherId/fleet",
  (req, res, next) => {
    req.adminFleetAuthenticated = true;
    next();
  },
  require("./fleet.routes"),
);
module.exports = router;
