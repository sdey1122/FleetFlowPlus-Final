import { useEffect, useMemo } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Polyline,
  Popup,
  Tooltip,
  useMap,
} from "react-leaflet";
import { Box, Button, Typography } from "@mui/material";
import { LocateFixed } from "lucide-react";
import type { IFleetOrder } from "../../types/interface/IFleet";
import "leaflet/dist/leaflet.css";
function Fit({ points }: { points: [number, number][] }) {
  const map = useMap();
  const key = JSON.stringify(points);
  useEffect(() => {
    const bounds: [number, number][] = JSON.parse(key);
    map.invalidateSize();
    if (bounds.length > 1)
      map.fitBounds(bounds, { padding: [24, 24], maxZoom: 14 });
    else if (bounds.length) map.setView(bounds[0], 13);
  }, [map, key]);
  return null;
}
function FocusDriver({ point }: { point: [number, number] }) {
  const map = useMap();
  return (
    <Button
      size="small"
      variant="contained"
      startIcon={<LocateFixed size={15} />}
      onClick={() => map.setView(point, Math.max(map.getZoom(), 12))}
      sx={{
        position: "absolute",
        top: 12,
        right: 12,
        zIndex: 500,
        bgcolor: "#282825",
        color: "#EAE7DC",
        borderRadius: 2,
        textTransform: "none",
        boxShadow: 2,
        "&:hover": { bgcolor: "#45443e" },
      }}
    >
      Focus driver
    </Button>
  );
}
export default function LiveFleetMap({ order }: { order: IFleetOrder }) {
  const op = order.operations;
  const a = order.shipment.pickup,
    b = order.shipment.destination;
  const route = op?.plannedRoute?.coordinates || order.route.coordinates;
  const live = op?.liveLocation;
  const stops = op?.stops || [];
  const validLive =
    live && Number.isFinite(live.lat) && Number.isFinite(live.lon)
      ? live
      : undefined;
  const points = useMemo<[number, number][]>(
    () => [
      ...(route?.length
        ? route
        : ([
            [a.lat, a.lon],
            [b.lat, b.lon],
          ] as [number, number][])),
      ...stops.flatMap((s) =>
        s.location
          ? [[s.location.lat, s.location.lon] as [number, number]]
          : [],
      ),
      ...(validLive
        ? [[validLive.lat, validLive.lon] as [number, number]]
        : []),
    ],
    [
      route,
      a.lat,
      a.lon,
      b.lat,
      b.lon,
      op?.stops,
      validLive?.lat,
      validLive?.lon,
    ],
  );
  return (
    <Box sx={{ display: "grid", gap: 1 }}>
      {validLive && (
        <Typography
          variant="caption"
          sx={{
            color: validLive.source === "manual" ? "#A6342C" : "#27734a",
            fontWeight: 750,
          }}
        >
          {validLive.source === "manual"
            ? "Self-reported driver location"
            : "Last GPS driver location"}{" "}
          ·{" "}
          {validLive.label ||
            `${validLive.lat.toFixed(4)}, ${validLive.lon.toFixed(4)}`}
        </Typography>
      )}
      <Box
        sx={{
          height: { xs: 290, md: 400 },
          borderRadius: 3,
          overflow: "hidden",
          "& .leaflet-container": { width: "100%", height: "100%", zIndex: 0 },
        }}
      >
        <MapContainer center={[a.lat, a.lon]} zoom={8} scrollWheelZoom={false}>
          <TileLayer
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          />
          {route?.length && (
            <Polyline
              positions={route}
              pathOptions={{ color: "#A6342C", weight: 5 }}
            />
          )}
          {op?.deadheadRoute?.coordinates.length && (
            <Polyline
              positions={op.deadheadRoute.coordinates}
              pathOptions={{ color: "#8E8D8A", dashArray: "6 8" }}
            />
          )}
          {[a, b].map((p, i) => (
            <CircleMarker
              key={i}
              center={[p.lat, p.lon]}
              radius={8}
              pathOptions={{
                color: "#282825",
                fillColor: i ? "#E85A4F" : "#D8C3A5",
                fillOpacity: 1,
              }}
            >
              <Popup>
                {i ? "Destination: " : "Pickup: "}
                {p.label}
              </Popup>
            </CircleMarker>
          ))}
          {stops.map((s, i) =>
            s.location ? (
              <CircleMarker
                key={s.at + i}
                center={[s.location.lat, s.location.lon]}
                radius={6}
                pathOptions={{ color: "#8E8D8A", fillOpacity: 1 }}
              >
                <Popup>
                  Stop {i + 1}: {s.note}
                </Popup>
              </CircleMarker>
            ) : null,
          )}
          {validLive && (
            <CircleMarker
              key={`driver-${validLive.lat}-${validLive.lon}-${validLive.source}`}
              center={[validLive.lat, validLive.lon]}
              radius={12}
              pathOptions={{
                color: "#fff",
                weight: 3,
                fillColor:
                  validLive.source === "manual" ? "#E85A4F" : "#27734a",
                fillOpacity: 1,
              }}
            >
              <Tooltip direction="top" offset={[0, -10]}>
                {validLive.source === "manual"
                  ? "Manual driver pin"
                  : "GPS driver pin"}
              </Tooltip>
              <Popup>
                {validLive.source === "manual"
                  ? "Self-reported driver location (not GPS)"
                  : "Last GPS driver location"}
                {validLive.label ? ` - ${validLive.label}` : ""}
              </Popup>
            </CircleMarker>
          )}
          {validLive && <FocusDriver point={[validLive.lat, validLive.lon]} />}
          <Fit points={points} />
        </MapContainer>
      </Box>
    </Box>
  );
}
