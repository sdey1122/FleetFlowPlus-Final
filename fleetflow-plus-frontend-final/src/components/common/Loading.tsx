import { Box, CircularProgress, Typography } from "@mui/material";
import { colors as c } from "../../theme/palette";
export default function Loading() {
  return (
    <Box
      role="status"
      aria-live="polite"
      sx={{
        minHeight: 180,
        display: "grid",
        placeContent: "center",
        justifyItems: "center",
        gap: 1.5,
        p: 3,
      }}
    >
      <Box
        sx={{
          width: 54,
          height: 54,
          borderRadius: 3,
          border: `1px solid ${c.line}`,
          bgcolor: c.paper,
          display: "grid",
          placeItems: "center",
        }}
      >
        <CircularProgress size={27} thickness={4} sx={{ color: c.coral }} />
      </Box>
      <Typography variant="body2" fontWeight={750}>
        Getting things ready…
      </Typography>
      <Typography variant="caption" color="text.secondary">
        Loading your workspace
      </Typography>
    </Box>
  );
}
