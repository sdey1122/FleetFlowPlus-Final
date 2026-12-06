import FeedbackAlert from "../common/FeedbackAlert";
import { confirmModal } from "../../services/helper/feedback";
import { useFleetWorkflows } from "../../hooks/useWorkflowApi";
import { useState } from "react";
import {
  Box,
  Paper,
  Typography,
  Button,
  Alert,
  TextField,
  Divider,
} from "@mui/material";
import { money, dateTime } from "../../constants/shipment";
import { useFleetAction } from "../../hooks/useFleetAction";
import type { IFleetOrder } from "../../types/interface/IFleetOrder";
export default function DispatchFinancialPanel({
  order,
  onRefresh,
}: {
  order: IFleetOrder;
  onRefresh: () => void;
}) {
  const fleetApi = useFleetWorkflows();
  const [reason, setReason] = useState(""),
    [open, setOpen] = useState(false);
  const action = useFleetAction();
  const p = order.price,
    tip = order.tip?.status === "paid" ? order.tip.amount : 0,
    failed = order.status === "delivery_failed",
    completed = order.status === "delivered";
  const rows: [string, number][] = [
    ["Delivery fee", p.delivery],
    ["Fuel surcharge", p.fuelCharge || 0],
    ["Platform fee", p.platformFee],
    ["GST", p.tax],
    ["Shipment total", p.total],
    ["Wallet applied", order.walletUsed || 0],
    ["Razorpay amount", order.gatewayDue ?? p.total],
    ["Verified driver tip (separate)", tip],
    ["Total including tip", p.total + tip],
    ["Refund credited", order.refund?.amount || 0],
    ["Recognized delivery revenue", completed ? p.delivery : 0],
    [
      "Revenue incl. fuel & platform (excl. GST)",
      completed ? p.delivery + (p.fuelCharge || 0) + p.platformFee : 0,
    ],
    ["Driver trip commission", order.operations?.driverEarning || 0],
  ];
  return (
    <Paper
      variant="outlined"
      sx={{ p: { xs: 2, md: 3 }, borderRadius: 3, display: "grid", gap: 1.5 }}
    >
      <Typography variant="h6" fontWeight={850}>
        Shipment financial breakdown
      </Typography>
      {rows.map(([label, amount]) => (
        <Box
          key={label}
          sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}
        >
          <Typography color="text.secondary" variant="body2">
            {label}
          </Typography>
          <Typography fontWeight={700} variant="body2">
            {money(amount)}
          </Typography>
        </Box>
      ))}
      {tip > 0 && (
        <Typography variant="caption">
          Verified tip credited to{" "}
          {order.operations?.driverName || "assigned driver"}.
        </Typography>
      )}
      <Divider />
      <Typography variant="caption">
        Delivery revenue excludes GST, platform fee, fuel surcharge and driver
        tips. Revenue including fees is shown separately; neither is profit or
        salary.
      </Typography>
      {order.operations?.failureReport && (
        <Alert severity="warning">
          Driver issue report: {order.operations.failureReport.reason} -{" "}
          {dateTime(order.operations.failureReport.at)} IST. Check parcel
          recovery before finalizing a failure.
        </Alert>
      )}
      {failed && (
        <Alert severity="error">
          Refund credited to customer wallet{" "}
          {order.refund?.at ? dateTime(order.refund.at) + " IST" : ""}.
        </Alert>
      )}
      {[
        "awaiting_dispatch",
        "driver_assigned",
        "picked_up",
        "in_transit",
        "out_for_delivery",
      ].includes(order.status) && (
        <>
          <Button
            color="error"
            variant="outlined"
            size="small"
            sx={{ justifySelf: "start" }}
            onClick={() => setOpen((v) => !v)}
          >
            Report failed delivery
          </Button>
          {open && (
            <>
              <Alert severity="warning">
                Use only after the parcel is safely accounted for and no
                handover occurred. Full shipment value will be credited to the
                customer wallet and resources released only after the final
                active parcel closes. This cannot be undone here.
              </Alert>
              <TextField
                label="Failure reason"
                multiline
                minRows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              <Button
                color="error"
                variant="contained"
                disabled={reason.trim().length < 5 || action.busy}
                onClick={async () => {
                  if (
                    (await confirmModal(
                      "Confirm failure and refund the shipment to customer wallet?",
                    )) &&
                    (await action.run(
                      () => fleetApi.failDelivery(order.id, reason),
                      "Refund credited to wallet",
                    ))
                  ) {
                    setOpen(false);
                    onRefresh();
                  }
                }}
              >
                Confirm failure & refund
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
