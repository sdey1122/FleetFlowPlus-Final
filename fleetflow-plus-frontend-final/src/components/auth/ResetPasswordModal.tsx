import DynamicForm from "../forms/DynamicForm";
import { email, otp, password, confirm } from "./fields";
import { resetSchema } from "../../services/validation/schemas";
import { useAuthWorkflows } from "../../hooks/useWorkflowApi";
import { useAuthModal } from "../../hooks/useAuthModal";
import { useAppSelector } from "../../hooks/useAppSelector";
import { useCountdown } from "../../hooks/useCountdown";
import { Typography } from "@mui/material";
import { toast } from "sonner";
import ModalLink from "./ModalLink";
export default function ResetPasswordModal() {
  const authActions = useAuthWorkflows();
  const modal = useAuthModal();
  const { resetEmail, resetExpiresAt } = useAppSelector((s) => s.modal);
  const left = useCountdown(resetExpiresAt);
  return (
    <>
      <DynamicForm
        feedbackMode="toast"
        fields={[email, otp, password, confirm]}
        schema={resetSchema}
        initial={{
          email: resetEmail,
          otp: "",
          password: "",
          confirmPassword: "",
        }}
        submitLabel="Reset password"
        extra={
          <Typography variant="caption">
            {left
              ? `Code timer: ${left}s`
              : "Use the latest reset code from your inbox."}
          </Typography>
        }
        onSubmit={async (v) => {
          await authActions.reset({
            email: v.email,
            otp: v.otp,
            password: v.password,
            confirmPassword: v.confirmPassword,
          });

          modal.reset("", 0);
          toast.success("Password updated. Sign in with your new password.");
          modal.open("login");
        }}
      />
      <ModalLink label="Request another code" to="forgot" />
      <ModalLink label="Back to sign in" to="login" />
    </>
  );
}
