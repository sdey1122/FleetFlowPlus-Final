const { apiError } = require("../utils/apiResponse");
// Calendar dates, not elapsed milliseconds; use the operating timezone (India).
const calendarToday = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
function ageAt(dob, today = calendarToday()) {
  const value = dob instanceof Date ? dob.toISOString().slice(0, 10) : dob;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return null;
  const parsed = new Date(value + "T00:00:00.000Z");
  if (
    !Number.isFinite(+parsed) ||
    parsed.toISOString().slice(0, 10) !== value ||
    value > today ||
    value.slice(0, 4) === "0000"
  )
    return null;
  return (
    Number(today.slice(0, 4)) -
    Number(value.slice(0, 4)) -
    (today.slice(5) < value.slice(5) ? 1 : 0)
  );
}
function dobChange(existing, requested, today) {
  if (requested === undefined) return undefined;
  const current = existing
    ? new Date(existing).toISOString().slice(0, 10)
    : null;
  if (current) {
    if (requested === current) return undefined;
    throw apiError(
      409,
      "DOB_LOCKED",
      "Your date of birth is already saved and cannot be changed.",
    );
  }
  if (requested === null) return undefined;
  const age = ageAt(requested, today);
  if (age === null || age < 18)
    throw apiError(
      400,
      "INVALID_DOB",
      "Enter a valid date of birth. You must be at least 18 years old.",
    );
  return new Date(requested + "T00:00:00.000Z");
}
module.exports = { ageAt, dobChange };
