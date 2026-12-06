import FeedbackAlert from "../common/FeedbackAlert";
import { fetchFleetOverview } from "../../redux/thunks/fleetThunks";
import { useEffect, useRef, useState } from "react";
import { Box, Button, Chip, Typography, Stack } from "@mui/material";
import { lazy, Suspense } from "react";
import { MapPin, Radio } from "lucide-react";
import { useCustomerData } from "../../hooks/useCustomerData";
import { useFleetWorkflows } from "../../hooks/useWorkflowApi";
import { apiError } from "../../services/helper/errors";
import { dateTime } from "../../constants/shipment";
import type { IDriverLocation } from "../../types/interface/IDriverLocation";
const ManualDialog = lazy(() => import("./ManualDriverLocationDialog"));
import type { IGps } from "../../types/interface/IFleet";
export function getGps(): Promise<IGps> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("GPS is not supported in this browser."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) =>
        resolve({
          lat: p.coords.latitude,
          lon: p.coords.longitude,
          accuracy: p.coords.accuracy,
        }),
      (e) =>
        reject(
          new Error(
            e.code === 1
              ? "Allow location permission in your browser."
              : e.code === 3
                ? "GPS timed out. Try again."
                : "Location unavailable.",
          ),
        ),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 5000 },
    );
  });
}
export default function DriverLocationControl() {
  const writes = useFleetWorkflows();
  const resume = useRef(false);
  const [enabled, setEnabled] = useState(false);
  const [last, setLast] = useState<IDriverLocation>();
  const [manual, setManual] = useState<"availability" | "trip" | null>(null);
  const overview = useCustomerData(fetchFleetOverview, undefined, 30000);
  const busyTrip = !!overview.data?.active.length;
  const canReport = !!overview.data?.active.some((o) =>
    ["driver_assigned", "picked_up", "in_transit", "out_for_delivery"].includes(
      o.status,
    ),
  );
  const [error, setError] = useState("");
  const [once, setOnce] = useState(false);
  const sent = useRef(0);
  const running = useRef(false);
  const [sending, setSending] = useState(false);
  useEffect(() => {
    const location = overview.data?.driverLocation;
    if (location)
      setLast((old) =>
        !old?.at ||
        !location.at ||
        Date.parse(location.at) >= Date.parse(old.at)
          ? location
          : old,
      );
  }, [overview.data?.driverLocation]);
  useEffect(() => {
    const pause = () => {
      resume.current = false;
      setEnabled(false);
    };
    window.addEventListener("fleetflow:pause-gps", pause);
    return () => window.removeEventListener("fleetflow:pause-gps", pause);
  }, []);
  useEffect(() => {
    if (!enabled) return;
    if (!navigator.geolocation) {
      setError("GPS is not supported.");
      setEnabled(false);
      return;
    }
    let alive = true;
    let latest: IGps | undefined;
    const push = async () => {
      if (
        !alive ||
        !latest ||
        running.current ||
        Date.now() - sent.current < 15000
      )
        return;
      if (Date.now() - Number(latest.at) > 30000) return;
      running.current = true;
      setSending(true);
      sent.current = Date.now();
      try {
        const p = await writes.location(latest, resume.current);
        resume.current = false;
        if (alive) {
          setLast(p);
          if (p.trackingMode === "manual-trip") setEnabled(false);
          setError("");
        }
      } catch (e) {
        if (alive) setError(apiError(e).message);
      } finally {
        running.current = false;
        setSending(false);
      }
    };
    const watch = navigator.geolocation.watchPosition(
      (p) => {
        latest = {
          lat: p.coords.latitude,
          lon: p.coords.longitude,
          accuracy: p.coords.accuracy,
          at: String(Date.now()),
        };
        void push();
      },
      (e) => {
        if (alive) {
          setError(
            e.code === 1
              ? "Location permission denied. Enable browser location access."
              : "Unable to obtain a fresh GPS reading.",
          );
          if (e.code === 1) setEnabled(false);
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
    const timer = setInterval(() => {
      if (!alive) return;
      if (!latest || Date.now() - Number(latest.at) > 25000) {
        void getGps()
          .then((p) => {
            if (alive) {
              latest = { ...p, at: String(Date.now()) };
              void push();
            }
          })
          .catch((e) => {
            if (alive) setError(apiError(e).message);
          });
      } else void push();
    }, 15000);
    return () => {
      alive = false;
      navigator.geolocation.clearWatch(watch);
      clearInterval(timer);
    };
  }, [enabled, writes]);
  return (
    <Box
      sx={{
        border: 1,
        borderColor: "divider",
        bgcolor: "background.paper",
        p: 2,
        borderRadius: 2,
        mb: 3,
      }}
    >
      <Stack direction="row" flexWrap="wrap" gap={1.5} alignItems="center">
        <Radio size={21} />
        <Typography fontWeight={800} sx={{ flex: 1 }}>
          Driver GPS sharing
        </Typography>
        <Chip
          size="small"
          color={enabled ? "success" : "default"}
          label={enabled ? "Sharing enabled" : "Sharing off"}
        />
        <Button
          variant="outlined"
          size="small"
          disabled={once || enabled || !!manual || sending}
          onClick={async () => {
            setOnce(true);
            setError("");
            try {
              setLast(await writes.location(await getGps(), true));
            } catch (e) {
              setError(apiError(e).message);
            } finally {
              setOnce(false);
            }
          }}
        >
          Update location once
        </Button>
        <Button
          variant="contained"
          size="small"
          disabled={once || !!manual}
          onClick={() => {
            setError("");
            sent.current = 0;
            resume.current = !enabled;
            setEnabled((v) => !v);
          }}
        >
          {enabled ? "Stop sharing" : "Start live GPS"}
        </Button>
        <Button
          startIcon={<MapPin size={16} />}
          variant="outlined"
          size="small"
          disabled={enabled || once || !!manual || sending || busyTrip}
          onClick={() => {
            setError("");
            setManual("availability");
          }}
        >
          Set available location
        </Button>
        <Button
          startIcon={<MapPin size={16} />}
          variant="outlined"
          size="small"
          disabled={once || !!manual || sending || !canReport}
          onClick={() => {
            setError("");
            setEnabled(false);
            resume.current = false;
            setManual("trip");
          }}
        >
          Report trip location manually
        </Button>
      </Stack>
      <Typography variant="caption" color="text.secondary">
        Share only while working. Keep this app open and allow GPS; background
        or closed-browser tracking is not guaranteed.{" "}
        {last?.at
          ? `Last accepted: ${dateTime(last.at)} IST - ${last.source === "manual" ? "Self-reported location" : "GPS"}${last.label ? ` - ${last.label}` : ""}.`
          : ""}{" "}
        Saving a trip pin pauses GPS. Start live GPS or update location once to
        resume GPS tracking. Availability pins are for idle drivers; use the
        trip location button while assigned.
      </Typography>
      {manual && (
        <Suspense
          fallback={<Typography>Opening location selector…</Typography>}
        >
          <ManualDialog
            trip={manual === "trip"}
            previous={last}
            onClose={() => setManual(null)}
            onSaved={(p) => {
              setLast(p);
              setManual(null);
              window.dispatchEvent(new Event("fleetflow:tracking-changed"));
            }}
          />
        </Suspense>
      )}
      {error && (
        <FeedbackAlert severity="warning" sx={{ mt: 1 }}>
          {error}
        </FeedbackAlert>
      )}
    </Box>
  );
}
