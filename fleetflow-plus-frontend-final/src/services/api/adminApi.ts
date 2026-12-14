import axios from "axios";
import { http } from "./axiosInstance";
import type { IApiResponse } from "../../types/interface/IApiResponse";
import type {
  IAdminOverview,
  IAdminPage,
  IAdminUser,
  IAdminQuery,
  IAdminExportQuery,
  IAdminDetail,
  IAuditEvent,
  IAdminChange,
  IAdminOrder,
  IAdminOrderDetail,
} from "../../types/interface/IAdmin";
const get = async <T>(url: string, params: object = {}, signal?: AbortSignal) =>
  (await http.get<IApiResponse<T>>(url, { params, signal })).data.data;
export const adminApi = {
  orders: (q: IAdminQuery, signal?: AbortSignal) =>
    get<IAdminPage<IAdminOrder>>("admin-api/orders", q, signal),
  orderDetail: (id: string, signal?: AbortSignal) =>
    get<IAdminOrderDetail>(`admin-api/orders/${id}`, {}, signal),
  transfer: async (id: string, ownerId: string) =>
    (
      await http.patch<
        IApiResponse<{
          id: string;
          oldOwner: string;
          newOwner: string;
          registration: string;
        }>
      >(`admin-api/vehicles/${id}/owner`, { ownerId })
    ).data.data,
  verifyReceipt: async (body: {
    orderId: string;
    paymentId: string;
    code: string;
  }) =>
    (
      await http.post<IApiResponse<{ valid: boolean }>>(
        "admin-api/receipts/verify",
        body,
      )
    ).data.data,
  receipt: async (id: string, paymentId: string) =>
    (
      await http.get<Blob>(`admin-api/orders/${id}/receipts/${paymentId}`, {
        responseType: "blob",
      })
    ).data,
  dispatchers: (signal?: AbortSignal) =>
    get<IAdminUser[]>("admin-api/dispatchers", {}, signal),
  overview: (signal?: AbortSignal) =>
    get<IAdminOverview>("admin-api/overview", {}, signal),
  users: (q: IAdminQuery, signal?: AbortSignal) =>
    get<IAdminPage<IAdminUser>>("admin-api/users", q, signal),
  detail: (id: string, q: IAdminQuery, signal?: AbortSignal) =>
    get<IAdminDetail>(`admin-api/users/${id}`, q, signal),
  logs: (q: IAdminQuery, signal?: AbortSignal) =>
    get<IAdminPage<IAuditEvent>>("admin-api/logs", q, signal),
  status: async (id: string, status: "active" | "inactive") =>
    (
      await http.patch<IApiResponse<IAdminChange>>(
        `admin-api/users/${id}/status`,
        { status },
      )
    ).data.data,
  remove: async (id: string) =>
    (await http.delete<IApiResponse<IAdminChange>>(`admin-api/users/${id}`))
      .data.data,
  exportLogs: async (q: IAdminExportQuery, signal?: AbortSignal) => {
    try {
      const { data } = await http.get<Blob>("admin-api/logs/export", {
        params: q,
        signal,
        responseType: "blob",
      });
      return data;
    } catch (error) {
      // Binary downloads also receive JSON error bodies as Blobs.
      if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
        const body = await error.response.data.text();
        let parsed: { code?: string; message?: string } | undefined;
        try { parsed = JSON.parse(body); } catch { /* Non-JSON transport error */ }
        if (typeof parsed?.message === "string") throw parsed;
      }
      throw error;
    }
  },
};
