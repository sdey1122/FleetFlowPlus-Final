const TIERS = {
  lite: { label: "FleetFlow Lite", multiplier: 100 },
  standard: { label: "FleetFlow Standard", multiplier: 125 },
  prime: { label: "FleetFlow Prime", multiplier: 150 },
  express: { label: "FleetFlow Express", multiplier: 185 },
};
const GOODS = ["documents", "personal", "retail", "bulk", "urgent"];
module.exports = {
  TIERS,
  GOODS,
  PLATFORM_FEE: 5000,
  GST: 18,
  // Courier-style percentage of freight, not a per-km levy. Prototype domestic tariff.
  FUEL_SURCHARGE_PERCENT: 22,
  // Internal estimates only, not live pump prices or customer charges.
  REFERENCE_FUEL_PAISE_PER_LITRE: 10000,
  QUOTE_MINUTES: 15,
};
