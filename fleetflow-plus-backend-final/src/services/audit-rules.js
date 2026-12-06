const DAY = 86400000;
function monthsBefore(now, months) {
  const d = new Date(now),
    day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - months);
  const end = new Date(d);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  d.setUTCDate(Math.min(day, end.getUTCDate()));
  return d;
}
function range(query = {}, now = new Date()) {
  const earliest = monthsBefore(now, 6),
    retained = monthsBefore(now, 3);
  const from = query.from
    ? new Date(query.from)
    : query.to
      ? earliest
      : retained;
  const to = query.to ? new Date(query.to) : now;
  if (
    !Number.isFinite(+from) ||
    !Number.isFinite(+to) ||
    from > to ||
    from < new Date(earliest.toISOString().slice(0, 10) + "T00:00:00+05:30") ||
    to > new Date(+now + DAY)
  )
    throw Object.assign(
      new Error("Choose a valid date range within the last six months."),
      { status: 400, code: "INVALID_RANGE" },
    );
  return {
    at: {
      $gte: new Date(Math.max(+from, +retained)),
      $lte: new Date(Math.min(+to, +now)),
    },
    expiresAt: { $gt: now },
  };
}
function csvCell(value) {
  let s = String(value ?? "");
  if (/^[\s]*[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}
function expiry(now) {
  const d = new Date(now),
    day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + 3);
  const end = new Date(d);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  d.setUTCDate(Math.min(day, end.getUTCDate()));
  return d;
}
module.exports = { range, csvCell, expiry, monthsBefore };
