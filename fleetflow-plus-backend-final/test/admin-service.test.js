const test = require("node:test"),
  assert = require("node:assert/strict"),
  Module = require("node:module");
const staffId = "507f1f77bcf86cd799439011",
  adminId = "507f1f77bcf86cd799439012";
let user,
  active = false,
  open = false,
  vehicles = false,
  tips = false,
  updates = [],
  events = [];
const q = (value) => ({
  select() {
    return this;
  },
  session: async () => value,
  lean: async () => value,
});
const reset = (role = "driver", status = "pending", verified = true) => {
  user = {
    _id: staffId,
    id: staffId,
    name: "Test Staff",
    email: "staff@example.com",
    phone: "+919999999999",
    role,
    staffStatus: status,
    isEmailVerified: verified,
  };
  active = open = vehicles = tips = false;
  updates = [];
  events = [];
};
const fakeUser = {
  findOne: (f) =>
    q(
      f._id.toString() === staffId &&
        f.role.$in.includes(user.role) &&
        !user.deletedAt
        ? user
        : null,
    ),
  updateOne: async (f, u) => {
    updates.push(u);
    Object.assign(user, u.$set);
    return { matchedCount: 1 };
  },
};
const old = Module._load;
Module._load = function (name, parent, ...args) {
  if (parent?.filename.endsWith("admin.service.js")) {
    if (name === "mongoose")
      return {
        Types: {
          ObjectId: class {
            constructor(id) {
              this.id = id;
            }
            toString() {
              return this.id;
            }
          },
        },
        startSession: async () => ({
          withTransaction: async (f) => f(),
          endSession: async () => {},
        }),
      };
    if (name === "../model/auth.model") return fakeUser;
    if (name === "../model/order.model")
      return { exists: (f) => q(f.activeAssignment ? active : open) };
    if (name === "../model/vehicle.model") return { exists: () => q(vehicles) };
    if (name === "../model/tip.model") return { exists: () => q(tips) };
    if (name === "../model/audit.model") return {};
    if (name === "./notification.service")
      return {
        safe: async (f) => f(),
        create: async (...a) => events.push(a),
        admins: async (...a) => events.push(a),
      };
    if (name === "../config/socket")
      return { operationsChanged: () => {}, disconnectUser: () => {} };
  }
  return old.call(this, name, parent, ...args);
};
const s = require("../src/services/admin.service");
Module._load = old;
const actor = { id: adminId, name: "Admin", role: "admin" };
test("approval requires verified staff, invalidates sessions and notifies both audiences", async () => {
  reset("driver", "pending", false);
  await assert.rejects(s.change(actor, staffId, "active"), {
    code: "EMAIL_NOT_VERIFIED",
  });
  assert.equal(updates.length, 0);
  user.isEmailVerified = true;
  const r = await s.change(actor, staffId, "active");
  assert.equal(r.before, "pending");
  assert.equal(r.after, "active");
  assert.equal(updates[0].$inc.sessionVersion, 1);
  assert.equal(events.length, 2);
});
test("customers cannot be held; administrators cannot be removed", async () => {
  reset("customer", "active");
  await assert.rejects(s.change(actor, staffId, "inactive"), {
    code: "FORBIDDEN",
  });
  reset("admin", "active");
  await assert.rejects(s.change(actor, staffId, "delete"), {
    code: "NOT_FOUND",
  });
});
test("active driver cannot be deactivated or removed", async () => {
  reset("driver", "active");
  active = true;
  await assert.rejects(s.change(actor, staffId, "inactive"), {
    code: "ACTIVE_SHIPMENTS",
  });
  await assert.rejects(s.change(actor, staffId, "delete"), {
    code: "ACTIVE_SHIPMENTS",
  });
});
test("account removal protects open shipments, wallet credits, outstanding tips and owned fleets", async () => {
  reset("customer", "active");
  open = true;
  await assert.rejects(s.change(actor, staffId, "delete"), {
    code: "OPEN_SHIPMENTS",
  });
  open = false;
  user.walletBalance = 100;
  await assert.rejects(s.change(actor, staffId, "delete"), {
    code: "WALLET_CREDIT",
  });
  user.walletBalance = 0;
  tips = true;
  await assert.rejects(s.change(actor, staffId, "delete"), {
    code: "PENDING_TIPS",
  });
  reset("dispatcher", "active");
  vehicles = true;
  await assert.rejects(s.change(actor, staffId, "delete"), {
    code: "OWNED_VEHICLES",
  });
});
test("eligible deletion anonymizes identity, revokes sessions and retains record ID", async () => {
  reset("customer", "active");
  const r = await s.change(actor, staffId, "delete");
  assert.equal(r.after, "deleted");
  assert.equal(r.user.id, staffId);
  assert.equal(r.user.name, "Deleted account");
  assert.equal(updates[0].$set.phone, null);
  assert.equal(updates[0].$inc.sessionVersion, 1);
  assert.equal(updates[0].$set.isEmailVerified, false);
});

test("non-admin actor cannot mutate accounts even if service called directly", async () => {
  reset();
  await assert.rejects(
    s.change({ ...actor, role: "driver" }, staffId, "active"),
    { code: "FORBIDDEN" },
  );
  assert.equal(updates.length, 0);
});
