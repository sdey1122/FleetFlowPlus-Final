import AdminRefreshButton from "../../components/admin/AdminRefreshButton";
import AdminLoading from "../../components/admin/AdminLoading";
import { Box, Paper, Typography, Button, Stack, Chip } from "@mui/material";
import { Link } from "react-router-dom";
import {
  Activity,
  Users,
  Truck,
  PackageCheck,
  UsersRound,
  Warehouse,
  ShieldCheck,
} from "lucide-react";
import { useCustomerData } from "../../hooks/useCustomerData";
import { fetchAdminOverview } from "../../redux/thunks/adminThunks";
import {
  AdminCharts,
  FinanceTiles,
  adminPaper,
} from "../../components/admin/AdminCharts";
import AdminOrderTable from "../../components/admin/AdminOrderTable";
import FeedbackAlert from "../../components/common/FeedbackAlert";
import { colors as c } from "../../theme/palette";
import { dateTime } from "../../constants/shipment";
export default function AdminDashboard() {
  const q = useCustomerData(fetchAdminOverview, undefined, 30000),
    d = q.data;
  return (
    <Box sx={{ display: "grid", gap: 2.5 }}>
      <Paper
        elevation={0}
        sx={{
          bgcolor: c.ink,
          color: c.ivory,
          p: { xs: 3, md: 4 },
          borderRadius: 4,
          position: "relative",
          overflow: "hidden",
        }}
      >
        <Stack
          direction={{ xs: "column", sm: "row" }}
          gap={2}
          alignItems={{ sm: "center" }}
        >
          <Box sx={{ flex: 1 }}>
            <Typography
              variant="overline"
              sx={{ color: c.sand, letterSpacing: 2 }}
            >
              FleetFlow Plus - control centre
            </Typography>
            <Typography variant="h4" fontWeight={850}>
              Operations at a glance.
            </Typography>
            <Typography sx={{ color: c.sand, mt: 1, maxWidth: 650 }}>
              Manage verified staff, monitor shipment performance and supervise
              every fleet from a single secure workspace.
            </Typography>
          </Box>
        </Stack>
        <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 3 }}>
          <Button component={Link} to="/admin/accounts" variant="contained">
            Manage accounts
          </Button>
          <Button
            component={Link}
            to="/admin/operations"
            variant="outlined"
            sx={{ color: c.ivory, borderColor: c.sand }}
          >
            Dispatch control
          </Button>
          <Button
            component={Link}
            to="/admin/profile"
            variant="outlined"
            sx={{ color: c.ivory, borderColor: c.sand }}
          >
            My account
          </Button>
        </Stack>
      </Paper>
      {q.error && (
        <FeedbackAlert
          background
          severity="error"
          action={
            <AdminRefreshButton onClick={q.refresh} loading={q.loading} />
          }
        >
          {q.error}
        </FeedbackAlert>
      )}
      {q.loading && !d && <AdminLoading initial={!q.data} />}
      {d && (
        <>
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            flexWrap="wrap"
          >
            <AdminRefreshButton onClick={q.refresh} loading={q.loading} />
            <Chip
              size="small"
              icon={<Activity size={15} />}
              label={`Updated ${dateTime(d.at)}`}
              color="success"
              variant="outlined"
            />
          </Stack>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "repeat(2,minmax(0,1fr))",
                lg: "repeat(4,minmax(0,1fr))",
              },
              gap: 2,
            }}
          >
            {[
              {
                label: "Registered accounts",
                value: d.accounts.reduce((s, r) => s + r.count, 0),
                Icon: Users,
                detail: `${d.accounts.filter((a) => a._id.status === "pending").reduce((s, a) => s + a.count, 0)} awaiting verification`,
              },
              {
                label: "Fleet vehicles",
                value: d.vehicles.total || 0,
                Icon: Truck,
                detail: `${d.vehicles.busy || 0} reserved`,
              },
              {
                label: "Shipment records",
                value: d.statuses.reduce((s, r) => s + r.count, 0),
                Icon: PackageCheck,
                detail: `${d.statuses.find((s) => s._id === "delivered")?.count || 0} delivered`,
              },
              {
                label: "Recorded fuel",
                value: `${(d.vehicles.fuel || 0).toFixed(1)} L`,
                Icon: Activity,
                detail: `${d.vehicles.capacity || 0} L combined capacity`,
              },
            ].map(({ label, value, Icon, detail }) => (
              <Paper elevation={0} key={label} sx={adminPaper}>
                <Icon size={23} color={c.deep} />
                <Typography
                  color="text.secondary"
                  variant="caption"
                  display="block"
                  sx={{ mt: 1 }}
                >
                  {label}
                </Typography>
                <Typography variant="h4" fontWeight={850}>
                  {value}
                </Typography>
                <Typography variant="caption">{detail}</Typography>
              </Paper>
            ))}
          </Box>
          <Paper
            elevation={0}
            sx={{
              ...adminPaper,
              p: { xs: 2, sm: 3, md: 3.5 },
              borderRadius: "22px",
              background: "#FAF9F5",
              border: "1px solid #E5DFD5",
              position: "relative",
              overflow: "hidden",
            }}
          >
            {/* Section heading */}
            <Stack
              direction={{ xs: "column", sm: "row" }}
              justifyContent="space-between"
              alignItems={{ xs: "stretch", sm: "center" }}
              gap={2}
              sx={{ mb: 3 }}
            >
              <Box>
                <Typography
                  sx={{
                    fontSize: "0.68rem",
                    fontWeight: 800,
                    letterSpacing: "1.8px",
                    color: "#A6342C",
                    textTransform: "uppercase",
                    mb: 0.6,
                  }}
                >
                  Account intelligence
                </Typography>

                <Typography
                  variant="h6"
                  sx={{
                    fontWeight: 850,
                    fontSize: { xs: "1.2rem", md: "1.45rem" },
                    letterSpacing: "-0.6px",
                    color: "#282825",
                  }}
                >
                  Account breakdown
                </Typography>

                <Typography
                  sx={{
                    fontSize: "0.8rem",
                    color: "#777570",
                    mt: 0.5,
                  }}
                >
                  A closer look at your registered users.
                </Typography>
              </Box>

              {/* Total accounts */}
              <Box
                sx={{
                  minWidth: 155,
                  px: 2.5,
                  py: 1.7,
                  borderRadius: "14px",
                  background: "#282825",
                  color: "#EAE7DC",
                  position: "relative",
                  overflow: "hidden",

                  "&::after": {
                    content: '""',
                    position: "absolute",
                    width: 100,
                    height: 100,
                    borderRadius: "50%",
                    border: "18px solid rgba(216,195,165,0.08)",
                    right: -35,
                    top: -35,
                    pointerEvents: "none",
                  },
                }}
              >
                <Stack direction="row" alignItems="center" gap={1}>
                  <UsersRound size={15} color="#D8C3A5" />

                  <Typography
                    sx={{
                      fontSize: "0.72rem",
                      color: "#D8C3A5",
                      fontWeight: 600,
                    }}
                  >
                    Total accounts
                  </Typography>
                </Stack>

                <Typography
                  sx={{
                    fontSize: "1.9rem",
                    fontWeight: 850,
                    letterSpacing: "-1px",
                    lineHeight: 1.3,
                    mt: 0.5,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {d.accounts
                    .reduce((total, account) => total + account.count, 0)
                    .toLocaleString("en-IN")}
                </Typography>
              </Box>
            </Stack>

            {/* Account statistics grid */}
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "minmax(0, 1fr)",
                  sm: "repeat(2, minmax(0, 1fr))",
                  lg: "repeat(3, minmax(0, 1fr))",
                },
                gap: 1.8,
                borderTop: "1px solid #E5DFD5",
                pt: 3,
              }}
            >
              {d.accounts.map((a) => {
                const role = String(a._id.role).toLowerCase();
                const status = String(a._id.status).toLowerCase();

                const RoleIcon =
                  role === "customer"
                    ? UsersRound
                    : role === "dispatcher"
                      ? Warehouse
                      : role === "driver"
                        ? Truck
                        : ShieldCheck;

                const roleLabel =
                  role === "customer"
                    ? "Customers"
                    : role === "dispatcher"
                      ? "Dispatchers"
                      : role === "driver"
                        ? "Drivers"
                        : role.charAt(0).toUpperCase() + role.slice(1);

                const statusTheme =
                  status === "pending"
                    ? {
                        color: "#987029",
                        background: "#F4E8D3",
                        label: "Pending approval",
                      }
                    : status === "inactive"
                      ? {
                          color: "#B74439",
                          background: "#F7E2DE",
                          label: "Inactive",
                        }
                      : status === "active"
                        ? {
                            color: "#39734F",
                            background: "#E3EDE3",
                            label: "Active",
                          }
                        : {
                            color: "#777570",
                            background: "#EAE7DC",
                            label:
                              status.charAt(0).toUpperCase() + status.slice(1),
                          };

                const totalAccounts = d.accounts.reduce(
                  (total, account) => total + account.count,
                  0,
                );

                const percentage =
                  totalAccounts > 0 ? (a.count / totalAccounts) * 100 : 0;

                return (
                  <Box
                    key={`${role}:${status}`}
                    sx={{
                      p: 2.2,
                      minWidth: 0,
                      borderRadius: "16px",
                      border: "1px solid #E5DFD5",
                      background: "#FFFFFF",
                      position: "relative",
                      overflow: "hidden",
                      transition:
                        "transform 220ms ease, box-shadow 220ms ease, border-color 220ms ease",

                      "&:hover": {
                        transform: "translateY(-3px)",
                        borderColor: "#D8C3A5",
                        boxShadow: "0 10px 24px rgba(40,40,37,0.07)",
                      },

                      "@media (prefers-reduced-motion: reduce)": {
                        transition: "none",

                        "&:hover": {
                          transform: "none",
                        },
                      },
                    }}
                  >
                    {/* Icon and status */}
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      gap={1}
                    >
                      <Box
                        sx={{
                          width: 44,
                          height: 44,
                          flexShrink: 0,
                          borderRadius: "13px",
                          display: "grid",
                          placeItems: "center",
                          background: "#EAE7DC",
                          color: "#282825",
                        }}
                      >
                        <RoleIcon size={21} strokeWidth={1.8} />
                      </Box>

                      <Stack
                        direction="row"
                        alignItems="center"
                        gap={0.7}
                        sx={{
                          px: 1.2,
                          py: 0.6,
                          borderRadius: "20px",
                          background: statusTheme.background,
                          color: statusTheme.color,
                        }}
                      >
                        <Box
                          sx={{
                            width: 6,
                            height: 6,
                            flexShrink: 0,
                            borderRadius: "50%",
                            background: statusTheme.color,
                          }}
                        />

                        <Typography
                          sx={{
                            fontSize: "0.65rem",
                            fontWeight: 750,
                          }}
                        >
                          {statusTheme.label}
                        </Typography>
                      </Stack>
                    </Stack>

                    {/* Account count */}
                    <Typography
                      sx={{
                        mt: 2.5,
                        fontSize: "2.15rem",
                        fontWeight: 850,
                        color: "#282825",
                        letterSpacing: "-1.5px",
                        lineHeight: 1.1,
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {a.count.toLocaleString("en-IN")}
                    </Typography>

                    <Typography
                      sx={{
                        fontSize: "0.9rem",
                        fontWeight: 700,
                        color: "#282825",
                        mt: 0.8,
                      }}
                    >
                      {roleLabel}
                    </Typography>

                    <Typography
                      sx={{
                        fontSize: "0.72rem",
                        color: "#777570",
                        mt: 0.4,
                      }}
                    >
                      {statusTheme.label} accounts
                    </Typography>

                    {/* Distribution indicator */}
                    <Box
                      sx={{
                        height: 5,
                        borderRadius: "10px",
                        background: "#EAE7DC",
                        overflow: "hidden",
                        mt: 2.2,
                      }}
                    >
                      <Box
                        sx={{
                          width: `${percentage}%`,
                          height: "100%",
                          borderRadius: "10px",
                          background: statusTheme.color,
                          transition: "width 400ms ease",

                          "@media (prefers-reduced-motion: reduce)": {
                            transition: "none",
                          },
                        }}
                      />
                    </Box>

                    <Typography
                      sx={{
                        mt: 1,
                        fontSize: "0.68rem",
                        color: "#777570",
                        fontWeight: 500,
                      }}
                    >
                      {percentage.toFixed(1)}% of total accounts
                    </Typography>
                  </Box>
                );
              })}
            </Box>

            {/* Empty state */}
            {d.accounts.length === 0 && (
              <Stack
                alignItems="center"
                justifyContent="center"
                gap={1.5}
                sx={{
                  py: 5,
                  color: "#8E8D8A",
                }}
              >
                <UsersRound size={32} strokeWidth={1.5} />

                <Typography fontWeight={700} color="#282825">
                  No accounts available
                </Typography>

                <Typography fontSize="0.8rem">
                  Registered accounts will appear here.
                </Typography>
              </Stack>
            )}

            {/* Status legend */}
            <Stack
              direction="row"
              justifyContent="center"
              alignItems="center"
              flexWrap="wrap"
              gap={2.5}
              sx={{
                mt: 3,
                pt: 2,
                borderTop: "1px solid #E5DFD5",
              }}
            >
              {[
                { label: "Active", color: "#39734F" },
                { label: "Pending approval", color: "#987029" },
                { label: "Inactive", color: "#B74439" },
              ].map((item) => (
                <Stack
                  key={item.label}
                  direction="row"
                  alignItems="center"
                  gap={0.8}
                >
                  <Box
                    sx={{
                      width: 7,
                      height: 7,
                      borderRadius: "50%",
                      background: item.color,
                    }}
                  />

                  <Typography
                    sx={{
                      fontSize: "0.7rem",
                      fontWeight: 550,
                      color: "#777570",
                    }}
                  >
                    {item.label}
                  </Typography>
                </Stack>
              ))}
            </Stack>
          </Paper>
          <Typography variant="h6" fontWeight={850}>
            Financial overview
          </Typography>
          <FinanceTiles finance={d.finance} tips={d.tips} />
          <AdminCharts
            statuses={d.statuses}
            daily={d.daily}
            hourly={d.hourly}
          />
          <AdminOrderTable rows={d.recent} title="Latest shipment activity" />
        </>
      )}
    </Box>
  );
}
