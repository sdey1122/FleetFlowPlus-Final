import { dispatchPath } from "../../services/helper/dispatchScope";
import FeedbackAlert from "../../components/common/FeedbackAlert";
import { confirmModal } from "../../services/helper/feedback";
import { useFleetWorkflows } from "../../hooks/useWorkflowApi";
import {
  fetchDispatchCandidates,
  fetchFleetOverview,
} from "../../redux/thunks/fleetThunks";
import { useState, lazy, Suspense } from "react";
import {
  Box,
  Paper,
  Typography,
  Button,
  TextField,
  Alert,
  MenuItem,
  Chip,
  Divider,
} from "@mui/material";
import { useCustomerData } from "../../hooks/useCustomerData";
import { useFleetAction } from "../../hooks/useFleetAction";
import {
  FleetHero,
  OrderCard,
  VehicleCard,
} from "../../components/fleet/FleetCards";
import type {
  IQueueOrder,
  IInspection,
  IRoadFuelPlan,
} from "../../types/interface/IFleet";
import { dateTime } from "../../constants/shipment";
import { Link } from "react-router-dom";
import { fleetDistance } from "../../services/helper/fleetDistance";
const CandidateMap = lazy(
  () => import("../../components/fleet/DispatchCandidateMap"),
);
function Workbench({
  order,
  onDone,
}: {
  order: IQueueOrder;
  onDone: () => void;
}) {
  const fleetApi = useFleetWorkflows();
  const action = useFleetAction();
  const old = order.operations?.inspection;
  const [inspection, setInspection] = useState<IInspection>(
    old || {
      description: "",
      condition: "good",
      weight: order.shipment.weight,
      length: order.shipment.length,
      width: order.shipment.width,
      height: order.shipment.height,
    },
  );
  const [saved, setSaved] = useState(!!old);
  const [photoError, setPhotoError] = useState("");
  const [vehicle, setVehicle] = useState(""),
    [driver, setDriver] = useState("");
  const [road, setRoad] = useState<IRoadFuelPlan>();
  const [refuelConfirmed, setRefuelConfirmed] = useState(false);
  const [planned, setPlanned] = useState(0);
  const q = useCustomerData(fetchDispatchCandidates, order.id, 30000);
  const selected = q.data?.vehicles.find((v) => v.id === vehicle);
  const canChoose = (d: NonNullable<typeof q.data>["drivers"][number]) =>
    selected?.assignedDriverId
      ? d.id === selected.assignedDriverId
      : !d.activeVehicleId;
  const selectDriver = q.data?.drivers.find(
    (d) => d.id === driver && canChoose(d),
  );
  const rankedDrivers = (q.data?.drivers || [])
    .filter((d) =>
      selected?.assignedDriverId
        ? d.id === selected.assignedDriverId
        : !d.activeVehicleId,
    )
    .map((d) => ({
      ...d,
      vehicleDistance:
        d.fresh && selected
          ? fleetDistance(d.location, selected.location)
          : null,
    }))
    .sort(
      (a, b) =>
        ((selected ? a.vehicleDistance : a.distanceToPickup) ?? Infinity) -
        ((selected ? b.vehicleDistance : b.distanceToPickup) ?? Infinity),
    );
  const change = (patch: Partial<IInspection>) => {
    setSaved(false);
    setRoad(undefined);
    setRefuelConfirmed(false);
    setInspection((v) => ({ ...v, ...patch }));
  };
  return (
    <Paper
      variant="outlined"
      sx={{ p: { xs: 2, md: 3 }, borderRadius: 3, display: "grid", gap: 3 }}
    >
      <OrderCard o={order} />
      <Typography variant="h6" fontWeight={850}>
        Parcel inspection
      </Typography>
      <Box
        component="form"
        sx={{ display: "grid", gap: 2 }}
        onSubmit={async (e) => {
          e.preventDefault();
          const body = {
            description: inspection.description,
            condition: inspection.condition,
            weight: inspection.weight,
            length: inspection.length,
            width: inspection.width,
            height: inspection.height,
            ...(inspection.imageData
              ? { imageData: inspection.imageData }
              : {}),
          };
          const ok = await action.run(
            () => fleetApi.inspect(order.id, body),
            "Inspection saved",
          );
          if (ok) {
            setSaved(true);
            setRoad(undefined);
            setRefuelConfirmed(false);
            q.refresh();
          }
        }}
      >
        <TextField
          required
          multiline
          minRows={2}
          label="Submitted parcel details"
          value={inspection.description}
          onChange={(e) => change({ description: e.target.value })}
        />
        <TextField
          select
          label="Packaging condition"
          value={inspection.condition}
          onChange={(e) =>
            change({ condition: e.target.value as IInspection["condition"] })
          }
        >
          <MenuItem value="good">Good</MenuItem>
          <MenuItem value="damaged">Damaged</MenuItem>
          <MenuItem value="inadequate">Inadequate</MenuItem>
        </TextField>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4,1fr)" },
            gap: 1.5,
          }}
        >
          {(["weight", "length", "width", "height"] as const).map((k) => (
            <TextField
              key={k}
              required
              label={`${k} (${k === "weight" ? "kg" : "cm"})`}
              type="number"
              value={inspection[k]}
              onChange={(e) => change({ [k]: Number(e.target.value) })}
              slotProps={{
                htmlInput: {
                  min: 0.01,
                  max: k === "weight" ? 100 : 250,
                  step: "any",
                },
              }}
            />
          ))}
        </Box>
        <Button
          component="label"
          variant="outlined"
          sx={{ justifySelf: "start" }}
        >
          Optional parcel photograph (≤600 KB)
          <input
            hidden
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              if (
                f.size > 600 * 1024 ||
                !["image/jpeg", "image/png", "image/webp"].includes(f.type)
              ) {
                setPhotoError("Use JPEG, PNG or WebP up to 600 KB.");
                return;
              }
              setPhotoError("");
              const reader = new FileReader();
              reader.onload = () =>
                change({ imageData: String(reader.result) });
              reader.readAsDataURL(f);
            }}
          />
        </Button>
        {photoError && (
          <FeedbackAlert severity="error">{photoError}</FeedbackAlert>
        )}
        {inspection.imageData && (
          <Box
            component="img"
            src={inspection.imageData}
            alt="Parcel preview"
            sx={{
              maxHeight: 180,
              maxWidth: "100%",
              objectFit: "contain",
              justifySelf: "start",
            }}
          />
        )}
        {saved && (
          <Chip
            label="Inspection saved"
            color="success"
            sx={{ justifySelf: "start" }}
          />
        )}
        <Button type="submit" variant="contained" disabled={action.busy}>
          Save parcel inspection
        </Button>
      </Box>
      <Divider />
      <Typography variant="h6" fontWeight={850}>
        Choose a vehicle
      </Typography>
      <Alert severity="info">
        Ranked by approximate straight-line distance to pickup. Fuel preview is
        approximate; the server reuses the booked road route and estimates
        travel to pickup before assignment. Vehicles can carry several parcels
        from the same pickup before departure.
      </Alert>
      {q.error && (
        <FeedbackAlert background severity="error">
          {q.error}
        </FeedbackAlert>
      )}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" },
          gap: 2,
        }}
      >
        {q.data?.vehicles.map((v) => (
          <VehicleCard key={v.id} v={v}>
            <Typography variant="body2">
              {v.distanceToPickup?.toFixed(1)} km from pickup -{" "}
              {v.plan?.estimatedLitres} L estimated + {v.plan?.reserveLitres} L
              reserve
            </Typography>
            <Typography variant="caption">
              {v.loadCount ? `${v.loadCount} parcel(s) already staged - ` : ""}
              Combined payload: {v.payloadKg ?? order.shipment.weight} /{" "}
              {v.capacityKg} kg
            </Typography>
            <Chip
              size="small"
              color={
                v.capacityOk && !v.plan?.needsRefuel ? "success" : "warning"
              }
              label={
                v.capacityOk
                  ? v.plan?.needsRefuel
                    ? "Refuelling planned"
                    : "Fuel preview OK"
                  : "Payload too small"
              }
            />
            <Button
              variant={vehicle === v.id ? "contained" : "outlined"}
              disabled={!v.capacityOk}
              onClick={() => {
                setVehicle(v.id);
                setDriver(v.assignedDriverId || "");
                setRoad(undefined);
                setRefuelConfirmed(false);
              }}
            >
              {vehicle === v.id
                ? "Selected"
                : v.loadCount
                  ? "Add to vehicle load"
                  : "Select vehicle"}
            </Button>
          </VehicleCard>
        ))}
      </Box>
      {!q.data?.vehicles.length && (
        <Typography>
          No eligible idle or pre-departure vehicles at this pickup.{" "}
          <Link to={dispatchPath("vehicles")}>Manage your fleet</Link>.
        </Typography>
      )}
      {selected && (
        <Paper
          variant="outlined"
          sx={{ p: 2, borderRadius: 2, display: "grid", gap: 1 }}
        >
          <Typography fontWeight={800}>Combined journey fuel plan</Typography>
          <Button
            variant="outlined"
            disabled={!saved || action.busy}
            onClick={() =>
              void action.run(async () => {
                setRefuelConfirmed(false);
                {
                  const result = await fleetApi.plan(order.id, selected.id);
                  setRoad(result);
                  setPlanned(result.estimatedRefuelStops || 0);
                }
              })
            }
          >
            Calculate road distance & fuel
          </Button>
          {road && (
            <Alert severity={road.feasible ? "success" : "warning"}>
              {road.deadheadKm} km to pickup - {road.shipmentKm} km for this
              parcel - {road.distanceKm} km combined planning distance.
              Estimated fuel {road.estimatedLitres} L; reserve{" "}
              {road.reserveLitres} L; required {road.requiredLitres} L;
              projected remaining {road.remainingLitres} L.
            </Alert>
          )}
          {road && (
            <>
              {road.deadheadEstimated && (
                <Alert severity="warning">
                  Pickup leg uses a straight-line estimate × 1.5 because road
                  routing was unavailable. Verify actual route and fuel before
                  departure.
                </Alert>
              )}
              {(road.loadCount ?? 1) > 1 && (
                <Alert severity="info">
                  Combined fuel estimate for {road.loadCount} parcels uses
                  return-to-pickup legs between destinations. This is a planning
                  estimate, not an optimized delivery route.
                </Alert>
              )}
              <Typography variant="body2">
                Additional fuel to purchase: {road.additionalLitres ?? 0} L -
                Estimated refuelling stops: {road.estimatedRefuelStops ?? 0} -
                Maximum leg: {road.maxLegKm ?? "—"} km
              </Typography>
              <Typography variant="body2">
                Estimated journey fuel cost: ₹
                {((road.estimatedFuelCost ?? 0) / 100).toFixed(2)} - Additional
                fuel purchase: ₹
                {((road.estimatedRefuelCost ?? 0) / 100).toFixed(2)} (internal
                estimate, not an extra customer charge).
              </Typography>
              <Typography variant="body2">
                Prepaid surcharge on customer invoice: ₹
                {((road.prepaidFuelSurcharge ?? 0) / 100).toFixed(2)}.
              </Typography>
              {road.needsRefuel && (
                <Alert severity="warning">
                  {road.preDepartureRefuel ? "Refuel before departure. " : ""}
                  Confirm fuel stations are available within the vehicle range.
                  Estimated stop count is a planning minimum, not a verified
                  station itinerary.
                </Alert>
              )}
              {road.needsRefuel && (
                <TextField
                  type="number"
                  label={`Planned refuels (minimum ${road.estimatedRefuelStops || 0})`}
                  value={planned}
                  onChange={(e) => {
                    setPlanned(Number(e.target.value));
                    setRefuelConfirmed(false);
                  }}
                  slotProps={{
                    htmlInput: { min: road.estimatedRefuelStops || 0, step: 1 },
                  }}
                />
              )}{" "}
              {road.needsRefuel && (
                <Box
                  component="label"
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={refuelConfirmed}
                    onChange={(e) => setRefuelConfirmed(e.target.checked)}
                  />
                  I confirm the refuelling plan and station availability.
                </Box>
              )}
            </>
          )}
        </Paper>
      )}
      <Typography variant="h6" fontWeight={850}>
        Designate a driver
      </Typography>
      <Suspense fallback={<Typography>Opening candidate map…</Typography>}>
        <CandidateMap
          pickup={order.shipment.pickup}
          vehicle={selected}
          drivers={q.data?.drivers || []}
          selectedDriver={driver}
          onSelectDriver={setDriver}
        />
      </Suspense>
      <Alert severity="info">
        Drivers are ranked by straight-line proximity to{" "}
        {selected ? "the selected vehicle" : "the pickup"}. Manual locations are
        self-reported and valid for 12 hours; GPS reports for 15 minutes. Green
        markers can be selected; red markers are busy, stale or incompatible.
      </Alert>
      <TextField
        select
        label="Eligible drivers (nearest first)"
        value={driver}
        onChange={(e) => setDriver(e.target.value)}
      >
        <MenuItem value="">Select driver</MenuItem>
        {rankedDrivers.map((d) => (
          <MenuItem
            key={d.id}
            value={d.id}
            disabled={!d.fresh && selected?.assignedDriverId !== d.id}
          >
            {d.name} —{" "}
            {d.fresh
              ? d.location?.source === "manual"
                ? "Manual"
                : "GPS"
              : "No recent location"}
            {d.distanceToPickup !== null
              ? ` - ${d.distanceToPickup.toFixed(1)} km to pickup`
              : ""}
            {d.vehicleDistance !== null
              ? ` - ${d.vehicleDistance.toFixed(1)} km to vehicle`
              : ""}
          </MenuItem>
        ))}
      </TextField>
      {selectDriver?.location?.at && (
        <Typography variant="caption">
          Last {selectDriver.location.source === "manual" ? "manual" : "GPS"}{" "}
          report {dateTime(selectDriver.location.at)} IST
        </Typography>
      )}
      {selectDriver?.fresh && selectDriver.location?.source === "manual" && (
        <Alert severity="info">
          Self-reported available location:{" "}
          {selectDriver.location.label || "Map pin"}. Confirm the driver can
          reach the selected vehicle.
        </Alert>
      )}
      {selectDriver &&
        !selectDriver.fresh &&
        selected?.assignedDriverId !== driver && (
          <Alert severity="warning">
            Ask this driver to save a fresh GPS or manual available location
            before assignment.
          </Alert>
        )}
      {action.error && (
        <FeedbackAlert severity="error">{action.error}</FeedbackAlert>
      )}
      <Button
        variant="contained"
        size="medium"
        sx={{ justifySelf: "end", px: 3, minHeight: 40, borderRadius: 2 }}
        disabled={
          !saved ||
          inspection.condition !== "good" ||
          !selected ||
          !selectDriver ||
          (!selectDriver.fresh && selected?.assignedDriverId !== driver) ||
          !road?.feasible ||
          (road.needsRefuel &&
            (!refuelConfirmed ||
              !Number.isInteger(planned) ||
              planned < (road.estimatedRefuelStops || 0) ||
              !Number.isSafeInteger(planned))) ||
          action.busy
        }
        onClick={async () => {
          if (
            await action.run(
              () =>
                fleetApi.assign(
                  order.id,
                  vehicle,
                  driver,
                  refuelConfirmed,
                  road?.needsRefuel ? planned : undefined,
                ),
              "Parcel added to vehicle load",
            )
          )
            onDone();
        }}
      >
        {action.busy ? "Processing…" : "Add parcel to vehicle load"}
      </Button>
      {saved && (
        <Button
          color="secondary"
          disabled={action.busy}
          onClick={async () => {
            if (
              await confirmModal(
                "Return this shipment to the shared queue? The inspection will be cleared.",
              )
            ) {
              if (
                await action.run(
                  () => fleetApi.release(order.id),
                  "Shipment returned to queue",
                )
              )
                onDone();
            }
          }}
        >
          Return to shared queue
        </Button>
      )}
      {saved && (
        <Button
          component={Link}
          to={dispatchPath(`orders/${order.id}`)}
          color="secondary"
          size="small"
          sx={{ justifySelf: "start" }}
        >
          Open inspected shipment details
        </Button>
      )}
    </Paper>
  );
}
export default function DispatchQueuePage() {
  const q = useCustomerData(fetchFleetOverview, undefined, 30000);
  const [id, setId] = useState("");
  const selected = q.data?.queue.find((o) => o.id === id);
  return (
    <Box sx={{ display: "grid", gap: 3 }}>
      <FleetHero
        kicker="PAID SHIPMENTS"
        title="Dispatch queue"
        description="Inspect parcels and build a vehicle load before departure. Compare payload, fuel plans and nearby drivers."
      />
      {q.error && (
        <FeedbackAlert background severity="error">
          {q.error}
        </FeedbackAlert>
      )}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            xl: "minmax(260px,1fr) minmax(0,2fr)",
          },
          gap: 2,
          alignItems: "start",
        }}
      >
        <Box sx={{ display: "grid", gap: 2 }}>
          {q.data?.queue.map((o) => (
            <Box
              key={o.id}
              sx={{
                display: "grid",
                gap: 1.25,
                p: 1,
                borderRadius: 3,
                border: "1px solid",
                borderColor: id === o.id ? "primary.main" : "divider",
              }}
            >
              <OrderCard o={o} />
              <Button
                size="small"
                sx={{
                  justifySelf: "end",
                  px: 2.5,
                  minHeight: 36,
                  borderRadius: 2,
                }}
                variant={id === o.id ? "contained" : "outlined"}
                onClick={() => setId(o.id)}
              >
                Inspect & assign
              </Button>
            </Box>
          ))}
          {!q.data?.queue.length && !q.loading && (
            <Alert severity="info">
              No paid shipments waiting for dispatch.
            </Alert>
          )}
        </Box>
        {selected && (
          <Workbench
            key={selected.id}
            order={selected}
            onDone={() => {
              setId("");
              q.refresh();
            }}
          />
        )}
      </Box>
    </Box>
  );
}
