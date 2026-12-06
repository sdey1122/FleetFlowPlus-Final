const router = require("express").Router();
const connectDB = require("../config/dbcon");
const redis = require("../config/redis");
router.get("/health", async (req, res) => {
  await connectDB();
  await redis.ping();
  return res.json({
    success: true,
    message: "FleetFlow Plus is healthy.",
    release: "part-3-fleet-operations",
  });
});
router.use(
  "/auth",
  async (req, res, next) => {
    await connectDB();
    res.set("Cache-Control", "no-store");
    next();
  },
  require("../middleware/audit.middleware"),
  require("./auth.routes"),
);
const db = async (req, res, next) => {
  await connectDB();
  res.set("Cache-Control", "no-store");
  next();
};
router.use(
  "/notifications",
  db,
  require("../middleware/audit.middleware"),
  require("./notification.routes"),
);
router.use(
  "/contact",
  db,
  require("../middleware/audit.middleware"),
  require("./contact.routes"),
);
router.use(
  "/shipments",
  db,
  require("../middleware/audit.middleware"),
  require("./shipment.routes"),
);
router.use(
  "/fleet",
  db,
  require("../middleware/audit.middleware"),
  require("./fleet.routes"),
);
router.use(
  "/admin-api",
  db,
  require("../middleware/audit.middleware"),
  require("./admin.routes"),
);
module.exports = router;
