// Slots are internal stable identifiers, not a physical fleet capacity.
function nextSlot(vehicles, unlimited = false) {
  const used = new Set(vehicles.map((v) => v.slot));
  for (let slot = 1; slot <= used.size + 1; slot++) {
    if (!unlimited && slot > 5) return null;
    if (!used.has(slot)) return slot;
  }
  return null;
}
module.exports = { nextSlot };
