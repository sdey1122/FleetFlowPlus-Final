const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require(process.env.FF_TYPESCRIPT_PATH || "typescript");
const toolkit = require(process.env.FF_RTK_PATH || "@reduxjs/toolkit");
const root = path.resolve(__dirname, "../src");
let generation = 0,
  sessionCallbacks;
const customer = { id: "customer-a", name: "Customer A", role: "customer" };
const driver = { id: "driver-a", name: "Driver A", role: "driver" };
const session = (user) => ({ user, accessToken: "mock-access-token" });
const mock = {
  authApi: {},
  shipmentApi: {},
  fleetApi: {},
  profileApi: {},
  notificationRequests: {},
  searchPlace: async () => [],
  routeBetween: async () => ({}),
  restoreSession: async () => {
    const s = session(customer);
    sessionCallbacks.accept(s);
    return s;
  },
};
const pending = () => {
  let resolve, reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};
const originalLoad = Module._load;
const originalTs = Module._extensions[".ts"];
const errors = (e) =>
  e && typeof e.message === "string" ? e : { message: String(e) };
Module._load = function (request, parent, isMain) {
  if (request === "@reduxjs/toolkit") return toolkit;
  if (parent?.filename?.startsWith(root)) {
    if (/\/services\/api\/authApi$/.test(request))
      return { authApi: mock.authApi };
    if (/\/services\/api\/profileApi$/.test(request))
      return { profileApi: mock.profileApi };
    if (/\/services\/api\/shipmentApi$/.test(request))
      return { shipmentApi: mock.shipmentApi };
    if (/\/services\/api\/fleetApi$/.test(request))
      return { fleetApi: mock.fleetApi };
    if (/\/services\/api\/journeyApi$/.test(request))
      return {
        searchPlace: (...args) => mock.searchPlace(...args),
        routeBetween: (...args) => mock.routeBetween(...args),
      };
    if (/\/services\/api\/notificationApi$/.test(request))
      return {
        notificationRequests: mock.notificationRequests,
        notificationFailure: errors,
      };
    if (/\/services\/helper\/errors$/.test(request))
      return { apiError: errors };
    if (/\/services\/api\/axiosInstance$/.test(request))
      return {
        configureSession: (get, accept, reject) => {
          sessionCallbacks = { get, accept, reject };
        },
        currentSessionGeneration: () => generation,
        invalidateSessionRequests: () => {
          generation++;
        },
        restoreSession: (...args) => mock.restoreSession(...args),
        http: { post: async (...args) => mock.contact(...args) },
      };
  }
  return originalLoad.apply(this, arguments);
};
Module._extensions[".ts"] = function (module, filename) {
  if (!filename.startsWith(root)) return originalTs?.(module, filename);
  const source = fs
    .readFileSync(filename, "utf8")
    .replace(/import\.meta\.env\.DEV/g, "false");
  module._compile(
    ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    filename,
  );
};
const { store } = require(path.join(root, "redux/store.ts"));
const auth = require(path.join(root, "redux/thunks/authThunks.ts"));
const ship = require(path.join(root, "redux/thunks/shipmentThunks.ts"));
const fleet = require(path.join(root, "redux/thunks/fleetThunks.ts"));
const journey = require(path.join(root, "redux/thunks/journeyThunks.ts"));
const notifications = require(
  path.join(root, "redux/thunks/notificationThunks.ts"),
);
const { loadDriverTips } = require(
  path.join(root, "redux/thunks/driverTipThunks.ts"),
);
const { sessionReceived, sessionCleared } = require(
  path.join(root, "redux/slices/authSlice.ts"),
);
const { removeResource } = require(
  path.join(root, "redux/slices/resourceSlice.ts"),
);
function loginAs(user) {
  generation++;
  store.dispatch(sessionReceived(session(user)));
}
function reset() {
  generation++;
  store.dispatch(sessionCleared());
}
const resource = (key) => store.getState().resources.entries[key];
const notificationsState = () => store.getState().notifications;
test("auth login and logout update the auth slice from fulfilled actions", async () => {
  reset();
  mock.authApi.login = async (body) => {
    assert.equal(body.email, "test@example.invalid");
    return session(customer);
  };
  mock.authApi.logout = async () => ({});
  await store
    .dispatch(
      auth.loginUser({
        email: "test@example.invalid",
        password: "mock-password",
      }),
    )
    .unwrap();
  assert.equal(store.getState().auth.user.id, customer.id);
  assert.equal(store.getState().auth.status, "authenticated");
  await store.dispatch(auth.logoutUser()).unwrap();
  assert.equal(store.getState().auth.user, null);
  assert.equal(store.getState().auth.status, "guest");
});
test("bootstrap keeps the existing session callbacks and token restoration", async () => {
  reset();
  await store.dispatch(auth.bootstrapSession()).unwrap();
  assert.equal(store.getState().auth.user.id, customer.id);
});
test("profile fulfilled updates only the authenticated customer", async () => {
  loginAs(customer);
  mock.shipmentApi.updateProfile = async (body) => ({
    ...customer,
    bio: body.bio,
  });
  await store.dispatch(ship.updateCustomerProfile({ bio: "updated" })).unwrap();
  assert.equal(store.getState().auth.user.bio, "updated");
});
test("resource pending, fulfilled, rejected and last successful data", async () => {
  loginAs(customer);
  let req = pending();
  mock.shipmentApi.wallet = () => req.promise;
  const task = store.dispatch(
    ship.fetchWallet({ key: "wallet", params: undefined }),
  );
  assert.equal(resource("wallet").loading, true);
  assert.equal(
    store.getState().workflows.pending[task.requestId],
    ship.fetchWallet.typePrefix,
  );
  req.resolve({ balance: 50000 });
  await task.unwrap();
  assert.equal(resource("wallet").data.balance, 50000);
  assert.equal(resource("wallet").loading, false);
  assert.equal(store.getState().workflows.pending[task.requestId], undefined);
  mock.shipmentApi.wallet = async () => {
    throw { message: "Offline", code: "NETWORK" };
  };
  await assert.rejects(
    store
      .dispatch(ship.fetchWallet({ key: "wallet", params: undefined }))
      .unwrap(),
    (e) => e.code === "NETWORK",
  );
  assert.equal(resource("wallet").data.balance, 50000);
  assert.equal(resource("wallet").error.message, "Offline");
});
test("newer resource results win over an older response", async () => {
  loginAs(customer);
  const a = pending(),
    b = pending();
  let calls = 0;
  mock.shipmentApi.wallet = () => (++calls === 1 ? a.promise : b.promise);
  const first = store.dispatch(
      ship.fetchWallet({ key: "wallet", params: undefined }),
    ),
    second = store.dispatch(
      ship.fetchWallet({ key: "wallet", params: undefined }),
    );
  b.resolve({ balance: 200 });
  await second.unwrap();
  a.resolve({ balance: 100 });
  await first.unwrap();
  assert.equal(resource("wallet").data.balance, 200);
});
test("abort forwards the signal and does not repopulate an unmounted resource", async () => {
  loginAs(customer);
  const wait = pending();
  let seen;
  mock.shipmentApi.wallet = (signal) => {
    seen = signal;
    return wait.promise;
  };
  const task = store.dispatch(
    ship.fetchWallet({ key: "remove", params: undefined }),
  );
  task.abort();
  store.dispatch(removeResource("remove"));
  assert.equal(seen.aborted, true);
  wait.resolve({ balance: 99 });
  const result = await task;
  assert.equal(result.meta.aborted, true);
  assert.equal(resource("remove"), undefined);
});
test("account change clears private Redux data and rejects old results", async () => {
  loginAs(customer);
  const wait = pending();
  mock.fleetApi.detail = () => wait.promise;
  const task = store.dispatch(
    fleet.fetchFleetOrder({ key: "old", params: "shipment" }),
  );
  loginAs(driver);
  wait.resolve({ id: "shipment" });
  await assert.rejects(task.unwrap(), (e) => e.code === "ACCOUNT_CHANGED");
  assert.equal(resource("old"), undefined);
  assert.equal(notificationsState().data, null);
});
test("shipment query and checkout arguments reach the existing API unchanged", async () => {
  loginAs(customer);
  mock.shipmentApi.orders = async (...args) => {
    assert.deepEqual(args.slice(0, 4), [2, 10, "test", "paid"]);
    assert.ok(args[4] instanceof AbortSignal);
    assert.deepEqual(args.slice(5), ["createdAt", "asc"]);
    return { items: [], total: 0 };
  };
  await store
    .dispatch(
      ship.fetchShipmentOrders({
        key: "orders",
        params: {
          page: 2,
          limit: 10,
          search: "test",
          payment: "paid",
          sort: "createdAt",
          direction: "asc",
        },
      }),
    )
    .unwrap();
  mock.shipmentApi.checkout = async (...args) => {
    assert.deepEqual(args, ["quote", "lite", true]);
    return { order: { id: "o" } };
  };
  await store
    .dispatch(ship.createShipmentCheckout(["quote", "lite", true]))
    .unwrap();
});
test("assignment, manual trip update and tip verification pass the same payloads", async () => {
  loginAs(driver);
  mock.fleetApi.assign = async (...args) => {
    assert.deepEqual(args, ["o", "v", "d", true, 3]);
    return { id: "o" };
  };
  await store.dispatch(fleet.assignVehicle(["o", "v", "d", true, 3])).unwrap();
  const place = { label: "Manual", lat: 22.5, lon: 88.3 };
  mock.fleetApi.tripLocation = async (arg) => {
    assert.deepEqual(arg, place);
    return arg;
  };
  await store.dispatch(fleet.reportManualTripLocation(place)).unwrap();
  const pay = {
    razorpay_order_id: "order_test",
    razorpay_payment_id: "pay_test",
    razorpay_signature: "signature",
  };
  mock.fleetApi.tipVerify = async (id, body) => {
    assert.equal(id, "o");
    assert.deepEqual(body, pay);
    return { status: "paid" };
  };
  await store.dispatch(fleet.verifyDriverTip(["o", pay])).unwrap();
});
test("driver tip ledger loads and is reset when switching accounts", async () => {
  loginAs(driver);
  mock.fleetApi.tipHistory = async (page, limit) => {
    assert.equal(page, 1);
    assert.equal(limit, 20);
    return { items: [], total: 25, page, limit };
  };
  await store
    .dispatch(loadDriverTips({ userId: driver.id, page: 1, limit: 20 }))
    .unwrap();
  assert.equal(store.getState().driverTips.data.total, 25);
  loginAs(customer);
  assert.equal(store.getState().driverTips.data, null);
});
test("notification refresh retains last good data and ignores another account", async () => {
  loginAs(customer);
  mock.notificationRequests.list = async () => ({
    items: [{ id: "notice" }],
    unreadCount: 1,
  });
  await store.dispatch(notifications.fetchNotifications(customer.id)).unwrap();
  assert.equal(notificationsState().data.unreadCount, 1);
  mock.notificationRequests.list = async () => {
    throw { message: "Offline", code: "NETWORK" };
  };
  await assert.rejects(
    store.dispatch(notifications.fetchNotifications(customer.id)).unwrap(),
    (e) => e.code === "NETWORK",
  );
  assert.equal(notificationsState().data.unreadCount, 1);
  assert.equal(notificationsState().error.code, "NETWORK");
  const wait = pending();
  mock.notificationRequests.list = () => wait.promise;
  const task = store.dispatch(notifications.fetchNotifications(customer.id));
  loginAs(driver);
  wait.resolve({ items: [{ id: "private" }], unreadCount: 1 });
  await assert.rejects(task.unwrap(), (e) => e.code === "ACCOUNT_CHANGED");
  assert.equal(notificationsState().data, null);
});
test("notification mark-one and mark-all flags follow their thunk lifecycle", async () => {
  loginAs(customer);
  mock.notificationRequests.list = async () => ({ items: [], unreadCount: 0 });
  await store.dispatch(notifications.fetchNotifications(customer.id)).unwrap();
  const w = pending();
  mock.notificationRequests.readOne = (id) => {
    assert.equal(id, "notice");
    return w.promise;
  };
  const task = store.dispatch(
    notifications.markNotificationRead({ userId: customer.id, id: "notice" }),
  );
  assert.equal(notificationsState().markingOne, task.requestId);
  w.resolve();
  await task.unwrap();
  assert.equal(notificationsState().markingOne, null);
  mock.notificationRequests.readAll = async () => {};
  await store
    .dispatch(notifications.markAllNotificationsRead(customer.id))
    .unwrap();
  assert.equal(notificationsState().markingAll, null);
});
test("route search forwards abort signal and uses explicit action names", async () => {
  loginAs(customer);
  const wait = pending();
  let seen;
  mock.searchPlace = (q, signal, autocomplete) => {
    assert.equal(q, "Kolkata");
    assert.equal(autocomplete, true);
    seen = signal;
    return wait.promise;
  };
  const ctrl = new AbortController();
  const task = store.dispatch(
    journey.searchLocations(
      { query: "Kolkata", autocomplete: true },
      { signal: ctrl.signal },
    ),
  );
  ctrl.abort();
  assert.ok(seen.aborted);
  wait.resolve([]);
  const action = await task;
  assert.equal(action.type, "journey/searchLocations/rejected");
  assert.equal(action.meta.aborted, true);
});
test("PDF receipt thunk returns only a serializable object URL", async () => {
  loginAs(customer);
  mock.shipmentApi.receipt = async () =>
    new Blob(["test PDF"], { type: "application/pdf" });
  const url = await store
    .dispatch(ship.fetchReceiptUrl({ id: "o", paymentId: "p" }))
    .unwrap();
  assert.ok(url.startsWith("blob:"));
  URL.revokeObjectURL(url);
});
