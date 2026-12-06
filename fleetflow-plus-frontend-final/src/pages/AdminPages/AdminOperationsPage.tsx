import AdminRefreshButton from "../../components/admin/AdminRefreshButton";
import AdminLoading from "../../components/admin/AdminLoading";
import { Box, Paper, Typography, Button, Stack, Chip } from "@mui/material";
import {
  Link,
  NavLink,
  Outlet,
  useParams,
  useLocation,
} from "react-router-dom";
import { Truck, ArrowUpRight } from "lucide-react";
import { useCustomerData } from "../../hooks/useCustomerData";
import { useAppSelector } from "../../hooks/useAppSelector";
import { fetchAdminDispatchers } from "../../redux/thunks/adminThunks";
import { adminPaper, human } from "../../components/admin/adminStyles";
import FeedbackAlert from "../../components/common/FeedbackAlert";
export default function AdminOperationsPage() {
  const q = useCustomerData(fetchAdminDispatchers, undefined, 60000),
    user = useAppSelector((s) => s.auth.user);
  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        gap={2}
        alignItems={{ sm: "center" }}
        justifyContent="space-between"
      >
        <Typography variant="h4" fontWeight={850}>
          Dispatch supervision
        </Typography>
        <AdminRefreshButton onClick={q.refresh} loading={q.loading} />
      </Stack>
      <Typography color="text.secondary">
        Open the administrator’s own fleet or supervise a specific dispatcher.
        Existing shipment ownership and resource locks remain enforced.
      </Typography>
      {user && (
        <Paper elevation={0} sx={adminPaper}>
          <Typography variant="h6" fontWeight={850}>
            Direct fleet control
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Register unlimited vehicles in your own fleet, assign verified
            drivers, and manage the full dispatch lifecycle.
          </Typography>
          <Stack direction="row" gap={1} flexWrap="wrap">
            <Button
              variant="contained"
              component={Link}
              to={`/admin/operations/${user.id}/vehicles`}
            >
              Manage vehicles
            </Button>
            <Button
              variant="outlined"
              component={Link}
              to={`/admin/operations/${user.id}/queue`}
            >
              Assign drivers & shipments
            </Button>
            <Button
              variant="outlined"
              component={Link}
              to="/admin/accounts?role=driver"
            >
              Driver directory
            </Button>
          </Stack>
        </Paper>
      )}
      {q.error && (
        <FeedbackAlert background severity="error">
          {q.error}
        </FeedbackAlert>
      )}
      {q.loading && !q.data && <AdminLoading initial={!q.data} />}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            md: "repeat(2,minmax(0,1fr))",
            xl: "repeat(3,minmax(0,1fr))",
          },
          gap: 2,
        }}
      >
        {[
          ...(user
            ? [
                {
                  id: user.id,
                  name: "Admin fleet",
                  staffStatus: "active",
                  isEmailVerified: true,
                },
              ]
            : []),
          ...(q.data || []),
        ].map((d) => (
          <Paper key={d.id} elevation={0} sx={adminPaper}>
            <Stack direction="row" alignItems="center" gap={1}>
              <Truck size={25} />
              <Box sx={{ flex: 1 }}>
                <Typography fontWeight={850}>{d.name}</Typography>
                <Chip size="small" label={human(d.staffStatus)} />
              </Box>
            </Stack>
            <Button
              sx={{ mt: 2 }}
              component={Link}
              to={`/admin/operations/${d.id}/dashboard`}
              endIcon={<ArrowUpRight size={16} />}
              variant="outlined"
            >
              Open workspace
            </Button>
          </Paper>
        ))}
      </Box>
    </Box>
  );
}
export function AdminScopedWorkspace() {
  const { dispatcherId = "" } = useParams(),
    loc = useLocation();
  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Paper elevation={0} sx={adminPaper}>
        <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
          <Button component={Link} to="/admin/operations">
            Switch dispatcher
          </Button>
          <Chip size="small" label="Admin supervision" />
          <Typography variant="caption">Managing selected fleet</Typography>
        </Stack>
        <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 1 }}>
          {[
            ["dashboard", "Overview"],
            ["vehicles", "Vehicles & fuel"],
            ["queue", "Dispatch queue"],
            ["history", "Dispatch history"],
          ].map(([path, label]) => (
            <Button
              key={path}
              component={NavLink}
              to={`/admin/operations/${dispatcherId}/${path}`}
              sx={{ "&.active": { bgcolor: "#EAE7DC", fontWeight: 800 } }}
            >
              {label}
            </Button>
          ))}
        </Stack>
      </Paper>
      <Box key={`${dispatcherId}:${loc.pathname}`}>
        <Outlet />
      </Box>
    </Box>
  );
}
