import FeedbackAlert from "../../components/common/FeedbackAlert";
import { fetchFleetOverview } from "../../redux/thunks/fleetThunks";
import DriverTipLedger from "../../components/fleet/DriverTipLedger";
import { Box, Paper, Typography, Alert, Stack, Divider } from "@mui/material";
import { FleetHero, Metric, tiles } from "../../components/fleet/FleetCards";
import { useCustomerData } from "../../hooks/useCustomerData";
import { money, dateTime } from "../../constants/shipment";
export default function DriverEarningsPage() {
  const q = useCustomerData(fetchFleetOverview, undefined, 30000);
  const d = q.data;
  return (
    <Box sx={{ display: "grid", gap: 3 }}>
      <FleetHero
        kicker="EARNINGS LEDGER"
        title="Every delivery counts."
        description="Your trip earnings are 10% of the base delivery charge, excluding platform fees and GST. You receive 100% of verified optional tips in this ledger."
      />
      {q.error && (
        <FeedbackAlert background severity="error">
          {q.error}
        </FeedbackAlert>
      )}
      {d && (
        <>
          <Box sx={tiles}>
            <Metric
              label="Trip earnings"
              value={money(d.summary.earnings)}
              detail="Completed deliveries only"
            />
            <Metric
              label="Tips"
              value={money(d.tips)}
              detail={`${d.tipCount || 0} captured tips`}
            />
            <Metric
              label="Total recorded"
              value={money(d.summary.earnings + d.tips)}
              detail="Not a bank payout"
            />
            <Metric
              label="Trips completed"
              value={d.summary.completed}
              detail="Lifetime"
            />
          </Box>
          <Alert severity="info">
            This is a test-mode earnings ledger. Actual payroll, tax, bank
            settlement and payouts are not implemented.
          </Alert>
          <Paper
            variant="outlined"
            sx={{ p: 2.5, borderRadius: 3, display: "grid", gap: 1.5 }}
          >
            <Typography variant="h6" fontWeight={850}>
              Recent trip earnings
            </Typography>
            {d.history
              .filter((o) => o.status === "delivered")
              .map((o) => (
                <Box key={o.id}>
                  <Divider />
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    gap={1}
                    sx={{ pt: 1 }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Typography
                        fontWeight={800}
                        sx={{ overflowWrap: "anywhere" }}
                      >
                        {o.number}
                      </Typography>
                      <Typography variant="caption">
                        {o.operations?.deliveredAt
                          ? dateTime(o.operations.deliveredAt) + " IST"
                          : ""}
                      </Typography>
                    </Box>
                    <Typography fontWeight={850}>
                      {money(o.operations?.driverEarning || 0)}
                    </Typography>
                  </Stack>
                </Box>
              ))}
            {!d.history.some((o) => o.status === "delivered") && (
              <Typography>No earnings recorded yet.</Typography>
            )}
          </Paper>
          <DriverTipLedger totalCount={d.tipCount || 0} totalAmount={d.tips} />
        </>
      )}
    </Box>
  );
}
