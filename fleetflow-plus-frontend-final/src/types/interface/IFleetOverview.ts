import type { IExpenseSeries } from "./IExpenseSeries";
import type { IExpensePoint } from "./IExpensePoint";
import type { IDriverLocation } from './IDriverLocation';
import type { IVehicle } from './IVehicle';
import type { IFleetOrder } from './IFleetOrder';
import type { IQueueOrder } from './IQueueOrder';
export interface IFleetOverview {
    chart?: Omit<IExpenseSeries,"points"> & {points:(IExpensePoint & {tips:number})[]};
    finance?: {fuel:number; platform:number; tax:number; gross:number};
    queueCount: number;
    active: IFleetOrder[];
    history: IFleetOrder[];
    vehicles: IVehicle[];
    queue: IQueueOrder[];
    summary: {
        completed: number;
        revenue: number;
        earnings: number;
        today: number;
        todayRevenue: number;
        todayEarnings: number;
    };
    tips: number;
    tipCount: number;
    driverTips: {driverId:string;driverName:string;count:number;total:number}[];
    recentTips: {
        id: string;
        shipment: string;
        amount: number;
        paidAt: string;
        paymentId: string;
        customerName: string;
        orderNumber: string;
    }[];
    driverLocation?: IDriverLocation;
}
