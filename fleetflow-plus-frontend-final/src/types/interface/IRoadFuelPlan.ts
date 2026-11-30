import type { IFuelPlan } from './IFuelPlan';
export interface IRoadFuelPlan extends IFuelPlan {
    deadheadKm: number;
    shipmentKm: number;
}
