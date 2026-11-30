const test = require("node:test");
const assert = require("node:assert/strict");
const {
  walletSplit,
  gatewayDue,
  fuelTariff,
} = require("../src/services/billing-rules.service");
test("500 rupee wallet covers 450 rupee order leaving 50 and zero gateway payment", () => {
  assert.deepEqual(walletSplit(45000, 50000), {
    walletUsed: 45000,
    gatewayDue: 0,
  });
  assert.deepEqual(walletSplit(60000, 5000), {
    walletUsed: 5000,
    gatewayDue: 55000,
  });
});
test("sub-rupee remainder preserves enough for valid gateway minimum", () => {
  assert.deepEqual(walletSplit(45000, 44975), {
    walletUsed: 44900,
    gatewayDue: 100,
  });
});
test("rejects unsafe/negative wallet amounts", () => {
  assert.throws(() => walletSplit(45000, -1));
  assert.throws(() => walletSplit(1.5, 100));
  assert.equal(gatewayDue({ price: { total: 123 } }), 123);
  assert.equal(gatewayDue({ price: { total: 123 }, gatewayDue: 0 }), 0);
});
test("reference vehicle fuel surcharge increases only beyond 300 L; capped prototype bands", () => {
  assert.equal(fuelTariff(3600000).fuelSurchargePercent, 22);
  assert.equal(fuelTariff(3600001).fuelSurchargePercent, 27);
  assert.equal(fuelTariff(7200001).fuelSurchargePercent, 32);
  assert.equal(fuelTariff(999999999).fuelSurchargePercent, 52);
});
