import { useRef, useState } from "react";
import { feedback } from "../services/helper/feedback";
import { apiError } from "../services/helper/errors";

export function useFleetAction(notifyErrors = false) {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const clearError = () => setError("");
  const run = async (task: () => Promise<unknown>, message?: string) => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    clearError();
    try {
      await task();
      if (message) feedback.success(message);
      return true;
    } catch (e) {
      const message = apiError(e).message;
      setError(message);
      if (notifyErrors) feedback.error(message);
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return { run, busy, error, clearError };
}
