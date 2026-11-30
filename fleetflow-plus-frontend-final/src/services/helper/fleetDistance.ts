export function fleetDistance(
  a?: { lat?: number; lon?: number },
  b?: { lat?: number; lon?: number },
): number | null {
  if (
    typeof a?.lat !== "number" ||
    typeof a.lon !== "number" ||
    typeof b?.lat !== "number" ||
    typeof b.lon !== "number"
  )
    return null;
  const r = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * r) / 2) ** 2 +
    Math.cos(a.lat * r) *
      Math.cos(b.lat * r) *
      Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}
