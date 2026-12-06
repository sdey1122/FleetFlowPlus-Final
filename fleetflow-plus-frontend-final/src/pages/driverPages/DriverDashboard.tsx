import FeedbackAlert from "../../components/common/FeedbackAlert";
import { fetchFleetOverview } from "../../redux/thunks/fleetThunks";
import StaffFinanceChart from "../../components/fleet/StaffFinanceChart";
import { Box, Button, Typography, Alert, Paper, Stack } from "@mui/material";
import { Link } from "react-router-dom";
import { useAppSelector } from "../../hooks/useAppSelector";
import { useCustomerData } from "../../hooks/useCustomerData";
import {
  FleetHero,
  Metric,
  OrderCard,
  tiles,
} from "../../components/fleet/FleetCards";
import { money, dateTime } from "../../constants/shipment";
export default function DriverDashboard() {
  const user = useAppSelector((s) => s.auth.user);
  const q = useCustomerData(fetchFleetOverview, undefined, 30000);
  const d = q.data;
  return (
    <Box sx={{ display: "grid", gap: 3 }}>
      <FleetHero
        kicker="DRIVER COMMAND"
        title={`Ready for the road, ${user?.name || "Driver"}?`}
        description="View your assigned vehicle, report each stage of a shipment, and keep your earnings and fuel reports accurate."
      >
        <Button component={Link} to="/driver/trips" variant="contained">
          My trips
        </Button>
        <Button
          component={Link}
          to="/driver/earnings"
          variant="outlined"
          sx={{ color: "inherit", borderColor: "currentColor" }}
        >
          Earnings & tips
        </Button>
      </FleetHero>
      {q.error && (
        <FeedbackAlert
          background
          severity="error"
          action={<Button onClick={q.refresh}>Retry</Button>}
        >
          {q.error}
        </FeedbackAlert>
      )}
      {d && (
        <>
          <Box sx={tiles}>
            <Metric
              label="Active parcels"
              value={d.active.length}
              detail="Your assigned shipments"
            />
            <Metric
              label="Delivered today"
              value={d.summary.today}
              detail="India Standard Time"
            />
            <Metric
              label="Trip earnings"
              value={money(d.summary.earnings)}
              detail="10% of delivery charges"
            />
            <Metric
              label="Tips received"
              value={money(d.tips)}
              detail={`${d.tipCount || 0} verified tips`}
            />
          </Box>
          <Metric
            label="Total earnings including tips"
            value={money(d.summary.earnings + d.tips)}
            detail="Recorded earnings, not a bank payout"
          />
          <StaffFinanceChart driver />
          <Paper
            variant="outlined"
            sx={{ p: 2.5, borderRadius: 3, display: "grid", gap: 1 }}
          >
            <Typography variant="h6" fontWeight={850}>
              Recent customer tips
            </Typography>
            {d.recentTips.slice(0, 5).map((t) => (
              <Stack
                key={t.id}
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                gap={1}
                sx={{
                  borderBottom: "1px solid",
                  borderColor: "divider",
                  pb: 1,
                }}
              >
                <Box>
                  <Typography fontWeight={700}>{t.customerName}</Typography>
                  <Typography variant="caption">
                    {t.orderNumber} - {dateTime(t.paidAt)} IST
                  </Typography>
                </Box>
                <Typography fontWeight={800}>{money(t.amount)}</Typography>
              </Stack>
            ))}
            {!d.recentTips.length && (
              <Typography color="text.secondary">
                No captured tips yet.
              </Typography>
            )}
            <Button
              component={Link}
              to="/driver/earnings"
              size="small"
              sx={{ justifySelf: "start" }}
            >
              View earnings & tips
            </Button>
          </Paper>
          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
            <Typography variant="h6" fontWeight={850}>
              Driver account
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Today’s trip earnings: {money(d.summary.todayEarnings)}
            </Typography>
            <Stack
              direction={{ xs: "column", md: "row" }}
              gap={3}
              sx={{ mt: 1 }}
            >
              <Box>
                <Typography variant="caption">Name</Typography>
                <Typography fontWeight={700}>{user?.name}</Typography>
              </Box>
              <Box>
                <Typography variant="caption">Email</Typography>
                <Typography sx={{ overflowWrap: "anywhere" }}>
                  {user?.email}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption">Last location report</Typography>
                <Typography>
                  {d.driverLocation?.at
                    ? dateTime(d.driverLocation.at) +
                      " IST - " +
                      (d.driverLocation.source === "manual"
                        ? "Self-reported"
                        : "GPS")
                    : "Not reported"}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption">Completed deliveries</Typography>
                <Typography>{d.summary.completed}</Typography>
              </Box>
              <Box>
                <Typography variant="caption">Joined</Typography>
                <Typography>
                  {user?.createdAt ? dateTime(user.createdAt) + " IST" : "—"}
                </Typography>
              </Box>
            </Stack>
          </Paper>
          <Typography variant="h6" fontWeight={850}>
            Current vehicle load
          </Typography>
          {d.active.map((o) => (
            <OrderCard key={o.id} o={o} to={`/driver/trips/${o.id}`} />
          ))}
          {!d.active.length && (
            <Alert severity="info">
              No current assignment. Share GPS or set your available location
              manually so dispatchers can find nearby available drivers.
            </Alert>
          )}
          <Typography variant="h6" fontWeight={850}>
            Recent deliveries
          </Typography>
          {d.history.slice(0, 4).map((o) => (
            <OrderCard key={o.id} o={o} to={`/driver/trips/${o.id}`} />
          ))}
        </>
      )}
      {q.loading && !d && <Typography>Loading driver overview…</Typography>}
    </Box>
  );
}
