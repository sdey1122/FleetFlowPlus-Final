import type { IOperations } from './IOperations';
import type { ITip } from './ITip';
import type { IOrder } from './IOrder';
export interface IFleetOrder extends Omit<IOrder, 'attempts' | 'customerSnapshot'> {
    operations?: IOperations;
    tip?: ITip | null;
    vehicleFuel?: {
        fuelLitres: number;
        tankLitres: number;
        fuelUpdatedAt: string;
    } | null;
    customerSnapshot?: IOrder['customerSnapshot'];
}
