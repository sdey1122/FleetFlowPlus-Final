// Explicit, narrow migration. Do not syncIndexes/drop unrelated indexes.
let pending;
module.exports = function prepareFleetIndexes(
  Order = require("../model/order.model"),
) {
  if (pending) return pending;
  pending = (async () => {
    await Order.init();
    const indexes = await Order.collection.indexes();
    for (const index of indexes) {
      const key = Object.keys(index.key);
      if (
        index.unique &&
        key.length === 1 &&
        ["driver", "vehicle"].includes(key[0]) &&
        index.key[key[0]] === 1 &&
        index.partialFilterExpression?.activeAssignment === true
      ) {
        try {
          await Order.collection.dropIndex(index.name);
        } catch (e) {
          if (e.code !== 27 && e.codeName !== "IndexNotFound") throw e;
        }
      }
    }
  })().catch((e) => {
    pending = undefined;
    throw e;
  });
  return pending;
};
