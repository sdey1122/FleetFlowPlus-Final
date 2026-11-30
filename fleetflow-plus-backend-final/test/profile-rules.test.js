const test = require("node:test");
const assert = require("node:assert/strict");
const { ageAt, dobChange } = require("../src/services/profile-rules");
test("DOB accepts the eighteenth birthday exactly, not the day before", () => {
  assert.equal(ageAt("2008-11-30", "2026-11-30"), 18);
  assert.equal(ageAt("2008-12-01", "2026-11-30"), 17);
  assert.equal(
    dobChange(null, "2008-11-30", "2026-11-30").toISOString(),
    "2008-11-30T00:00:00.000Z",
  );
  assert.throws(() => dobChange(null, "2008-12-01", "2026-11-30"), {
    code: "INVALID_DOB",
  });
});
test("DOB rejects normalized invalid dates, future values, invalid leap dates and year zero", () => {
  for (const value of [
    "2000-02-30",
    "2001-02-29",
    "2027-01-01",
    "0000-01-01",
    "2008-1-1",
    "not a date",
  ])
    assert.throws(() => dobChange(null, value, "2026-11-30"), {
      code: "INVALID_DOB",
    });
  assert.equal(ageAt("2000-02-29", "2026-02-28"), 25);
  assert.equal(ageAt("2000-02-29", "2026-03-01"), 26);
});
test("DOB is immutable after the first save, including null clearing; unchanged legacy value is accepted", () => {
  const dob = new Date("2000-01-01T00:00:00Z");
  assert.equal(dobChange(dob, undefined), undefined);
  assert.equal(dobChange(dob, "2000-01-01"), undefined);
  assert.throws(() => dobChange(dob, null), { code: "DOB_LOCKED" });
  assert.throws(() => dobChange(dob, "1999-01-01"), { code: "DOB_LOCKED" });
  assert.equal(dobChange(null, null), undefined);
});
