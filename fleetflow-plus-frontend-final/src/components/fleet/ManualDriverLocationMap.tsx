import { useEffect } from "react";
import { Box } from "@mui/material";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
  useMap,
  useMapEvents,
} from "react-leaflet";
import type { IPlace } from "../../types/interface/IPlace";
import "leaflet/dist/leaflet.css";
function Picker({
  place,
  onSelect,
}: {
  place: IPlace | null;
  onSelect: (p: IPlace) => void;
}) {
  const map = useMap();
  useMapEvents({
    click(e) {
      const lat = Number(e.latlng.lat.toFixed(6)),
        lon = Number(e.latlng.lng.toFixed(6));
      onSelect({
        lat,
        lon,
        label: `Map pin ${lat.toFixed(4)}, ${lon.toFixed(4)}`,
      });
    },
  });
  useEffect(() => {
    map.invalidateSize();
    if (place) map.setView([place.lat, place.lon], Math.max(map.getZoom(), 13));
  }, [map, place?.lat, place?.lon]);
  return place ? (
    <CircleMarker
      center={[place.lat, place.lon]}
      radius={10}
      pathOptions={{
        color: "#A6342C",
        fillColor: "#E98074",
        fillOpacity: 1,
        weight: 3,
      }}
    >
      <Popup>{place.label}</Popup>
    </CircleMarker>
  ) : null;
}
export default function ManualDriverLocationMap({
  place,
  onSelect,
}: {
  place: IPlace | null;
  onSelect: (p: IPlace) => void;
}) {
  return (
    <Box
      sx={{
        height: { xs: 250, sm: 340 },
        borderRadius: 2,
        overflow: "hidden",
        "& .leaflet-container": { width: "100%", height: "100%", zIndex: 0 },
      }}
    >
      <MapContainer
        center={place ? [place.lat, place.lon] : [22.5, 79]}
        zoom={place ? 13 : 5}
        scrollWheelZoom={false}
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        <Picker place={place} onSelect={onSelect} />
      </MapContainer>
    </Box>
  );
}
