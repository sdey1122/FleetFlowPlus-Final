import FeedbackAlert from "../common/FeedbackAlert";
import { useFleetWorkflows } from "../../hooks/useWorkflowApi";
import { lazy, Suspense, useState, useEffect } from "react";
import {
  Paper,
  Box,
  Typography,
  Stack,
  Chip,
  Alert,
  Button,
  Divider,
  CircularProgress,
} from "@mui/material";
import { MapPin, Radio, Truck, Camera, Check, X } from "lucide-react";
import { dateTime, statusLabel, money } from "../../constants/shipment";
import { useFleetAction } from "../../hooks/useFleetAction";
import type { IFleetOrder } from "../../types/interface/IFleet";
const Map = lazy(() => import("./LiveFleetMap"));
const stages = [
  ["awaiting_dispatch", "Payment confirmed"],
  ["driver_assigned", "Assigned / loading"],
  ["picked_up", "Picked up"],
  ["in_transit", "Dispatched / in transit"],
  ["out_for_delivery", "Out for delivery"],
  ["delivery_review", "Handover confirmed"],
  ["delivered", "Delivered"],
] as const;
export default function ShipmentOperations({
  order,
  internal = false,
}: {
  order: IFleetOrder;
  internal?: boolean;
}) {
  const fleetApi = useFleetWorkflows();
  const op = order.operations;
  const loc = op?.liveLocation;
  const [photo, setPhoto] = useState("");
  const [now, setNow] = useState(Date.now());
  const action = useFleetAction();
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    setPhoto("");
  }, [order.id]);
  const ended = ["delivery_review", "delivered", "delivery_failed"].includes(
    order.status,
  );
  const fresh =
    !ended &&
    loc?.source !== "manual" &&
    loc?.at &&
    now - new Date(loc.at).getTime() < 60000;
  return (
    <Paper
      variant="outlined"
      sx={{ p: { xs: 2, md: 3 }, borderRadius: 3, display: "grid", gap: 2 }}
    >
      <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
        <Radio size={22} />
        <Typography variant="h6" fontWeight={850} sx={{ flex: 1 }}>
          Shipment movement
        </Typography>
        <Chip
          size="small"
          label={
            order.status === "delivered"
              ? statusLabel(order.status, order.deliveryTiming)
              : order.status === "delivery_failed"
                ? "Delivery failed"
                : order.status === "delivery_review"
                  ? "Handover reported"
                  : loc?.source === "manual"
                    ? "Manual location report"
                    : fresh
                      ? "GPS recently reported"
                      : loc
                        ? "Last known location"
                        : "Waiting for GPS"
          }
          color={
            order.status === "delivery_failed"
              ? "error"
              : order.status === "delivered" || fresh
                ? "success"
                : "default"
          }
        />
      </Stack>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "repeat(2,minmax(0,1fr))",
            md: "repeat(4,minmax(0,1fr))",
          },
          gap: 1,
        }}
      >
        {stages.map(([status, label], i) => {
          const failed = order.status === "delivery_failed";
          const current = stages.findIndex(
            ([s]) =>
              s === (failed ? op?.failure?.previousStatus : order.status),
          );
          const done = i < current || order.status === "delivered";
          const active = !failed && i === current && !done;
          const failedStage = failed && i === Math.max(0, current);
          return (
            <Box
              key={status}
              sx={{
                p: 1,
                borderRadius: 2,
                border: "1px solid",
                borderColor: failedStage
                  ? "error.main"
                  : done
                    ? "success.light"
                    : active
                      ? "#E98074"
                      : "divider",
                bgcolor: failedStage
                  ? "#FADBD8"
                  : done
                    ? "#edf5eb"
                    : active
                      ? "#EAE7DC"
                      : "transparent",
                display: "flex",
                gap: 1,
                alignItems: "center",
              }}
            >
              <Box
                sx={{
                  width: 25,
                  height: 25,
                  flexShrink: 0,
                  borderRadius: "50%",
                  display: "grid",
                  placeItems: "center",
                  border: "1px solid",
                  borderColor: failedStage
                    ? "error.main"
                    : done
                      ? "success.main"
                      : active
                        ? "#E85A4F"
                        : "divider",
                  color: failedStage
                    ? "error.main"
                    : done
                      ? "success.main"
                      : "text.secondary",
                }}
              >
                {failedStage ? (
                  <X size={15} />
                ) : done ? (
                  <Check size={15} />
                ) : active ? (
                  <CircularProgress
                    size={19}
                    thickness={4}
                    sx={{ color: "#E85A4F" }}
                  />
                ) : (
                  <Box
                    sx={{
                      width: 7,
                      height: 7,
                      borderRadius: "50%",
                      bgcolor: "divider",
                    }}
                  />
                )}
              </Box>
              <Typography
                variant="caption"
                fontWeight={active || done ? 800 : 500}
              >
                {label}
              </Typography>
            </Box>
          );
        })}
      </Box>
      {order.status === "delivery_failed" && (
        <Alert severity="error" icon={<X size={20} />}>
          Delivery failed{op?.failure?.reason ? ` — ${op.failure.reason}` : ""}.{" "}
          {order.refund
            ? `${money(order.refund.amount)} refunded to wallet.`
            : ""}
        </Alert>
      )}
      <Suspense fallback={<Typography>Opening map…</Typography>}>
        <Map order={order} />
      </Suspense>
      {loc?.at && (
        <Typography variant="caption" color="text.secondary">
          {loc.source === "manual"
            ? "Last manual report (not GPS)"
            : "Last GPS"}
          : {dateTime(loc.at)} IST
          {loc.source !== "manual" && loc.accuracy !== undefined
            ? ` - accuracy ±${Math.round(loc.accuracy)} m`
            : ""}
          {loc.label ? ` - ${loc.label}` : ""}.{" "}
          {ended
            ? "Tracking ended for this parcel."
            : loc.source === "manual"
              ? "Self-reported position is retained until another report or explicit GPS resume."
              : fresh
                ? ""
                : "Location may be stale."}
        </Typography>
      )}
      {!loc && (
        <Alert severity="info">
          No driver location has been reported for this shipment yet. The map
          shows the booked endpoints and any calculated route, not a simulated
          vehicle.
        </Alert>
      )}
      {op?.vehicleSnapshot && (
        <Stack direction="row" gap={1} alignItems="center">
          <Truck size={20} />
          <Typography>
            {op.vehicleSnapshot.registration} - {op.driverName}
          </Typography>
        </Stack>
      )}
      {internal && op?.plan && (
        <Typography variant="body2">
          {(op.plan.loadCount || 1) > 1
            ? `Combined vehicle fuel plan - ${op.plan.loadCount} parcels`
            : "Vehicle fuel plan"}
          : {op.plan.distanceKm} km - Estimated fuel {op.plan.estimatedLitres} L
          - Reserve {op.plan.reserveLitres} L
        </Typography>
      )}
      {internal && op?.plan?.needsRefuel && (
        <Alert severity="warning">
          Planned additional fuel: {op.plan.additionalLitres} L - Minimum
          estimated top-ups: {op.plan.estimatedRefuelStops} - Dispatcher
          planned: {op.plan.plannedRefuelStops ?? op.plan.estimatedRefuelStops}{" "}
          - Internal fuel purchase estimate{" "}
          {money(op.plan.estimatedRefuelCost ?? 0)}.{" "}
          {op.plan.preDepartureRefuel ? "Refuel before departure. " : ""}
          Customer invoice remains unchanged.
        </Alert>
      )}
      {op?.deliveryWindow && (
        <Alert severity="info">
          Estimated delivery: {dateTime(op.deliveryWindow.earliestAt)} –{" "}
          {dateTime(op.deliveryWindow.latestAt)} IST (
          {op.deliveryWindow.minDays}–{op.deliveryWindow.maxDays} days from
          assignment). Actual handover may occur earlier.
        </Alert>
      )}
      {op?.handoverAt && (
        <Typography variant="body2">
          Driver confirmed handover: {dateTime(op.handoverAt)} IST
        </Typography>
      )}
      {op?.customerReceivedAt && (
        <Chip
          label={`Customer confirmed receipt - ${dateTime(op.customerReceivedAt)} IST`}
          color="success"
          sx={{ justifySelf: "start" }}
        />
      )}
      {op?.approval && (
        <Alert severity="success">
          {op.approval.mode === "early"
            ? "Delivered ahead of schedule — dispatcher confirmed"
            : "Delivery approved by dispatcher"}
          {op.approval.reason ? ` - ${op.approval.reason}` : ""} -{" "}
          {dateTime(op.approval.at)} IST
        </Alert>
      )}
      {internal && op?.refuelCount !== undefined && (
        <Typography variant="body2">
          Reported refuelling stops: {op.refuelCount} - No extra customer
          charge.
        </Typography>
      )}
      {op?.inspection && (
        <Box sx={{ display: "grid", gap: 1 }}>
          <Divider />
          <Typography fontWeight={800}>Parcel inspection</Typography>
          <Typography variant="body2">
            {statusLabel(op.inspection.condition)} - {op.inspection.weight} kg -{" "}
            {op.inspection.length} × {op.inspection.width} ×{" "}
            {op.inspection.height} cm
          </Typography>
          <Typography variant="body2">{op.inspection.description}</Typography>
          {op.inspection.hasImage && (
            <Button
              startIcon={<Camera size={17} />}
              disabled={action.busy}
              onClick={() =>
                void action.run(async () =>
                  setPhoto((await fleetApi.image(order.id)).imageData),
                )
              }
            >
              View inspection photograph
            </Button>
          )}
          {action.error && (
            <FeedbackAlert severity="error">{action.error}</FeedbackAlert>
          )}
          {photo && (
            <Box
              component="img"
              src={photo}
              alt="Dispatcher parcel inspection"
              sx={{ maxWidth: "100%", maxHeight: 320, objectFit: "contain" }}
            />
          )}
        </Box>
      )}
      {op?.events?.map((e, i) => (
        <Stack key={e.at + i} direction="row" gap={1} alignItems="start">
          <MapPin size={18} />
          <Box>
            <Typography fontWeight={700}>
              {statusLabel(e.type || "stop")} - {dateTime(e.at)} IST
            </Typography>
            <Typography variant="body2">
              {e.note}
              {e.locationUnreported
                ? " - Manual report (GPS not recorded)"
                : ""}
              {internal && e.fuelLitres !== undefined
                ? ` - ${e.fuelLitres} L`
                : ""}
            </Typography>
          </Box>
        </Stack>
      ))}
      {order.status === "delivered" && internal && (
        <Alert severity="success">
          Delivered {op?.deliveredAt ? dateTime(op.deliveredAt) + " IST" : ""}.
          Final fuel {op?.finalFuel ?? "—"} L. Driver trip earning{" "}
          {money(op?.driverEarning || 0)}.
        </Alert>
      )}
    </Paper>
  );
}
