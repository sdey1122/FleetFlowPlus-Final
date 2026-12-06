import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import AdminRefreshButton from "../../components/admin/AdminRefreshButton";
import AdminLoading from "../../components/admin/AdminLoading";
import { useEffect, useState } from "react";
import {
  Box,
  Paper,
  Typography,
  Button,
  TextField,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Avatar,
  Chip,
  Stack,
} from "@mui/material";
import { Link, useSearchParams } from "react-router-dom";
import { Trash2, ShieldCheck, ShieldOff, Eye } from "lucide-react";
import { toast } from "sonner";
import { useCustomerData } from "../../hooks/useCustomerData";
import { useAppDispatch } from "../../hooks/useAppDispatch";
import { useAppSelector } from "../../hooks/useAppSelector";
import {
  fetchAdminUsers,
  changeStaffStatus,
  deleteAdminAccount,
} from "../../redux/thunks/adminThunks";
import { apiError } from "../../services/helper/errors";
import {
  adminPaper,
  human,
  adminActionSx,
  adminTableSx,
  tableFrameSx,
} from "../../components/admin/adminStyles";
import { confirmModal } from "../../services/helper/feedback";
import type { IAdminUser } from "../../types/interface/IAdmin";
import FeedbackAlert from "../../components/common/FeedbackAlert";
export default function AdminAccountsPage() {
  const [params] = useSearchParams();
  const initialRole = params.get("role");
  const [role, setRole] = useState(
      initialRole && ["customer", "dispatcher", "driver"].includes(initialRole)
        ? initialRole
        : "customer",
    ),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(0),
    [limit, setLimit] = useState(25);
  const dispatch = useAppDispatch(),
    busy = useAppSelector((s) => Object.keys(s.admin.pending).length > 0);
  const debounced = useDebouncedValue(search);
  const q = useCustomerData(
    fetchAdminUsers,
    { role, search: debounced, page, limit },
    60000,
  );
  useEffect(() => {
    if (q.data && page > Math.max(0, Math.ceil(q.data.total / limit) - 1))
      setPage(Math.max(0, Math.ceil(q.data.total / limit) - 1));
  }, [q.data, page, limit]);
  const change = async (
    u: IAdminUser,
    action: "active" | "inactive" | "delete",
  ) => {
    if (
      !(await confirmModal(
        action === "delete"
          ? `Remove ${u.name}? Login will be revoked; required shipment and financial records are retained.`
          : `${action === "active" ? "Activate" : "Deactivate"} ${u.name}?`,
        action === "delete" ? "Remove account" : "Confirm staff status",
        true,
      ))
    )
      return;
    try {
      if (action === "delete")
        await dispatch(deleteAdminAccount(u.id)).unwrap();
      else
        await dispatch(
          changeStaffStatus({ id: u.id, status: action }),
        ).unwrap();
      toast.success(
        action === "delete" ? "Account removed." : "Staff status updated.",
      );
      q.refresh();
      window.dispatchEvent(new Event("fleetflow:orders-changed"));
    } catch (e) {
      toast.error(apiError(e).message);
    }
  };
  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Box>
        <Typography variant="h4" fontWeight={850}>
          Account directory
        </Typography>
        <Typography color="text.secondary">
          Review customers and staff. Physical scrutiny is mandatory for newly
          registered drivers and dispatchers.
        </Typography>
      </Box>
      <Paper elevation={0} sx={adminPaper}>
        <Stack direction={{ xs: "column", sm: "row" }} gap={2} sx={{ mb: 2 }}>
          <TextField
            select
            size="small"
            label="Account role"
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(0);
            }}
            sx={{ minWidth: 180 }}
          >
            {["customer", "dispatcher", "driver"].map((r) => (
              <MenuItem key={r} value={r}>
                {human(r)}s
              </MenuItem>
            ))}
          </TextField>
          <AdminRefreshButton onClick={q.refresh} loading={q.loading} />
        </Stack>
        {q.error && (
          <FeedbackAlert background severity="error">
            {q.error}
          </FeedbackAlert>
        )}
        {q.loading && <AdminLoading initial={!q.data} />}
        <TableContainer sx={tableFrameSx}>
          <Table size="small" sx={{ ...adminTableSx, minWidth: 850 }}>
            <TableHead>
              <TableRow>
                {["Account", "Contact", "Email", "Status", "Actions"].map(
                  (x) => (
                    <TableCell key={x} sx={{ fontWeight: 800 }}>
                      {x}
                    </TableCell>
                  ),
                )}
              </TableRow>
            </TableHead>
            <TableBody>
              {q.data?.items.map((u) => (
                <TableRow key={u.id} hover>
                  <TableCell>
                    <Stack direction="row" gap={1} alignItems="center">
                      <Avatar
                        src={u.profileImage}
                        sx={{ width: 34, height: 34 }}
                      >
                        {u.name[0]}
                      </Avatar>
                      <Box>
                        <Typography fontWeight={750} variant="body2">
                          {u.name}
                        </Typography>
                        <Typography
                          variant="caption"
                          sx={{
                            color: "text.secondary",
                            fontFamily: "monospace",
                            letterSpacing: ".45px",
                            fontWeight: 600,
                          }}
                          title="Public account reference"
                        >
                          {u.accountReference || "—"}
                        </Typography>
                      </Box>
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">{u.email}</Typography>
                    <Typography variant="caption">{u.phone || "—"}</Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={u.isEmailVerified ? "Verified" : "Pending"}
                      color={u.isEmailVerified ? "success" : "warning"}
                    />
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={human(u.staffStatus)}
                      color={
                        u.staffStatus === "active"
                          ? "success"
                          : u.staffStatus === "pending"
                            ? "warning"
                            : "error"
                      }
                    />
                  </TableCell>
                  <TableCell>
                    <Stack direction="row" gap={1} flexWrap="nowrap">
                      <Button
                        size="small"
                        variant="outlined"
                        color="secondary"
                        sx={{ ...adminActionSx, minWidth: 118 }}
                        component={Link}
                        to={`/admin/accounts/${u.id}`}
                        startIcon={<Eye size={15} />}
                      >
                        Details
                      </Button>
                      {role !== "customer" && (
                        <Button
                          size="small"
                          variant="outlined"
                          sx={{ ...adminActionSx, minWidth: 118 }}
                          disabled={
                            busy ||
                            (!u.isEmailVerified && u.staffStatus !== "active")
                          }
                          onClick={() =>
                            void change(
                              u,
                              u.staffStatus === "active"
                                ? "inactive"
                                : "active",
                            )
                          }
                          startIcon={
                            u.staffStatus === "active" ? (
                              <ShieldOff size={15} />
                            ) : (
                              <ShieldCheck size={15} />
                            )
                          }
                          color={
                            u.staffStatus === "active" ? "warning" : "success"
                          }
                        >
                          {u.staffStatus === "active"
                            ? "Deactivate"
                            : "Activate"}
                        </Button>
                      )}
                      <Button
                        size="small"
                        variant="outlined"
                        color="error"
                        sx={{ ...adminActionSx, minWidth: 118 }}
                        disabled={busy}
                        startIcon={<Trash2 size={15} />}
                        onClick={() => void change(u, "delete")}
                      >
                        Delete
                      </Button>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
              {!q.data?.items.length && !q.loading && (
                <TableRow>
                  <TableCell colSpan={5}>No matching accounts.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          sx={{ mt: 1 }}
          component="div"
          count={q.data?.total ?? -1}
          page={page}
          rowsPerPage={limit}
          rowsPerPageOptions={[10, 25, 50, 100]}
          onPageChange={(_, p) => setPage(p)}
          onRowsPerPageChange={(e) => {
            setLimit(Number(e.target.value));
            setPage(0);
          }}
        />
      </Paper>
    </Box>
  );
}
