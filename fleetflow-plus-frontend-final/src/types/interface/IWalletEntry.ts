import type { IOrder } from "./IOrder";
export interface IWalletEntry {
  id: string;
  number: string;
  used: number;
  createdAt: string;
  refund?: IOrder["refund"];
}
