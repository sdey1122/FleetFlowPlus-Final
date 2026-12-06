require("dotenv").config();
const { validateEnv } = require("./src/config/env");
let stage = "environment validation";
const startServer = async () => {
  const { port } = validateEnv();
  stage = "loading Express application";
  const app = require("./src/app");
  const connectDB = require("./src/config/dbcon");
  const redis = require("./src/config/redis");
  const User = require("./src/model/auth.model");
  console.log("[startup] Connecting to MongoDB…");
  stage = "MongoDB connection and user indexes";
  await connectDB();
  console.log("[startup] Checking database indexes and Redis…");
  stage = "database indexes / Redis connectivity";
  const check = async (name, operation) => {
    try {
      await operation();
      console.log(`[startup] ${name}: ready`);
    } catch (error) {
      throw new Error(`${name}: ${error.code || error.name || "failed"}`, {
        cause: error,
      });
    }
  };
  await Promise.all([
    check("User indexes", () => User.init()),
    check("Notification indexes", () =>
      require("./src/model/notification.model").init(),
    ),
    check("Audit indexes", () => require("./src/model/audit.model").init()),
    check("Fleet order indexes", () => require("./src/config/fleet-indexes")()),
    check("Quote indexes", () => require("./src/model/quote.model").init()),
    check("Vehicle indexes", () => require("./src/model/vehicle.model").init()),
    check("Tip indexes", () => require("./src/model/tip.model").init()),
    check("Upstash Redis", () => redis.ping()),
  ]);
  stage = `HTTP listener on port ${port}`;
  const server = app.listen(port, "0.0.0.0", () =>
    console.log(`FleetFlow Plus Server running on http://localhost:${port}`),
  );
  server.on("error", (error) => {
    console.error("[server] Listener failed:", error.code || error.name);
    process.exitCode = 1;
    void require("mongoose")
      .disconnect()
      .finally(() => process.exit(1));
  });
  const io = require("./src/config/socket").initSocket(server);
  const stop = () => {
    io.disconnectSockets(true);
    io.close(async () => {
      await require("mongoose").disconnect();
      process.exit(0);
    });
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
};
startServer().catch((error) => {
  console.error(`Server startup failed [${stage}]:`, error.message);
  if (error.cause)
    console.error("Underlying error:", error.cause.code || error.cause.name);
  process.exit(1);
});
