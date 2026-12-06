import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import AdminRefreshButton from "../../components/admin/AdminRefreshButton";
import AdminLoading from "../../components/admin/AdminLoading";
import { useState } from "react";
import {
  Box,
  Paper,
  Typography,
  Stack,
  TextField,
  MenuItem,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Chip,
} from "@mui/material";
import { Download, History } from "lucide-react";
import { toast } from "sonner";
import { useCustomerData } from "../../hooks/useCustomerData";
import { useAppDispatch } from "../../hooks/useAppDispatch";
import { useAppSelector } from "../../hooks/useAppSelector";
import {
  fetchAdminLogs,
  exportAdminLogs,
} from "../../redux/thunks/adminThunks";
import { apiError } from "../../services/helper/errors";
import {
  adminPaper,
  adminActionSx,
  adminTableSx,
  tableFrameSx,
} from "../../components/admin/adminStyles";
import { dateTime } from "../../constants/shipment";
import FeedbackAlert from "../../components/common/FeedbackAlert";
export default function AdminLogsPage() {
  const [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [role, setRole] = useState(""),
    [outcome, setOutcome] = useState(""),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(0),
    [limit, setLimit] = useState(25);
  const debounced = useDebouncedValue(search);
  const filters = {
    ...(from ? { from: `${from}T00:00:00+05:30` } : {}),
    ...(to ? { to: `${to}T23:59:59.999+05:30` } : {}),
    role,
    outcome,
    search: debounced,
  };
  const q = useCustomerData(fetchAdminLogs, { ...filters, page, limit }, 60000);
  const dispatch = useAppDispatch(),
    busy = useAppSelector((s) => Object.keys(s.admin.pending).length > 0);
  const download = async () => {
    try {
      const csv = await dispatch(exportAdminLogs(filters)).unwrap();
      const url = URL.createObjectURL(
        new Blob([csv], { type: "text/csv;charset=utf-8" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "fleetflow-audit.csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success("Audit CSV downloaded.");
    } catch (e) {
      toast.error(apiError(e).message);
    }
  };
  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        gap={2}
        alignItems={{ sm: "center" }}
      >
        <Box sx={{ flex: 1 }}>
          <Typography variant="h4" fontWeight={850}>
            Activity & audit trail
          </Typography>
          <Typography color="text.secondary">
            Account changes, shipment operations, payment requests and failures.
          </Typography>
        </Box>
        <AdminRefreshButton onClick={q.refresh} loading={q.loading} />
        <Button
          variant="contained"
          sx={adminActionSx}
          disabled={busy}
          startIcon={<Download size={18} />}
          onClick={() => void download()}
        >
          Export CSV
        </Button>
      </Stack>
      <Paper elevation={0} sx={adminPaper}>
        <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 2 }}>
          <History size={20} />
          <Typography variant="body2">
            Records expire after three calendar months. Export ranges may cover
            up to six months; expired records are unavailable.
          </Typography>
        </Stack>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              sm: "repeat(2,minmax(0,1fr))",
              lg: "repeat(5,minmax(0,1fr))",
            },
            gap: 1.5,
            mb: 2,
          }}
        >
          <TextField
            size="small"
            type="date"
            label="From (IST)"
            slotProps={{ inputLabel: { shrink: true } }}
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(0);
            }}
          />
          <TextField
            size="small"
            type="date"
            label="To (IST)"
            slotProps={{ inputLabel: { shrink: true } }}
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(0);
            }}
          />
          <TextField
            select
            size="small"
            label="Role"
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(0);
            }}
          >
            {["", "admin", "customer", "dispatcher", "driver", "public"].map(
              (r) => (
                <MenuItem key={r} value={r}>
                  {r || "All roles"}
                </MenuItem>
              ),
            )}
          </TextField>
          <TextField
            select
            size="small"
            label="Outcome"
            value={outcome}
            onChange={(e) => {
              setOutcome(e.target.value);
              setPage(0);
            }}
          >
            {["", "success", "failure"].map((r) => (
              <MenuItem key={r} value={r}>
                {r || "All outcomes"}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            size="small"
            label="Search actor or action"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
        </Box>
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
        {q.loading && <AdminLoading initial={!q.data} />}
        <TableContainer sx={tableFrameSx}>
          <Table size="small" sx={{ ...adminTableSx, minWidth: 1040 }}>
            <TableHead>
              <TableRow>
                {[
                  "Time (IST)",
                  "Actor",
                  "Action",
                  "Target / scope",
                  "Outcome",
                  "Details",
                  "Duration",
                ].map((x) => (
                  <TableCell key={x} sx={{ fontWeight: 800 }}>
                    {x}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {q.data?.items.map((l) => (
                <TableRow key={l._id} hover>
                  <TableCell>{dateTime(l.at)}</TableCell>
                  <TableCell>
                    <Typography variant="body2" fontWeight={700}>
                      {l.actorName || "Unauthenticated / system"}
                    </Typography>
                    <Typography variant="caption">
                      {l.actorRole} - {l.actorId || "—"}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography
                      variant="body2"
                      sx={{ overflowWrap: "anywhere" }}
                    >
                      {l.description || l.action}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption">
                      {l.target || "—"}
                      {l.scope && ` / ${l.scope}`}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      color={l.outcome === "success" ? "success" : "error"}
                      label={`${l.status} ${l.outcome}`}
                    />
                  </TableCell>
                  <TableCell>
                    <Typography
                      variant="body2"
                      sx={{
                        overflowWrap: "anywhere",
                        minWidth: 220,
                        maxWidth: 380,
                        lineHeight: 1.65,
                      }}
                    >
                      {l.detailsText || "—"}
                    </Typography>
                  </TableCell>
                  <TableCell>{l.durationMs} ms</TableCell>
                </TableRow>
              ))}
              {!q.data?.items.length && !q.loading && (
                <TableRow>
                  <TableCell colSpan={7}>
                    No retained events match these filters.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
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
