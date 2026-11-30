import type { IGps } from './IGps';
import type { IFuelPlan } from './IFuelPlan';
import type { IPlace } from './IPlace';
export interface IVehicle {
    id: string;
    registration: string;
    name: string;
    capacityKg: number;
    tankLitres: number;
    fuelLitres: number;
    kmPerLitre: number;
    branch: IPlace;
    location: IGps & {
        label?: string;
    };
    activeOrder?: string | null;
    fuelUpdatedAt?: string;
    fuelHistory: {
        at: string;
        litres: number;
        note: string;
    }[];
    distanceToPickup?: number;
    plan?: IFuelPlan;
    capacityOk?: boolean;
    loadCount?: number;
    payloadKg?: number;
    assignedDriverId?: string;
}
