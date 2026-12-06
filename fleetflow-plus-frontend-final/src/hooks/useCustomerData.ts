import { useEffect, useCallback, useMemo } from "react";
import type { AsyncThunk } from "@reduxjs/toolkit";
import { useAppDispatch } from "./useAppDispatch";
import { useAppSelector } from "./useAppSelector";
import { store } from "../redux/store";
import { removeResource } from "../redux/slices/resourceSlice";
import { dispatchScope } from "../services/helper/dispatchScope";
import type { IApiError } from "../types/interface/IApiError";
import type { IResourceRequest } from "../types/interface/IResourceRequest";

type Request = { abort: () => void; then: PromiseLike<unknown>["then"] };
interface Subscription {
  subscribers: Map<symbol, number>;
  refresh: () => void;
  reschedule: () => void;
  dispose: () => void;
}
const subscriptions = new Map<string, Subscription>();
const trackingReads = new Set([
  "fetchFleetOverview",
  "fetchFleetOrder",
  "fetchDispatchCandidates",
  "fetchShipmentOrder",
  "fetchShipmentOrders",
  "fetchAdminOrderDetail",
]);
const slowReads = new Set([
  "fetchAdminOverview",
  "fetchAdminLogs",
  "fetchAdminUsers",
  "fetchAdminUserDetail",
  "fetchAdminOrders",
  "fetchAdminDispatchers",
  "fetchFleetAnalytics",
  "fetchCustomerOverview",
]);
function subscribe(
  key: string,
  owner: string,
  scope: string | undefined,
  type: string,
  request: () => Request,
  remove: () => void,
  pollMs: number,
) {
  const id = Symbol(key);
  let sub = subscriptions.get(key);
  if (!sub) {
    let alive = true,
      running = false,
      queued = false,
      lastStart = 0,
      failures = 0;
    let current: Request | undefined;
    let scheduled: ReturnType<typeof setTimeout> | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    const subscribers = new Map<symbol, number>();
    const name = type.split("/").at(-1) || type;
    const tracking = trackingReads.has(name);
    const minGap = slowReads.has(name) ? 10000 : 3500;
    const valid = () =>
      alive &&
      store.getState().auth.user?.id === owner &&
      dispatchScope() === scope;
    const run = async () => {
      if (!valid()) return;
      if (running) {
        queued = true;
        return;
      }
      if (scheduled) {
        clearTimeout(scheduled);
        scheduled = undefined;
      }
      running = true;
      lastStart = Date.now();
      try {
        current = request();
        await current;
        failures = store.getState().resources.entries[key]?.error
          ? Math.min(failures + 1, 4)
          : 0;
      } catch {
        failures = Math.min(failures + 1, 4);
      } finally {
        running = false;
        if (valid() && queued) {
          queued = false;
          schedule();
        }
      }
    };
    const schedule = () => {
      if (!valid() || document.visibilityState === "hidden") return;
      if (running) {
        queued = true;
        return;
      }
      if (scheduled) return;
      const backoff = failures ? Math.min(60000, 5000 * 2 ** failures) : minGap;
      const wait = Math.max(0, lastStart + backoff - Date.now());
      scheduled = setTimeout(() => {
        scheduled = undefined;
        void run();
      }, wait);
    };
    const poll = () => schedule();
    sub = {
      subscribers,
      refresh: () => {
        if (valid()) void run();
      },
      reschedule: () => {
        if (timer) clearInterval(timer);
        const periods = [...subscribers.values()].filter((v) => v > 0);
        if (periods.length) timer = setInterval(poll, Math.min(...periods));
      },
      dispose: () => {
        alive = false;
        current?.abort();
        if (timer) clearInterval(timer);
        if (scheduled) clearTimeout(scheduled);
        window.removeEventListener("fleetflow:orders-changed", schedule);
        if (tracking)
          window.removeEventListener("fleetflow:tracking-changed", schedule);
        window.removeEventListener("focus", poll);
        document.removeEventListener("visibilitychange", poll);
        remove();
      },
    };
    subscriptions.set(key, sub);
    window.addEventListener("fleetflow:orders-changed", schedule);
    if (tracking)
      window.addEventListener("fleetflow:tracking-changed", schedule);
    window.addEventListener("focus", poll);
    document.addEventListener("visibilitychange", poll);
    void run();
  }
  sub.subscribers.set(id, pollMs);
  sub.reschedule();
  return () => {
    const current = subscriptions.get(key);
    if (!current) return;
    current.subscribers.delete(id);
    if (!current.subscribers.size) {
      subscriptions.delete(key);
      current.dispose();
    } else current.reschedule();
  };
}
export function useCustomerData<T, P>(
  thunk: AsyncThunk<T, IResourceRequest<P>, { rejectValue: IApiError }>,
  params: NoInfer<P>,
  pollMs = 0,
) {
  const dispatch = useAppDispatch();
  const owner = useAppSelector((s) => s.auth.user?.id);
  const scope = dispatchScope();
  const serialized = JSON.stringify(params);
  const stableParams = useMemo(() => params, [serialized]);
  const key = JSON.stringify([owner, scope, thunk.typePrefix, serialized]);
  const entry = useAppSelector((s) => s.resources.entries[key]);
  const refresh = useCallback(() => subscriptions.get(key)?.refresh(), [key]);
  useEffect(() => {
    if (!owner) return;
    return subscribe(
      key,
      owner,
      scope,
      thunk.typePrefix,
      () => dispatch(thunk({ key, params: stableParams })),
      () => {
        dispatch(removeResource(key));
      },
      pollMs,
    );
  }, [owner, scope, thunk, key, stableParams, pollMs, dispatch]);
  return {
    data: entry?.data as T | undefined,
    loading: entry?.loading ?? true,
    error: entry?.error?.message ?? "",
    refresh,
  };
}
