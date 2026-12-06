import { dispatchPath } from "../../services/helper/dispatchScope";
import FeedbackAlert from "../../components/common/FeedbackAlert";
import { fetchFleetOverview } from "../../redux/thunks/fleetThunks";
import StaffFinanceChart from "../../components/fleet/StaffFinanceChart";
import { Box, Button, Typography, Alert, Stack, Paper } from "@mui/material";
import { Link, useParams } from "react-router-dom";
import { useAppSelector } from "../../hooks/useAppSelector";
import { useCustomerData } from "../../hooks/useCustomerData";
import {
  FleetHero,
  Metric,
  OrderCard,
  tiles,
} from "../../components/fleet/FleetCards";
import { money, dateTime } from "../../constants/shipment";
export default function DispatcherDashboard() {
  const user = useAppSelector((s) => s.auth.user);
  const { dispatcherId } = useParams();
  const unlimited = user?.role === "admin" && dispatcherId === user.id;
  const q = useCustomerData(fetchFleetOverview, undefined, 30000);
  const d = q.data;
  return (
    <Box sx={{ display: "grid", gap: 3 }}>
      <FleetHero
        kicker="DISPATCH CONTROL"
        title={`Welcome, ${user?.name || "Dispatcher"}.`}
        description="Coordinate paid shipments, fuel readiness and driver assignments from your own fleet workspace."
      >
        <Button component={Link} to={dispatchPath("queue")} variant="contained">
          Open dispatch queue
        </Button>
        <Button
          component={Link}
          to={dispatchPath("vehicles")}
          variant="outlined"
          sx={{ color: "inherit", borderColor: "currentColor" }}
        >
          Manage vehicles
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
      {q.loading && !d && <Typography>Loading dispatch overview…</Typography>}
      {d && (
        <>
          <Box sx={tiles}>
            <Metric
              label="Paid queue"
              value={d.queueCount}
              detail="Available / inspected by you"
            />
            <Metric
              label="Active assignments"
              value={d.active.length}
              detail="Parcels staged or on the road"
            />
            <Metric
              label="Delivered today"
              value={d.summary.today}
              detail="India Standard Time"
            />
            <Metric
              label="Delivery revenue"
              value={money(d.summary.revenue)}
              detail="Lifetime delivery revenue"
            />
          </Box>
          {d.finance && (
            <Box sx={tiles}>
              <Metric
                label="Collected shipment value"
                value={money(d.finance.gross)}
                detail="Completed orders - including GST"
              />
              <Metric
                label="Fuel surcharge"
                value={money(d.finance.fuel)}
                detail="Completed shipments"
              />
              <Metric
                label="Platform fees / GST"
                value={`${money(d.finance.platform)} / ${money(d.finance.tax)}`}
                detail="Separate amounts (GST)"
              />
              <Metric
                label="Driver tips"
                value={money(d.tips)}
                detail="Passed to drivers"
              />
            </Box>
          )}
          <StaffFinanceChart />
          <Paper
            variant="outlined"
            sx={{ p: 2.5, borderRadius: 3, display: "grid", gap: 1.5 }}
          >
            <Typography variant="h6" fontWeight={850}>
              Driver tip summary
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Captured tips from shipments you dispatched only. Not dispatcher
              revenue.
            </Typography>
            {(d.driverTips || []).map((t) => (
              <Stack
                key={t.driverId}
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                gap={2}
                sx={{
                  borderBottom: "1px solid",
                  borderColor: "divider",
                  pb: 1,
                }}
              >
                <Box>
                  <Typography fontWeight={800}>{t.driverName}</Typography>
                  <Typography variant="caption">
                    {t.count} verified {t.count === 1 ? "tip" : "tips"}
                  </Typography>
                </Box>
                <Typography fontWeight={800}>{money(t.total)}</Typography>
              </Stack>
            ))}
            {!d.driverTips?.length && (
              <Typography color="text.secondary">
                No driver tips recorded yet.
              </Typography>
            )}
          </Paper>
          {d.vehicles.length === 0 && (
            <Alert severity="warning">
              Register at least one vehicle before assigning shipments.{" "}
              {unlimited
                ? "Your admin fleet has no fixed vehicle quota."
                : "You can register up to five."}
            </Alert>
          )}
          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
            <Typography variant="h6" fontWeight={850}>
              Dispatcher account
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Today’s completed delivery revenue:{" "}
              {money(d.summary.todayRevenue)}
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
                <Typography variant="caption">Registered vehicles</Typography>
                <Typography>{d.vehicles.length} / 5</Typography>
              </Box>
              <Box>
                <Typography variant="caption">Completed orders</Typography>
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
            Active parcel loads
          </Typography>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" },
              gap: 2,
            }}
          >
            {d.active.map((o) => (
              <OrderCard key={o.id} o={o} to={dispatchPath(`orders/${o.id}`)} />
            ))}
            {!d.active.length && (
              <Typography color="text.secondary">
                No active dispatches.
              </Typography>
            )}
          </Box>
          <Typography variant="h6" fontWeight={850}>
            Recent completed / failed shipments
          </Typography>
          {d.history.slice(0, 4).map((o) => (
            <OrderCard key={o.id} o={o} to={dispatchPath(`orders/${o.id}`)} />
          ))}
          {!d.history.length && (
            <Typography color="text.secondary">
              No deliveries recorded yet.
            </Typography>
          )}
        </>
      )}
    </Box>
  );
}
