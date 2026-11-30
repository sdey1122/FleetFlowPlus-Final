import { useEffect } from "react";
import { bootstrapSession } from "../redux/thunks/authThunks";
import { store } from "../redux/store";
import { sessionUnavailable } from "../redux/slices/authSlice";
let started = false;
export const useSessionBootstrap = () => {
  useEffect(() => {
    if (started) return;
    started = true;
    store
      .dispatch(bootstrapSession())
      .unwrap()
      .catch(() => {
        if (store.getState().auth.status === "loading")
          store.dispatch(sessionUnavailable());
      });
  }, []);
};
