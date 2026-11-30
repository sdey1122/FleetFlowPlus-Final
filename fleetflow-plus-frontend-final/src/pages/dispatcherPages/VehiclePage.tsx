import FeedbackAlert from "../../components/common/FeedbackAlert";
import { useFleetWorkflows } from "../../hooks/useWorkflowApi";
import { fetchFleetOverview } from "../../redux/thunks/fleetThunks";
import { useState } from "react";
import {
  Box,
  Typography,
  Button,
  TextField,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from "@mui/material";
import { FleetHero, VehicleCard } from "../../components/fleet/FleetCards";
import { useCustomerData } from "../../hooks/useCustomerData";
import { useFleetAction } from "../../hooks/useFleetAction";
import PlaceField from "../../components/journey/PlaceField";
import type { IPlace } from "../../types/interface/IPlace";
import type { IVehicle } from "../../types/interface/IFleet";
import { dateTime } from "../../constants/shipment";
export default function VehiclePage() {
  const fleetApi = useFleetWorkflows();
  const q = useCustomerData(fetchFleetOverview, undefined, 30000);
  const action = useFleetAction(true);
  const [open, setOpen] = useState(false);
  const [branch, setBranch] = useState<IPlace | null>(null);
  const [edit, setEdit] = useState<IVehicle | null>(null);
  const [moving, setMoving] = useState<IVehicle | null>(null);
  const [position, setPosition] = useState<IPlace | null>(null);
  const [positionNote, setPositionNote] = useState("");
  const [form, setForm] = useState({
    registration: "",
    name: "",
    capacityKg: "100",
    tankLitres: "50",
    fuelLitres: "30",
    kmPerLitre: "12",
  });
  const [reading, setReading] = useState({
    fuelLitres: "",
    tankLitres: "",
    kmPerLitre: "",
    note: "",
  });
  const vehicles = q.data?.vehicles || [];
  return (
    <Box sx={{ display: "grid", gap: 3 }}>
      <FleetHero
        kicker="FLEET REGISTER"
        title="Vehicles & fuel readiness"
        description="Register one to five vehicles. Keep tank readings, capacity and mileage current using actual driver reports."
      >
        <Button
          variant="contained"
          disabled={vehicles.length >= 5 || action.busy}
          onClick={() => {
            action.clearError();
            setBranch(null);
            setOpen(true);
          }}
        >
          Register vehicle ({vehicles.length}/5)
        </Button>
      </FleetHero>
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
            md: "1fr 1fr",
            xl: "repeat(3,1fr)",
          },
          gap: 2,
        }}
      >
        {vehicles.map((v) => (
          <VehicleCard key={v.id} v={v}>
            <Button
              variant="outlined"
              disabled={action.busy}
              onClick={() => {
                action.clearError();
                setEdit(v);
                setReading({
                  fuelLitres: String(v.fuelLitres),
                  tankLitres: String(v.tankLitres),
                  kmPerLitre: String(v.kmPerLitre),
                  note: "",
                });
              }}
            >
              {v.activeOrder ? "Record fuel" : "Record fuel / edit capacity"}
            </Button>
            {!v.activeOrder && (
              <Button
                disabled={action.busy}
                onClick={() => {
                  action.clearError();
                  setMoving(v);
                  setPosition({
                    lat: v.location.lat,
                    lon: v.location.lon,
                    label:
                      v.location.label ||
                      `${v.location.lat.toFixed(4)}, ${v.location.lon.toFixed(4)}`,
                  });
                  setPositionNote("");
                }}
              >
                Update recorded vehicle location
              </Button>
            )}
            {v.fuelHistory
              .slice(-3)
              .reverse()
              .map((h, i) => (
                <Typography key={h.at + i} variant="caption">
                  {dateTime(h.at)} · {h.litres} L · {h.note}
                </Typography>
              ))}
          </VehicleCard>
        ))}
      </Box>
      {!vehicles.length && !q.loading && (
        <Alert severity="info">
          Your fleet is empty. Add the first vehicle and select its actual
          operating branch.
        </Alert>
      )}
      <Dialog
        open={open}
        onClose={() => {
          if (!action.busy) {
            action.clearError();
            setOpen(false);
          }
        }}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Register vehicle</DialogTitle>
        <Box
          component="form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!branch) return;
            const ok = await action.run(
              () =>
                fleetApi.createVehicle({
                  ...form,
                  capacityKg: Number(form.capacityKg),
                  tankLitres: Number(form.tankLitres),
                  fuelLitres: Number(form.fuelLitres),
                  kmPerLitre: Number(form.kmPerLitre),
                  branch,
                }),
              "Vehicle registered",
            );
            if (ok) {
              setOpen(false);
              q.refresh();
            }
          }}
        >
          <DialogContent sx={{ display: "grid", gap: 2, "&&": { pt: 2 } }}>
            <TextField
              required
              label="Registration number"
              value={form.registration}
              onChange={(e) =>
                setForm({ ...form, registration: e.target.value.toUpperCase() })
              }
            />
            <TextField
              required
              label="Vehicle name / model"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            {(
              [
                { key: "capacityKg", label: "Payload capacity (kg)" },
                { key: "tankLitres", label: "Tank capacity (L)" },
                { key: "fuelLitres", label: "Current fuel (L)" },
                { key: "kmPerLitre", label: "Mileage (km/L)" },
              ] as const
            ).map((f) => (
              <TextField
                key={f.key}
                required
                type="number"
                slotProps={{
                  htmlInput: {
                    min:
                      f.key === "fuelLitres"
                        ? 0
                        : f.key === "kmPerLitre"
                          ? 0.5
                          : 1,
                    max:
                      f.key === "capacityKg"
                        ? 100000
                        : f.key === "kmPerLitre"
                          ? 100
                          : f.key === "fuelLitres"
                            ? Math.min(2000, Number(form.tankLitres))
                            : 2000,
                    step: "any",
                  },
                }}
                label={f.label}
                value={form[f.key]}
                onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
              />
            ))}
            <PlaceField
              label="FleetFlow operating branch / base"
              place={branch}
              onSelect={setBranch}
            />
            <Alert severity="info">
              This is the vehicle's registered base, not a live GPS reading.
            </Alert>
          </DialogContent>
          <DialogActions>
            <Button
              onClick={() => {
                action.clearError();
                setOpen(false);
              }}
              disabled={action.busy}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={!branch || action.busy}
            >
              Register
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
      <Dialog
        open={!!edit}
        onClose={() => {
          if (!action.busy) {
            action.clearError();
            setEdit(null);
          }
        }}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Fuel report · {edit?.registration}</DialogTitle>
        <Box
          component="form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!edit) return;
            const ok = await action.run(
              () =>
                fleetApi.fuel(edit.id, {
                  fuelLitres: Number(reading.fuelLitres),
                  note: reading.note,
                  ...(!edit.activeOrder &&
                  Number(reading.tankLitres) !== edit.tankLitres
                    ? { tankLitres: Number(reading.tankLitres) }
                    : {}),
                  ...(!edit.activeOrder &&
                  Number(reading.kmPerLitre) !== edit.kmPerLitre
                    ? { kmPerLitre: Number(reading.kmPerLitre) }
                    : {}),
                }),
              "Fuel reading saved",
            );
            if (ok) {
              setEdit(null);
              q.refresh();
            }
          }}
        >
          <DialogContent sx={{ display: "grid", gap: 2, "&&": { pt: 2 } }}>
            {edit?.activeOrder && (
              <Alert severity="info">
                Fuel readings may be recorded during a trip. Tank capacity and
                mileage can be edited after the vehicle becomes available.
              </Alert>
            )}
            <TextField
              required
              type="number"
              label="Reported fuel (L)"
              value={reading.fuelLitres}
              onChange={(e) =>
                setReading({ ...reading, fuelLitres: e.target.value })
              }
              slotProps={{
                htmlInput: {
                  min: 0,
                  max: Math.min(2000, Number(reading.tankLitres)),
                  step: "any",
                },
              }}
            />
            <TextField
              required
              disabled={!!edit?.activeOrder}
              type="number"
              label="Tank capacity (L)"
              slotProps={{ htmlInput: { min: 1, max: 2000, step: "any" } }}
              value={reading.tankLitres}
              onChange={(e) =>
                setReading({ ...reading, tankLitres: e.target.value })
              }
            />
            <TextField
              required
              disabled={!!edit?.activeOrder}
              type="number"
              label="Mileage (km/L)"
              slotProps={{ htmlInput: { min: 0.5, max: 100, step: "any" } }}
              value={reading.kmPerLitre}
              onChange={(e) =>
                setReading({ ...reading, kmPerLitre: e.target.value })
              }
            />
            <TextField
              required
              multiline
              minRows={2}
              label="Driver report / reason"
              slotProps={{ htmlInput: { minLength: 3, maxLength: 300 } }}
              value={reading.note}
              onChange={(e) => setReading({ ...reading, note: e.target.value })}
            />
          </DialogContent>
          <DialogActions>
            <Button
              onClick={() => {
                action.clearError();
                setEdit(null);
              }}
              disabled={action.busy}
            >
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={action.busy}>
              Save report
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
      <Dialog
        open={!!moving}
        onClose={() => {
          if (!action.busy) {
            action.clearError();
            setMoving(null);
          }
        }}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Update parked vehicle location</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 2, "&&": { pt: 2 } }}>
          <PlaceField
            label="Parking / branch location"
            place={position}
            onSelect={setPosition}
          />
          <TextField
            label="Source of location report"
            slotProps={{ htmlInput: { maxLength: 300 } }}
            value={positionNote}
            onChange={(e) => setPositionNote(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => {
              action.clearError();
              setMoving(null);
            }}
            disabled={action.busy}
          >
            Cancel
          </Button>
          <Button
            disabled={
              !position || positionNote.trim().length < 3 || action.busy
            }
            variant="contained"
            onClick={async () => {
              if (!moving || !position) return;
              if (
                await action.run(
                  () => fleetApi.reposition(moving.id, position, positionNote),
                  "Vehicle location updated",
                )
              ) {
                setMoving(null);
                q.refresh();
              }
            }}
          >
            Save location
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
