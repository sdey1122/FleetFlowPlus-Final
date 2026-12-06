import {
  Box,
  LinearProgress,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import { colors as c } from "../../theme/palette";
export default function AdminLoading({
  initial = false,
}: {
  initial?: boolean;
}) {
  return initial ? (
    <Box
      role="status"
      aria-label="Loading records"
      sx={{
        p: 2.5,
        border: `1px solid ${c.line}`,
        borderRadius: 3,
        bgcolor: c.paper,
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="body2" fontWeight={750}>
          Preparing your workspace
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Loading records…
        </Typography>
      </Stack>
      <LinearProgress
        sx={{ mt: 1.5, mb: 2, borderRadius: 4, height: 4, bgcolor: c.ivory }}
      />
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton
          key={i}
          animation="wave"
          variant="rounded"
          height={40}
          sx={{ mb: 1, bgcolor: c.ivory }}
        />
      ))}
    </Box>
  ) : (
    <LinearProgress
      aria-label="Refreshing records"
      sx={{ height: 3, borderRadius: 4, bgcolor: c.ivory }}
    />
  );
}
