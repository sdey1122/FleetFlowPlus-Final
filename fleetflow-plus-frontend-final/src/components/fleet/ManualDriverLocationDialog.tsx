import FeedbackAlert from "../common/FeedbackAlert";
import { lazy, Suspense, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from "@mui/material";
import PlaceField from "../journey/PlaceField";
import { useFleetWorkflows } from "../../hooks/useWorkflowApi";
import { apiError } from "../../services/helper/errors";
import type { IPlace } from "../../types/interface/IPlace";
import type { IDriverLocation } from "../../types/interface/IDriverLocation";
const Map = lazy(() => import("./ManualDriverLocationMap"));
export default function ManualDriverLocationDialog({
  previous,
  onClose,
  onSaved,
  trip = false,
  selectOnly = false,
}: {
  previous?: IDriverLocation;
  trip?: boolean;
  selectOnly?: boolean;
  onClose: () => void;
  onSaved: (p: IDriverLocation) => void;
}) {
  const fleetApi = useFleetWorkflows();
  const [place, setPlace] = useState<IPlace | null>(
    previous
      ? {
          lat: previous.lat,
          lon: previous.lon,
          label:
            previous.label ||
            `Last report ${previous.lat.toFixed(4)}, ${previous.lon.toFixed(4)}`,
        }
      : null,
  );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const valid =
    !!place &&
    place.lat >= 6 &&
    place.lat <= 38 &&
    place.lon >= 68 &&
    place.lon <= 98;
  return (
    <Dialog
      open
      fullWidth
      maxWidth="sm"
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <DialogTitle fontWeight={850}>
        {trip ? "Report current trip location" : "Set your available location"}
      </DialogTitle>
      <DialogContent>
        <Box sx={{ display: "grid", gap: 2, pt: 1 }}>
          <Alert severity="info">
            {selectOnly
              ? "Choose your actual current position while safely stopped. This pin will be saved when you submit the progress or delivery report."
              : trip
                ? "Choose your actual current position while safely stopped. This self-reported pin updates active parcels and is clearly labelled as manual, not GPS."
                : "Choose where you are currently available to meet a vehicle. This is a self-reported location, not live GPS. Verified dispatchers can use it for assignment for up to 12 hours."}
          </Alert>
          <PlaceField
            label="Search city, branch or locality"
            place={place}
            onSelect={(p) => {
              setPlace(p);
              setError("");
            }}
          />
          <Typography variant="caption" color="text.secondary">
            Or tap the map to position your pin. Map selection does not require
            GPS permission or a geocoding request.
          </Typography>
          <Suspense fallback={<Typography>Opening map…</Typography>}>
            <Map
              place={place}
              onSelect={(p) => {
                if (!busy) {
                  setPlace(p);
                  setError("");
                }
              }}
            />
          </Suspense>
          {place && (
            <Typography variant="body2">
              Selected: {place.label} - {place.lat.toFixed(5)},{" "}
              {place.lon.toFixed(5)}
            </Typography>
          )}
          {place && !valid && (
            <Alert severity="warning">
              Select a location within the supported Indian operating region.
            </Alert>
          )}
          {error && <FeedbackAlert severity="error">{error}</FeedbackAlert>}
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button disabled={busy} onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="contained"
          disabled={!valid || busy}
          onClick={async () => {
            if (!place || !valid || busy) return;
            if (selectOnly) {
              onSaved({ ...place, source: "manual" });
              return;
            }
            setBusy(true);
            setError("");
            try {
              onSaved(
                await (trip
                  ? fleetApi.tripLocation(place)
                  : fleetApi.manualLocation(place)),
              );
            } catch (e) {
              setError(apiError(e).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy
            ? "Saving…"
            : selectOnly
              ? "Use this location"
              : trip
                ? "Save trip location"
                : "Save available location"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
