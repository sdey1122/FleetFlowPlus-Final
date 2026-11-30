import { toast } from "sonner";
type FeedbackKind = "success" | "error" | "warning" | "info" | "confirm";
export interface FeedbackItem {
  id: number;
  kind: FeedbackKind;
  message: string;
  title?: string;
  settle?: (accepted: boolean) => void;
}
let nextId = 0;
let items: FeedbackItem[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());
export const subscribeFeedback = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
export const feedbackSnapshot = () => items;
function enqueue(
  kind: FeedbackKind,
  message: string,
  title?: string,
  settle?: (accepted: boolean) => void,
) {
  if (!message.trim()) {
    settle?.(false);
    return;
  }
  if (items.some((item) => item.kind === kind && item.message === message)) {
    settle?.(false);
    return;
  }
  items = [...items, { id: ++nextId, kind, message, title, settle }];
  emit();
}
export function dismissFeedback(id: number, accepted = false) {
  const item = items.find((value) => value.id === id);
  if (!item) return;
  items = items.filter((value) => value.id !== id);
  emit();
  item.settle?.(accepted);
}

export const isDashboardPath = (pathname: string) =>
  /^\/(customer|dispatcher|driver|admin)(?:\/|$)/i.test(pathname);
type MessageKind = Exclude<FeedbackKind, "confirm">;
function notify(kind: MessageKind, message: string) {
  if (!message.trim()) return;
  if (
    typeof window !== "undefined" &&
    !isDashboardPath(window.location.pathname)
  ) {
    toast[kind](message);
    return;
  }
  enqueue(kind, message);
}
export const feedback = {
  success: (message: string) => notify("success", message),
  error: (message: string) => notify("error", message),
  warning: (message: string) => notify("warning", message),
  info: (message: string) => notify("info", message),
};
export const confirmModal = (message: string, title = "Confirm action") =>
  new Promise<boolean>((resolve) =>
    enqueue("confirm", message, title, resolve),
  );

export function clearFeedback() {
  const previous = items;
  items = [];
  backgroundSeen.clear();
  emit();
  previous.forEach((item) => item.settle?.(false));
}
export function cancelConfirmations() {
  const previous = items.filter((item) => item.kind === "confirm");
  if (!previous.length) return;
  items = items.filter((item) => item.kind !== "confirm");
  emit();
  previous.forEach((item) => item.settle?.(false));
}

const backgroundSeen = new Map<string, number>();
export function backgroundFeedback(
  kind: "error" | "warning" | "success" | "info",
  message: string,
) {
  const now = Date.now(),
    key = `${kind}:${message}`;
  if (now - (backgroundSeen.get(key) || 0) < 60000) return;
  for (const [k, at] of backgroundSeen)
    if (now - at >= 60000) backgroundSeen.delete(k);
  backgroundSeen.set(key, now);
  feedback[kind](message);
}
