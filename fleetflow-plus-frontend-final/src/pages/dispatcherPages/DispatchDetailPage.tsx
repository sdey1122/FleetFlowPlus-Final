import { dispatchPath } from "../../services/helper/dispatchScope";
import FeedbackAlert from "../../components/common/FeedbackAlert";
import { fetchFleetOrder } from "../../redux/thunks/fleetThunks";
import DispatchFinancialPanel from "../../components/fleet/DispatchFinancialPanel";
import { useParams, Link } from "react-router-dom";
import { Box, Button, Typography } from "@mui/material";
import { useCustomerData } from "../../hooks/useCustomerData";
import { OrderCard } from "../../components/fleet/FleetCards";
import ShipmentOperations from "../../components/fleet/ShipmentOperations";
import DeliveryApprovalPanel from "../../components/fleet/DeliveryApprovalPanel";
export default function DispatchDetailPage() {
  const { id = "" } = useParams();
  const q = useCustomerData(fetchFleetOrder, id, 30000);
  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Button
        component={Link}
        to={dispatchPath("history")}
        sx={{ justifySelf: "start" }}
      >
        Back to dispatch history
      </Button>
      {q.error && (
        <FeedbackAlert background severity="error">
          {q.error}
        </FeedbackAlert>
      )}
      {q.loading && !q.data && <Typography>Loading movement…</Typography>}
      {q.data && (
        <>
          <OrderCard o={q.data} />
          <DispatchFinancialPanel order={q.data} onRefresh={q.refresh} />
          <DeliveryApprovalPanel
            key={q.data.id}
            order={q.data}
            onRefresh={q.refresh}
          />
          <ShipmentOperations order={q.data} internal />
        </>
      )}
    </Box>
  );
}
