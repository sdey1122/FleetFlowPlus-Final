import { createAsyncThunk } from "@reduxjs/toolkit";
import { apiError } from "../../services/helper/errors";
import type { IApiError } from "../../types/interface/IApiError";
import { checkedRequest } from "./requestGuard";
import { fleetApi } from "../../services/api/fleetApi";
import type { IResourceRequest } from "../../types/interface/IResourceRequest";

export const reportDeliveryFailure = createAsyncThunk<
  Awaited<ReturnType<typeof fleetApi.reportFailure>>,
  Parameters<typeof fleetApi.reportFailure>,
  { rejectValue: IApiError }
>(
  "fleet/reportDeliveryFailure",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => fleetApi.reportFailure(...arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const confirmDeliveryFailure = createAsyncThunk<
  Awaited<ReturnType<typeof fleetApi.failDelivery>>,
  Parameters<typeof fleetApi.failDelivery>,
  { rejectValue: IApiError }
>(
  "fleet/confirmDeliveryFailure",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => fleetApi.failDelivery(...arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const registerVehicle = createAsyncThunk<
  Awaited<ReturnType<typeof fleetApi.createVehicle>>,
  Parameters<typeof fleetApi.createVehicle>[0],
  { rejectValue: IApiError }
>(
  "fleet/registerVehicle",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => fleetApi.createVehicle(arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const updateVehicleFuel = createAsyncThunk<
  Awaited<ReturnType<typeof fleetApi.fuel>>,
  Parameters<typeof fleetApi.fuel>,
  { rejectValue: IApiError }
>(
  "fleet/updateVehicleFuel",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => fleetApi.fuel(...arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const inspectParcel = createAsyncThunk<
  Awaited<ReturnType<typeof fleetApi.inspect>>,
  Parameters<typeof fleetApi.inspect>,
  { rejectValue: IApiError }
>("fleet/inspectParcel", async (arg, { signal, getState, rejectWithValue }) => {
  try {
    return await checkedRequest(
      () => fleetApi.inspect(...arg),
      getState,
      signal,
    );
  } catch (error) {
    return rejectWithValue(apiError(error));
  }
});

export const calculateFuelPlan = createAsyncThunk<
  Awaited<ReturnType<typeof fleetApi.plan>>,
  Parameters<typeof fleetApi.plan>,
  { rejectValue: IApiError }
>(
  "fleet/calculateFuelPlan",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => fleetApi.plan(...arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const releaseShipment = createAsyncThunk<
  Awaited<ReturnType<typeof fleetApi.release>>,
  string,
  { rejectValue: IApiError }
>(
  "fleet/releaseShipment",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => fleetApi.release(arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const repositionVehicle = createAsyncThunk<
  Awaited<ReturnType<typeof fleetApi.reposition>>,
  Parameters<typeof fleetApi.reposition>,
  { rejectValue: IApiError }
>(
  "fleet/repositionVehicle",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => fleetApi.reposition(...arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const assignVehicle = createAsyncThunk<
  Awaited<ReturnType<typeof fleetApi.assign>>,
  Parameters<typeof fleetApi.assign>,
  { rejectValue: IApiError }
>("fleet/assignVehicle", async (arg, { signal, getState, rejectWithValue }) => {
  try {
    return await checkedRequest(
      () => fleetApi.assign(...arg),
      getState,
      signal,
    );
  } catch (error) {
    return rejectWithValue(apiError(error));
  }
});

export const reportManualTripLocation = createAsyncThunk<
  Awaited<ReturnType<typeof fleetApi.tripLocation>>,
  Parameters<typeof fleetApi.tripLocation>[0],
  { rejectValue: IApiError }
>(
  "fleet/reportManualTripLocation",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => fleetApi.tripLocation(arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const setDriverAvailabilityLocation = createAsyncThunk<
  Awaited<ReturnType<typeof fleetApi.manualLocation>>,
  Parameters<typeof fleetApi.manualLocation>[0],
  { rejectValue: IApiError }
>(
  "fleet/setDriverAvailabilityLocation",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => fleetApi.manualLocation(arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const updateDriverGps = createAsyncThunk<
  Awaited<ReturnType<typeof fleetApi.location>>,
  Parameters<typeof fleetApi.location>,
  { rejectValue: IApiError }
>(
  "fleet/updateDriverGps",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => fleetApi.location(...arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const updateShipmentProgress = createAsyncThunk<
  Awaited<ReturnType<typeof fleetApi.progress>>,
  Parameters<typeof fleetApi.progress>,
  { rejectValue: IApiError }
>(
  "fleet/updateShipmentProgress",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => fleetApi.progress(...arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const acknowledgeDelivery = createAsyncThunk<
  Awaited<ReturnType<typeof fleetApi.acknowledge>>,
  string,
  { rejectValue: IApiError }
>(
  "fleet/acknowledgeDelivery",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => fleetApi.acknowledge(arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const approveDelivery = createAsyncThunk<
  Awaited<ReturnType<typeof fleetApi.finalize>>,
  Parameters<typeof fleetApi.finalize>,
  { rejectValue: IApiError }
>(
  "fleet/approveDelivery",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => fleetApi.finalize(...arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const fetchInspectionImage = createAsyncThunk<
  Awaited<ReturnType<typeof fleetApi.image>>,
  string,
  { rejectValue: IApiError }
>(
  "fleet/fetchInspectionImage",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => fleetApi.image(arg, signal),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const createDriverTipCheckout = createAsyncThunk<
  Awaited<ReturnType<typeof fleetApi.tipCheckout>>,
  Parameters<typeof fleetApi.tipCheckout>,
  { rejectValue: IApiError }
>(
  "fleet/createDriverTipCheckout",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => fleetApi.tipCheckout(...arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const verifyDriverTip = createAsyncThunk<
  Awaited<ReturnType<typeof fleetApi.tipVerify>>,
  Parameters<typeof fleetApi.tipVerify>,
  { rejectValue: IApiError }
>(
  "fleet/verifyDriverTip",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => fleetApi.tipVerify(...arg),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const syncDriverTip = createAsyncThunk<
  Awaited<ReturnType<typeof fleetApi.tipSync>>,
  string,
  { rejectValue: IApiError }
>("fleet/syncDriverTip", async (arg, { signal, getState, rejectWithValue }) => {
  try {
    return await checkedRequest(() => fleetApi.tipSync(arg), getState, signal);
  } catch (error) {
    return rejectWithValue(apiError(error));
  }
});

export const fetchFleetOverview = createAsyncThunk<
  Awaited<ReturnType<typeof fleetApi.overview>>,
  IResourceRequest<void>,
  { rejectValue: IApiError }
>(
  "fleet/fetchFleetOverview",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => fleetApi.overview(signal),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const fetchFleetAnalytics = createAsyncThunk<
  Awaited<ReturnType<typeof fleetApi.analytics>>,
  IResourceRequest<{ months: number; year: number; grouping: string }>,
  { rejectValue: IApiError }
>(
  "fleet/fetchFleetAnalytics",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () =>
          fleetApi.analytics(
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

export const fetchDispatchCandidates = createAsyncThunk<
  Awaited<ReturnType<typeof fleetApi.candidates>>,
  IResourceRequest<string>,
  { rejectValue: IApiError }
>(
  "fleet/fetchDispatchCandidates",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => fleetApi.candidates(arg.params, signal),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);

export const fetchFleetOrder = createAsyncThunk<
  Awaited<ReturnType<typeof fleetApi.detail>>,
  IResourceRequest<string>,
  { rejectValue: IApiError }
>(
  "fleet/fetchFleetOrder",
  async (arg, { signal, getState, rejectWithValue }) => {
    try {
      return await checkedRequest(
        () => fleetApi.detail(arg.params, signal),
        getState,
        signal,
      );
    } catch (error) {
      return rejectWithValue(apiError(error));
    }
  },
);
