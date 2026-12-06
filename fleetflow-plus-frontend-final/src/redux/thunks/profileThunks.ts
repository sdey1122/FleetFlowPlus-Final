import { createAsyncThunk } from "@reduxjs/toolkit";
import { profileApi } from "../../services/api/profileApi";
import { apiError } from "../../services/helper/errors";
import type { IApiError } from "../../types/interface/IApiError";
import type { IUser } from "../../types/interface/IUser";
import type { IProfileUpdate } from "../../types/interface/IProfileUpdate";
import type {
  IEmailChangeRequest,
  IEmailChangeVerify,
} from "../../types/interface/IEmailChangeRequest";
import { checkedRequest } from "./requestGuard";
export const updateAccountProfile = createAsyncThunk<
  IUser,
  IProfileUpdate,
  { rejectValue: IApiError }
>(
  "auth/updateAccountProfile",
  async (arg, { getState, signal, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => profileApi.update(arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);
export const requestAccountEmailChange = createAsyncThunk<
  { expiresIn: number },
  IEmailChangeRequest,
  { rejectValue: IApiError }
>(
  "auth/requestAccountEmailChange",
  async (arg, { getState, signal, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => profileApi.requestEmail(arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);
export const verifyAccountEmailChange = createAsyncThunk<
  IUser,
  IEmailChangeVerify,
  { rejectValue: IApiError }
>(
  "auth/verifyAccountEmailChange",
  async (arg, { getState, signal, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => profileApi.verifyEmail(arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);
