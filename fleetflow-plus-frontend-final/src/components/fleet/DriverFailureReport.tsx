import FeedbackAlert from "../common/FeedbackAlert";
import { useFleetWorkflows } from "../../hooks/useWorkflowApi";
import { useState } from "react";
import { Paper, Button, Typography, Alert, TextField } from "@mui/material";
import { useFleetAction } from "../../hooks/useFleetAction";
import type { IFleetOrder } from "../../types/interface/IFleetOrder";
export default function DriverFailureReport({
  order,
  onRefresh,
}: {
  order: IFleetOrder;
  onRefresh: () => void;
}) {
  const fleetApi = useFleetWorkflows();
  const [open, setOpen] = useState(false),
    [reason, setReason] = useState("");
  const action = useFleetAction();
  if (
    ![
      "driver_assigned",
      "picked_up",
      "in_transit",
      "out_for_delivery",
    ].includes(order.status)
  )
    return null;
  return (
    <Paper
      variant="outlined"
      sx={{ p: 2.5, borderRadius: 3, display: "grid", gap: 1.5 }}
    >
      <Typography fontWeight={800}>Delivery exception</Typography>
      {order.operations?.failureReport ? (
        <Alert severity="warning">
          Issue reported to dispatcher: {order.operations.failureReport.reason}.
          Continue the trip if resolved, or contact your dispatcher for final
          failure approval.
        </Alert>
      ) : (
        <>
          <Button
            variant="outlined"
            color="error"
            size="small"
            sx={{ justifySelf: "start" }}
            onClick={() => setOpen((v) => !v)}
          >
            Report delivery issue
          </Button>
          {open && (
            <>
              <TextField
                label="Describe the delivery issue"
                multiline
                minRows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                slotProps={{ htmlInput: { maxLength: 300 } }}
              />
              <Alert severity="info">
                This only reports the issue. Your dispatcher must verify parcel
                recovery and authorize any refund.
              </Alert>
              <Button
                color="error"
                variant="contained"
                disabled={action.busy || reason.trim().length < 5}
                onClick={async () => {
                  if (
                    await action.run(
                      () => fleetApi.reportFailure(order.id, reason),
                      "Issue reported to dispatcher",
                    )
                  ) {
                    setOpen(false);
                    onRefresh();
                  }
                }}
              >
                Send issue report
              </Button>
            </>
          )}
        </>
      )}
      {action.error && (
        <FeedbackAlert severity="error">{action.error}</FeedbackAlert>
      )}
    </Paper>
  );
}
