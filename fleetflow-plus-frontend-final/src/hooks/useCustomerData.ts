import { useEffect, useRef, useCallback, useId, useMemo } from "react";
import type { AsyncThunk } from "@reduxjs/toolkit";
import { useAppDispatch } from "./useAppDispatch";
import { useAppSelector } from "./useAppSelector";
import { removeResource } from "../redux/slices/resourceSlice";
import type { IApiError } from "../types/interface/IApiError";
import type { IResourceRequest } from "../types/interface/IResourceRequest";

export function useCustomerData<T, P>(
  thunk: AsyncThunk<T, IResourceRequest<P>, { rejectValue: IApiError }>,
  params: NoInfer<P>,
  pollMs = 0,
) {
  const dispatch = useAppDispatch();
  const owner = useAppSelector((s) => s.auth.user?.id);
  const instance = useId();
  const serialized = JSON.stringify(params);
  const stableParams = useMemo(() => params, [serialized]);
  const key = JSON.stringify([owner, instance, thunk.typePrefix, serialized]);
  const entry = useAppSelector((s) => s.resources.entries[key]);
  const refreshRef = useRef<() => void>(() => {});
  const refresh = useCallback(() => refreshRef.current(), []);
  useEffect(() => {
    let alive = true,
      running = false,
      queued = false;
    let current: { abort: () => void } | undefined;
    const fetch = async () => {
      if (!alive) return;
      if (running) {
        queued = true;
        return;
      }
      running = true;
      const task = dispatch(thunk({ key, params: stableParams }));
      current = task;
      await task;
      running = false;
      if (alive && queued) {
        queued = false;
        void fetch();
      }
    };
    const listener = () => void fetch();
    const poll = () => {
      if (document.visibilityState === "visible") listener();
    };
    refreshRef.current = listener;
    window.addEventListener("fleetflow:orders-changed", listener);
    window.addEventListener("focus", poll);
    document.addEventListener("visibilitychange", poll);
    const timer = pollMs ? setInterval(poll, pollMs) : undefined;
    listener();
    return () => {
      alive = false;
      current?.abort();
      dispatch(removeResource(key));
      if (timer) clearInterval(timer);
      window.removeEventListener("fleetflow:orders-changed", listener);
      window.removeEventListener("focus", poll);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [thunk, key, stableParams, pollMs, dispatch]);
  return {
    data: entry?.data as T | undefined,
    loading: entry?.loading ?? true,
    error: entry?.error?.message ?? "",
    refresh,
  };
}
