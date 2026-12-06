import { useEffect, useMemo } from "react";
import { Box, Button, Stack, Typography } from "@mui/material";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
  Tooltip,
  useMap,
} from "react-leaflet";
import type { IPlace } from "../../types/interface/IPlace";
import type { IDriverCandidate, IVehicle } from "../../types/interface/IFleet";
import "leaflet/dist/leaflet.css";
type Point = [number, number];
function Fit({ points }: { points: Point[] }) {
  const map = useMap();
  const key = JSON.stringify(points);
  useEffect(() => {
    const bounds: Point[] = JSON.parse(key);
    map.invalidateSize();
    if (bounds.length > 1)
      map.fitBounds(bounds, { padding: [28, 28], maxZoom: 14 });
    else if (bounds.length) map.setView(bounds[0], 13);
  }, [map, key]);
  return null;
}
export default function DispatchCandidateMap({
  pickup,
  vehicle,
  drivers,
  selectedDriver,
  onSelectDriver,
}: {
  pickup: IPlace;
  vehicle?: IVehicle;
  drivers: IDriverCandidate[];
  selectedDriver: string;
  onSelectDriver: (id: string) => void;
}) {
  const located = drivers.flatMap((d) =>
    typeof d.location?.lat === "number" &&
    Number.isFinite(d.location.lat) &&
    typeof d.location?.lon === "number" &&
    Number.isFinite(d.location.lon)
      ? [{ ...d, point: [d.location.lat, d.location.lon] as Point }]
      : [],
  );
  const canSelect = (d: IDriverCandidate) =>
    vehicle?.assignedDriverId
      ? vehicle.assignedDriverId === d.id
      : d.fresh && !d.activeVehicleId;
  const ready = located.filter((d) => canSelect(d) && d.fresh).length;
  // Multiple drivers may share the exact same parking position (especially in a demo).
  // One popup lists them all without inventing offset coordinates.
  const grouped = new Map<string, typeof located>();
  for (const d of located) {
    const key = d.point.join(":");
    const group = grouped.get(key) || [];
    group.push(d);
    grouped.set(key, group);
  }
  const points = useMemo<Point[]>(
    () => [
      [pickup.lat, pickup.lon],
      ...(vehicle
        ? [[vehicle.location.lat, vehicle.location.lon] as Point]
        : []),
      ...located.map((d) => d.point),
    ],
    [pickup.lat, pickup.lon, vehicle, located],
  );
  return (
    <Box sx={{ display: "grid", gap: 1 }}>
      <Stack direction="row" gap={2} flexWrap="wrap">
        <Typography variant="caption">● Pickup</Typography>
        <Typography variant="caption" sx={{ color: "#A6342C" }}>
          ● Selected vehicle
        </Typography>
        <Typography
          variant="caption"
          sx={{ color: "#27734a", fontWeight: 750 }}
        >
          ● Available / compatible ({ready})
        </Typography>
        <Typography
          variant="caption"
          sx={{ color: "#B74439", fontWeight: 750 }}
        >
          ● Busy / stale / unavailable ({located.length - ready})
        </Typography>
      </Stack>
      <Box
        sx={{
          height: { xs: 280, md: 360 },
          borderRadius: 2,
          overflow: "hidden",
          "& .leaflet-container": { width: "100%", height: "100%", zIndex: 0 },
        }}
      >
        <MapContainer
          center={[pickup.lat, pickup.lon]}
          zoom={9}
          scrollWheelZoom={false}
        >
          <TileLayer
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          />
          <CircleMarker
            center={[pickup.lat, pickup.lon]}
            radius={8}
            pathOptions={{
              color: "#282825",
              fillColor: "#282825",
              fillOpacity: 1,
            }}
          >
            <Popup>Pickup: {pickup.label}</Popup>
          </CircleMarker>
          {vehicle && (
            <CircleMarker
              center={[vehicle.location.lat, vehicle.location.lon]}
              radius={10}
              pathOptions={{
                color: "#A6342C",
                fillColor: "#E85A4F",
                fillOpacity: 1,
              }}
            >
              <Popup>Vehicle: {vehicle.registration}</Popup>
            </CircleMarker>
          )}
          {[...grouped.entries()].map(([key, group]) => {
            const selected = group.some((d) => d.id === selectedDriver);
            const available = group.filter(
              (d) => canSelect(d) && d.fresh,
            ).length;
            const green = available > 0;
            return (
              <CircleMarker
                key={key}
                center={group[0].point}
                radius={selected || group.length > 1 ? 13 : 10}
                pathOptions={{
                  color: selected ? "#282825" : "#fff",
                  fillColor: green ? "#27734a" : "#B74439",
                  fillOpacity: 1,
                  weight: selected ? 4 : 3,
                }}
              >
                <Tooltip
                  direction="top"
                  offset={[0, -8]}
                  permanent={selected || group.length > 1}
                >
                  {group.length === 1
                    ? group[0].name
                    : `${group.length} drivers · ${available} available`}
                </Tooltip>
                <Popup>
                  <Box
                    sx={{
                      minWidth: 170,
                      maxHeight: 250,
                      overflowY: "auto",
                      display: "grid",
                      gap: 1,
                    }}
                  >
                    {group.map((d) => {
                      const eligible = canSelect(d),
                        readyNow = eligible && d.fresh;
                      const status = !d.fresh
                        ? "Last known · stale"
                        : !eligible
                          ? "Busy / incompatible"
                          : d.activeVehicleId
                            ? "Compatible shared load"
                            : "Available";
                      return (
                        <Box
                          key={d.id}
                          sx={{
                            p: 0.75,
                            borderLeft: `3px solid ${readyNow ? "#27734a" : "#B74439"}`,
                          }}
                        >
                          <Typography fontWeight={800} variant="body2">
                            {d.name}
                          </Typography>
                          <Typography
                            variant="caption"
                            sx={{
                              color: readyNow ? "#27734a" : "#B74439",
                              fontWeight: 700,
                              display: "block",
                            }}
                          >
                            {status}
                          </Typography>
                          <Typography
                            variant="caption"
                            sx={{ display: "block" }}
                          >
                            {d.location?.source === "manual"
                              ? "Self-reported location"
                              : "GPS report"}
                            {d.location?.label ? ` · ${d.location.label}` : ""}
                          </Typography>
                          {d.location?.at && (
                            <Typography
                              variant="caption"
                              sx={{ display: "block" }}
                            >
                              Reported{" "}
                              {new Date(d.location.at).toLocaleString("en-IN", {
                                timeZone: "Asia/Kolkata",
                              })}
                            </Typography>
                          )}
                          <Button
                            size="small"
                            variant="contained"
                            disabled={!eligible}
                            onClick={() => onSelectDriver(d.id)}
                            sx={{
                              mt: 1,
                              textTransform: "none",
                              borderRadius: 2,
                            }}
                          >
                            {d.id === selectedDriver
                              ? "Selected"
                              : "Select driver"}
                          </Button>
                        </Box>
                      );
                    })}
                  </Box>
                </Popup>
              </CircleMarker>
            );
          })}
          <Fit points={points} />
        </MapContainer>
      </Box>
      <Typography variant="caption" color="text.secondary">
        {drivers.length - located.length} driver(s) without a reported location
        cannot be plotted. Red stale pins are last known, not live. Other
        dispatchers' active trips remain private. Manual pins are self-reported,
        not verified GPS.
      </Typography>
    </Box>
  );
}
