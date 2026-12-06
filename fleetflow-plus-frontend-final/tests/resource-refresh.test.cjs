const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require(process.env.FF_TYPESCRIPT_PATH || "typescript");
function harness() {
  const file = path.join(__dirname, "../src/hooks/useCustomerData.ts");
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const win = new EventTarget(),
    doc = new EventTarget();
  doc.visibilityState = "visible";
  let time = 100000,
    seq = 0,
    scope,
    owner = "admin-1",
    calls = 0,
    removes = 0,
    aborts = 0;
  const timers = new Map();
  const sandbox = {
    exports: {},
    window: win,
    document: doc,
    Date: { now: () => time },
    setTimeout: (f, d) => {
      timers.set(++seq, { f, at: time + d });
      return seq;
    },
    clearTimeout: (id) => timers.delete(id),
    setInterval: () => ++seq,
    clearInterval: () => {},
    require: (name) =>
      name === "react"
        ? {}
        : name.endsWith("/store")
          ? {
              store: {
                getState: () => ({
                  auth: { user: { id: owner } },
                  resources: { entries: {} },
                }),
              },
            }
          : name.endsWith("/dispatchScope")
            ? { dispatchScope: () => scope }
            : {},
  };
  vm.runInNewContext(
    code +
      "\nexports.testSubscribe=subscribe; exports.testSubscriptions=subscriptions;",
    sandbox,
    { filename: file },
  );
  const settle = async () => {
    await Promise.resolve();
    await Promise.resolve();
  };
  const request = () => {
    calls++;
    return Object.assign(Promise.resolve(), { abort: () => aborts++ });
  };
  const sub = (key, type = "fleet/fetchFleetOverview", target = scope) =>
    sandbox.exports.testSubscribe(
      key,
      owner,
      target,
      type,
      request,
      () => removes++,
      30000,
    );
  return {
    sub,
    win,
    doc,
    settle,
    calls: () => calls,
    removes: () => removes,
    aborts: () => aborts,
    setScope: (s) => (scope = s),
    setOwner: (s) => (owner = s),
    refresh: (key) => sandbox.exports.testSubscriptions.get(key).refresh(),
    tick: async (ms) => {
      time += ms;
      for (const [id, t] of [...timers])
        if (t.at <= time) {
          timers.delete(id);
          t.f();
        }
      await settle();
    },
  };
}
test("identical subscriptions issue a single request and cleanup only on last subscriber", async () => {
  const h = harness(),
    a = h.sub("same"),
    b = h.sub("same");
  await h.settle();
  assert.equal(h.calls(), 1);
  a();
  assert.equal(h.removes(), 0);
  b();
  assert.equal(h.removes(), 1);
  assert.equal(h.aborts(), 1);
});
test("GPS refresh is isolated from financial analytics and bursts coalesce", async () => {
  const h = harness(),
    a = h.sub("map", "fleet/fetchFleetOrder"),
    b = h.sub("finance", "fleet/fetchFleetAnalytics");
  await h.settle();
  assert.equal(h.calls(), 2);
  for (let i = 0; i < 20; i++)
    h.win.dispatchEvent(new Event("fleetflow:tracking-changed"));
  await h.tick(3500);
  assert.equal(h.calls(), 3);
  a();
  b();
});
test("old dispatcher scope cannot fetch after navigation; hidden tabs skip background requests", async () => {
  const h = harness();
  h.setScope("first");
  const a = h.sub("old");
  await h.settle();
  h.setScope("second");
  const b = h.sub("new");
  await h.settle();
  h.win.dispatchEvent(new Event("fleetflow:orders-changed"));
  await h.tick(4000);
  assert.equal(h.calls(), 3);
  h.doc.visibilityState = "hidden";
  h.win.dispatchEvent(new Event("fleetflow:orders-changed"));
  await h.tick(4000);
  assert.equal(h.calls(), 3);
  a();
  b();
});
