import DynamicForm from "../forms/DynamicForm";
import { registerFields } from "./fields";
import { registerSchema } from "../../services/validation/schemas";
import { useAuthWorkflows } from "../../hooks/useWorkflowApi";
import { useAuthModal } from "../../hooks/useAuthModal";
import type { IRegister } from "../../types/interface/IRegister";
import { feedback } from "../../services/helper/feedback";
import ModalLink from "./ModalLink";
export default function RegisterModal() {
  const authActions = useAuthWorkflows();
  const modal = useAuthModal();
  return (
    <>
      <DynamicForm
        fields={registerFields}
        schema={registerSchema}
        initial={{
          name: "",
          email: "",
          phone: "",
          role: "customer",
          password: "",
          confirmPassword: "",
        }}
        submitLabel="Create my account"
        onSubmit={async (v) => {
          const started = Date.now();
          const r = await authActions.register(v as unknown as IRegister);
          modal.pending({
            email: r.user.email,
            reverifyToken: r.reverifyToken,
            expiresAt: started + r.expiresIn * 1000,
            resendAt:
              started +
              (r.otpSent
                ? Number(import.meta.env.VITE_OTP_COOLDOWN || 60) * 1000
                : 0),
          });
          if (r.otpSent) feedback.success("Check your email for the code.");
          else
            feedback.error(
              "Account created, but email delivery failed. Request a new code.",
            );
          modal.open("verify");
        }}
      />
      <ModalLink text="Already have an account?" label="Sign in" to="login" />
    </>
  );
}
