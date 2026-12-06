import { Button, CircularProgress } from "@mui/material";
import { RefreshCw } from "lucide-react";
import { adminActionSx } from "./adminStyles";
import { colors as c } from "../../theme/palette";
export default function AdminRefreshButton({
  onClick,
  loading = false,
}: {
  onClick: () => void;
  loading?: boolean;
}) {
  return (
    <Button
      variant="outlined"
      color="secondary"
      disabled={loading}
      onClick={onClick}
      startIcon={
        loading ? (
          <CircularProgress size={15} color="inherit" />
        ) : (
          <RefreshCw size={16} />
        )
      }
      sx={{
        ...adminActionSx,
        minWidth: 116,
        borderColor: c.line,
        bgcolor: c.paper,
        "&:hover": { bgcolor: c.ivory, borderColor: c.stone },
      }}
      aria-label="Refresh records"
    >
      {loading ? "Refreshing…" : "Refresh"}
    </Button>
  );
}
