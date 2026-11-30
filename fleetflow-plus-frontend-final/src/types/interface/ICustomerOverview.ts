import type { IWalletBalance } from "./IWalletBalance";
import type { IWalletEntry } from "./IWalletEntry";
import type { ITipRecord } from "./ITipRecord";
import type { IOrder } from "./IOrder";
import type { IExpenseSeries } from "./IExpenseSeries";
export interface ICustomerOverview {
  wallet?: IWalletBalance & {entries:IWalletEntry[]};
  tipsGiven?:number;
  tipCount?:number;
  recentTips?:ITipRecord[];
  refunds?:number;
  summary: {
    totalOrders: number;
    paid: number;
    awaiting: number;
    expenses: number;
  };
  expenses?: IExpenseSeries; // Optional for compatibility with the previous backend release.
  monthly: {
    _id: string;
    total: number;
  }[];
  recent: Pick<
    IOrder,
    "number" | "createdAt" | "paymentStatus" | "status" | "price" | "deliveryTiming"
  >[];
}
