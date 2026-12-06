import AdminRefreshButton from "../../components/admin/AdminRefreshButton";
import AdminLoading from "../../components/admin/AdminLoading";
import { useState } from "react";
import {
  Box,
  Stack,
  Typography,
  Paper,
  TextField,
  Button,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from "@mui/material";
import { useParams, Link } from "react-router-dom";
import { Download, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useCustomerData } from "../../hooks/useCustomerData";
import { useAppDispatch } from "../../hooks/useAppDispatch";
import {
  fetchAdminOrderDetail,
  fetchAdminReceiptUrl,
  verifyAdminReceipt,
} from "../../redux/thunks/adminThunks";
import {
  adminPaper,
  human,
  adminActionSx,
  adminTableSx,
  tableFrameSx,
} from "../../components/admin/adminStyles";
import { money, dateTime, statusLabel } from "../../constants/shipment";
import { apiError } from "../../services/helper/errors";
import FeedbackAlert from "../../components/common/FeedbackAlert";
import ShipmentOperations from "../../components/fleet/ShipmentOperations";
export default function AdminOrderDetailPage() {
  const { id = "" } = useParams(),
    q = useCustomerData(fetchAdminOrderDetail, id, 30000),
    o = q.data,
    dispatch = useAppDispatch(),
    [code, setCode] = useState(""),
    [payment, setPayment] = useState(""),
    [busy, setBusy] = useState(false);
  const download = async (paymentId: string) => {
    setBusy(true);
    try {
      const url = await dispatch(
        fetchAdminReceiptUrl({ id, paymentId }),
      ).unwrap();
      const a = document.createElement("a");
      a.href = url;
      a.download = `${o?.number || "shipment"}-${paymentId}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      toast.success("Receipt downloaded.");
    } catch (e) {
      toast.error(apiError(e).message);
    } finally {
      setBusy(false);
    }
  };
  const verify = async () => {
    setBusy(true);
    try {
      const r = await dispatch(
        verifyAdminReceipt({
          orderId: id,
          paymentId: payment.trim(),
          code: code.replace(/\s/g, ""),
        }),
      ).unwrap();
      if (r.valid) toast.success("Transaction integrity seal verified.");
      else toast.error("The seal does not match the stored transaction.");
    } catch (e) {
      toast.error(apiError(e).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Button component={Link} to="/admin/orders" sx={{ justifySelf: "start" }}>
        Shipment directory
      </Button>
      <Box sx={{ justifySelf: "end" }}>
        <AdminRefreshButton onClick={q.refresh} loading={q.loading} />
      </Box>
      {q.error && (
        <FeedbackAlert background severity="error">
          {q.error}
        </FeedbackAlert>
      )}
      {q.loading && !o && <AdminLoading initial={!q.data} />}
      {o && (
        <>
          <Paper elevation={0} sx={adminPaper}>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              gap={2}
              alignItems={{ sm: "center" }}
            >
              <Box sx={{ flex: 1 }}>
                <Typography variant="overline" color="text.secondary">
                  {o.trackingId}
                </Typography>
                <Typography variant="h4" fontWeight={850}>
                  {o.number}
                </Typography>
                <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 1 }}>
                  <Chip
                    label={statusLabel(o.status, o.deliveryTiming)}
                    size="small"
                  />
                  <Chip
                    label={`Payment: ${human(o.paymentStatus)}`}
                    size="small"
                  />
                </Stack>
              </Box>
              {o.dispatcher && (
                <Button
                  variant="contained"
                  component={Link}
                  to={`/admin/operations/${o.dispatcher}/orders/${id}`}
                >
                  Open dispatch workspace
                </Button>
              )}
            </Stack>
            <Box
              sx={{
                mt: 2,
                display: "grid",
                gridTemplateColumns: {
                  xs: "1fr",
                  md: "repeat(2,minmax(0,1fr))",
                },
                gap: 1.5,
              }}
            >
              {[
                [
                  "Customer",
                  `${o.customerSnapshot?.name || "—"} - ${o.customerSnapshot?.email || "—"} - ${o.customerSnapshot?.phone || "—"}`,
                ],
                ["Dispatcher", o.dispatcherName || "Unassigned"],
                ["Driver", o.operations?.driverName || "Unassigned"],
                [
                  "Vehicle",
                  o.operations?.vehicleSnapshot?.registration || "Unassigned",
                ],
                ["Pickup", o.shipment.pickup.label],
                ["Destination", o.shipment.destination.label],
                ["Booked", dateTime(o.createdAt)],
                ["Route", `${(o.route.distance / 1000).toFixed(1)} km`],
                [
                  "Parcel",
                  `${o.shipment.weight} kg - ${o.shipment.length} × ${o.shipment.width} × ${o.shipment.height} cm`,
                ],
                ["Internal record ID", id],
              ].map(([k, v]) => (
                <Box
                  key={k}
                  sx={{ p: 1.5, bgcolor: "#EAE7DC", borderRadius: 2 }}
                >
                  <Typography variant="caption" color="text.secondary">
                    {k}
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{ overflowWrap: "anywhere" }}
                    fontWeight={700}
                  >
                    {v}
                  </Typography>
                </Box>
              ))}
            </Box>
          </Paper>
          <Paper elevation={0} sx={adminPaper}>
            <Typography variant="h6" fontWeight={850}>
              Payment breakdown
            </Typography>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "repeat(2,minmax(0,1fr))",
                  md: "repeat(4,minmax(0,1fr))",
                },
                gap: 1.5,
                mt: 2,
              }}
            >
              {[
                ["Delivery charge", o.price.delivery],
                ["Fuel surcharge", o.price.fuelCharge || 0],
                ["Platform fee", o.price.platformFee],
                ["GST", o.price.tax],
                ["Quoted total", o.price.total],
                ["Wallet credit", o.walletUsed || 0],
                ["External due", o.gatewayDue ?? o.price.total],
                ["Refund", o.refund?.amount || 0],
                ["Driver tip", o.tip?.status === "paid" ? o.tip.amount : 0],
                ["Driver commission", o.operations?.driverEarning || 0],
              ].map(([k, v]) => (
                <Box key={String(k)}>
                  <Typography variant="caption">{k}</Typography>
                  <Typography variant="h6" fontWeight={850}>
                    {money(Number(v))}
                  </Typography>
                </Box>
              ))}
            </Box>
          </Paper>
          <ShipmentOperations order={o} />
          <Paper elevation={0} sx={adminPaper}>
            <Typography variant="h6" fontWeight={850}>
              Payment attempts & receipts
            </Typography>
            <TableContainer sx={tableFrameSx}>
              <Table size="small" sx={{ ...adminTableSx, minWidth: 550 }}>
                <TableHead>
                  <TableRow>
                    {["Reference", "Date", "Status", "Amount", "Receipt"].map(
                      (k) => (
                        <TableCell key={k}>{k}</TableCell>
                      ),
                    )}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {o.attempts.map((a) => (
                    <TableRow key={a.paymentId}>
                      <TableCell>{a.paymentId}</TableCell>
                      <TableCell>{dateTime(a.at)}</TableCell>
                      <TableCell>{human(a.status)}</TableCell>
                      <TableCell>{money(a.amount)}</TableCell>
                      <TableCell>
                        {["captured", "failed"].includes(a.status) && (
                          <Button
                            size="small"
                            variant="outlined"
                            sx={adminActionSx}
                            disabled={busy}
                            startIcon={<Download size={15} />}
                            onClick={() => void download(a.paymentId)}
                          >
                            PDF
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            {!o.attempts.length && (
              <Typography color="text.secondary">
                No payment attempts recorded.
              </Typography>
            )}
            <Stack
              direction={{ xs: "column", md: "row" }}
              gap={1.5}
              alignItems={{ md: "center" }}
              sx={{ mt: 3 }}
            >
              <TextField
                size="small"
                label="Payment reference"
                value={payment}
                onChange={(e) => setPayment(e.target.value)}
              />
              <TextField
                size="small"
                label="Receipt integrity code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                sx={{ flex: 1 }}
              />
              <Button
                variant="outlined"
                sx={adminActionSx}
                disabled={
                  busy ||
                  !payment.trim() ||
                  code.replace(/\s/g, "").length !== 64
                }
                startIcon={<ShieldCheck size={17} />}
                onClick={() => void verify()}
              >
                Verify seal
              </Button>
            </Stack>
          </Paper>
          <Paper elevation={0} sx={adminPaper}>
            <Typography variant="h6" fontWeight={850}>
              Shipment timeline
            </Typography>
            {o.timeline.map((t, i) => (
              <Stack
                key={`${t.at}-${i}`}
                direction={{ xs: "column", sm: "row" }}
                gap={1}
                justifyContent="space-between"
                sx={{ py: 1, borderBottom: "1px solid #DAD5C8" }}
              >
                <Typography variant="body2">{t.event}</Typography>
                <Typography variant="caption">{dateTime(t.at)}</Typography>
              </Stack>
            ))}
          </Paper>
        </>
      )}
    </Box>
  );
}
