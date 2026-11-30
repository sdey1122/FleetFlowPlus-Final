import type { IShipment } from "./IShipment";
import type { IPrice } from "./IPrice";
import type { IPaymentAttempt } from "./IPaymentAttempt";
import type { PaymentStatus } from "../type/PaymentStatus";
import type { OrderStatus } from "../type/OrderStatus";
export interface IOrder {
  id: string;
  number: string;
  trackingId: string;
  createdAt: string;
  paidAt?: string;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  deliveryTiming?: "early" | "normal";
  shipment: IShipment;
  route: {
    distance: number;
    duration: number;
    coordinates?: [number, number][];
  };
  price: IPrice;
  walletUsed?: number;
  gatewayDue?: number;
  refund?: {
    status: "credited";
    method: "wallet";
    amount: number;
    at: string;
    expiresAt?: string;
  };
  gatewayOrderId?: string;
  attempts: IPaymentAttempt[];
  timeline: {
    event: string;
    at: string;
  }[];
  customerSnapshot: {
    name: string;
    email: string;
    phone: string | null;
  };
}
