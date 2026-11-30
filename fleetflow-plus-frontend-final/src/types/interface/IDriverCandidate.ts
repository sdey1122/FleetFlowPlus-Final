import type { IDriverLocation } from './IDriverLocation';
export interface IDriverCandidate {
    id: string;
    name: string;
    location?: Partial<IDriverLocation>;
    fresh: boolean;
    activeVehicleId?: string;
    distanceToPickup: number | null;
}
