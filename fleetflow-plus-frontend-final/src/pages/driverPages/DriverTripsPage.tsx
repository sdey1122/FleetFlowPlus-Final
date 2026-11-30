import FeedbackAlert from "../../components/common/FeedbackAlert";
import { fetchFleetOverview } from "../../redux/thunks/fleetThunks";
import { Box, Alert, Typography } from "@mui/material";
import { FleetHero, OrderCard } from "../../components/fleet/FleetCards";
import { useCustomerData } from "../../hooks/useCustomerData";
export default function DriverTripsPage() {
  const q = useCustomerData(fetchFleetOverview, undefined, 30000);
  return (
    <Box sx={{ display: "grid", gap: 3 }}>
      <FleetHero
        kicker="TRIP MANIFEST"
        title="My trips"
        description="Confirm every assigned parcel pickup before starting the shared journey. Report fuel, location and each parcel handover."
      />
      {q.error && (
        <FeedbackAlert background severity="error">
          {q.error}
        </FeedbackAlert>
      )}
      <Typography variant="h6" fontWeight={850}>
        Active parcels
      </Typography>
      {q.data?.active.map((o) => (
        <OrderCard key={o.id} o={o} to={`/driver/trips/${o.id}`} />
      ))}
      {!q.loading && !q.data?.active.length && (
        <Alert severity="info">No active trips.</Alert>
      )}
      <Typography variant="h6" fontWeight={850}>
        Completed / failed trips
      </Typography>
      {q.data?.history.map((o) => (
        <OrderCard key={o.id} o={o} to={`/driver/trips/${o.id}`} />
      ))}
      {!q.loading && !q.data?.history.length && (
        <Typography>No deliveries yet.</Typography>
      )}
    </Box>
  );
}
