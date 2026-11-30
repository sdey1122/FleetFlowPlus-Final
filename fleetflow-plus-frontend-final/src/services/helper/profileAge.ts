export const calendarToday = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export function profileAge(
  value: string | null | undefined,
  today = calendarToday(),
): number | null {
  const dob = value?.slice(0, 10) || "";
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(dob) ||
    dob.slice(0, 4) === "0000" ||
    dob > today
  )
    return null;
  const parsed = new Date(`${dob}T00:00:00.000Z`);
  if (!Number.isFinite(+parsed) || parsed.toISOString().slice(0, 10) !== dob)
    return null;
  return (
    Number(today.slice(0, 4)) -
    Number(dob.slice(0, 4)) -
    (today.slice(5) < dob.slice(5) ? 1 : 0)
  );
}
export function latestAdultDob() {
  const today = calendarToday();
  let date = `${Number(today.slice(0, 4)) - 18}${today.slice(4)}`;
  if (profileAge(date, today) === null) date = date.slice(0, 8) + "28";
  return date;
}
