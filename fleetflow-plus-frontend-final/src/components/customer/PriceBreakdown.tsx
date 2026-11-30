import { Box, Divider, Typography } from "@mui/material";
import type { IPrice } from "../../types/interface/IPrice";
import { money } from "../../constants/shipment";
export default function PriceBreakdown({ price }: { price: IPrice }) {
  return (
    <Box sx={{ display: "grid", gap: 1 }}>
      {[
        ["Delivery charge", price.delivery],
        ...(price.fuelCharge !== undefined
          ? [["Prepaid fuel surcharge", price.fuelCharge]]
          : []),
        ["Platform fee", price.platformFee],
        ["GST (18%)", price.tax],
      ].map(([name, amount]) => (
        <Box
          key={name}
          sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}
        >
          <Typography color="text.secondary" variant="body2">
            {name}
          </Typography>
          <Typography variant="body2" fontWeight={700}>
            {money(Number(amount))}
          </Typography>
        </Box>
      ))}
      {price.fuelCharge !== undefined && (
        <Typography variant="caption" color="text.secondary">
          {price.fuelSurchargePercent !== undefined
            ? `${price.fuelSurchargePercent}% of freight`
            : price.fuelRatePaisePerKm !== undefined
              ? `${money(price.fuelRatePaisePerKm)}/km (original tariff)`
              : "Original tariff"}
          . No extra refuelling charge after checkout.
        </Typography>
      )}
      {price.referenceFuelLitres !== undefined && (
        <Typography variant="caption" color="text.secondary">
          Reference journey fuel: {price.referenceFuelLitres.toFixed(1)} L · 300
          L planning bands.
        </Typography>
      )}
      <Divider />
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <Typography fontWeight={800}>Total payable</Typography>
        <Typography variant="h5" fontWeight={800}>
          {money(price.total)}
        </Typography>
      </Box>
      <Typography variant="caption" color="text.secondary">
        Chargeable weight {price.chargeable} kg · Volumetric weight{" "}
        {price.volumetric.toFixed(2)} kg
      </Typography>
    </Box>
  );
}
