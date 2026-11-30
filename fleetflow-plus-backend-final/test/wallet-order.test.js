const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
let balance,
  credits,
  orders,
  debits,
  throwCreate = false;
const account = {
  id: "customer",
  name: "Customer",
  email: "test@example.invalid",
};
const quote = {
  id: "quote",
  shipment: {},
  route: { distance: 100, duration: 5 },
  prices: [{ tier: "standard", total: 45000 }],
};
const chain = (x) => ({
  session: async () => x,
  select: () => ({ session: async () => x }),
});
const model = {
  init: async () => {},
  findOne: (q) => {
    const value = orders.find((o) => o.quoteId === q.quoteId);
    return Object.assign(chain(value), {
      then: (ok, err) => Promise.resolve(value).then(ok, err),
    });
  },
  create: async ([o]) => {
    if (throwCreate) throw Error("DB error");
    const doc = {
      ...o,
      id: "order-" + orders.length,
      attempts: o.attempts || [],
    };
    orders.push(doc);
    return [doc];
  },
};
const users = {
  findById: () => chain({ walletBalance: balance, walletCredits: credits }),
  updateOne: async (q, u) => {
    balance = u.$set.walletBalance;
    credits = structuredClone(u.$set.walletCredits);
    debits++;
    return { matchedCount: 1, modifiedCount: 1 };
  },
};
const mongo = {
  startSession: async () => ({
    withTransaction: async (cb) => {
      const prior = balance,
        oldCredits = structuredClone(credits),
        n = orders.length,
        oldDebits = debits;
      try {
        return await cb();
      } catch (e) {
        balance = prior;
        credits = oldCredits;
        orders.length = n;
        debits = oldDebits;
        throw e;
      }
    },
    endSession: async () => {},
  }),
};
const old = Module._load;
Module._load = function (n, ...a) {
  if (n === "mongoose") return mongo;
  if (n === "../model/order.model") return model;
  if (n === "../model/auth.model") return users;
  if (n === "../model/quote.model") return { findOne: async () => quote };
  if (n === "./notification.service") return { safe: async () => {} };
  if (
    ["../model/tip.model", "./routing.service", "./pricing.service"].includes(n)
  )
    return {};
  return old.call(this, n, ...a);
};
let service;
try {
  service = require("../src/services/order.service");
} finally {
  Module._load = old;
}
function reset(amount) {
  balance = amount;
  credits = [
    { id: "initial", amount, expiresAt: new Date(Date.now() + 86400000) },
  ];
  orders = [];
  debits = 0;
  throwCreate = false;
}
test("wallet-only order is paid once, records receipt and dispatch timeline, replay does not debit again", async () => {
  reset(50000);
  const o = await service.create(account, {
    quoteId: "quote",
    tier: "standard",
    useWallet: true,
  });
  assert.equal(balance, 5000);
  assert.equal(o.gatewayDue, 0);
  assert.equal(o.paymentStatus, "paid");
  assert.equal(o.status, "awaiting_dispatch");
  assert.equal(o.attempts[0].method, "wallet");
  assert.equal(o.attempts[0].amount, 45000);
  await service.create(account, {
    quoteId: "quote",
    tier: "standard",
    useWallet: true,
  });
  assert.equal(balance, 5000);
  assert.equal(debits, 1);
});
test("partial wallet amount reserved exactly once and rollback keeps funds if insert fails", async () => {
  reset(10000);
  throwCreate = true;
  await assert.rejects(
    () =>
      service.create(account, {
        quoteId: "quote",
        tier: "standard",
        useWallet: true,
      }),
    /DB error/,
  );
  assert.equal(balance, 10000);
  assert.equal(orders.length, 0);
  throwCreate = false;
  const o = await service.create(account, {
    quoteId: "quote",
    tier: "standard",
    useWallet: true,
  });
  assert.equal(o.walletUsed, 10000);
  assert.equal(o.gatewayDue, 35000);
  assert.equal(balance, 0);
  assert.equal(o.paymentStatus, undefined);
});
