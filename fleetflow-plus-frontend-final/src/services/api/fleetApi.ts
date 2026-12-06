import { fleetPath } from "../helper/dispatchScope";
import { http } from "./axiosInstance";
import type { IDriverTipPage } from "../../types/interface/IDriverTipPage";
import type { IApiResponse } from "../../types/interface/IApiResponse";
import type {
  IFleetOverview,
  IVehicle,
  IVehicleInput,
  IFuelInput,
  IInspection,
  ICandidates,
  IGps,
  IProgressInput,
  IFleetOrder,
  ITip,
  ITipCheckout,
  IRoadFuelPlan,
} from "../../types/interface/IFleet";
import type { IDriverLocation } from "../../types/interface/IDriverLocation";
import type { IPlace } from "../../types/interface/IPlace";
import type { IRazorpayResult } from "../../types/interface/IRazorpayResult";
const get = async <T>(url: string, signal?: AbortSignal) =>
  (await http.get<IApiResponse<T>>(fleetPath(url), { signal })).data.data;
const post = async <T>(url: string, body: object) =>
  (await http.post<IApiResponse<T>>(fleetPath(url), body)).data.data;
export const fleetApi = {
  tipHistory: (page: number, limit: number, signal?: AbortSignal) =>
    get<IDriverTipPage>(`fleet/tips?page=${page}&limit=${limit}`, signal),
  overview: (signal?: AbortSignal) =>
    get<IFleetOverview>("fleet/overview", signal),
  analytics: (
    signal: AbortSignal,
    months: number,
    year: number,
    grouping: string,
  ) =>
    get<{ chart: NonNullable<IFleetOverview["chart"]> }>(
      `fleet/analytics?months=${months}&year=${year}&grouping=${grouping}`,
      signal,
    ),
  reportFailure: (id: string, reason: string) =>
    post<IFleetOrder>(`fleet/orders/${id}/report-failure`, { reason }),
  failDelivery: (id: string, reason: string) =>
    post<IFleetOrder>(`fleet/orders/${id}/fail`, { reason }),
  createVehicle: (body: IVehicleInput) =>
    post<IVehicle>("fleet/vehicles", body),
  fuel: async (id: string, body: IFuelInput) =>
    (
      await http.patch<IApiResponse<IVehicle>>(
        fleetPath(`fleet/vehicles/${id}/fuel`),
        body,
      )
    ).data.data,
  inspect: (id: string, body: IInspection) =>
    post<IFleetOrder>(`fleet/orders/${id}/inspection`, body),
  candidates: (id: string, signal?: AbortSignal) =>
    get<ICandidates>(`fleet/orders/${id}/candidates`, signal),
  plan: (id: string, vehicleId: string) =>
    post<IRoadFuelPlan>(`fleet/orders/${id}/plan`, { vehicleId }),
  release: (id: string) =>
    post<{
      id: string;
    }>(`fleet/orders/${id}/release`, {}),
  reposition: async (id: string, location: IPlace, note: string) =>
    (
      await http.patch<IApiResponse<IVehicle>>(
        fleetPath(`fleet/vehicles/${id}/location`),
        { location, note },
      )
    ).data.data,
  assign: (
    id: string,
    vehicleId: string,
    driverId: string,
    confirmRefuelPlan = false,
    plannedRefuelStops?: number,
  ) =>
    post<IFleetOrder>(`fleet/orders/${id}/assign`, {
      vehicleId,
      driverId,
      confirmRefuelPlan,
      plannedRefuelStops,
    }),
  tripLocation: (place: IPlace) =>
    post<IDriverLocation>("fleet/location/trip-manual", place),
  manualLocation: (place: IPlace) =>
    post<IDriverLocation>("fleet/location/manual", place),
  location: (b: IGps, resumeGps = false) =>
    post<IDriverLocation>("fleet/location", {
      lat: b.lat,
      lon: b.lon,
      accuracy: b.accuracy,
      resumeGps,
    }),
  progress: (id: string, body: IProgressInput) =>
    post<IFleetOrder>(`fleet/orders/${id}/progress`, body),
  acknowledge: (id: string) =>
    post<{ id: string; status: string; customerReceivedAt?: string }>(
      `fleet/orders/${id}/received`,
      {},
    ),
  finalize: (id: string, mode: "normal" | "early", reason?: string) =>
    post<IFleetOrder>(`fleet/orders/${id}/finalize`, {
      mode,
      ...(reason ? { reason } : {}),
    }),
  detail: (id: string, signal?: AbortSignal) =>
    get<IFleetOrder>(`fleet/orders/${id}`, signal),
  image: (id: string, signal?: AbortSignal) =>
    get<{
      imageData: string;
    }>(`fleet/orders/${id}/image`, signal),
  tipCheckout: (id: string, amount: number) =>
    post<ITipCheckout>(`fleet/orders/${id}/tip/checkout`, { amount }),
  tipVerify: (id: string, body: IRazorpayResult) =>
    post<ITip>(`fleet/orders/${id}/tip/verify`, body),
  tipSync: (id: string) => post<ITip | null>(`fleet/orders/${id}/tip/sync`, {}),
};
