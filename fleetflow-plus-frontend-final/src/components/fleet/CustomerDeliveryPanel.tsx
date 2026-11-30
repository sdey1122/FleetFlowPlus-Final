import FeedbackAlert from "../common/FeedbackAlert";
import { fetchFleetOrder } from "../../redux/thunks/fleetThunks";
import { useState, useEffect } from "react";
import {
  Box,
  Paper,
  Typography,
  Button,
  Alert,
  TextField,
  Stack,
  Chip,
} from "@mui/material";
import { HeartHandshake } from "lucide-react";
import { useCustomerData } from "../../hooks/useCustomerData";
import { useFleetAction } from "../../hooks/useFleetAction";
import { useFleetWorkflows } from "../../hooks/useWorkflowApi";
import { currentSessionGeneration } from "../../services/api/axiosInstance";
import { openDriverTip } from "../../services/helper/razorpayCheckout";
import ShipmentOperations from "./ShipmentOperations";
import CustomerReceiptConfirmation from "./CustomerReceiptConfirmation";
import { money, dateTime } from "../../constants/shipment";
import type { IOrder } from "../../types/interface/IOrder";
function TipPanel({
  order,
  tip,
  onRefresh,
}: {
  order: IOrder;
  tip?: import("../../types/interface/IFleet").ITip | null;
  onRefresh: () => void;
}) {
  const [amount, setAmount] = useState("50");
  const action = useFleetAction();
  const writes = useFleetWorkflows();
  const fleetApi = writes;
  
  useEffect(() => {
    if (tip?.status === "pending" || tip?.status === "failed") {
      let alive = true;
      void writes
        .tipSync(order.id)
        .then(() => {
          if (alive) onRefresh();
        })
        .catch(() => {});
      return () => {
        alive = false;
      };
    }
  }, [order.id, tip?.status, writes, onRefresh]);
  useEffect(() => {
    if (tip) setAmount(String(tip.amount / 100));
  }, [tip?.amount]);
  const paise = Math.round(Number(amount) * 100);
  const valid = Number.isFinite(paise) && paise >= 1000 && paise <= 100000;
  return (
    <Paper
      variant="outlined"
      sx={{ p: { xs: 2, md: 3 }, borderRadius: 3, display: "grid", gap: 2 }}
    >
      <Stack direction="row" gap={1.5} alignItems="center">
        <HeartHandshake size={26} color="#A6342C" />
        <Typography variant="h6" fontWeight={850}>
          Thank your driver
        </Typography>
      </Stack>
      <Typography color="text.secondary">
        A tip is entirely optional. It does not affect your delivery or receipt.
        The full captured tip is credited to the driver's earnings ledger (test
        mode).
      </Typography>
      {tip?.status === "paid" ? (
        <>
          <Chip
            color="success"
            label={`${money(tip.amount)} tip confirmed`}
            sx={{ justifySelf: "start" }}
          />
          <Typography variant="caption">
            {tip.paymentId}
            {tip.paidAt ? ` · ${dateTime(tip.paidAt)} IST` : ""}
          </Typography>
        </>
      ) : (
        <>
          {tip && (
            <Alert severity="info">
              Previous tip: {money(tip.amount)} · {tip.status}. Retry the same
              amount or refresh payment status; do not pay twice.
            </Alert>
          )}
          <Stack direction="row" flexWrap="wrap" gap={1}>
            {[20, 50, 100, 200].map((v) => (
              <Button
                key={v}
                disabled={!!tip}
                variant={Number(amount) === v ? "contained" : "outlined"}
                onClick={() => setAmount(String(v))}
              >
                ₹{v}
              </Button>
            ))}
          </Stack>
          <TextField
            type="number"
            label="Optional tip (₹10–₹1,000)"
            value={amount}
            disabled={!!tip}
            onChange={(e) => setAmount(e.target.value)}
            slotProps={{ htmlInput: { min: 10, max: 1000, step: 0.01 } }}
          />
          <Stack direction="row" flexWrap="wrap" gap={1}>
            <Button
              variant="contained"
              disabled={!valid || action.busy}
              onClick={async () => {
                await action.run(async () => {
                  const generation = currentSessionGeneration();
                  const data = await fleetApi.tipCheckout(order.id, paise);
                  if (data.tip.status === "paid") return;
                  if (!data.gatewayOrderId)
                    throw new Error("Tip checkout unavailable.");
                  const result = await openDriverTip(
                    {
                      key: data.key,
                      gatewayOrderId: data.gatewayOrderId,
                      amount: data.tip.amount,
                      name: order.customerSnapshot.name,
                      email: order.customerSnapshot.email,
                      phone: order.customerSnapshot.phone || undefined,
                    },
                    () => {
                      if (generation === currentSessionGeneration())
                        void writes
                          .tipSync(order.id)
                          .then(onRefresh)
                          .catch(() => {});
                    },
                  );
                  if (generation !== currentSessionGeneration())
                    throw new Error(
                      "Account changed. Reopen this order to refresh the tip status.",
                    );
                  if (result) await fleetApi.tipVerify(order.id, result);
                  else await fleetApi.tipSync(order.id);
                });
                onRefresh();
                window.dispatchEvent(new Event("fleetflow:orders-changed"));
              }}
            >
              Tip {valid ? money(paise) : ""}
            </Button>
            <Button
              variant="outlined"
              disabled={action.busy}
              onClick={async () => {
                await action.run(() => fleetApi.tipSync(order.id));
                onRefresh();
              }}
            >
              Refresh tip status
            </Button>
          </Stack>
        </>
      )}
      {action.error && (
        <FeedbackAlert severity="error">{action.error}</FeedbackAlert>
      )}
    </Paper>
  );
}
export default function CustomerDeliveryPanel({ order }: { order: IOrder }) {
  const q = useCustomerData(fetchFleetOrder, order.id, 30000);
  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      {q.error && (
        <FeedbackAlert
          background
          severity="error"
          action={<Button onClick={q.refresh}>Retry</Button>}
        >
          {q.error}
        </FeedbackAlert>
      )}
      {q.loading && !q.data && (
        <Typography>Loading shipment movement…</Typography>
      )}
      {q.data && (
        <>
          <ShipmentOperations order={q.data} />
          <CustomerReceiptConfirmation order={q.data} onRefresh={q.refresh} />
          {q.data.status === "delivered" && (
            <TipPanel order={order} tip={q.data.tip} onRefresh={q.refresh} />
          )}
        </>
      )}
    </Box>
  );
}
