import { createSlice } from "@reduxjs/toolkit";
import { loadDriverTips } from "../thunks/driverTipThunks";
import { sessionCleared } from "./authSlice";
import type { IDriverTipPage } from "../../types/interface/IDriverTipPage";
const initialState: {
  owner: string | null;
  data: IDriverTipPage | null;
  requestId: string | null;
  status: "idle" | "loading" | "ready" | "error";
  error: string;
} = { owner: null, data: null, requestId: null, status: "idle", error: "" };
const slice = createSlice({
  name: "driverTips",
  initialState,
  reducers: { resetDriverTips: () => initialState },
  extraReducers: (b) => {
    b.addCase(sessionCleared, () => initialState);
    b.addCase(loadDriverTips.pending, (s, a) => {
      if (s.owner !== a.meta.arg.userId || s.data?.page !== a.meta.arg.page)
        s.data = null;
      s.owner = a.meta.arg.userId;
      s.requestId = a.meta.requestId;
      s.status = "loading";
      s.error = "";
    });
    b.addCase(loadDriverTips.fulfilled, (s, a) => {
      if (s.requestId !== a.meta.requestId || s.owner !== a.meta.arg.userId)
        return;
      s.data = a.payload;
      s.status = "ready";
      s.requestId = null;
    });
    b.addCase(loadDriverTips.rejected, (s, a) => {
      if (s.requestId !== a.meta.requestId) return;
      s.requestId = null;
      s.status = a.meta.aborted ? "idle" : "error";
      s.error = a.meta.aborted
        ? ""
        : a.payload?.message || a.error.message || "Could not load tips.";
    });
  },
});
export const { resetDriverTips } = slice.actions;
export default slice.reducer;
