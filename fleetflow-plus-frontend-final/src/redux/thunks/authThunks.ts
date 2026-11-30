import { createAsyncThunk } from "@reduxjs/toolkit";
import { apiError } from "../../services/helper/errors";
import type { IApiError } from "../../types/interface/IApiError";
import { checkedRequest } from "./requestGuard";
import { authApi } from "../../services/api/authApi";
import {
  restoreSession,
  invalidateSessionRequests,
} from "../../services/api/axiosInstance";

export const registerUser = createAsyncThunk<
  Awaited<ReturnType<typeof authApi.register>>,
  Parameters<typeof authApi.register>[0],
  { rejectValue: IApiError }
>("auth/registerUser", async (arg, { signal, getState, rejectWithValue }) => {
  try {
    return await checkedRequest(
      () => authApi.register(arg),
      getState,
      signal,
      false,
    );
  } catch (error) {
    return rejectWithValue(apiError(error));
  }
});

export const loginUser = createAsyncThunk<
  Awaited<ReturnType<typeof authApi.login>>,
  Parameters<typeof authApi.login>[0],
  { rejectValue: IApiError }
>("auth/loginUser", async (arg, { signal, getState, rejectWithValue }) => {
  try {
    const result = await checkedRequest(
      () => authApi.login(arg),
      getState,
      signal,
      false,
    );
    invalidateSessionRequests();
    return result;
  } catch (error) {
    return rejectWithValue(apiError(error));
  }
});

export const verifyEmail = createAsyncThunk<
  Awaited<ReturnType<typeof authApi.verify>>,
  Parameters<typeof authApi.verify>[0],
  { rejectValue: IApiError }
>("auth/verifyEmail", async (arg, { signal, getState, rejectWithValue }) => {
  try {
    return await checkedRequest(
      () => authApi.verify(arg),
      getState,
      signal,
      false,
    );
  } catch (error) {
    return rejectWithValue(apiError(error));
  }
});

export const resendVerificationOtp = createAsyncThunk<
  Awaited<ReturnType<typeof authApi.resend>>,
  string,
  { rejectValue: IApiError }
>(
  "auth/resendVerificationOtp",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => authApi.resend(arg),
        getState,
        signal,
        false,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const requestPasswordReset = createAsyncThunk<
  Awaited<ReturnType<typeof authApi.forgot>>,
  string,
  { rejectValue: IApiError }
>(
  "auth/requestPasswordReset",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => authApi.forgot(arg),
        getState,
        signal,
        false,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const resetPassword = createAsyncThunk<
  Awaited<ReturnType<typeof authApi.reset>>,
  Parameters<typeof authApi.reset>[0],
  { rejectValue: IApiError }
>("auth/resetPassword", async (arg, { signal, getState, rejectWithValue }) => {
  try {
    const result = await checkedRequest(
      () => authApi.reset(arg),
      getState,
      signal,
      false,
    );
    invalidateSessionRequests();
    return result;
  } catch (error) {
    return rejectWithValue(apiError(error));
  }
});

export const logoutUser = createAsyncThunk<
  Awaited<ReturnType<typeof authApi.logout>>,
  void,
  { rejectValue: IApiError }
>("auth/logoutUser", async (_, { signal, getState, rejectWithValue }) => {
  try {
    const result = await checkedRequest(
      () => authApi.logout(),
      getState,
      signal,
      false,
    );
    invalidateSessionRequests();
    return result;
  } catch (error) {
    return rejectWithValue(apiError(error));
  }
});

export const fetchCurrentUser = createAsyncThunk<
  Awaited<ReturnType<typeof authApi.me>>,
  void,
  { rejectValue: IApiError }
>("auth/fetchCurrentUser", async (_, { signal, getState, rejectWithValue }) => {
  try {
    return await checkedRequest(() => authApi.me(), getState, signal, false);
  } catch (error) {
    return rejectWithValue(apiError(error));
  }
});

export const bootstrapSession = createAsyncThunk(
  "auth/bootstrap",
  async (_, { rejectWithValue }) => {
    try {
      return await restoreSession();
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);
