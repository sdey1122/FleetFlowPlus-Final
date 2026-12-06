import type { ReactNode } from "react";
import {
  Box,
  Paper,
  Typography,
  Chip,
  Button,
  Stack,
  LinearProgress,
} from "@mui/material";
import { Link } from "react-router-dom";
import { ArrowUpRight, MapPin, Truck, Fuel } from "lucide-react";
import type {
  IFleetOrder,
  IVehicle,
  IQueueOrder,
} from "../../types/interface/IFleet";
import { money, statusLabel, dateTime } from "../../constants/shipment";
import { colors as c } from "../../theme/palette";
export const tiles = {
  display: "grid",
  gridTemplateColumns: { xs: "1fr 1fr", lg: "repeat(4,minmax(0,1fr))" },
  gap: 2,
};
export function Metric({
  label,
  value,
  detail,
}: {
  label: string;
  value: string | number;
  detail: string;
}) {
  return (
    <Paper
      variant="outlined"
      sx={{ p: { xs: 2, md: 2.5 }, borderRadius: 3, minWidth: 0 }}
    >
      <Typography
        variant="overline"
        color="text.secondary"
        sx={{ letterSpacing: 1 }}
      >
        {label}
      </Typography>
      <Typography
        variant="h4"
        sx={{
          fontWeight: 850,
          fontSize: { xs: 23, md: 32 },
          overflowWrap: "anywhere",
        }}
      >
        {value}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        {detail}
      </Typography>
    </Paper>
  );
}
export function FleetHero({
  kicker,
  title,
  description,
  children,
}: {
  kicker: string;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <Paper
      sx={{
        p: { xs: 3, md: 4 },
        borderRadius: 4,
        position: "relative",
        overflow: "hidden",
        background: `linear-gradient(115deg,${c.ink} 0%,#46413a 100%)`,
        color: c.ivory,
      }}
    >
      <Box
        sx={{
          position: "absolute",
          width: 260,
          height: 260,
          border: `1px solid ${c.stone}`,
          borderRadius: "50%",
          right: -70,
          top: -100,
          opacity: 0.5,
          pointerEvents: "none",
        }}
      />
      <Typography variant="overline" sx={{ color: c.soft, letterSpacing: 2 }}>
        {kicker}
      </Typography>
      <Typography variant="h4" sx={{ fontWeight: 850, mt: 0.7, maxWidth: 760 }}>
        {title}
      </Typography>
      <Typography sx={{ color: c.sand, mt: 1, maxWidth: 730 }}>
        {description}
      </Typography>
      {children && (
        <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 2 }}>
          {children}
        </Stack>
      )}
    </Paper>
  );
}
export function OrderCard({
  o,
  to,
}: {
  o: IFleetOrder | IQueueOrder;
  to?: string;
}) {
  return (
    <Paper
      variant="outlined"
      sx={{ p: 2.5, borderRadius: 3, display: "grid", gap: 1.5 }}
    >
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        flexWrap="wrap"
        gap={1}
      >
        <Typography fontWeight={850} sx={{ overflowWrap: "anywhere" }}>
          {o.number}
        </Typography>
        <Chip
          size="small"
          label={statusLabel(o.status, o.deliveryTiming)}
          sx={{
            bgcolor:
              o.status === "delivery_failed"
                ? "#FADBD8"
                : o.status === "delivered"
                  ? "#DDE7D8"
                  : c.sand,
          }}
        />
      </Stack>
      <Box sx={{ display: "grid", gap: 1 }}>
        <Stack direction="row" gap={1}>
          <MapPin size={18} />
          <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
            {o.shipment.pickup.label}
          </Typography>
        </Stack>
        <Stack direction="row" gap={1}>
          <MapPin size={18} color={c.deep} />
          <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
            {o.shipment.destination.label}
          </Typography>
        </Stack>
      </Box>
      <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
        <Chip
          size="small"
          variant="outlined"
          label={`${(o.route.distance / 1000).toFixed(1)} km`}
        />
        <Chip
          size="small"
          variant="outlined"
          label={`${o.shipment.weight} kg`}
        />
        <Typography fontWeight={800}>{money(o.price.delivery)}</Typography>
      </Stack>
      <Typography variant="caption" color="text.secondary">
        Booked {dateTime(o.createdAt)} IST
      </Typography>
      {to && (
        <Button
          component={Link}
          to={to}
          endIcon={<ArrowUpRight size={16} />}
          sx={{ justifySelf: "start" }}
        >
          Open shipment
        </Button>
      )}
    </Paper>
  );
}
export function VehicleCard({
  v,
  children,
}: {
  v: IVehicle;
  children?: ReactNode;
}) {
  return (
    <Paper
      variant="outlined"
      sx={{ p: 2.5, borderRadius: 3, display: "grid", gap: 1.5 }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Truck size={27} color={c.deep} />
        <Chip
          size="small"
          label={
            v.activeOrder
              ? v.loadCount
                ? `${v.loadCount} staged`
                : "Reserved"
              : "Available"
          }
          sx={{ bgcolor: v.activeOrder ? c.sand : "#DDE7D8" }}
        />
      </Stack>
      <Typography variant="h6" fontWeight={850}>
        {v.registration}
      </Typography>
      <Typography variant="body2">
        {v.name} - {v.capacityKg} kg payload
      </Typography>
      <Typography variant="caption" color="text.secondary">
        Branch: {v.branch.label}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        Recorded position:{" "}
        {v.location.label ||
          `${v.location.lat.toFixed(4)}, ${v.location.lon.toFixed(4)}`}
        {v.location.at ? ` - ${dateTime(v.location.at)}` : ""}
      </Typography>
      <Stack direction="row" gap={1} alignItems="center">
        <Fuel size={18} />
        <Typography fontWeight={800}>
          {v.fuelLitres} / {v.tankLitres} L
        </Typography>
      </Stack>
      <LinearProgress
        variant="determinate"
        value={Math.min(100, (v.fuelLitres / v.tankLitres) * 100)}
        sx={{
          height: 8,
          borderRadius: 5,
          bgcolor: c.sand,
          "& .MuiLinearProgress-bar": {
            bgcolor: v.fuelLitres / v.tankLitres < 0.2 ? c.deep : c.coral,
          },
        }}
      />
      <Typography variant="caption">
        {v.kmPerLitre} km/L - {Math.floor(v.fuelLitres * v.kmPerLitre)} km
        nominal range
      </Typography>
      {v.fuelUpdatedAt && (
        <Typography variant="caption" color="text.secondary">
          Reading: {dateTime(v.fuelUpdatedAt)} IST
        </Typography>
      )}
      {children}
    </Paper>
  );
}
