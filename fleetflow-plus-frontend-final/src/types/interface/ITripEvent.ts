import type { IGps } from './IGps';
import type { TripAction } from '../type/TripAction';
export interface ITripEvent {
    type?: TripAction;
    at: string;
    location?: IGps;
    locationUnreported?: boolean;
    fuelLitres?: number;
    note: string;
    recipient?: string;
}
