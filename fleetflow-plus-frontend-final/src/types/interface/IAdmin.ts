import type { IFleetOrder } from "./IFleetOrder";
import type { IPaymentAttempt } from "./IPaymentAttempt";
export interface IAdminUser {
  id: string;
  accountReference?: string;
  name: string;
  email?: string;
  phone?: string | null;
  role: string;
  staffStatus: string;
  isEmailVerified: boolean;
  createdAt?: string;
  dob?: string | null;
  bio?: string;
  profileImage?: string;
}
export interface IAdminFinance {
  count?: number;
  gross?: number;
  delivery?: number;
  fuel?: number;
  platform?: number;
  gst?: number;
  refunds?: number;
  wallet?: number;
  earnings?: number;
}
export interface IAdminTip {
  count?: number;
  amount?: number;
}
export interface IAdminStatus {
  _id: string;
  count: number;
}
export interface IAdminDay extends IAdminFinance {
  _id: string;
}
export interface IAdminOrder {
  _id: string;
  number: string;
  status: string;
  paymentStatus: string;
  createdAt: string;
  price: { total: number; delivery: number };
  dispatcher?: string;
  driver?: string;
  customer: string;
  refund?: { amount: number };
  operations?: {
    driverName?: string;
    vehicleSnapshot?: { registration: string };
    driverEarning?: number;
  };
}
export interface IAdminOverview {
  accounts: { _id: { role: string; status: string }; count: number }[];
  statuses: IAdminStatus[];
  finance: IAdminFinance;
  tips: IAdminTip;
  vehicles: { total?: number; busy?: number; fuel?: number; capacity?: number };
  daily: IAdminDay[];
  hourly: { _id: string; count: number; errors?: number }[];
  recent: IAdminOrder[];
  dispatchers: IAdminUser[];
  at: string;
}
export interface IAdminPage<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}
export interface IAdminQuery {
  page?: number;
  limit?: number;
  role?: string;
  search?: string;
  status?: string;
  outcome?: string;
  from?: string;
  to?: string;
}
export interface IAdminExportQuery extends IAdminQuery {
  format: "xlsx" | "csv";
}
export interface IAdminDetail {
  user: IAdminUser;
  finance: IAdminFinance;
  orders: IAdminOrder[];
  total: number;
  page: number;
  limit: number;
  vehicles: {
    _id: string;
    registration: string;
    name: string;
    fuelLitres: number;
    tankLitres: number;
    activeOrder?: string;
  }[];
  tips: IAdminTip;
  statuses: IAdminStatus[];
  daily: IAdminDay[];
  wallet?: {
    balance: number;
    usedCredit: number;
    expiredCredit: number;
    refundedCredit: number;
    nextExpiry?: string | null;
  };
}
export interface IAuditEvent {
  _id: string;
  at: string;
  actorId?: string;
  actorName?: string;
  actorRole: string;
  action: string;
  method: string;
  target?: string;
  scope?: string;
  status: number;
  outcome: string;
  details?: Record<string, unknown>;
  description?: string;
  detailsText?: string;
  activity?: string;
  targetText?: string;
  scopeText?: string;
  actorDisplay?: string;
  actorReference?: string;
  roleText?: string;
  outcomeText?: string;
  durationMs: number;
}
export interface IAdminChange {
  user: IAdminUser;
  before: string;
  after: string;
}

export interface IAdminOrderDetail extends IFleetOrder {
  attempts: IPaymentAttempt[];
  dispatcher?: string;
  dispatcherName?: string | null;
  customer: string;
  driver?: string;
  vehicle?: string;
  gatewayOrderId?: string;
  paidPaymentId?: string;
}
