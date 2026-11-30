export interface IFuelPlan {
    distanceKm: number;
    estimatedLitres: number;
    reserveLitres: number;
    requiredLitres: number;
    remainingLitres: number;
    feasible: boolean;
    loadCount?: number;
    payloadKg?: number;
    deadheadEstimated?: boolean;
    additionalLitres?: number;
    estimatedRefuelStops?: number;
    plannedRefuelStops?: number;
    preDepartureRefuel?: boolean;
    maxLegKm?: number;
    estimatedFuelCost?: number;
    estimatedRefuelCost?: number;
    referenceFuelPaisePerLitre?: number;
    needsRefuel?: boolean;
    prepaidFuelSurcharge?: number;
    refuelPlanConfirmed?: boolean;
}
