import FeedbackAlert from "../../components/common/FeedbackAlert";
import { confirmModal } from "../../services/helper/feedback";
import { useFleetWorkflows } from "../../hooks/useWorkflowApi";
import { fetchFleetOrder } from "../../redux/thunks/fleetThunks";
import DriverFailureReport from "../../components/fleet/DriverFailureReport";
import { lazy, Suspense, useState } from "react";
import type { IPlace } from "../../types/interface/IPlace";
const ManualLocationDialog = lazy(
  () => import("../../components/fleet/ManualDriverLocationDialog"),
);
import { useParams, Link } from "react-router-dom";
import {
  Box,
  Paper,
  Button,
  Typography,
  Alert,
  TextField,
  MenuItem,
  Stack,
  FormControlLabel,
  Checkbox,
} from "@mui/material";
import { MapPin, PackageCheck } from "lucide-react";
import { useCustomerData } from "../../hooks/useCustomerData";
import { useFleetAction } from "../../hooks/useFleetAction";
import { OrderCard } from "../../components/fleet/FleetCards";
import ShipmentOperations from "../../components/fleet/ShipmentOperations";
import { getGps } from "../../components/fleet/DriverLocationControl";
import type { IFleetOrder, TripAction } from "../../types/interface/IFleet";
import { money } from "../../constants/shipment";
const transitions: Record<string, { value: TripAction; label: string }[]> = {
  driver_assigned: [{ value: "pickup", label: "Confirm parcel pickup" }],
  picked_up: [{ value: "depart", label: "Start journey (all loaded parcels)" }],
  in_transit: [
    { value: "stop", label: "Record intermediate stop" },
    { value: "out_for_delivery", label: "Out for delivery" },
  ],
};
function TripReport({
  o,
  onDone,
  delivery = false,
}: {
  o: IFleetOrder;
  onDone: () => void;
  delivery?: boolean;
}) {
  const fleetApi = useFleetWorkflows();
  const options = (transitions[o.status] || []).filter(
    (x) => x.value !== "stop" || (o.operations?.stops?.length || 0) < 5,
  );
  const [event, setEvent] = useState<TripAction | "">(options[0]?.value || "");
  const [eventId, setEventId] = useState(() => crypto.randomUUID());
  const [fuel, setFuel] = useState(
    String(o.vehicleFuel?.fuelLitres ?? o.operations?.initialFuel ?? ""),
  );
  const [note, setNote] = useState(""),
    [recipient, setRecipient] = useState("");
  const [refuelCount, setRefuelCount] = useState(
    String(o.operations?.refuelCount ?? 0),
  );
  const [manual, setManual] = useState(false);
  const serverManual = o.operations?.liveLocation?.source === "manual";
  const [manualPin, setManualPin] = useState<IPlace | undefined>();
  const [mapOpen, setMapOpen] = useState(false);
  const useManual = serverManual || manual || !!manualPin;
  const action = useFleetAction();
  const selected: TripAction | undefined = delivery
    ? "deliver"
    : options.some((x) => x.value === event)
      ? (event as TripAction)
      : options[0]?.value;
  if (!selected || (delivery && o.status !== "out_for_delivery")) return null;
  return (
    <Paper
      component="form"
      variant="outlined"
      sx={{
        p: { xs: 2, md: 3 },
        borderRadius: 3,
        display: "grid",
        gap: 2,
        borderColor: delivery ? "#E98074" : undefined,
      }}
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          delivery &&
          !(await confirmModal(
            "Confirm that the parcel has actually been handed over? The dispatcher must approve final delivery.",
          ))
        )
          return;
        const ok = await action.run(
          async () => {
            if (manualPin)
              window.dispatchEvent(new Event("fleetflow:pause-gps"));
            const location = useManual ? undefined : await getGps();
            await fleetApi.progress(o.id, {
              eventId,
              event: selected,
              fuelLitres: Number(fuel),
              refuelCount: Number(refuelCount),
              note,
              ...(location
                ? { location }
                : {
                    manualReport: true,
                    ...(manualPin ? { manualLocation: manualPin } : {}),
                  }),
              ...(delivery ? { recipient } : {}),
            });
          },
          delivery
            ? "Handover confirmed — awaiting dispatcher approval"
            : "Shipment progress saved",
        );
        if (ok) {
          setEventId(crypto.randomUUID());
          setNote("");
          setRecipient("");
          setManualPin(undefined);
          onDone();
        }
      }}
    >
      <Stack direction="row" gap={1} alignItems="center">
        {delivery && <PackageCheck color="#A6342C" />}
        <Typography variant="h6" fontWeight={850}>
          {delivery ? "Complete delivery" : "Report trip progress"}
        </Typography>
      </Stack>
      <Alert severity="info">
        {delivery
          ? "Confirm actual handover now. No waiting period is required. The dispatcher can finalize an early delivery."
          : "Only report while safely stopped. Up to five intermediate stops; direct journeys may have none."}
      </Alert>
      {!delivery && (
        <TextField
          select
          label="Next action"
          value={selected}
          onChange={(e) => setEvent(e.target.value as TripAction)}
        >
          {options.map((x) => (
            <MenuItem key={x.value} value={x.value}>
              {x.label}
            </MenuItem>
          ))}
        </TextField>
      )}
      <Typography variant="body2">
        Last recorded tank:{" "}
        {o.vehicleFuel?.fuelLitres ?? o.operations?.initialFuel ?? "—"} L /{" "}
        {o.vehicleFuel?.tankLitres ??
          o.operations?.vehicleSnapshot?.tankLitres ??
          "—"}{" "}
        L
      </Typography>
      <TextField
        required
        type="number"
        label="Actual remaining fuel (litres)"
        value={fuel}
        onChange={(e) => setFuel(e.target.value)}
        slotProps={{
          htmlInput: {
            min: 0,
            max:
              o.vehicleFuel?.tankLitres ??
              o.operations?.vehicleSnapshot?.tankLitres,
            step: "any",
          },
        }}
      />
      <TextField
        required
        type="number"
        label="Total refuelling stops during trip"
        value={refuelCount}
        onChange={(e) => setRefuelCount(e.target.value)}
        slotProps={{
          htmlInput: { min: o.operations?.refuelCount ?? 0, step: 1 },
        }}
        helperText="Count only. Customer invoice and driver commission never change."
      />
      {delivery && (
        <TextField
          required
          label="Recipient who accepted the parcel"
          value={recipient}
          onChange={(e) => setRecipient(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 80 } }}
        />
      )}
      <TextField
        required
        multiline
        minRows={2}
        label={delivery ? "Delivery handover report" : "Progress / stop report"}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        slotProps={{ htmlInput: { maxLength: 300 } }}
      />
      <FormControlLabel
        control={
          <Checkbox
            checked={useManual}
            disabled={serverManual}
            onChange={(e) => {
              setManual(e.target.checked);
              if (!e.target.checked) setManualPin(undefined);
            }}
          />
        }
        label="Use manual location / report without GPS"
      />
      <Button
        type="button"
        variant="outlined"
        startIcon={<MapPin size={17} />}
        disabled={action.busy}
        onClick={() => {
          window.dispatchEvent(new Event("fleetflow:pause-gps"));
          setMapOpen(true);
        }}
        sx={{ justifySelf: "start", borderRadius: 2 }}
      >
        {manualPin
          ? "Change selected location"
          : "Select manual stop / delivery location"}
      </Button>
      {useManual && (
        <Alert
          severity={
            manualPin || o.operations?.liveLocation?.source === "manual"
              ? "info"
              : "warning"
          }
        >
          {manualPin
            ? `Selected: ${manualPin.label}. The pin will be saved with this report.`
            : o.operations?.liveLocation?.source === "manual"
              ? `Using last self-reported pin: ${o.operations.liveLocation.label || "Map location"}. Select a new pin if you have moved, or resume GPS using the controls above.`
              : "No new location will be recorded unless you select a pin. The last known map location is retained."}
        </Alert>
      )}
      {mapOpen && (
        <Suspense fallback={<Typography>Opening map…</Typography>}>
          <ManualLocationDialog
            trip
            selectOnly
            previous={manualPin || o.operations?.liveLocation}
            onClose={() => setMapOpen(false)}
            onSaved={(p) => {
              setManualPin({
                lat: p.lat,
                lon: p.lon,
                label: p.label || "Self-reported map pin",
              });
              setManual(true);
              setMapOpen(false);
            }}
          />
        </Suspense>
      )}
      {action.error && (
        <FeedbackAlert severity="error">{action.error}</FeedbackAlert>
      )}
      <Button
        type="submit"
        variant="contained"
        disabled={
          action.busy ||
          !fuel ||
          note.trim().length < 3 ||
          (delivery && recipient.trim().length < 2)
        }
      >
        {action.busy
          ? "Saving…"
          : delivery
            ? "Confirm delivery complete"
            : "Save progress & fuel"}
      </Button>
    </Paper>
  );
}
export default function DriverTripDetailPage() {
  const { id = "" } = useParams();
  const q = useCustomerData(fetchFleetOrder, id, 30000);
  const o = q.data;
  return (
    <Box sx={{ display: "grid", gap: 3 }}>
      <Button component={Link} to="/driver/trips" sx={{ justifySelf: "start" }}>
        Back to trips
      </Button>
      {q.error && (
        <FeedbackAlert background severity="error">
          {q.error}
        </FeedbackAlert>
      )}
      {q.loading && !o && <Typography>Loading assignment…</Typography>}
      {o && (
        <>
          <OrderCard o={o} />
          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
            <Typography variant="h6" fontWeight={850}>
              Shipment manifest
            </Typography>
            <Stack
              direction={{ xs: "column", md: "row" }}
              gap={3}
              sx={{ mt: 2 }}
            >
              <Box sx={{ flex: 1 }}>
                <Typography fontWeight={800}>Pickup / sender</Typography>
                <Typography>
                  {o.shipment.senderName} - {o.shipment.senderPhone}
                </Typography>
                <Typography>{o.shipment.pickupAddress}</Typography>
              </Box>
              <Box sx={{ flex: 1 }}>
                <Typography fontWeight={800}>Delivery / recipient</Typography>
                <Typography>
                  {o.shipment.recipientName} - {o.shipment.recipientPhone}
                </Typography>
                <Typography>{o.shipment.deliveryAddress}</Typography>
              </Box>
            </Stack>
            <Typography variant="body2" sx={{ mt: 2 }}>
              {o.shipment.description} -{" "}
              {o.shipment.instructions || "No extra instructions"}
            </Typography>
            <Typography fontWeight={800} sx={{ mt: 1 }}>
              Trip earning:{" "}
              {money(
                o.status === "delivery_failed"
                  ? 0
                  : o.operations?.driverEarning ||
                      Math.round(o.price.delivery * 0.1),
              )}{" "}
              {o.status === "delivery_failed"
                ? "not credited"
                : o.status === "delivered"
                  ? "recorded"
                  : "estimated on completion"}
            </Typography>
            {o.tip?.status === "paid" && (
              <Typography variant="body2">
                Verified tip: {money(o.tip.amount)} - Combined earnings:{" "}
                {money((o.operations?.driverEarning || 0) + o.tip.amount)}
              </Typography>
            )}
          </Paper>
          {o.status === "delivery_review" && (
            <Alert severity="info">
              Handover reported. Awaiting dispatcher approval. Customer
              confirmation is optional; earnings are credited after approval.
            </Alert>
          )}
          {o.status === "delivered" && (
            <Alert severity="success">
              Delivery finalized and trip earnings recorded. Vehicle remains
              reserved if other parcels are active.
            </Alert>
          )}
          <TripReport
            key={`${o.id}:${o.status}:${o.operations?.stops?.length || 0}:${o.operations?.refuelCount || 0}:${o.vehicleFuel?.fuelUpdatedAt || ""}`}
            o={o}
            onDone={q.refresh}
          />
          {o.status === "out_for_delivery" ? (
            <TripReport
              key={`${o.id}:delivery:${o.operations?.refuelCount || 0}:${o.vehicleFuel?.fuelUpdatedAt || ""}`}
              o={o}
              onDone={q.refresh}
              delivery
            />
          ) : (
            !["delivered", "delivery_review", "delivery_failed"].includes(
              o.status,
            ) && (
              <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
                <Typography fontWeight={800}>Complete delivery</Typography>
                <Typography variant="body2" color="text.secondary">
                  Available after marking the shipment out for delivery.
                </Typography>
                <Button disabled>Confirm delivery complete</Button>
              </Paper>
            )
          )}
          <DriverFailureReport order={o} onRefresh={q.refresh} />
          <ShipmentOperations order={o} internal />
        </>
      )}
    </Box>
  );
}
