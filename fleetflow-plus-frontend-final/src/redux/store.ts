import admin, { resetAdmin } from "./slices/adminSlice";
import { clearFeedback } from "../services/helper/feedback";
import {
  configureStore,
  createListenerMiddleware,
  isAnyOf,
} from "@reduxjs/toolkit";
import driverTips, { resetDriverTips } from "./slices/driverTipsSlice";
import workflows, { resetWorkflows } from "./slices/workflowSlice";
import resources, { resetResources } from "./slices/resourceSlice";
import notifications, { resetNotifications } from "./slices/notificationSlice";
import auth, { sessionReceived, sessionCleared } from "./slices/authSlice";
import modal, { setPending } from "./slices/modalSlice";
import { loginUser, logoutUser, resetPassword } from "./thunks/authThunks";
import { configureSession } from "../services/api/axiosInstance";
import { savePending } from "../services/helper/pending";
import type { IAuthState } from "../types/interface/IAuthState";
import type { IModalState } from "../types/interface/IModalState";
const listener = createListenerMiddleware();
export const store = configureStore({
  reducer: {
    admin,
    auth,
    workflows,
    resources,
    driverTips,
    modal,
    notifications,
  },
  devTools: import.meta.env.DEV
    ? {
        maxAge: 30,
        actionSanitizer: <A>(action: A): A => {
          const { type } = action as { type?: unknown };
          if (
            typeof type === "string" &&
            (type.startsWith("auth/") || type.startsWith("modal/"))
          )
            return { type } as A;
          return action;
        },
        stateSanitizer: <S>(state: S): S => {
          const current = state as unknown as {
            auth: IAuthState;
            modal: IModalState;
          };
          return {
            ...current,
            auth: {
              ...current.auth,
              accessToken: current.auth.accessToken ? "[redacted]" : null,
            },
            modal: {
              ...current.modal,
              pending: current.modal.pending
                ? { ...current.modal.pending, reverifyToken: undefined }
                : null,
            },
          } as unknown as S;
        },
      }
    : false,
  middleware: (g) => g().prepend(listener.middleware),
});
listener.startListening({
  actionCreator: setPending,
  effect: (a) => savePending(a.payload),
});
listener.startListening({
  matcher: isAnyOf(
    sessionReceived,
    sessionCleared,
    loginUser.fulfilled,
    logoutUser.fulfilled,
    resetPassword.fulfilled,
  ),
  effect: (action, api) => {
    const before = api.getOriginalState() as ReturnType<typeof store.getState>;
    const after = api.getState() as ReturnType<typeof store.getState>;
    if (
      before.auth.user?.id !== after.auth.user?.id ||
      sessionCleared.match(action) ||
      logoutUser.fulfilled.match(action) ||
      resetPassword.fulfilled.match(action)
    ) {
      clearFeedback();
      api.dispatch(resetAdmin());
      api.dispatch(resetNotifications());
      api.dispatch(resetDriverTips());
      api.dispatch(resetResources());
      api.dispatch(resetWorkflows());
    }
  },
});
configureSession(
  () => store.getState().auth.accessToken,
  (s) => store.dispatch(sessionReceived(s)),
  () => store.dispatch(sessionCleared()),
);
