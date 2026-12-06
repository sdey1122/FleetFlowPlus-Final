import { useEffect } from "react";
import { io } from "socket.io-client";
import { useAppSelector } from "./useAppSelector";
import { useAppDispatch } from "./useAppDispatch";
import { store } from "../redux/store";
import { bootstrapSession } from "../redux/thunks/authThunks";
import { fetchNotifications } from "../redux/thunks/notificationThunks";

export const useSocket = () => {
  const token = useAppSelector((s) => s.auth.accessToken);
  const userId = useAppSelector((s) => s.auth.user?.id);
  const dispatch = useAppDispatch();
  useEffect(() => {
    if (!token || !userId) return;
    const socket = io(
      import.meta.env.VITE_SOCKET_URL ||
        "https://fleetflowplus-final.onrender.com",
      {
        path: import.meta.env.VITE_SOCKET_PATH || "/socket.io",
        auth: { token },
        transports: ["websocket", "polling"],
        reconnection: true,
      },
    );
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        operations();
        if (store.getState().auth.user?.id === userId)
          void dispatch(fetchNotifications(userId));
      }, 250);
    };
    let operationsTimer: ReturnType<typeof setTimeout> | undefined;
    const operations = () => {
      if (operationsTimer) return;
      operationsTimer = setTimeout(() => {
        operationsTimer = undefined;
        window.dispatchEvent(new Event("fleetflow:orders-changed"));
      }, 250);
    };
    let trackingTimer: ReturnType<typeof setTimeout> | undefined;
    const tracking = () => {
      if (trackingTimer) return;
      trackingTimer = setTimeout(() => {
        trackingTimer = undefined;
        window.dispatchEvent(new Event("fleetflow:tracking-changed"));
      }, 500);
    };
    let recovering = false;
    const recover = () => {
      if (
        recovering ||
        store.getState().auth.user?.id !== userId ||
        store.getState().auth.accessToken !== token
      )
        return;
      recovering = true;
      void dispatch(bootstrapSession())
        .unwrap()
        .catch(() => {});
    };
    const onConnectError = (error: Error) => {
      if (/unauthorized|invalid.*token|expired/i.test(error.message)) recover();
    };
    const onDisconnect = (reason: string) => {
      if (reason === "io server disconnect") recover();
    };
    socket.on("connect_error", onConnectError);
    socket.on("disconnect", onDisconnect);
    socket.on("operations:changed", operations);
    socket.on("tracking:changed", tracking);
    socket.on("connect", refresh);
    socket.on("notifications:changed", refresh);
    return () => {
      if (timer) clearTimeout(timer);
      if (operationsTimer) clearTimeout(operationsTimer);
      if (trackingTimer) clearTimeout(trackingTimer);
      socket.off("operations:changed", operations);
      socket.off("tracking:changed", tracking);
      socket.off("connect", refresh);
      socket.off("notifications:changed", refresh);
      socket.off("connect_error", onConnectError);
      socket.off("disconnect", onDisconnect);
      socket.disconnect();
    };
  }, [token, userId, dispatch]);
};
