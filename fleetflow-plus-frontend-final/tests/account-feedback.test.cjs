const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm"),
  ts = require("typescript");
const load = (relative, { pathname, toastCalls = [] } = {}) => {
  const file = path.join(__dirname, "..", relative);
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const toast = Object.fromEntries(
    ["success", "error", "warning", "info"].map((kind) => [
      kind,
      (message) => toastCalls.push([kind, message]),
    ]),
  );
  const sandbox = {
    exports: {},
    require: (name) => (name === "sonner" ? { toast } : require(name)),
    Date,
    Intl,
    Promise,
    Map,
    Set,
    ...(pathname === undefined ? {} : { window: { location: { pathname } } }),
  };
  vm.runInNewContext(code, sandbox, { filename: file });
  return sandbox.exports;
};
test("age calculates complete calendar years with exact DOB boundary", () => {
  const { profileAge } = load("src/services/helper/profileAge.ts");
  assert.equal(profileAge("2008-11-30", "2026-11-30"), 18);
  assert.equal(profileAge("2008-12-01", "2026-11-30"), 17);
  assert.equal(profileAge("2000-02-30", "2026-11-30"), null);
  assert.equal(profileAge(null, "2026-11-30"), null);
});
test("feedback messages queue without duplicate active messages", () => {
  const { feedback, feedbackSnapshot, dismissFeedback } = load(
    "src/services/helper/feedback.ts",
  );
  feedback.success("Saved");
  feedback.success("Saved");
  feedback.error("Error");
  assert.equal(feedbackSnapshot().length, 2);
  assert.equal(feedbackSnapshot()[0].kind, "success");
  dismissFeedback(feedbackSnapshot()[0].id);
  assert.equal(feedbackSnapshot()[0].kind, "error");
});
test("confirmations resolve only after a decision and cancel safely on route or account changes", async () => {
  const {
    confirmModal,
    feedbackSnapshot,
    dismissFeedback,
    cancelConfirmations,
    clearFeedback,
    feedback,
  } = load("src/services/helper/feedback.ts");
  const first = confirmModal("Approve?");
  dismissFeedback(feedbackSnapshot()[0].id, true);
  assert.equal(await first, true);
  const second = confirmModal("Approve again?");
  dismissFeedback(feedbackSnapshot()[0].id);
  assert.equal(await second, false);
  const third = confirmModal("Approve?");
  feedback.info("Saved");
  cancelConfirmations();
  assert.equal(await third, false);
  assert.equal(feedbackSnapshot().length, 1);
  const fourth = confirmModal("Approve?");
  clearFeedback();
  assert.equal(await fourth, false);
  assert.equal(feedbackSnapshot().length, 0);
});
test("background polling does not repeat the same modal every refresh", () => {
  const { backgroundFeedback, feedbackSnapshot, dismissFeedback } = load(
    "src/services/helper/feedback.ts",
  );
  backgroundFeedback("warning", "Network unavailable");
  dismissFeedback(feedbackSnapshot()[0].id);
  backgroundFeedback("warning", "Network unavailable");
  assert.equal(feedbackSnapshot().length, 0);
});

test("vehicle action reports an error once, clears on dismissal flow, and can succeed or retry independently", async () => {
  const feedbackModule = load("src/services/helper/feedback.ts");
  const file = path.join(__dirname, "../src/hooks/useFleetAction.ts");
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const sandbox = {
    exports: {},
    require: (name) => {
      if (name === "react")
        return {
          useState: (v) => [v, () => {}],
          useRef: (v) => ({ current: v }),
        };
      if (name.endsWith("/feedback")) return feedbackModule;
      if (name.endsWith("/errors")) return { apiError: (e) => e };
      throw Error(name);
    },
  };
  vm.runInNewContext(code, sandbox, { filename: file });
  const action = sandbox.exports.useFleetAction(true);
  assert.equal(
    await action.run(async () => {
      throw Error("Vehicle unavailable");
    }),
    false,
  );
  assert.equal(feedbackModule.feedbackSnapshot().length, 1);
  feedbackModule.dismissFeedback(feedbackModule.feedbackSnapshot()[0].id);
  action.clearError();
  assert.equal(feedbackModule.feedbackSnapshot().length, 0);
  assert.equal(await action.run(async () => {}, "Fuel reading saved"), true);
  assert.equal(feedbackModule.feedbackSnapshot().length, 1);
  assert.equal(feedbackModule.feedbackSnapshot()[0].kind, "success");
  feedbackModule.dismissFeedback(feedbackModule.feedbackSnapshot()[0].id);
  assert.equal(
    await action.run(async () => {
      throw Error("Vehicle unavailable");
    }),
    false,
  );
  assert.equal(feedbackModule.feedbackSnapshot().length, 1);
});

test("public feedback uses top-level Sonner transport and never queues a dialog", () => {
  const calls = [];
  const f = load("src/services/helper/feedback.ts", {
    pathname: "/",
    toastCalls: calls,
  });
  f.feedback.success("Signed in");
  f.feedback.error("Invalid credentials");
  f.feedback.warning("Try again");
  f.feedback.info("Code sent");
  assert.deepEqual(calls, [
    ["success", "Signed in"],
    ["error", "Invalid credentials"],
    ["warning", "Try again"],
    ["info", "Code sent"],
  ]);
  assert.equal(f.feedbackSnapshot().length, 0);
  f.backgroundFeedback("error", "Network unavailable");
  f.backgroundFeedback("error", "Network unavailable");
  assert.equal(calls.length, 5);
  assert.equal(f.feedbackSnapshot().length, 0);
});
test("customer and staff dashboards retain the centered feedback queue and no Sonner messages", () => {
  for (const pathname of [
    "/customer/profile",
    "/dispatcher/vehicles",
    "/driver/trips/123",
  ]) {
    const calls = [];
    const f = load("src/services/helper/feedback.ts", {
      pathname,
      toastCalls: calls,
    });
    f.feedback.success("Saved");
    f.feedback.error("Unable to save");
    assert.equal(f.feedbackSnapshot().length, 2);
    assert.deepEqual(calls, []);
    f.clearFeedback();
    assert.equal(f.feedbackSnapshot().length, 0);
  }
});
test("public paths sharing role-name prefixes are not treated as dashboards", () => {
  const { isDashboardPath } = load("src/services/helper/feedback.ts");
  assert.equal(isDashboardPath("/customer-support"), false);
  assert.equal(isDashboardPath("/about"), false);
  assert.equal(isDashboardPath("/driver"), true);
});

test("admin dashboard feedback uses Sonner, not centered alert", () => {
  const calls = [];
  const f = load("src/services/helper/feedback.ts", {
    pathname: "/admin/dashboard",
    toastCalls: calls,
  });
  f.feedback.success("Activated");
  f.feedback.error("Failed");
  assert.deepEqual(calls, [
    ["success", "Activated"],
    ["error", "Failed"],
  ]);
  assert.equal(f.feedbackSnapshot().length, 0);
});

test("admin scoped fleet API and navigation stay in delegated workspace", () => {
  const id = "507f1f77bcf86cd799439011";
  const f = load("src/services/helper/dispatchScope.ts", {
    pathname: `/admin/operations/${id}/queue`,
  });
  assert.equal(
    f.fleetPath("fleet/orders/123/assign"),
    `admin-api/dispatchers/${id}/fleet/orders/123/assign`,
  );
  assert.equal(f.dispatchPath("vehicles"), `/admin/operations/${id}/vehicles`);
  const ordinary = load("src/services/helper/dispatchScope.ts", {
    pathname: "/dispatcher/queue",
  });
  assert.equal(ordinary.fleetPath("fleet/overview"), "fleet/overview");
  assert.equal(ordinary.dispatchPath("vehicles"), "/dispatcher/vehicles");
});

test("admin account deletion can require a centered confirmation, with Sonner feedback retained", async () => {
  const calls = [];
  const f = load("src/services/helper/feedback.ts", {
    pathname: "/admin/accounts",
    toastCalls: calls,
  });
  const confirmed = f.confirmModal(
    "Delete this account?",
    "Delete account",
    true,
  );
  assert.equal(f.feedbackSnapshot().length, 1);
  assert.equal(f.feedbackSnapshot()[0].kind, "confirm");
  f.dismissFeedback(f.feedbackSnapshot()[0].id, true);
  assert.equal(await confirmed, true);
  f.feedback.success("Deleted");
  assert.deepEqual(calls, [["success", "Deleted"]]);
});
