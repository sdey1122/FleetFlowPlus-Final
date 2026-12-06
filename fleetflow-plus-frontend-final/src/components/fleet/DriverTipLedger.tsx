import FeedbackAlert from "../common/FeedbackAlert";
import { useEffect, useState, useCallback, useRef } from "react";
import {
  Box,
  Button,
  Paper,
  Stack,
  Typography,
  Divider,
  CircularProgress,
} from "@mui/material";
import { useAppDispatch } from "../../hooks/useAppDispatch";
import { useAppSelector } from "../../hooks/useAppSelector";
import { loadDriverTips } from "../../redux/thunks/driverTipThunks";
import { money, dateTime } from "../../constants/shipment";
const limit = 20;
export default function DriverTipLedger({
  totalAmount,
  totalCount,
}: {
  totalAmount: number;
  totalCount: number;
}) {
  const dispatch = useAppDispatch(),
    userId = useAppSelector((s) => s.auth.user?.id),
    ledger = useAppSelector((s) => s.driverTips);
  const [page, setPage] = useState(0);
  const refreshRef = useRef<() => void>(() => {});
  const refresh = useCallback(() => refreshRef.current(), []);
  useEffect(() => {
    if (!userId) return;
    let alive = true,
      running = false,
      queued = false;
    let current: { abort: () => void } | undefined;
    const fetch = async () => {
      if (!alive) return;
      if (running) {
        queued = true;
        return;
      }
      running = true;
      const task = dispatch(loadDriverTips({ userId, page, limit }));
      current = task;
      await task;
      running = false;
      if (alive && queued) {
        queued = false;
        void fetch();
      }
    };
    const reload = () => void fetch();
    const poll = () => {
      if (document.visibilityState === "visible") reload();
    };
    refreshRef.current = reload;
    window.addEventListener("fleetflow:orders-changed", reload);
    window.addEventListener("focus", poll);
    const timer = setInterval(poll, 30000);
    reload();
    return () => {
      alive = false;
      current?.abort();
      clearInterval(timer);
      window.removeEventListener("fleetflow:orders-changed", reload);
      window.removeEventListener("focus", poll);
    };
  }, [dispatch, userId, page]);
  const data =
    ledger.owner === userId && ledger.data?.page === page ? ledger.data : null;
  return (
    <Paper
      variant="outlined"
      sx={{ p: 2.5, borderRadius: 3, display: "grid", gap: 1.5 }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        gap={1}
      >
        <Box>
          <Typography variant="h6" fontWeight={850}>
            Tip history
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {totalCount} verified tips - {money(totalAmount)} lifetime total
          </Typography>
        </Box>
        <Button size="small" onClick={refresh}>
          Refresh
        </Button>
      </Stack>
      {ledger.owner === userId && ledger.error && (
        <FeedbackAlert background severity="error">
          {ledger.error}
        </FeedbackAlert>
      )}
      {!data && ledger.status === "loading" && <CircularProgress size={24} />}
      {data?.items.map((t) => (
        <Box key={t.id}>
          <Divider />
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            gap={1}
            sx={{ pt: 1 }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography fontWeight={800} sx={{ overflowWrap: "anywhere" }}>
                {t.customerName}
              </Typography>
              <Typography variant="body2">{t.orderNumber}</Typography>
              <Typography variant="caption">
                {dateTime(t.paidAt)} IST
              </Typography>
            </Box>
            <Typography fontWeight={850}>{money(t.amount)}</Typography>
          </Stack>
        </Box>
      ))}
      {data && !data.total && (
        <Typography color="text.secondary">No verified tips yet.</Typography>
      )}
      <Stack direction="row" gap={1} alignItems="center" justifyContent="end">
        <Typography variant="caption">
          {data?.total
            ? `${page * limit + 1}–${Math.min((page + 1) * limit, data.total)} of ${data.total}`
            : "Page " + (page + 1)}
        </Typography>
        <Button
          size="small"
          disabled={page === 0}
          onClick={() => setPage((p) => p - 1)}
        >
          Previous
        </Button>
        <Button
          size="small"
          disabled={!data || (page + 1) * limit >= data.total}
          onClick={() => setPage((p) => p + 1)}
        >
          Next
        </Button>
      </Stack>
    </Paper>
  );
}
