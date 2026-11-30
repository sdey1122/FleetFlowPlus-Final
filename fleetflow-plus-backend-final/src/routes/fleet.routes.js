const router = require("express").Router();
const auth = require("../middleware/auth.middleware");
const role = require("../middleware/role.middleware");
const rate = require("../middleware/rateLimit.middleware");
const validate = require("../validation");
const v = require("../validation/fleet.validation");
const c = require("../controller/fleet.controller");
router.use(
  auth,
  rate("fleet", 120, 60, (r) => r.user.id),
  async (req, res, next) => {
    await require("../config/fleet-indexes")();
    next();
  },
);
router.get("/analytics", role("dispatcher", "driver"), c.analytics);
router.get("/tips", role("driver"), c.driverTipHistory);
router.get("/overview", role("dispatcher", "driver"), c.dashboard);
router.post(
  "/vehicles",
  role("dispatcher"),
  validate(v.vehicle),
  c.createVehicle,
);
router.patch(
  "/vehicles/:id/location",
  role("dispatcher"),
  validate(v.reposition),
  c.reposition,
);
router.patch(
  "/vehicles/:id/fuel",
  role("dispatcher"),
  validate(v.fuelUpdate),
  c.updateFuel,
);
router.post(
  "/orders/:id/inspection",
  role("dispatcher"),
  validate(v.inspection),
  c.inspect,
);
router.get("/orders/:id/candidates", role("dispatcher"), c.candidates);
router.post(
  "/orders/:id/plan",
  role("dispatcher"),
  rate("fleetplan", 12, 60, (r) => r.user.id),
  validate(v.plan),
  c.roadPlan,
);
router.post("/orders/:id/release", role("dispatcher"), c.release);
router.post(
  "/orders/:id/assign",
  role("dispatcher"),
  rate("assign", 10, 60, (r) => r.user.id),
  validate(v.assign),
  c.assign,
);
router.post(
  "/location/trip-manual",
  role("driver"),
  rate("tripmanual", 12, 60, (r) => r.user.id),
  validate(v.manualLocation),
  c.tripLocation,
);
router.post(
  "/location/manual",
  role("driver"),
  rate("drivermanual", 6, 60, (r) => r.user.id),
  validate(v.manualLocation),
  c.manualLocation,
);
router.post(
  "/location",
  role("driver"),
  rate("drivergps", 12, 60, (r) => r.user.id),
  validate(v.gps),
  c.location,
);
router.post(
  "/orders/:id/progress",
  role("driver"),
  validate(v.event),
  c.advance,
);
router.post("/orders/:id/received", role("customer"), c.acknowledge);
router.post(
  "/orders/:id/report-failure",
  role("driver"),
  validate(v.failure),
  c.reportFailure,
);
router.post(
  "/orders/:id/fail",
  role("dispatcher"),
  validate(v.failure),
  c.failDelivery,
);
router.post(
  "/orders/:id/finalize",
  role("dispatcher"),
  validate(v.finalize),
  c.finalize,
);
router.get("/orders/:id", role("customer", "dispatcher", "driver"), c.detail);
router.get(
  "/orders/:id/image",
  role("customer", "dispatcher", "driver"),
  c.image,
);
router.post(
  "/orders/:id/tip/checkout",
  role("customer"),
  validate(v.tip),
  c.tipCheckout,
);
router.post(
  "/orders/:id/tip/verify",
  role("customer"),
  validate(v.verify),
  c.tipVerify,
);
router.post("/orders/:id/tip/sync", role("customer"), c.tipSync);
module.exports = router;
