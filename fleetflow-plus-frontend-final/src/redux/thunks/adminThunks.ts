import { createAsyncThunk } from "@reduxjs/toolkit";
import { adminApi } from "../../services/api/adminApi";
import { apiError } from "../../services/helper/errors";
import { checkedRequest } from "./requestGuard";
import type { IApiError } from "../../types/interface/IApiError";
import type { IResourceRequest } from "../../types/interface/IResourceRequest";
import type { IAdminQuery, IAdminExportQuery } from "../../types/interface/IAdmin";
export const fetchAdminDispatchers = createAsyncThunk<
  Awaited<ReturnType<typeof adminApi.dispatchers>>,
  IResourceRequest<void>,
  { rejectValue: IApiError }
>(
  "admin/fetchAdminDispatchers",
  async (_, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => adminApi.dispatchers(signal),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);
export const fetchAdminOverview = createAsyncThunk<
  Awaited<ReturnType<typeof adminApi.overview>>,
  IResourceRequest<void>,
  { rejectValue: IApiError }
>(
  "admin/fetchAdminOverview",
  async (_, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => adminApi.overview(signal),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);
export const fetchAdminUsers = createAsyncThunk<
  Awaited<ReturnType<typeof adminApi.users>>,
  IResourceRequest<IAdminQuery>,
  { rejectValue: IApiError }
>(
  "admin/fetchAdminUsers",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => adminApi.users(arg.params, signal),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);
export const fetchAdminUserDetail = createAsyncThunk<
  Awaited<ReturnType<typeof adminApi.detail>>,
  IResourceRequest<{ id: string; query: IAdminQuery }>,
  { rejectValue: IApiError }
>(
  "admin/fetchAdminUserDetail",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => adminApi.detail(arg.params.id, arg.params.query, signal),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);
export const fetchAdminLogs = createAsyncThunk<
  Awaited<ReturnType<typeof adminApi.logs>>,
  IResourceRequest<IAdminQuery>,
  { rejectValue: IApiError }
>(
  "admin/fetchAdminLogs",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => adminApi.logs(arg.params, signal),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);
export const changeStaffStatus = createAsyncThunk<
  Awaited<ReturnType<typeof adminApi.status>>,
  { id: string; status: "active" | "inactive" },
  { rejectValue: IApiError }
>(
  "admin/changeStaffStatus",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => adminApi.status(arg.id, arg.status),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);
export const deleteAdminAccount = createAsyncThunk<
  Awaited<ReturnType<typeof adminApi.remove>>,
  string,
  { rejectValue: IApiError }
>(
  "admin/deleteAdminAccount",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(() => adminApi.remove(arg), getState, signal);
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);
export const exportAdminLogs = createAsyncThunk<
  string,
  IAdminExportQuery,
  { rejectValue: IApiError }
>(
  "admin/exportAdminLogs",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      const blob = await checkedRequest(
        () => adminApi.exportLogs(arg, signal),
        getState,
        signal,
      );
      return URL.createObjectURL(blob);
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);
export const fetchAdminOrders = createAsyncThunk<
  Awaited<ReturnType<typeof adminApi.orders>>,
  IResourceRequest<IAdminQuery>,
  { rejectValue: IApiError }
>(
  "admin/fetchAdminOrders",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => adminApi.orders(arg.params, signal),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);
export const fetchAdminOrderDetail = createAsyncThunk<
  Awaited<ReturnType<typeof adminApi.orderDetail>>,
  IResourceRequest<string>,
  { rejectValue: IApiError }
>(
  "admin/fetchAdminOrderDetail",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => adminApi.orderDetail(arg.params, signal),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);
export const transferAdminVehicle = createAsyncThunk<
  Awaited<ReturnType<typeof adminApi.transfer>>,
  { id: string; ownerId: string },
  { rejectValue: IApiError }
>(
  "admin/transferAdminVehicle",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => adminApi.transfer(arg.id, arg.ownerId),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);
export const verifyAdminReceipt = createAsyncThunk<
  Awaited<ReturnType<typeof adminApi.verifyReceipt>>,
  { orderId: string; paymentId: string; code: string },
  { rejectValue: IApiError }
>(
  "admin/verifyAdminReceipt",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => adminApi.verifyReceipt(arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);
export const fetchAdminReceiptUrl = createAsyncThunk<
  string,
  { id: string; paymentId: string },
  { rejectValue: IApiError }
>(
  "admin/fetchReceiptUrl",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      const blob = await checkedRequest(
        () => adminApi.receipt(arg.id, arg.paymentId),
        getState,
        signal,
      );
      return URL.createObjectURL(blob);
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);
