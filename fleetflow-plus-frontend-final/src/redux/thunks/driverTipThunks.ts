import { createAsyncThunk } from "@reduxjs/toolkit";
import { fleetApi } from "../../services/api/fleetApi";
import { apiError } from "../../services/helper/errors";
import type { IApiError } from "../../types/interface/IApiError";
import type { IAuthState } from "../../types/interface/IAuthState";
import { checkedRequest } from "./requestGuard";
import type { IDriverTipPage } from "../../types/interface/IDriverTipPage";
export const loadDriverTips = createAsyncThunk<
  IDriverTipPage,
  { userId: string; page: number; limit: number },
  { rejectValue: IApiError }
>(
  "driverTips/load",
  async ({ userId, page, limit }, { signal, getState, rejectWithValue }) => {
    const current = () => (getState() as { auth: IAuthState }).auth.user;
    if (current()?.id !== userId || current()?.role !== "driver")
      return rejectWithValue({
        code: "ACCOUNT_CHANGED",
        message: "Driver session changed.",
      });
    try {
      const data = await checkedRequest(
        () => fleetApi.tipHistory(page, limit, signal),
        getState,
        signal,
      );
      if (current()?.id !== userId)
        return rejectWithValue({
          code: "ACCOUNT_CHANGED",
          message: "Driver session changed.",
        });
      return data;
    } catch (e) {
      return rejectWithValue(apiError(e));
    }
  },
);
