import FeedbackAlert from "../common/FeedbackAlert";
import { confirmModal } from "../../services/helper/feedback";
import { useFleetWorkflows } from "../../hooks/useWorkflowApi";
import { Alert, Button, Paper, Typography } from "@mui/material";
import type { IFleetOrder } from "../../types/interface/IFleet";
import { useFleetAction } from "../../hooks/useFleetAction";
import { dateTime } from "../../constants/shipment";
export default function CustomerReceiptConfirmation({
  order,
  onRefresh,
}: {
  order: IFleetOrder;
  onRefresh: () => void;
}) {
  const fleetApi = useFleetWorkflows();
  const action = useFleetAction();
  if (!["delivery_review", "delivered"].includes(order.status)) return null;
  if (order.operations?.customerReceivedAt)
    return (
      <Alert severity="success">
        Receipt acknowledged on {dateTime(order.operations.customerReceivedAt)}{" "}
        IST.
      </Alert>
    );
  return (
    <Paper
      variant="outlined"
      sx={{ p: 3, borderRadius: 3, display: "grid", gap: 2 }}
    >
      <Typography variant="h6" fontWeight={850}>
        Have you received your parcel?
      </Typography>
      <Typography color="text.secondary">
        Confirm actual receipt if you wish. This is optional and will not delay
        delivery approval.
      </Typography>
      <Button
        variant="contained"
        disabled={action.busy}
        onClick={async () => {
          if (
            !(await confirmModal(
              "Confirm that you have actually received your parcel?",
            ))
          )
            return;
          const ok = await action.run(
            () => fleetApi.acknowledge(order.id),
            "Receipt confirmed",
          );
          if (ok) onRefresh();
        }}
      >
        I received my parcel
      </Button>
      {action.error && (
        <FeedbackAlert severity="error">{action.error}</FeedbackAlert>
      )}
    </Paper>
  );
}
