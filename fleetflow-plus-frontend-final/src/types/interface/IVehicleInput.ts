import type { IPlace } from './IPlace';
export interface IVehicleInput {
    registration: string;
    name: string;
    capacityKg: number;
    tankLitres: number;
    fuelLitres: number;
    kmPerLitre: number;
    branch: IPlace;
}
