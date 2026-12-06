import { createAsyncThunk } from "@reduxjs/toolkit";
import { apiError } from "../../services/helper/errors";
import type { IApiError } from "../../types/interface/IApiError";
import { checkedRequest } from "./requestGuard";
import { searchPlace, routeBetween } from "../../services/api/journeyApi";
import { http } from "../../services/api/axiosInstance";
import type { IPlace } from "../../types/interface/IPlace";
import type { IRoute } from "../../types/interface/IRoute";

export const searchLocations = createAsyncThunk<
  IPlace[],
  { query: string; autocomplete: boolean },
  { rejectValue: IApiError }
>(
  "journey/searchLocations",
  async ({ query, autocomplete }, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => searchPlace(query, signal, autocomplete),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);
export const calculateRoute = createAsyncThunk<
  IRoute,
  { pickup: IPlace; destination: IPlace },
  { rejectValue: IApiError }
>(
  "journey/calculateRoute",
  async ({ pickup, destination }, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => routeBetween(pickup, destination, signal),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);
export const sendContactMessage = createAsyncThunk<
  void,
  Record<string, string>,
  { rejectValue: IApiError }
>(
  "journey/sendContactMessage",
  async (body, { signal, getState, rejectWithValue }) => {
    try {
      await checkedRequest(
        async () => {
          await http.post("contact", body);
        },
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);
