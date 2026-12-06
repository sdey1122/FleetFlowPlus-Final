import AdminRefreshButton from "../../components/admin/AdminRefreshButton";
import AdminLoading from "../../components/admin/AdminLoading";
import { useAppDispatch } from "../../hooks/useAppDispatch";
import { useAppSelector } from "../../hooks/useAppSelector";
import { confirmModal } from "../../services/helper/feedback";
import { apiError } from "../../services/helper/errors";
import { toast } from "sonner";
import { useState } from "react";
import {
  Box,
  Paper,
  Stack,
  Typography,
  Avatar,
  Button,
  Chip,
  TablePagination,
  TextField,
  MenuItem,
} from "@mui/material";
import { useParams, Link } from "react-router-dom";
import { useCustomerData } from "../../hooks/useCustomerData";
import {
  fetchAdminUserDetail,
  fetchAdminDispatchers,
  transferAdminVehicle,
} from "../../redux/thunks/adminThunks";
import { adminActionSx } from "../../components/admin/adminStyles";
import {
  adminPaper,
  human,
  FinanceTiles,
  AdminCharts,
} from "../../components/admin/AdminCharts";
import AdminOrderTable from "../../components/admin/AdminOrderTable";
import FeedbackAlert from "../../components/common/FeedbackAlert";
import { money, dateTime } from "../../constants/shipment";
function TransferVehicle({
  id,
  owner,
  refresh,
}: {
  id: string;
  owner: string;
  refresh: () => void;
}) {
  const q = useCustomerData(fetchAdminDispatchers, undefined),
    admin = useAppSelector((s) => s.auth.user),
    dispatch = useAppDispatch(),
    [target, setTarget] = useState(""),
    [busy, setBusy] = useState(false);
  const choices = [
    ...(admin
      ? [
          {
            id: admin.id,
            name: "Admin fleet",
            staffStatus: "active",
            isEmailVerified: true,
          },
        ]
      : []),
    ...(q.data || []).filter(
      (d) => d.id !== owner && d.staffStatus === "active" && d.isEmailVerified,
    ),
  ];
  return (
    <Stack direction="row" gap={1} alignItems="center" sx={{ mt: 1 }}>
      <TextField
        select
        size="small"
        value={target}
        onChange={(e) => setTarget(e.target.value)}
        label="Transfer to fleet"
        sx={{ minWidth: 170 }}
      >
        {choices.map((d) => (
          <MenuItem key={d.id} value={d.id}>
            {d.name}
          </MenuItem>
        ))}
      </TextField>
      <Button
        size="small"
        variant="outlined"
        sx={adminActionSx}
        disabled={!target || busy}
        onClick={async () => {
          if (
            !(await confirmModal(
              "Transfer this idle vehicle to the selected fleet?",
              "Transfer vehicle",
            ))
          )
            return;
          setBusy(true);
          try {
            await dispatch(
              transferAdminVehicle({ id, ownerId: target }),
            ).unwrap();
            toast.success("Vehicle transferred.");
            refresh();
          } catch (e) {
            toast.error(apiError(e).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        Transfer
      </Button>
    </Stack>
  );
}
export default function AdminAccountDetailPage() {
  const { id = "" } = useParams(),
    [page, setPage] = useState(0),
    [limit, setLimit] = useState(25);
  const q = useCustomerData(
      fetchAdminUserDetail,
      { id, query: { page, limit } },
      30000,
    ),
    d = q.data;
  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Button
        component={Link}
        to="/admin/accounts"
        sx={{ justifySelf: "start" }}
      >
        Account directory
      </Button>
      <Box sx={{ justifySelf: "end" }}>
        <AdminRefreshButton onClick={q.refresh} loading={q.loading} />
      </Box>
      {q.error && (
        <FeedbackAlert background severity="error">
          {q.error}
        </FeedbackAlert>
      )}
      {q.loading && !d && <AdminLoading initial={!q.data} />}
      {d && (
        <>
          <Paper elevation={0} sx={adminPaper}>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              gap={2}
              alignItems={{ sm: "center" }}
            >
              <Avatar src={d.user.profileImage} sx={{ width: 72, height: 72 }}>
                {d.user.name[0]}
              </Avatar>
              <Box sx={{ flex: 1 }}>
                <Typography variant="h4" fontWeight={850}>
                  {d.user.name}
                </Typography>
                <Typography color="text.secondary">
                  {d.user.email} - {d.user.phone || "No phone"}
                </Typography>
                <Stack direction="row" gap={1} sx={{ mt: 1 }}>
                  <Chip size="small" label={human(d.user.role)} />
                  <Chip
                    size="small"
                    label={human(d.user.staffStatus)}
                    color={
                      d.user.staffStatus === "active" ? "success" : "warning"
                    }
                  />
                  <Chip
                    size="small"
                    label={
                      d.user.isEmailVerified ? "Email verified" : "Unverified"
                    }
                  />
                </Stack>
              </Box>
              {d.user.role === "dispatcher" && (
                <Button
                  variant="contained"
                  component={Link}
                  to={`/admin/operations/${d.user.id}/dashboard`}
                >
                  Supervise fleet
                </Button>
              )}
            </Stack>
            <Box
              sx={{
                mt: 2,
                display: "grid",
                gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                gap: 1,
              }}
            >
              <Typography variant="body2">
                Registered:{" "}
                {d.user.createdAt ? dateTime(d.user.createdAt) : "—"}
              </Typography>
              <Typography variant="body2">
                DOB: {d.user.dob?.slice(0, 10) || "Not recorded"}
              </Typography>
              <Typography variant="body2">Bio: {d.user.bio || "—"}</Typography>
              <Typography variant="body2">
                Account reference: {d.user.accountReference || "—"}
              </Typography>
            </Box>
          </Paper>
          {d.wallet && (
            <Paper elevation={0} sx={adminPaper}>
              <Typography fontWeight={850}>Refund wallet</Typography>
              <Stack direction="row" gap={2} flexWrap="wrap">
                <Typography>Available: {money(d.wallet.balance)}</Typography>
                <Typography>Used: {money(d.wallet.usedCredit || 0)}</Typography>
                <Typography>
                  Expired: {money(d.wallet.expiredCredit || 0)}
                </Typography>
                <Typography>
                  Issued: {money(d.wallet.refundedCredit || 0)}
                </Typography>
              </Stack>
            </Paper>
          )}
          <FinanceTiles finance={d.finance} tips={d.tips} />
          <AdminCharts statuses={d.statuses} daily={d.daily} />
          {d.user.role === "dispatcher" && (
            <Paper elevation={0} sx={adminPaper}>
              <Typography variant="h6" fontWeight={850}>
                Owned vehicles
              </Typography>
              {d.vehicles.map((v) => (
                <Stack
                  key={v._id}
                  direction="row"
                  justifyContent="space-between"
                  gap={1}
                  sx={{ py: 1, borderBottom: "1px solid #DAD5C8" }}
                >
                  <Typography>
                    {v.name} - {v.registration}
                  </Typography>
                  <Box>
                    <Typography>
                      {v.fuelLitres}/{v.tankLitres} L -{" "}
                      {v.activeOrder ? "Reserved" : "Available"}
                    </Typography>
                    {!v.activeOrder && (
                      <TransferVehicle
                        id={v._id}
                        owner={d.user.id}
                        refresh={q.refresh}
                      />
                    )}
                  </Box>
                </Stack>
              ))}
              {!d.vehicles.length && (
                <Typography>No registered vehicles.</Typography>
              )}
            </Paper>
          )}
          <AdminOrderTable rows={d.orders} />
          <TablePagination
            component="div"
            count={d.total}
            page={page}
            rowsPerPage={limit}
            rowsPerPageOptions={[10, 25, 50, 100]}
            onPageChange={(_, p) => setPage(p)}
            onRowsPerPageChange={(e) => {
              setLimit(Number(e.target.value));
              setPage(0);
            }}
          />
        </>
      )}
    </Box>
  );
}
