const test = require("node:test");
const assert = require("node:assert/strict");
const prepare = require("../src/config/fleet-indexes");
test("migration drops only legacy unique per-order assignment indexes, never unrelated indexes", async () => {
  const dropped = [];
  let initialized = 0;
  const model = {
    init: async () => {
      initialized++;
    },
    collection: {
      indexes: async () => [
        {
          name: "driver_1",
          key: { driver: 1 },
          unique: true,
          partialFilterExpression: { activeAssignment: true },
        },
        {
          name: "vehicle_1",
          key: { vehicle: 1 },
          unique: true,
          partialFilterExpression: { activeAssignment: true },
        },
        {
          name: "driver_1_activeAssignment_1",
          key: { driver: 1, activeAssignment: 1 },
        },
        { name: "number_1", key: { number: 1 }, unique: true },
        { name: "gatewayOrderId_1", key: { gatewayOrderId: 1 }, unique: true },
      ],
      dropIndex: async (name) => dropped.push(name),
    },
  };
  await Promise.all([prepare(model), prepare(model)]);
  assert.deepEqual(dropped, ["driver_1", "vehicle_1"]);
  assert.equal(initialized, 1);
});
