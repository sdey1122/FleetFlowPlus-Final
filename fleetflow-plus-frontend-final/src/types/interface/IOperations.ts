import type { IDriverLocation } from './IDriverLocation';
import type { IFuelPlan } from './IFuelPlan';
import type { IInspection } from './IInspection';
import type { ITripEvent } from './ITripEvent';
import type { IRoute } from './IRoute';
export interface IOperations {
    inspection?: IInspection;
    driverName?: string;
    vehicleSnapshot?: {
        registration: string;
        name: string;
        tankLitres?: number;
        kmPerLitre?: number;
    };
    plan?: IFuelPlan;
    plannedRoute?: IRoute;
    deadheadRoute?: IRoute;
    assignedAt?: string;
    deliveredAt?: string;
    failureReport?: {reason:string;at:string};
    failure?: { reason: string; at: string; previousStatus?: string };
    handoverAt?: string;
    customerReceivedAt?: string;
    refuelCount?: number;
    deliveryWindow?: { minDays: number; maxDays: number; earliestAt: string; latestAt: string };
    approval?: { mode: "normal" | "early"; reason?: string; at: string; customerConfirmedAtApproval?: boolean };
    liveLocation?: IDriverLocation;
    lastGpsLocation?: IDriverLocation;
    initialFuel?: number;
    finalFuel?: number;
    netFuelChange?: number;
    stops?: ITripEvent[];
    events?: ITripEvent[];
    driverEarning?: number;
}
