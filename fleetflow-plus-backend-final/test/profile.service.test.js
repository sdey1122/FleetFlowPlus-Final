const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const originalLoad = Module._load;
let record,
  uploads,
  destroyed,
  failDestroy,
  conflict,
  filterUsed,
  issueCalls,
  mailCalls,
  consumeCalls,
  occupied;
const project = {
  id: "u1",
  name: "Test User",
  email: "old@example.com",
  phone: "+919876543210",
  role: "driver",
  sessionVersion: 0,
  password: "hash",
  dob: null,
  bio: "",
  profileImage: "https://old.example/image",
  profileImagePublicId: "fleetflow/profiles/u1/old",
  profileImageCleanup: [],
};
const query = (value) => ({ select: async () => value });
const User = {
  findById: () =>
    query({ ...record, profileImageCleanup: [...record.profileImageCleanup] }),
  findOneAndUpdate: (filter, update) => {
    filterUsed = filter;
    if (
      conflict ||
      (Object.hasOwn(filter, "dob") && filter.dob !== record.dob) ||
      (Object.hasOwn(filter, "profileImagePublicId") &&
        filter.profileImagePublicId !== record.profileImagePublicId) ||
      (filter.email && filter.email !== record.email) ||
      (Object.hasOwn(filter, "sessionVersion") &&
        filter.sessionVersion !== record.sessionVersion)
    )
      return query(null);
    Object.assign(record, update.$set);
    if (
      update.$addToSet &&
      !record.profileImageCleanup.includes(update.$addToSet.profileImageCleanup)
    )
      record.profileImageCleanup.push(update.$addToSet.profileImageCleanup);
    return Object.assign(
      Promise.resolve({
        ...record,
        profileImageCleanup: [...record.profileImageCleanup],
      }),
      query({
        ...record,
        profileImageCleanup: [...record.profileImageCleanup],
      }),
    );
  },
  updateOne: async (_filter, update) => {
    record.profileImageCleanup = record.profileImageCleanup.filter(
      (id) => id !== update.$pull.profileImageCleanup,
    );
  },
  exists: async ({ email }) => occupied.has(email),
};
const provider = {
  config() {},
  uploader: {
    upload: async (_data, opts) => {
      uploads.push(opts.public_id);
      return {
        public_id: opts.public_id,
        secure_url: `https://cloud.example/${opts.public_id}`,
      };
    },
    destroy: async (id) => {
      destroyed.push(id);
      if (failDestroy) throw new Error("provider down");
      return { result: "ok" };
    },
  },
};
const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  phone: u.phone,
  role: u.role,
  dob: u.dob,
  bio: u.bio,
  profileImage: u.profileImage,
});
const otpService = {
  issueOTP: async (purpose, email) => {
    issueCalls.push([purpose, email]);
    return { otp: "123456", expiresIn: 60 };
  },
  consumeOTP: async (purpose, email, otp) => {
    consumeCalls.push([purpose, email, otp]);
    if (
      !issueCalls.some(([p, e]) => p === purpose && e === email) ||
      otp !== "123456"
    )
      throw Object.assign(new Error("bad otp"), { code: "INVALID_OTP" });
  },
  cancelOTP: async () => {},
};
Module._load = function (id, parent, isMain) {
  if (id === "../model/auth.model") return User;
  if (id === "./auth.service") return { publicUser };
  if (id === "cloudinary") return { v2: provider };
  if (id === "bcryptjs")
    return {
      compare: async (password, hash) =>
        password === "correct" && hash === "hash",
    };
  if (id === "./otp.service") return otpService;
  if (id === "./mail.service")
    return { sendOTP: async (...args) => mailCalls.push(args) };
  return originalLoad.apply(this, arguments);
};
const profile = require("../src/services/profile.service");
const email = require("../src/services/profile-email.service");
process.env.CLOUDINARY_CLOUD_NAME = "test";
process.env.CLOUDINARY_API_KEY = "test";
process.env.CLOUDINARY_API_SECRET = "test";
const photo =
  "data:image/png;base64," +
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1]).toString("base64");
test.beforeEach(() => {
  record = { ...project, profileImageCleanup: [] };
  uploads = [];
  destroyed = [];
  failDestroy = false;
  conflict = false;
  filterUsed = null;
  issueCalls = [];
  mailCalls = [];
  consumeCalls = [];
  occupied = new Set();
});
test.after(() => {
  Module._load = originalLoad;
});
test("profile whitelists mutable fields and atomically locks first DOB", async () => {
  const out = await profile.update(record, {
    bio: "hello",
    dob: "2000-01-01",
    name: "hacked",
    phone: "hacked",
    email: "hacked",
    role: "admin",
  });
  assert.equal(out.bio, "hello");
  assert.equal(out.name, project.name);
  assert.equal(out.email, project.email);
  assert.equal(out.role, "driver");
  assert.equal(filterUsed.dob, null);
  await assert.rejects(() => profile.update(record, { dob: "2000-01-02" }), {
    code: "DOB_LOCKED",
  });
});
test("new upload uses unique public ID and deletes previous image only after successful profile update", async () => {
  const out = await profile.update(record, { imageData: photo });
  assert.equal(uploads.length, 1);
  assert.notEqual(uploads[0], project.profileImagePublicId);
  assert.equal(out.profileImage, `https://cloud.example/${uploads[0]}`);
  assert.deepEqual(destroyed, [project.profileImagePublicId]);
  assert.deepEqual(record.profileImageCleanup, []);
  await profile.update(record, { removeImage: true });
  assert.equal(record.profileImage, "");
  assert.equal(record.profileImagePublicId, null);
  assert.equal(destroyed[1], uploads[0]);
});
test("Cloudinary cleanup failure is retained and retried on a later profile update", async () => {
  failDestroy = true;
  const out = await profile.update(record, { removeImage: true });
  assert.equal(out.imageCleanupPending, true);
  assert.deepEqual(record.profileImageCleanup, [project.profileImagePublicId]);
  failDestroy = false;
  const next = await profile.update(record, { bio: "retry" });
  assert.equal(next.imageCleanupPending, undefined);
  assert.deepEqual(record.profileImageCleanup, []);
});
test("conditional conflict cleans uncommitted new image but not existing photo", async () => {
  conflict = true;
  await assert.rejects(() => profile.update(record, { imageData: photo }), {
    code: "PROFILE_CHANGED",
  });
  assert.deepEqual(destroyed, uploads);
  assert.equal(record.profileImagePublicId, project.profileImagePublicId);
});
test("rejects invalid image bytes", async () => {
  await assert.rejects(
    () => profile.update(record, { imageData: "data:image/png;base64,AAAA" }),
    { code: "INVALID_IMAGE" },
  );
  assert.equal(uploads.length, 0);
});
test("email change checks password, uniqueness, and verifies OTP bound to user and destination", async () => {
  const target = "new@example.com";
  await assert.rejects(
    () => email.request(record, { email: target, password: "wrong" }),
    { code: "INVALID_PASSWORD" },
  );
  occupied.add(target);
  await assert.rejects(
    () => email.request(record, { email: target, password: "correct" }),
    { code: "EMAIL_ALREADY_EXISTS" },
  );
  occupied.clear();
  await email.request(record, { email: target, password: "correct" });
  assert.equal(record.email, project.email);
  assert.equal(mailCalls[0][0], "change-email");
  assert.equal(mailCalls[0][1].email, target);
  await assert.rejects(
    () =>
      email.verify({ ...record, id: "u2" }, { email: target, otp: "123456" }),
    { code: "INVALID_OTP" },
  );
  await assert.rejects(
    () =>
      email.verify(record, { email: "different@example.com", otp: "123456" }),
    { code: "INVALID_OTP" },
  );
  await assert.rejects(
    () => email.verify(record, { email: target, otp: "999999" }),
    { code: "INVALID_OTP" },
  );
  const out = await email.verify(record, { email: target, otp: "123456" });
  assert.equal(out.email, target);
  assert.equal(record.isEmailVerified, true);
  assert.equal(filterUsed.email, project.email);
});
