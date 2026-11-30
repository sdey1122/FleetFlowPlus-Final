import { useEffect, useRef } from "react";
import { Alert, type AlertProps } from "@mui/material";
import { feedback, backgroundFeedback } from "../../services/helper/feedback";
export default function FeedbackAlert({
  children,
  severity = "error",
  action,
  modalMessage,
  background = false,
  ...props
}: AlertProps & { modalMessage?: string; background?: boolean }) {
  const message =
    modalMessage || (typeof children === "string" ? children : "");
  const last = useRef("");
  useEffect(() => {
    if (!message) {
      last.current = "";
      return;
    }
    if (last.current !== message) {
      last.current = message;
      if (background) backgroundFeedback(severity, message);
      else feedback[severity](message);
    }
  }, [message, severity, background]);
  return action || !message ? (
    <Alert {...props} severity={severity} action={action}>
      {children}
    </Alert>
  ) : null;
}
