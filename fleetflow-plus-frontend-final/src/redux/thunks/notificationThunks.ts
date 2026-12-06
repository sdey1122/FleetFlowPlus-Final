import { createAsyncThunk } from "@reduxjs/toolkit";
import {
  notificationRequests,
  notificationFailure,
} from "../../services/api/notificationApi";
import { accountId, checkedRequest } from "./requestGuard";
import type { IApiError } from "../../types/interface/IApiError";
import type { INotificationList } from "../../types/interface/INotificationList";
import type { IReadNotification } from "../../types/interface/IReadNotification";
const changed: IApiError = {
  message: "Account changed. Please try again.",
  code: "ACCOUNT_CHANGED",
};

export const fetchNotifications = createAsyncThunk<
  INotificationList,
  string,
  { rejectValue: IApiError }
>(
  "notifications/fetch",
  async (userId, { getState, signal, rejectWithValue }) => {
    if (accountId(getState()) !== userId) return rejectWithValue(changed);
    try {
      return await checkedRequest(
        () => notificationRequests.list(signal),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(notificationFailure(error));
    }
  },
);
export const markAllNotificationsRead = createAsyncThunk<
  null,
  string,
  { rejectValue: IApiError }
>(
  "notifications/markAllRead",
  async (userId, { getState, signal, rejectWithValue }) => {
    if (accountId(getState()) !== userId) return rejectWithValue(changed);
    try {
      await checkedRequest(
        () => notificationRequests.readAll(signal),
        getState,
        signal,
      );
      return null;
    } catch (error) {
      return rejectWithValue(notificationFailure(error));
    }
  },
);
export const markNotificationRead = createAsyncThunk<
  null,
  IReadNotification,
  { rejectValue: IApiError }
>(
  "notifications/markOneRead",
  async ({ userId, id }, { getState, signal, rejectWithValue }) => {
    if (accountId(getState()) !== userId) return rejectWithValue(changed);
    try {
      await checkedRequest(
        () => notificationRequests.readOne(id, signal),
        getState,
        signal,
      );
      return null;
    } catch (error) {
      return rejectWithValue(notificationFailure(error));
    }
  },
);
