import FeedbackAlert from "../common/FeedbackAlert";
import { confirmModal } from "../../services/helper/feedback";
import { useFleetWorkflows } from "../../hooks/useWorkflowApi";
import { useState } from "react";
import {
  Alert,
  Button,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { CheckCircle2 } from "lucide-react";
import { useFleetAction } from "../../hooks/useFleetAction";
import { dateTime } from "../../constants/shipment";
import type { IFleetOrder } from "../../types/interface/IFleet";
export default function DeliveryApprovalPanel({
  order,
  onRefresh,
}: {
  order: IFleetOrder;
  onRefresh: () => void;
}) {
  const [reason, setReason] = useState(
    "Parcel handed over ahead of the estimated delivery window.",
  );
  const fleetApi = useFleetWorkflows();
  const action = useFleetAction();
  const op = order.operations;
  if (
    order.status !== "delivery_review" ||
    !op?.handoverAt ||
    !op.deliveryWindow
  )
    return null;
  const early =
    new Date(op.handoverAt).getTime() <
    new Date(op.deliveryWindow.earliestAt).getTime();
  return (
    <Paper
      variant="outlined"
      sx={{
        p: 3,
        borderRadius: 3,
        display: "grid",
        gap: 2,
        borderColor: "#E98074",
      }}
    >
      <Stack direction="row" gap={1} alignItems="center">
        <CheckCircle2 color="#A6342C" />
        <Typography variant="h6" fontWeight={850}>
          Delivery approval
        </Typography>
      </Stack>
      <Alert severity="success">
        Driver confirmed actual handover at {dateTime(op.handoverAt)} IST.
      </Alert>
      <Alert severity={op.customerReceivedAt ? "success" : "info"}>
        {op.customerReceivedAt
          ? `Customer confirmed receipt at ${dateTime(op.customerReceivedAt)} IST.`
          : "Customer confirmation not received (optional). You may still approve after verifying the driver report."}
      </Alert>
      <Typography variant="body2">
        Final reported fuel: {op.finalFuel ?? "—"} L · Refuelling stops:{" "}
        {op.refuelCount ?? 0}. No additional customer charge.
      </Typography>
      {early ? (
        <>
          <Typography>
            Estimated delivery window starts{" "}
            {dateTime(op.deliveryWindow.earliestAt)} IST. Approve an actual
            early handover without waiting for the estimate.
          </Typography>
          <TextField
            required
            label="Reason for early delivery"
            multiline
            minRows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 300 } }}
          />
        </>
      ) : (
        <Typography>
          Handover occurred within or after the estimated delivery window.
          Approve the completed handover.
        </Typography>
      )}
      <Button
        variant="contained"
        disabled={action.busy || (early && reason.trim().length < 3)}
        onClick={async () => {
          if (
            !(await confirmModal(
              "Confirm final delivery based on actual driver handover? This credits trip earnings. The vehicle and driver are released after the final active parcel closes.",
            ))
          )
            return;
          const ok = await action.run(
            () =>
              fleetApi.finalize(
                order.id,
                early ? "early" : "normal",
                early ? reason.trim() : undefined,
              ),
            early
              ? "Delivered ahead of schedule — confirmed"
              : "Delivery approved",
          );
          if (ok) onRefresh();
        }}
      >
        {early
          ? "Complete delivery · ahead of schedule"
          : "Complete delivery · final approval"}
      </Button>
      {action.error && (
        <FeedbackAlert severity="error">{action.error}</FeedbackAlert>
      )}
    </Paper>
  );
}
