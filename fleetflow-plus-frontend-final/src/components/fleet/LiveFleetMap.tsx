import { useEffect, useMemo } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Polyline,
  Popup,
  useMap,
} from "react-leaflet";
import { Box } from "@mui/material";
import type { IFleetOrder } from "../../types/interface/IFleet";
import "leaflet/dist/leaflet.css";
function Fit({ points }: { points: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    map.invalidateSize();
    if (points.length > 1)
      map.fitBounds(points, { padding: [24, 24], maxZoom: 14 });
    else if (points.length) map.setView(points[0], 13);
  }, [map, points]);
  return null;
}
export default function LiveFleetMap({ order }: { order: IFleetOrder }) {
  const op = order.operations;
  const a = order.shipment.pickup,
    b = order.shipment.destination;
  const route = op?.plannedRoute?.coordinates || order.route.coordinates;
  const live = op?.liveLocation;
  const stops = op?.stops || [];
  const points = useMemo<[number, number][]>(
    () => [
      ...(route?.length
        ? route
        : ([
            [a.lat, a.lon],
            [b.lat, b.lon],
          ] as [number, number][])),
      ...(live ? [[live.lat, live.lon] as [number, number]] : []),
    ],
    [route, a.lat, a.lon, b.lat, b.lon, live?.lat, live?.lon],
  );
  return (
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
        {live && (
          <CircleMarker
            key={`driver-${live.lat}-${live.lon}-${live.source}`}
            center={[live.lat, live.lon]}
            radius={10}
            pathOptions={{
              color: "#fff",
              weight: 3,
              fillColor: live.source === "manual" ? "#8E8D8A" : "#A6342C",
              fillOpacity: 1,
            }}
          >
            <Popup>
              {live.source === "manual"
                ? "Self-reported driver location (not GPS)"
                : "Last GPS driver location"}
              {live.label ? ` · ${live.label}` : ""}
            </Popup>
          </CircleMarker>
        )}
        <Fit points={points} />
      </MapContainer>
    </Box>
  );
}
