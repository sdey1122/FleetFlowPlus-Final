import { createSlice } from "@reduxjs/toolkit";
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../thunks/notificationThunks";
import { sessionCleared } from "./authSlice";
import type { INotificationList } from "../../types/interface/INotificationList";
import type { IApiError } from "../../types/interface/IApiError";
interface NotificationState {
  owner: string | null;
  data: INotificationList | null;
  requestId: string | null;
  loading: boolean;
  error: IApiError | null;
  markingAll: string | null;
  markingOne: string | null;
}
const initialState: NotificationState = {
  owner: null,
  data: null,
  requestId: null,
  loading: false,
  error: null,
  markingAll: null,
  markingOne: null,
};
const slice = createSlice({
  name: "notifications",
  initialState,
  reducers: { resetNotifications: () => initialState },
  extraReducers: (builder) => {
    builder.addCase(sessionCleared, () => initialState);
    builder.addCase(fetchNotifications.pending, (state, action) => {
      if (state.owner !== action.meta.arg) {
        Object.assign(state, initialState);
        state.owner = action.meta.arg;
      }
      state.requestId = action.meta.requestId;
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchNotifications.fulfilled, (state, action) => {
      if (
        state.owner !== action.meta.arg ||
        state.requestId !== action.meta.requestId
      )
        return;
      state.data = action.payload;
      state.loading = false;
      state.requestId = null;
    });
    builder.addCase(fetchNotifications.rejected, (state, action) => {
      if (
        state.owner !== action.meta.arg ||
        state.requestId !== action.meta.requestId
      )
        return;
      state.loading = false;
      state.requestId = null;
      if (!action.meta.aborted)
        state.error = action.payload ?? {
          message: action.error.message || "Could not load notifications.",
        };
    });
    builder.addCase(markAllNotificationsRead.pending, (state, action) => {
      if (state.owner === action.meta.arg)
        state.markingAll = action.meta.requestId;
    });
    builder.addCase(markNotificationRead.pending, (state, action) => {
      if (state.owner === action.meta.arg.userId)
        state.markingOne = action.meta.requestId;
    });
    builder.addMatcher(markAllNotificationsRead.settled, (state, action) => {
      if (state.markingAll === action.meta.requestId) state.markingAll = null;
    });
    builder.addMatcher(markNotificationRead.settled, (state, action) => {
      if (state.markingOne === action.meta.requestId) state.markingOne = null;
    });
  },
});
export const { resetNotifications } = slice.actions;
export default slice.reducer;
