const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const walletRules = require("../src/services/wallet-rules.service");
let account,
  historyTotals,
  pipeline,
  readSession,
  writeSession,
  aggregateSession;
const customerId = "507f1f77bcf86cd799439015";
const session = {
  withTransaction: async (cb) => cb(),
  endSession: async () => {},
};
const fakeUser = {
  findById: (id) => ({
    select: () => ({
      session: async (s) => {
        assert.equal(id, customerId);
        readSession = s;
        return account;
      },
    }),
  }),
  updateOne: async (q, b, { session: s }) => {
    writeSession = s;
    Object.assign(account, b.$set);
    return { matchedCount: 1 };
  },
};
const fakeOrder = {
  aggregate: (p) => {
    pipeline = p;
    return {
      session: async (s) => {
        aggregateSession = s;
        return historyTotals;
      },
    };
  },
};
const old = Module._load;
Module._load = function (n, ...a) {
  if (n === "mongoose")
    return {
      startSession: async () => session,
      Types: {
        ObjectId: class {
          constructor(id) {
            this.id = id;
          }
        },
      },
    };
  if (n === "../model/auth.model") return fakeUser;
  if (n === "../model/order.model") return fakeOrder;
  return old.call(this, n, ...a);
};
let wallet;
try {
  wallet = require("../src/services/wallet.service");
} finally {
  Module._load = old;
}
test("wallet summary expires old remaining credit and reconciles historical totals in one transaction", async () => {
  const now = Date.now();
  account = {
    walletBalance: 55000,
    walletCredits: [
      walletRules.credit("old", 50000, new Date(now - 31 * 86400000)),
      walletRules.credit("new", 5000, new Date(now - 5 * 86400000)),
    ],
  };
  historyTotals = [{ issued: 100000, used: 45000 }];
  const summary = await wallet.summary(customerId);
  assert.equal(summary.balance, 5000);
  assert.equal(summary.usedCredit, 45000);
  assert.equal(summary.expiredCredit, 50000);
  assert.equal(summary.refundedCredit, 100000);
  assert.equal(account.walletBalance, 5000);
  assert.equal(account.walletCredits.length, 1);
  assert.equal(readSession, session);
  assert.equal(writeSession, session);
  assert.equal(aggregateSession, session);
  assert.equal(pipeline[0].$match.customer.id, customerId);
  assert.deepEqual(pipeline[1].$group.used, {
    $sum: { $ifNull: ["$walletUsed", 0] },
  });
  const again = await wallet.summary(customerId);
  assert.equal(again.expiredCredit, 50000);
  assert.equal(again.balance, 5000);
});
test("wallet summary returns zero amounts without any historical credit", async () => {
  account = { walletBalance: 0, walletCredits: [] };
  historyTotals = [];
  const result = await wallet.summary(customerId);
  assert.equal(result.balance, 0);
  assert.equal(result.expiredCredit, 0);
  assert.equal(result.usedCredit, 0);
  assert.equal(result.refundedCredit, 0);
  assert.equal(result.nextExpiry, null);
});
