import { useCallback, useEffect } from "react";
import { useAppDispatch } from "./useAppDispatch";
import { useAppSelector } from "./useAppSelector";
import { store } from "../redux/store";
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../redux/thunks/notificationThunks";

export function useNotifications(userId?: string) {
  const dispatch = useAppDispatch();
  const state = useAppSelector((s) => s.notifications);
  const scoped = state.owner === userId;
  const refetch = useCallback(() => {
    if (!userId || store.getState().auth.user?.id !== userId) return;
    return dispatch(fetchNotifications(userId));
  }, [dispatch, userId]);
  useEffect(() => {
    if (!userId) return;
    const poll = () => {
      if (document.visibilityState === "visible") void refetch();
    };
    const online = () => void refetch();
    const initial = refetch();
    const timer = setInterval(poll, 60000);
    window.addEventListener("focus", poll);
    window.addEventListener("online", online);
    document.addEventListener("visibilitychange", poll);
    return () => {
      initial?.abort();
      clearInterval(timer);
      window.removeEventListener("focus", poll);
      window.removeEventListener("online", online);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [userId, refetch]);
  const markAll = async (id: string) => {
    await dispatch(markAllNotificationsRead(id)).unwrap();
    if (store.getState().auth.user?.id === id)
      void dispatch(fetchNotifications(id));
  };
  const markOne = async (id: string, notificationId: string) => {
    await dispatch(
      markNotificationRead({ userId: id, id: notificationId }),
    ).unwrap();
    if (store.getState().auth.user?.id === id)
      void dispatch(fetchNotifications(id));
  };
  return {
    currentData: scoped ? state.data : null,
    isFetching: !!userId && (!scoped || state.loading),
    isError: scoped && !!state.error,
    error: scoped ? state.error : null,
    markingAll: scoped && !!state.markingAll,
    markingOne: scoped && !!state.markingOne,
    refetch,
    markAll,
    markOne,
  };
}
