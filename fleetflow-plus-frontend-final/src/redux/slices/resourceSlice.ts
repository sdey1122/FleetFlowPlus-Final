import {
  fetchAdminDispatchers,
  fetchAdminOverview,
  fetchAdminUsers,
  fetchAdminUserDetail,
  fetchAdminLogs,
  fetchAdminOrders,
  fetchAdminOrderDetail,
} from "../thunks/adminThunks";
import {
  createSlice,
  isPending,
  isFulfilled,
  isRejected,
  type PayloadAction,
} from "@reduxjs/toolkit";
import {
  fetchWallet,
  fetchCustomerOverview,
  fetchShipmentOrders,
  fetchShipmentOrder,
} from "../thunks/shipmentThunks";
import {
  fetchFleetOverview,
  fetchFleetAnalytics,
  fetchDispatchCandidates,
  fetchFleetOrder,
} from "../thunks/fleetThunks";
import { sessionCleared } from "./authSlice";
import type { IApiError } from "../../types/interface/IApiError";

const reads = [
  fetchAdminDispatchers,
  fetchAdminOverview,
  fetchAdminUsers,
  fetchAdminUserDetail,
  fetchAdminLogs,
  fetchAdminOrders,
  fetchAdminOrderDetail,
  fetchWallet,
  fetchCustomerOverview,
  fetchShipmentOrders,
  fetchShipmentOrder,
  fetchFleetOverview,
  fetchFleetAnalytics,
  fetchDispatchCandidates,
  fetchFleetOrder,
] as const;
interface ResourceEntry {
  data?: unknown;
  requestId?: string;
  loading: boolean;
  error?: IApiError;
}
const initialState: { entries: Record<string, ResourceEntry> } = {
  entries: {},
};
const slice = createSlice({
  name: "resources",
  initialState,
  reducers: {
    removeResource: (state, action: PayloadAction<string>) => {
      delete state.entries[action.payload];
    },
    resetResources: () => initialState,
  },
  extraReducers: (builder) => {
    builder.addCase(sessionCleared, () => initialState);
    builder.addMatcher(isPending(...reads), (state, action) => {
      const key = action.meta.arg.key;
      state.entries[key] = {
        data: state.entries[key]?.data,
        requestId: action.meta.requestId,
        loading: true,
      };
    });
    builder.addMatcher(isFulfilled(...reads), (state, action) => {
      const entry = state.entries[action.meta.arg.key];
      if (entry?.requestId !== action.meta.requestId) return;
      entry.data = action.payload;
      entry.loading = false;
      delete entry.requestId;
      delete entry.error;
    });
    builder.addMatcher(isRejected(...reads), (state, action) => {
      const entry = state.entries[action.meta.arg.key];
      if (entry?.requestId !== action.meta.requestId) return;
      entry.loading = false;
      delete entry.requestId;
      if (!action.meta.aborted)
        entry.error = action.payload ?? {
          message: action.error.message || "Request failed",
        };
    });
  },
});
export const { removeResource, resetResources } = slice.actions;
export default slice.reducer;
