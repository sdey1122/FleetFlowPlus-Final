import type { IOperations } from "./IOperations";
import type { IOrder } from "./IOrder";
export interface IQueueOrder {
  id: string;
  number: string;
  status: string;
  deliveryTiming?: "early" | "normal";
  createdAt: string;
  route: IOrder["route"];
  price: IOrder["price"];
  shipment: Pick<
    IOrder["shipment"],
    | "pickup"
    | "destination"
    | "weight"
    | "length"
    | "width"
    | "height"
    | "category"
  >;
  operations?: Pick<IOperations, "inspection">;
}
