import DynamicForm from "../forms/DynamicForm";
import { email } from "./fields";
import { forgotSchema } from "../../services/validation/schemas";
import { useAuthWorkflows } from "../../hooks/useWorkflowApi";
import { useAuthModal } from "../../hooks/useAuthModal";
import { feedback } from "../../services/helper/feedback";
import ModalLink from "./ModalLink";
export default function ForgotPasswordModal() {
  const authActions = useAuthWorkflows();
  const modal = useAuthModal();
  return (
    <>
      <DynamicForm
        fields={[email]}
        schema={forgotSchema}
        initial={{ email: "" }}
        submitLabel="Send reset code"
        onSubmit={async (v) => {
          const started = Date.now();
          const r = await authActions.forgot(v.email);
          modal.reset(v.email, started + r.expiresIn * 1000);
          modal.open("reset");
          feedback.success(
            "If the account is eligible, a reset code will arrive shortly.",
          );
        }}
      />
      <ModalLink label="Back to sign in" to="login" />
    </>
  );
}
