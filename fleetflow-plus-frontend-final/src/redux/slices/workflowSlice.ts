import {
  createSlice,
  isPending,
  isFulfilled,
  isRejected,
} from "@reduxjs/toolkit";
import { sessionCleared } from "./authSlice";
const initialState: {
  pending: Record<string, string>;
  lastError: Record<string, string>;
} = { pending: {}, lastError: {} };
const scope = (type: string) => type.slice(0, type.lastIndexOf("/"));
const slice = createSlice({
  name: "workflows",
  initialState,
  reducers: { resetWorkflows: () => initialState },
  extraReducers: (builder) => {
    builder.addCase(sessionCleared, () => initialState);
    builder.addMatcher(isPending(), (state, action) => {
      state.pending[action.meta.requestId] = scope(action.type);
      delete state.lastError[scope(action.type)];
    });
    builder.addMatcher(isFulfilled(), (state, action) => {
      delete state.pending[action.meta.requestId];
    });
    builder.addMatcher(isRejected(), (state, action) => {
      if (!state.pending[action.meta.requestId]) return;
      delete state.pending[action.meta.requestId];
      if (!action.meta.aborted)
        state.lastError[scope(action.type)] =
          (action.payload &&
          typeof action.payload === "object" &&
          "message" in action.payload &&
          typeof action.payload.message === "string"
            ? action.payload.message
            : action.error.message) || "Request failed";
    });
  },
});
export const { resetWorkflows } = slice.actions;
export default slice.reducer;
