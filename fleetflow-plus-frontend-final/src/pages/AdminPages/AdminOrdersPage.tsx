import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import AdminRefreshButton from "../../components/admin/AdminRefreshButton";
import AdminLoading from "../../components/admin/AdminLoading";
import { useState } from "react";
import {
  Box,
  Stack,
  Typography,
  Paper,
  TextField,
  MenuItem,
  Button,
  TablePagination,
} from "@mui/material";
import { fetchAdminOrders } from "../../redux/thunks/adminThunks";
import { useCustomerData } from "../../hooks/useCustomerData";
import { adminPaper, human } from "../../components/admin/adminStyles";
import AdminOrderTable from "../../components/admin/AdminOrderTable";
import FeedbackAlert from "../../components/common/FeedbackAlert";
export default function AdminOrdersPage() {
  const [search, setSearch] = useState(""),
    [status, setStatus] = useState(""),
    [page, setPage] = useState(0),
    [limit, setLimit] = useState(25);
  const debounced = useDebouncedValue(search);
  const q = useCustomerData(
    fetchAdminOrders,
    { search: debounced, status, page, limit },
    60000,
  );
  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Box>
        <Typography variant="h4" fontWeight={850}>
          Shipment intelligence
        </Typography>
        <Typography color="text.secondary">
          Search every shipment, including unassigned and pending payments. Open
          full financial and movement records.
        </Typography>
      </Box>
      <Paper elevation={0} sx={adminPaper}>
        <Stack direction={{ xs: "column", sm: "row" }} gap={2}>
          <TextField
            size="small"
            select
            label="Shipment status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(0);
            }}
            sx={{ minWidth: 190 }}
          >
            {[
              "",
              "payment_pending",
              "awaiting_dispatch",
              "dispatcher_assigned",
              "driver_assigned",
              "picked_up",
              "in_transit",
              "out_for_delivery",
              "delivery_review",
              "delivered",
              "cancelled",
              "delivery_failed",
            ].map((s) => (
              <MenuItem key={s} value={s}>
                {s ? human(s) : "All statuses"}
              </MenuItem>
            ))}
          </TextField>
          <AdminRefreshButton onClick={q.refresh} loading={q.loading} />
        </Stack>
      </Paper>
      {q.error && (
        <FeedbackAlert background severity="error">
          {q.error}
        </FeedbackAlert>
      )}
      {q.loading && <AdminLoading initial={!q.data} />}
      <AdminOrderTable rows={q.data?.items || []} />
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
    </Box>
  );
}
