import { useSyncExternalStore } from "react";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  IconButton,
  Typography,
} from "@mui/material";
import {
  CheckCircle2,
  CircleAlert,
  Info,
  ShieldQuestion,
  TriangleAlert,
  X,
} from "lucide-react";
import { colors as c } from "../../theme/palette";
import {
  dismissFeedback,
  feedbackSnapshot,
  subscribeFeedback,
} from "../../services/helper/feedback";
const appearance = {
  success: {
    icon: CheckCircle2,
    title: "All set.",
    color: "#39734F",
    background: "#E1EDE2",
    eyebrow: "SUCCESS",
  },
  error: {
    icon: CircleAlert,
    title: "Something needs attention.",
    color: c.deep,
    background: "#F8E4DF",
    eyebrow: "UNABLE TO COMPLETE",
  },
  warning: {
    icon: TriangleAlert,
    title: "A quick heads-up.",
    color: "#795526",
    background: "#F1E5CF",
    eyebrow: "PLEASE REVIEW",
  },
  info: {
    icon: Info,
    title: "Good to know.",
    color: c.ink,
    background: c.ivory,
    eyebrow: "FLEETFLOW UPDATE",
  },
  confirm: {
    icon: ShieldQuestion,
    title: "Confirm action",
    color: c.deep,
    background: c.ivory,
    eyebrow: "CONFIRMATION",
  },
};
export default function FeedbackModal() {
  const item = useSyncExternalStore(
    subscribeFeedback,
    feedbackSnapshot,
    feedbackSnapshot,
  )[0];
  if (!item) return null;
  const a = appearance[item.kind],
    Icon = a.icon,
    confirm = item.kind === "confirm";
  const close = () => dismissFeedback(item.id);
  return (
    <Dialog
      key={item.id}
      open
      onClose={close}
      fullWidth
      maxWidth="xs"
      aria-labelledby="feedback-title"
      aria-describedby="feedback-message"
      slotProps={{
        paper: {
          role: "alertdialog",
          sx: {
            m: { xs: 1.5, sm: 3 },
            borderRadius: 4,
            bgcolor: c.paper,
            overflow: "hidden",
            boxShadow: "0 30px 90px #28282540",
          },
        },
        backdrop: { sx: { bgcolor: "#28282580", backdropFilter: "blur(3px)" } },
      }}
    >
      <Box sx={{ height: 5, bgcolor: c.coral }} />
      <Box
        sx={{
          px: { xs: 2.5, sm: 3.5 },
          pt: 3,
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
        }}
      >
        <Box
          sx={{
            width: 66,
            height: 66,
            bgcolor: a.background,
            color: a.color,
            borderRadius: 3,
            display: "grid",
            placeItems: "center",
          }}
        >
          <Icon size={34} strokeWidth={1.8} />
        </Box>
        <IconButton onClick={close} aria-label="Close message" size="small">
          <X size={20} />
        </IconButton>
      </Box>
      <DialogContent sx={{ px: { xs: 2.5, sm: 3.5 }, pt: 2.5, pb: 1 }}>
        <Typography
          variant="overline"
          sx={{ color: a.color, letterSpacing: 1.8, fontWeight: 800 }}
        >
          {a.eyebrow}
        </Typography>
        <Typography
          id="feedback-title"
          component="h2"
          variant="h5"
          sx={{ fontWeight: 850, letterSpacing: "-.04em", mt: 0.3 }}
        >
          {item.title || a.title}
        </Typography>
        <Typography
          id="feedback-message"
          color="text.secondary"
          sx={{
            mt: 1.5,
            lineHeight: 1.65,
            whiteSpace: "pre-wrap",
            overflowWrap: "anywhere",
          }}
        >
          {item.message}
        </Typography>
      </DialogContent>
      <DialogActions sx={{ px: { xs: 2.5, sm: 3.5 }, pt: 2, pb: 3.5, gap: 1 }}>
        {confirm && (
          <Button
            autoFocus
            fullWidth
            variant="outlined"
            color="secondary"
            onClick={close}
          >
            Cancel
          </Button>
        )}
        <Button
          autoFocus={!confirm}
          fullWidth
          variant="contained"
          onClick={() => dismissFeedback(item.id, true)}
          sx={{ borderRadius: 2.5, minHeight: 46, bgcolor: c.coral }}
        >
          {confirm ? "Confirm" : "Continue"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
