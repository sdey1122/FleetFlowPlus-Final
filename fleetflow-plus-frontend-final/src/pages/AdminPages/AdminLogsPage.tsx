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
  CircularProgress,
  Tooltip,
} from "@mui/material";
import { Download, History, FileSpreadsheet, ChartNoAxesCombined, FilterX } from "lucide-react";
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
  human,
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
  const dispatch = useAppDispatch();
  const busy = useAppSelector((s) =>
    Object.values(s.admin.pending).some((type) => type.startsWith("admin/exportAdminLogs/")),
  );
  const [exporting, setExporting] = useState<"xlsx" | "csv" | null>(null);
  const download = async (format: "xlsx" | "csv") => {
    if (exporting || busy) return;
    setExporting(format);
    try {
      const url = await dispatch(exportAdminLogs({ ...filters, format })).unwrap();
      const a = document.createElement("a");
      a.href = url;
      a.download = `fleetflow-audit-${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      toast.success(format === "xlsx" ? "Excel audit report downloaded." : "Audit CSV downloaded.");
    } catch (e) {
      toast.error(apiError(e).message);
    } finally { setExporting(null); }
  };
  const exportDisabled = busy || !!exporting || search !== debounced || !!(from && to && from > to);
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
      </Stack>
      <Paper elevation={0} sx={{ ...adminPaper, bgcolor: "#282825", color: "#EAE7DC", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 2.5 }}>
        <Box sx={{ width: 52, height: 52, display: "grid", placeItems: "center", borderRadius: 3, bgcolor: "#D8C3A5", color: "#282825", flexShrink: 0 }}>
          <ChartNoAxesCombined size={26} strokeWidth={1.7} />
        </Box>
        <Box sx={{ flex: "1 1 240px", minWidth: 0 }}>
          <Typography fontSize="0.68rem" fontWeight={800} letterSpacing=".14em" color="#D8C3A5">AUDIT INTELLIGENCE</Typography>
          <Typography variant="h6" fontWeight={850}>Export audit report</Typography>
          <Typography variant="body2" sx={{ color: "#D8C3A5", mt: .5 }}>Excel dashboard, editable charts and a filterable activity ledger. Includes all matching retained records, not just this page (up to 20,000 for Excel).</Typography>
        </Box>
        <Stack direction="row" flexWrap="wrap" gap={1} sx={{ width: { xs: "100%", sm: "auto" } }}>
          <Button variant="contained" disabled={exportDisabled} startIcon={exporting === "xlsx" ? <CircularProgress size={16} color="inherit" /> : <FileSpreadsheet size={18} />} onClick={() => void download("xlsx")} sx={{ ...adminActionSx, height: 42, bgcolor: "#E85A4F", color: "#282825", "&:hover": { bgcolor: "#E98074", boxShadow: "none" }, "&.Mui-disabled": { color: "#D8C3A5", bgcolor: "#625E56" } }}>Download Excel</Button>
          <Button variant="outlined" disabled={exportDisabled} startIcon={exporting === "csv" ? <CircularProgress size={16} color="inherit" /> : <Download size={18} />} onClick={() => void download("csv")} sx={{ ...adminActionSx, height: 42, borderColor: "#8E8D8A", color: "#EAE7DC", "&:hover": { borderColor: "#D8C3A5", bgcolor: "#FFFFFF0D" }, "&.Mui-disabled": { color: "#8E8D8A", borderColor: "#625E56" } }}>CSV</Button>
        </Stack>
      </Paper>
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
            {["", "admin", "customer", "dispatcher", "driver", "public", "system"].map(
              (r) => (
                <MenuItem key={r} value={r}>
                  {r ? human(r) : "All roles"}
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
                {r ? human(r) : "All outcomes"}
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
        <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1} sx={{ mb: 2 }}>
          <Typography variant="body2" color="text.secondary" role="status">{q.data ? `${q.data.total.toLocaleString("en-IN")} matching retained events` : "Retained activity records"}</Typography>
          <Button size="small" startIcon={<FilterX size={15} />} sx={adminActionSx} disabled={!from && !to && !role && !outcome && !search} onClick={() => { setFrom(""); setTo(""); setRole(""); setOutcome(""); setSearch(""); setPage(0); }}>Clear filters</Button>
        </Stack>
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
          <Table size="small" sx={{ ...adminTableSx, minWidth: 1260 }}>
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
                      {l.actorDisplay || l.actorName || "Unauthenticated / system"}
                    </Typography>
                    <Typography variant="caption">
                      {l.roleText || human(l.actorRole)}{l.actorReference ? ` · ${l.actorReference}` : ""}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography
                      variant="body2"
                      sx={{ overflowWrap: "anywhere" }}
                    >
                      {l.description || l.activity || "Recorded activity"}
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ minWidth: 220, maxWidth: 300 }}>
                    <Stack gap={.75}>
                      <Box>
                        <Typography variant="caption" color="text.secondary" fontWeight={750}>Target</Typography>
                        <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>{l.targetText || "—"}</Typography>
                      </Box>
                      <Box sx={{ pt: .6, borderTop: "1px dashed #DAD5C8" }}>
                        <Typography variant="caption" color="text.secondary" fontWeight={750}>Workspace / scope</Typography>
                        <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>{l.scopeText || "—"}</Typography>
                      </Box>
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <Tooltip title="HTTP request outcome, not a payment or shipment settlement status">
                      <Chip size="small" color={l.outcome === "success" ? "success" : l.outcome === "failure" ? "error" : "default"} label={l.outcomeText || human(l.outcome)} sx={{ fontWeight: 750 }} />
                    </Tooltip>
                    <Typography display="block" variant="caption" color="text.secondary" sx={{ mt: .6 }}>HTTP {l.status}</Typography>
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
                      {l.detailsText && l.detailsText !== "-" ? l.detailsText : "—"}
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
