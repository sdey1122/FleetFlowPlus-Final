import axios from "axios";
import { http } from "./axiosInstance";
import type { IApiError } from "../../types/interface/IApiError";
import type { IApiResponse } from "../../types/interface/IApiResponse";
import type { INotificationList } from "../../types/interface/INotificationList";

export const notificationFailure = (e: unknown): IApiError => {
  if (!axios.isAxiosError<IApiError>(e)) {
    if (
      e &&
      typeof e === "object" &&
      "message" in e &&
      typeof e.message === "string"
    )
      return e as IApiError;
    return {
      message:
        e instanceof Error ? e.message : "Unable to load account updates.",
    };
  }
  const body = e.response?.data;
  const status = e.response?.status;
  return {
    message:
      body?.code === "NOT_FOUND"
        ? "Notification API route not found. Deploy the updated backend on Render (or check your local proxy target)."
        : typeof body?.message === "string"
          ? body.message
          : status
            ? `Notification request failed (HTTP ${status}).`
            : "Connection unavailable. Please try again.",
    code:
      typeof body?.code === "string"
        ? body.code
        : status
          ? `HTTP_${status}`
          : e.code || "NETWORK_ERROR",
  };
};
export const notificationRequests = {
  list: async (signal?: AbortSignal): Promise<INotificationList> => {
    const response = await http.get<IApiResponse<INotificationList>>(
      "notifications",
      { signal },
    );
    const data = response.data?.data;
    if (!Array.isArray(data?.items) || typeof data.unreadCount !== "number")
      throw {
        message:
          "Invalid notification response. Check the deployed notification API.",
        code: "INVALID_RESPONSE",
      };
    return data;
  },
  readAll: async (signal?: AbortSignal) => {
    await http.patch("notifications/read-all", {}, { signal });
  },
  readOne: async (id: string, signal?: AbortSignal) => {
    await http.patch(`notifications/${id}/read`, {}, { signal });
  },
};
