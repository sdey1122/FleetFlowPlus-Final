import type { IGps } from './IGps';
import type { TripAction } from '../type/TripAction';
export interface IProgressInput {
    eventId: string;
    event: TripAction;
    fuelLitres: number;
    refuelCount?: number;
    note: string;
    location?: IGps;
    manualReport?: boolean;
    recipient?: string;
}
