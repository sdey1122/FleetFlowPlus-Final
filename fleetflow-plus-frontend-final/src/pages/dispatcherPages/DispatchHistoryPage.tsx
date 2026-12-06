import { dispatchPath } from "../../services/helper/dispatchScope";
import FeedbackAlert from "../../components/common/FeedbackAlert";
import { fetchFleetOverview } from "../../redux/thunks/fleetThunks";
import { Box, Typography } from "@mui/material";
import { FleetHero, OrderCard } from "../../components/fleet/FleetCards";
import { useCustomerData } from "../../hooks/useCustomerData";
export default function DispatchHistoryPage() {
  const q = useCustomerData(fetchFleetOverview, undefined, 30000);
  return (
    <Box sx={{ display: "grid", gap: 3 }}>
      <FleetHero
        kicker="MOVEMENT RECORDS"
        title="Dispatch history"
        description="Follow active deliveries and review the latest 100 completed shipments, including final fuel reports."
      />
      {q.error && (
        <FeedbackAlert background severity="error">
          {q.error}
        </FeedbackAlert>
      )}
      <Typography variant="h6" fontWeight={850}>
        Awaiting delivery approval
      </Typography>
      {q.data?.active
        .filter((o) => o.status === "delivery_review")
        .map((o) => (
          <OrderCard key={o.id} o={o} to={dispatchPath(`orders/${o.id}`)} />
        ))}
      {!q.loading &&
        !q.data?.active.some((o) => o.status === "delivery_review") && (
          <Typography color="text.secondary">
            No handovers awaiting approval.
          </Typography>
        )}
      <Typography variant="h6" fontWeight={850}>
        Active shipments
      </Typography>
      {q.data?.active
        .filter((o) => o.status !== "delivery_review")
        .map((o) => (
          <OrderCard key={o.id} o={o} to={dispatchPath(`orders/${o.id}`)} />
        ))}
      <Typography variant="h6" fontWeight={850}>
        Completed / failed shipments
      </Typography>
      {q.data?.history.map((o) => (
        <OrderCard key={o.id} o={o} to={dispatchPath(`orders/${o.id}`)} />
      ))}
      {!q.loading && !q.data?.history.length && (
        <Typography>No completed shipments yet.</Typography>
      )}
    </Box>
  );
}
