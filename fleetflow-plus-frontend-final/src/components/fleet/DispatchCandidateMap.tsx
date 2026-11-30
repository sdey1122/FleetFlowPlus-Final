import { useEffect, useMemo } from "react";
import { Box, Stack, Typography } from "@mui/material";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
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
}: {
  pickup: IPlace;
  vehicle?: IVehicle;
  drivers: IDriverCandidate[];
  selectedDriver: string;
}) {
  const located = drivers.flatMap((d) =>
    d.fresh &&
    typeof d.location?.lat === "number" &&
    typeof d.location?.lon === "number"
      ? [{ ...d, point: [d.location.lat, d.location.lon] as Point }]
      : [],
  );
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
        <Typography variant="caption" sx={{ color: "#746047" }}>
          ● Manual driver pin
        </Typography>
        <Typography variant="caption" color="success.main">
          ● GPS driver pin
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
          {located.map((d) => (
            <CircleMarker
              key={d.id}
              center={d.point}
              radius={d.id === selectedDriver ? 12 : 7}
              pathOptions={{
                color:
                  d.id === selectedDriver
                    ? "#282825"
                    : d.location?.source === "manual"
                      ? "#746047"
                      : "#27734a",
                fillColor:
                  d.location?.source === "manual" ? "#D8C3A5" : "#57a878",
                fillOpacity: 1,
                weight: d.id === selectedDriver ? 4 : 2,
              }}
            >
              <Popup>
                {d.name} ·{" "}
                {d.location?.source === "manual" ? "Self-reported" : "GPS"}
                {d.location?.label ? ` · ${d.location.label}` : ""}
              </Popup>
            </CircleMarker>
          ))}
          <Fit points={points} />
        </MapContainer>
      </Box>
      <Typography variant="caption" color="text.secondary">
        Only recent location reports are plotted. Manual pins are not verified
        GPS.
      </Typography>
    </Box>
  );
}
