import {
  Box,
  Paper,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TableContainer,
  Chip,
  Button,
} from "@mui/material";
import { Link } from "react-router-dom";
import type { IAdminOrder } from "../../types/interface/IAdmin";
import { money, dateTime } from "../../constants/shipment";
import {
  adminPaper,
  human,
  adminActionSx,
  adminTableSx,
  tableFrameSx,
} from "./adminStyles";
export default function AdminOrderTable({
  rows,
  title = "Shipment records",
}: {
  rows: IAdminOrder[];
  title?: string;
}) {
  return (
    <Paper elevation={0} sx={adminPaper}>
      <Typography variant="h6" fontWeight={850} sx={{ mb: 2 }}>
        {title}
      </Typography>
      <TableContainer sx={tableFrameSx}>
        <Table size="small" sx={{ ...adminTableSx, minWidth: 650 }}>
          <TableHead>
            <TableRow>
              {[
                "Reference",
                "Created (IST)",
                "Status",
                "Payment",
                "Total",
                "Driver",
                "Action",
              ].map((x) => (
                <TableCell key={x} sx={{ fontWeight: 800 }}>
                  {x}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((o) => (
              <TableRow key={o._id} hover>
                <TableCell>{o.number}</TableCell>
                <TableCell>{dateTime(o.createdAt)}</TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    label={human(o.status)}
                    color={
                      o.status === "delivered"
                        ? "success"
                        : o.status === "delivery_failed"
                          ? "error"
                          : "default"
                    }
                  />
                </TableCell>
                <TableCell>{human(o.paymentStatus)}</TableCell>
                <TableCell>{money(o.price.total)}</TableCell>
                <TableCell>
                  {o.operations?.driverName || "Unassigned"}
                </TableCell>
                <TableCell>
                  <Button
                    size="small"
                    variant="outlined"
                    color="secondary"
                    sx={{ ...adminActionSx, minWidth: 94 }}
                    component={Link}
                    to={`/admin/orders/${o._id}`}
                  >
                    Details
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {!rows.length && (
              <TableRow>
                <TableCell colSpan={7}>
                  <Box sx={{ py: 3, textAlign: "center" }}>
                    No shipment records.
                  </Box>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
}
