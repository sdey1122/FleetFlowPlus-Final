import type { IAuthState } from "../../types/interface/IAuthState";
import { currentSessionGeneration } from "../../services/api/axiosInstance";

export const accountId = (state: unknown) =>
  (state as { auth: IAuthState }).auth.user?.id;

// Only internal service callbacks are passed here, not Redux action arguments.
export async function checkedRequest<T>(
  task: () => Promise<T>,
  getState: () => unknown,
  signal: AbortSignal,
  guardAccount = true,
): Promise<T> {
  const owner = accountId(getState());
  const generation = currentSessionGeneration();
  if (signal.aborted) throw new Error("Request cancelled");
  const data = await task();
  if (signal.aborted) throw new Error("Request cancelled");
  if (guardAccount && (owner !== accountId(getState()) || generation !== currentSessionGeneration()))
    throw { code: "ACCOUNT_CHANGED", message: "Account changed. Please try again." };
  return data;
}
