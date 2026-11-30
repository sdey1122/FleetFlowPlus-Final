import type { ServiceTier } from "../type/ServiceTier";
export interface IPrice {
  tier: ServiceTier;
  label: string;
  delivery: number;
  fuelCharge?: number;
  referenceFuelLitres?: number;
  fuelRatePaisePerKm?: number;
  fuelSurchargePercent?: number;
  platformFee: number;
  tax: number;
  total: number;
  volumetric: number;
  chargeable: number;
  currency: "INR";
}
