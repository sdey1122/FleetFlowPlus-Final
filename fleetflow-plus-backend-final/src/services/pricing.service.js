const {
  TIERS,
  PLATFORM_FEE,
  GST,
  FUEL_SURCHARGE_PERCENT,
} = require("../constants/shipping");
const { apiError } = require("../utils/apiResponse");
const { fuelTariff } = require("./billing-rules.service");
// Integer paise; chargeable weight rounded UP to the next 0.5 kg.
function price(shipment, distanceMeters) {
  const { weight, length, width, height } = shipment;
  if (
    ![weight, length, width, height, distanceMeters].every(
      (x) => Number.isFinite(x) && x > 0,
    )
  )
    throw apiError(
      400,
      "INVALID_MEASUREMENTS",
      "Positive dimensions, weight and distance are required.",
    );
  if ([length, width, height].some((x) => x > 250))
    throw apiError(
      400,
      "DIMENSION_LIMIT",
      "Length, width and height must each be at most 250 cm.",
    );
  const volumetric = (length * width * height) / 5000;
  const chargeable = Math.ceil(Math.max(weight, volumetric) * 2) / 2;
  if (weight > 100 || chargeable > 100)
    throw apiError(
      400,
      "WEIGHT_LIMIT",
      "Actual and chargeable weight must not exceed 100 kg.",
    );
  return Object.entries(TIERS).map(([tier, t]) => {
    const delivery = Math.round(
      ((4000 + (distanceMeters / 1000) * 25 + chargeable * 1500) *
        t.multiplier) /
        100,
    );
    const tariff = fuelTariff(distanceMeters, FUEL_SURCHARGE_PERCENT);
    const fuelCharge = Math.round(
      (delivery * tariff.fuelSurchargePercent) / 100,
    );
    const tax = Math.round(
      ((delivery + fuelCharge + PLATFORM_FEE) * GST) / 100,
    );
    return {
      tier,
      label: t.label,
      delivery,
      fuelCharge,
      ...tariff,
      platformFee: PLATFORM_FEE,
      tax,
      total: delivery + fuelCharge + PLATFORM_FEE + tax,
      volumetric,
      chargeable,
      currency: "INR",
    };
  });
}
module.exports = { price };
