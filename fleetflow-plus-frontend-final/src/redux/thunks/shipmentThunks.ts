import { createAsyncThunk } from "@reduxjs/toolkit";
import { apiError } from "../../services/helper/errors";
import type { IApiError } from "../../types/interface/IApiError";
import { checkedRequest } from "./requestGuard";
import { shipmentApi } from "../../services/api/shipmentApi";
import type { IResourceRequest } from "../../types/interface/IResourceRequest";
import type { ExpenseGrouping } from "../../types/type/ExpenseGrouping";

export const updateCustomerProfile = createAsyncThunk<
  Awaited<ReturnType<typeof shipmentApi.updateProfile>>,
  Parameters<typeof shipmentApi.updateProfile>[0],
  { rejectValue: IApiError }
>(
  "shipments/updateCustomerProfile",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => shipmentApi.updateProfile(arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const createShipmentQuote = createAsyncThunk<
  Awaited<ReturnType<typeof shipmentApi.quote>>,
  Parameters<typeof shipmentApi.quote>[0],
  { rejectValue: IApiError }
>(
  "shipments/createShipmentQuote",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => shipmentApi.quote(arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const createShipmentCheckout = createAsyncThunk<
  Awaited<ReturnType<typeof shipmentApi.checkout>>,
  Parameters<typeof shipmentApi.checkout>,
  { rejectValue: IApiError }
>(
  "shipments/createShipmentCheckout",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => shipmentApi.checkout(...arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const retryShipmentPayment = createAsyncThunk<
  Awaited<ReturnType<typeof shipmentApi.retry>>,
  string,
  { rejectValue: IApiError }
>(
  "shipments/retryShipmentPayment",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => shipmentApi.retry(arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const verifyShipmentPayment = createAsyncThunk<
  Awaited<ReturnType<typeof shipmentApi.verify>>,
  Parameters<typeof shipmentApi.verify>,
  { rejectValue: IApiError }
>(
  "shipments/verifyShipmentPayment",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => shipmentApi.verify(...arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const syncShipmentPayment = createAsyncThunk<
  Awaited<ReturnType<typeof shipmentApi.sync>>,
  string,
  { rejectValue: IApiError }
>(
  "shipments/syncShipmentPayment",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => shipmentApi.sync(arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const fetchWallet = createAsyncThunk<
  Awaited<ReturnType<typeof shipmentApi.wallet>>,
  IResourceRequest<void>,
  { rejectValue: IApiError }
>(
  "shipments/fetchWallet",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => shipmentApi.wallet(signal),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const fetchCustomerOverview = createAsyncThunk<
  Awaited<ReturnType<typeof shipmentApi.overview>>,
  IResourceRequest<{
    months: number;
    year?: number;
    grouping: ExpenseGrouping;
  }>,
  { rejectValue: IApiError }
>(
  "shipments/fetchCustomerOverview",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () =>
          shipmentApi.overview(
            signal,
            arg.params.months,
            arg.params.year,
            arg.params.grouping,
          ),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const fetchShipmentOrders = createAsyncThunk<
  Awaited<ReturnType<typeof shipmentApi.orders>>,
  IResourceRequest<{
    page: number;
    limit: number;
    search: string;
    payment: string;
    sort?: string;
    direction?: string;
  }>,
  { rejectValue: IApiError }
>(
  "shipments/fetchShipmentOrders",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () =>
          shipmentApi.orders(
            arg.params.page,
            arg.params.limit,
            arg.params.search,
            arg.params.payment,
            signal,
            arg.params.sort,
            arg.params.direction,
          ),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const fetchShipmentOrder = createAsyncThunk<
  Awaited<ReturnType<typeof shipmentApi.order>>,
  IResourceRequest<string>,
  { rejectValue: IApiError }
>(
  "shipments/fetchShipmentOrder",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => shipmentApi.order(arg.params, signal),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

// Keep the binary PDF out of Redux actions/state. The caller owns the URL lifetime.
export const fetchReceiptUrl = createAsyncThunk<
  string,
  { id: string; paymentId: string },
  { rejectValue: IApiError }
>(
  "shipments/fetchReceiptUrl",
  async ({ id, paymentId }, { signal, getState, rejectWithValue }) => {
    try {
      const blob = await checkedRequest(
        () => shipmentApi.receipt(id, paymentId),
        getState,
        signal,
      );
      return URL.createObjectURL(blob);
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);
