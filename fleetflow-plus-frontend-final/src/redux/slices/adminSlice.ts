import {
  createSlice,
  isPending,
  isFulfilled,
  isRejected,
} from "@reduxjs/toolkit";
import {
  changeStaffStatus,
  deleteAdminAccount,
  exportAdminLogs,
  transferAdminVehicle,
  verifyAdminReceipt,
  fetchAdminReceiptUrl,
} from "../thunks/adminThunks";
import { sessionCleared } from "./authSlice";
const initialState: { pending: Record<string, string>; error?: string } = {
  pending: {},
};
const actions = [
  changeStaffStatus,
  deleteAdminAccount,
  exportAdminLogs,
  transferAdminVehicle,
  verifyAdminReceipt,
  fetchAdminReceiptUrl,
] as const;
const slice = createSlice({
  name: "admin",
  initialState,
  reducers: { resetAdmin: () => initialState },
  extraReducers: (b) => {
    b.addCase(sessionCleared, () => initialState);
    b.addMatcher(isPending(...actions), (s, a) => {
      s.pending[a.meta.requestId] = a.type;
      delete s.error;
    });
    b.addMatcher(isFulfilled(...actions), (s, a) => {
      delete s.pending[a.meta.requestId];
    });
    b.addMatcher(isRejected(...actions), (s, a) => {
      if (!s.pending[a.meta.requestId]) return;
      delete s.pending[a.meta.requestId];
      if (!a.meta.aborted) s.error = a.payload?.message || a.error.message;
    });
  },
});
export const { resetAdmin } = slice.actions;
export default slice.reducer;
