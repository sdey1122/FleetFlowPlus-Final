import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  LinearProgress,
  Pagination,
  Paper,
  Skeleton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  CheckCircle2,
  Clock3,
  Fuel,
  Gauge,
  History,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Truck,
  X,
} from "lucide-react";
import FeedbackAlert from "../../components/common/FeedbackAlert";
import PlaceField from "../../components/journey/PlaceField";
import { useFleetWorkflows } from "../../hooks/useWorkflowApi";
import { useCustomerData } from "../../hooks/useCustomerData";
import { useFleetAction } from "../../hooks/useFleetAction";
import { useAppSelector } from "../../hooks/useAppSelector";
import { fetchFleetOverview } from "../../redux/thunks/fleetThunks";
import type { IPlace } from "../../types/interface/IPlace";
import type { IVehicle } from "../../types/interface/IFleet";
import { dateTime } from "../../constants/shipment";
import { colors as c } from "../../theme/palette";

const PAGE_SIZE = 12;
const initialForm = {
  registration: "",
  name: "",
  capacityKg: "100",
  tankLitres: "50",
  fuelLitres: "30",
  kmPerLitre: "12",
};
const emptyReading = {
  fuelLitres: "",
  tankLitres: "",
  kmPerLitre: "",
  note: "",
};
const numberFormat = (value: number) =>
  value.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const locationLabel = (v: IVehicle) =>
  v.location.label ||
  `${v.location.lat.toFixed(4)}, ${v.location.lon.toFixed(4)}`;
const fuelPercent = (v: IVehicle) =>
  v.tankLitres > 0
    ? Math.max(0, Math.min(100, (v.fuelLitres / v.tankLitres) * 100))
    : 0;
const sectionSx = {
  p: { xs: 1.75, sm: 2.5 },
  border: `1px solid ${c.line}`,
  borderRadius: "18px",
  bgcolor: c.paper,
  minWidth: 0,
  boxSizing: "border-box",
} as const;
const buttonSx = {
  minHeight: 42,
  borderRadius: "11px",
  fontWeight: 750,
  textTransform: "none",
  fontSize: "0.8rem",
  lineHeight: 1.4,
  px: 1.75,
  py: 1,
  whiteSpace: "normal",
  minWidth: 0,
  boxShadow: "none",
} as const;
const outlinedSx = {
  ...buttonSx,
  color: c.ink,
  borderColor: c.line,
  bgcolor: "#FFFFFF",
  "&:hover": { bgcolor: c.ivory, borderColor: c.sand, boxShadow: "none" },
} as const;
const primarySx = {
  ...buttonSx,
  bgcolor: c.coral,
  color: c.ink,
  "&:hover": { bgcolor: c.soft, boxShadow: "none" },
} as const;
const fieldSx = {
  minWidth: 0,
  "& .MuiOutlinedInput-root": {
    borderRadius: "11px",
    bgcolor: "#FFFFFF",
    "& fieldset": { borderColor: c.line },
    "&:hover fieldset": { borderColor: c.stone },
    "&.Mui-focused fieldset": { borderColor: c.coral },
  },
  "& .MuiInputLabel-root.Mui-focused": { color: c.deep },
} as const;
const dialogPaperSx = {
  m: { xs: 1.5, sm: 3 },
  width: { xs: "calc(100% - 24px)", sm: "calc(100% - 48px)" },
  borderRadius: { xs: "18px", sm: "22px" },
  bgcolor: c.paper,
  border: `1px solid ${c.line}`,
  boxShadow: "0 24px 80px rgba(40,40,37,0.2)",
  // Let long forms scroll inside the dialog, including on short screens.
  overflowY: "auto",
} as const;
const dialogContentSx = {
  display: "grid",
  gap: 2.25,
  px: { xs: 2, sm: 3 },
  "&&": { pt: 3, pb: 2.5 },
  minWidth: 0,
  overflow: "visible",
} as const;
const dialogActionsSx = {
  p: { xs: 2, sm: 3 },
  borderTop: `1px solid ${c.line}`,
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: 1.25,
} as const;
const formGridSx = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))",
  gap: 2,
  minWidth: 0,
} as const;

function DialogHeading({
  title,
  description,
  icon: Icon,
  onClose,
  busy,
}: {
  title: string;
  description: string;
  icon: typeof Truck;
  onClose: () => void;
  busy: boolean;
}) {
  return (
    <DialogTitle
      component="div"
      sx={{ p: { xs: 2, sm: 3 }, borderBottom: `1px solid ${c.line}` }}
    >
      <Stack direction="row" alignItems="flex-start" gap={1.5}>
        <Box
          sx={{
            width: 44,
            height: 44,
            flexShrink: 0,
            display: "grid",
            placeItems: "center",
            borderRadius: "12px",
            bgcolor: c.ivory,
            color: c.deep,
          }}
        >
          <Icon size={22} strokeWidth={1.8} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography
            component="h2"
            sx={{
              fontSize: { xs: "1.05rem", sm: "1.25rem" },
              fontWeight: 850,
              color: c.ink,
              lineHeight: 1.3,
              overflowWrap: "anywhere",
            }}
          >
            {title}
          </Typography>
          <Typography
            sx={{
              color: c.muted,
              fontSize: "0.78rem",
              mt: 0.5,
              lineHeight: 1.6,
            }}
          >
            {description}
          </Typography>
        </Box>
        <IconButton
          aria-label="Close dialog"
          disabled={busy}
          onClick={onClose}
          size="small"
          sx={{
            color: c.muted,
            flexShrink: 0,
            "&:hover": { bgcolor: c.ivory, color: c.deep },
          }}
        >
          <X size={19} />
        </IconButton>
      </Stack>
    </DialogTitle>
  );
}

export default function VehiclePage() {
  const fleetApi = useFleetWorkflows();
  const { dispatcherId } = useParams();
  const user = useAppSelector((s) => s.auth.user);
  const unlimited = user?.role === "admin" && dispatcherId === user.id;
  const q = useCustomerData(fetchFleetOverview, undefined, 30000);
  const action = useFleetAction(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [branch, setBranch] = useState<IPlace | null>(null);
  const [edit, setEdit] = useState<IVehicle | null>(null);
  const [moving, setMoving] = useState<IVehicle | null>(null);
  const [position, setPosition] = useState<IPlace | null>(null);
  const [positionNote, setPositionNote] = useState("");
  const [form, setForm] = useState(initialForm);
  const [reading, setReading] = useState(emptyReading);

  const vehicles = useMemo(() => q.data?.vehicles ?? [], [q.data?.vehicles]);
  const matches = useMemo(() => {
    const term = search.trim().toLowerCase();
    return vehicles.filter((v) =>
      `${v.registration} ${v.name}`.toLowerCase().includes(term),
    );
  }, [vehicles, search]);
  const available = vehicles.filter((v) => !v.activeOrder).length;
  const reserved = vehicles.length - available;
  const lowFuel = vehicles.filter((v) => fuelPercent(v) < 20).length;
  const pageCount = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleVehicles = matches.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  const initialLoading = q.loading && !q.data;
  const registrationBlocked =
    (!unlimited && vehicles.length >= 5) ||
    action.busy ||
    initialLoading ||
    (!q.data && Boolean(q.error));
  const closeRegister = () => {
    if (!action.busy) {
      action.clearError();
      setOpen(false);
    }
  };
  const closeFuel = () => {
    if (!action.busy) {
      action.clearError();
      setEdit(null);
    }
  };
  const closePosition = () => {
    if (!action.busy) {
      action.clearError();
      setMoving(null);
    }
  };
  const startRegister = () => {
    action.clearError();
    setForm({ ...initialForm });
    setBranch(null);
    setOpen(true);
  };
  const startFuel = (v: IVehicle) => {
    action.clearError();
    setEdit(v);
    setReading({
      fuelLitres: String(v.fuelLitres),
      tankLitres: String(v.tankLitres),
      kmPerLitre: String(v.kmPerLitre),
      note: "",
    });
  };
  const startPosition = (v: IVehicle) => {
    action.clearError();
    setMoving(v);
    setPosition({
      lat: v.location.lat,
      lon: v.location.lon,
      label: locationLabel(v),
    });
    setPositionNote("");
  };
  const changeSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };
  const activeEdit = edit
    ? (vehicles.find((v) => v.id === edit.id) ?? edit)
    : null;
  const activeMoving = moving
    ? (vehicles.find((v) => v.id === moving.id) ?? moving)
    : null;

  return (
    <Box
      sx={{
        display: "grid",
        gap: { xs: 2, md: 2.75 },
        minWidth: 0,
        width: "100%",
        boxSizing: "border-box",
      }}
    >
      {/* Hero */}
      <Paper
        elevation={0}
        sx={{
          p: { xs: 2.25, sm: 3, md: 3.5 },
          borderRadius: "20px",
          color: c.ivory,
          background: `linear-gradient(115deg, ${c.ink}, #45413B)`,
          position: "relative",
          overflow: "hidden",
          minWidth: 0,
        }}
      >
        <Box
          aria-hidden
          sx={{
            position: "absolute",
            width: 230,
            height: 230,
            border: "1px solid rgba(216,195,165,0.2)",
            borderRadius: "50%",
            right: -95,
            top: -100,
            pointerEvents: "none",
            "&::after": {
              content: '""',
              position: "absolute",
              inset: 22,
              border: "1px solid rgba(216,195,165,0.14)",
              borderRadius: "50%",
            },
          }}
        />
        <Box
          sx={{
            position: "relative",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: 2.5,
            minWidth: 0,
          }}
        >
          <Box sx={{ flex: "1 1 260px", minWidth: 0 }}>
            <Stack
              direction="row"
              gap={1}
              alignItems="center"
              sx={{ color: c.soft, mb: 1 }}
            >
              <Truck size={16} strokeWidth={1.8} />
              <Typography
                sx={{
                  fontSize: "0.67rem",
                  letterSpacing: "1.5px",
                  fontWeight: 800,
                }}
              >
                FLEET REGISTER
              </Typography>
            </Stack>
            <Typography
              component="h1"
              sx={{
                fontSize: { xs: "1.55rem", sm: "1.95rem", md: "2.15rem" },
                lineHeight: 1.2,
                fontWeight: 850,
                letterSpacing: "-0.7px",
              }}
            >
              Vehicles &amp; fuel readiness
            </Typography>
            <Typography
              sx={{
                color: c.sand,
                fontSize: "0.85rem",
                mt: 1,
                maxWidth: 630,
                lineHeight: 1.7,
              }}
            >
              {unlimited
                ? "Manage your fleet without a vehicle quota. Keep fuel readings and operating locations up to date."
                : "Manage up to five vehicles. Keep fuel readings, capacity and mileage current using actual driver reports."}
            </Typography>
          </Box>
          <Stack direction="row" flexWrap="wrap" gap={1} sx={{ minWidth: 0 }}>
            <Button
              variant="outlined"
              startIcon={
                q.loading ? (
                  <CircularProgress size={15} color="inherit" />
                ) : (
                  <RefreshCw size={16} />
                )
              }
              disabled={q.loading}
              onClick={q.refresh}
              sx={{
                ...buttonSx,
                color: c.ivory,
                borderColor: "rgba(216,195,165,0.55)",
                "&:hover": {
                  bgcolor: "rgba(234,231,220,0.08)",
                  borderColor: c.sand,
                },
                "&.Mui-disabled": {
                  color: c.sand,
                  borderColor: "rgba(216,195,165,0.25)",
                },
              }}
            >
              Refresh
            </Button>
            <Button
              variant="contained"
              startIcon={<Plus size={17} />}
              disabled={registrationBlocked}
              onClick={startRegister}
              sx={primarySx}
            >
              Register vehicle ({vehicles.length}
              {unlimited ? "" : "/5"})
            </Button>
          </Stack>
        </Box>
      </Paper>

      {q.error && (
        <FeedbackAlert background severity="error">
          {q.error}
        </FeedbackAlert>
      )}

      {/* Fleet summary: these are derived locally, not additional API requests. */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 150px), 1fr))",
          gap: 1.5,
          minWidth: 0,
        }}
      >
        {[
          {
            label: "Registered",
            value: vehicles.length,
            Icon: Truck,
            color: c.ink,
            bg: c.ivory,
          },
          {
            label: "Available",
            value: available,
            Icon: CheckCircle2,
            color: "#39734F",
            bg: "#E4EEE4",
          },
          {
            label: "Reserved",
            value: reserved,
            Icon: Clock3,
            color: "#805D29",
            bg: "#F2E8D7",
          },
          {
            label: "Low fuel",
            value: lowFuel,
            Icon: Fuel,
            color: c.deep,
            bg: "#F7E3DE",
          },
        ].map(({ label, value, Icon, color, bg }) => (
          <Paper
            key={label}
            elevation={0}
            sx={{ ...sectionSx, p: { xs: 1.4, sm: 1.75 } }}
          >
            <Stack direction="row" alignItems="center" gap={1.25}>
              <Box
                sx={{
                  width: 38,
                  height: 38,
                  display: "grid",
                  placeItems: "center",
                  flexShrink: 0,
                  borderRadius: "10px",
                  bgcolor: bg,
                  color,
                }}
              >
                <Icon size={19} strokeWidth={1.9} />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  sx={{ color: c.muted, fontSize: "0.72rem", fontWeight: 650 }}
                >
                  {label}
                </Typography>
                {initialLoading ? (
                  <Skeleton width={38} height={30} />
                ) : (
                  <Typography
                    sx={{
                      fontWeight: 850,
                      fontSize: "1.5rem",
                      lineHeight: 1.25,
                      color: c.ink,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {numberFormat(value)}
                  </Typography>
                )}
              </Box>
            </Stack>
          </Paper>
        ))}
      </Box>

      {/* Search controls use actual container width, not viewport breakpoints. */}
      {unlimited && (
        <Paper elevation={0} sx={sectionSx}>
          <Stack direction="row" alignItems="center" gap={1.25} sx={{ mb: 2 }}>
            <Box
              sx={{
                width: 40,
                height: 40,
                flexShrink: 0,
                display: "grid",
                placeItems: "center",
                bgcolor: c.ivory,
                color: c.deep,
                borderRadius: "11px",
              }}
            >
              <Search size={20} strokeWidth={1.8} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography
                sx={{ fontWeight: 850, fontSize: "1rem", color: c.ink }}
              >
                Explore your fleet
              </Typography>
              <Typography
                sx={{ color: c.muted, fontSize: "0.76rem", lineHeight: 1.5 }}
              >
                Find a vehicle by registration or model.
              </Typography>
            </Box>
          </Stack>
          <Box
            sx={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "stretch",
              gap: 1.5,
              minWidth: 0,
            }}
          >
            <TextField
              fullWidth
              size="small"
              value={search}
              placeholder="Search registration or vehicle model..."
              onChange={(e) => changeSearch(e.target.value)}
              slotProps={{
                htmlInput: { "aria-label": "Search fleet" },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={19} color={c.stone} />
                    </InputAdornment>
                  ),
                  endAdornment: search ? (
                    <InputAdornment position="end">
                      <Tooltip title="Clear search">
                        <IconButton
                          size="small"
                          aria-label="Clear fleet search"
                          onClick={() => changeSearch("")}
                          sx={{
                            color: c.muted,
                            "&:hover": { color: c.deep, bgcolor: c.ivory },
                          }}
                        >
                          <X size={17} />
                        </IconButton>
                      </Tooltip>
                    </InputAdornment>
                  ) : undefined,
                },
              }}
              sx={{
                ...fieldSx,
                flex: "1 1 260px",
                width: "auto",
                minWidth: 0,
                "& .MuiOutlinedInput-root": {
                  ...fieldSx["& .MuiOutlinedInput-root"],
                  minHeight: 62,
                  height: "100%",
                  fontSize: "0.85rem",
                },
              }}
            />
            <Stack
              role="status"
              aria-live="polite"
              direction="row"
              alignItems="center"
              gap={1.25}
              sx={{
                flex: "1 1 220px",
                minWidth: 0,
                minHeight: 62,
                px: 1.4,
                py: 1,
                boxSizing: "border-box",
                bgcolor: c.ivory,
                border: `1px solid ${c.line}`,
                borderRadius: "11px",
              }}
            >
              <Box
                sx={{
                  flexShrink: 0,
                  minWidth: 40,
                  px: 0.75,
                  height: 40,
                  display: "grid",
                  placeItems: "center",
                  borderRadius: "10px",
                  bgcolor: c.ink,
                  color: c.ivory,
                  fontWeight: 850,
                  fontSize: "1.1rem",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {initialLoading ? "—" : numberFormat(matches.length)}
              </Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography
                  sx={{
                    fontWeight: 800,
                    fontSize: "0.8rem",
                    color: c.ink,
                    lineHeight: 1.45,
                    overflowWrap: "anywhere",
                  }}
                >
                  {matches.length === 1
                    ? "Matching vehicle"
                    : "Matching vehicles"}
                </Typography>
                <Typography
                  sx={{
                    color: c.muted,
                    fontSize: "0.7rem",
                    lineHeight: 1.45,
                    overflowWrap: "anywhere",
                  }}
                >
                  {initialLoading
                    ? "Loading fleet"
                    : !matches.length
                      ? "No vehicles found"
                      : search.trim()
                        ? "Filtered search results"
                        : "Showing your entire fleet"}
                </Typography>
              </Box>
              <Box
                aria-hidden
                sx={{
                  width: 8,
                  height: 8,
                  flexShrink: 0,
                  borderRadius: "50%",
                  bgcolor: matches.length ? "#39734F" : c.coral,
                }}
              />
            </Stack>
          </Box>
        </Paper>
      )}

      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        flexWrap="wrap"
        gap={1}
        sx={{ px: 0.25 }}
      >
        <Typography
          component="h2"
          sx={{ fontSize: "1.05rem", fontWeight: 850, color: c.ink }}
        >
          Fleet inventory
        </Typography>
        <Typography sx={{ color: c.muted, fontSize: "0.76rem" }}>
          {initialLoading
            ? "Loading vehicles…"
            : matches.length
              ? `Showing ${(currentPage - 1) * PAGE_SIZE + 1}–${Math.min(currentPage * PAGE_SIZE, matches.length)} of ${numberFormat(matches.length)}`
              : "No vehicles to display"}
        </Typography>
      </Stack>

      {/* Vehicle inventory */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fill, minmax(min(100%, 300px), 1fr))",
          gap: 2,
          minWidth: 0,
          alignItems: "stretch",
        }}
      >
        {initialLoading &&
          Array.from({ length: 3 }, (_, i) => (
            <Paper
              key={i}
              elevation={0}
              sx={{ ...sectionSx, display: "grid", gap: 1.5 }}
            >
              <Skeleton variant="rounded" width="100%" height={48} />
              <Skeleton width="65%" height={32} />
              <Skeleton width="85%" />
              <Skeleton variant="rounded" height={102} />
              <Skeleton variant="rounded" height={42} />
            </Paper>
          ))}
        {!initialLoading &&
          visibleVehicles.map((v) => {
            const percentage = fuelPercent(v);
            const isLow = percentage < 20;
            const isReserved = Boolean(v.activeOrder);
            const history = (v.fuelHistory ?? []).slice(-3).reverse();
            return (
              <Paper
                key={v.id}
                elevation={0}
                sx={{
                  ...sectionSx,
                  p: { xs: 1.75, sm: 2.25 },
                  display: "flex",
                  flexDirection: "column",
                  gap: 1.75,
                  transition: "border-color 180ms ease, box-shadow 180ms ease",
                  "&:hover": {
                    borderColor: c.sand,
                    boxShadow: "0 8px 20px rgba(40,40,37,0.06)",
                  },
                  "@media (prefers-reduced-motion: reduce)": {
                    transition: "none",
                  },
                }}
              >
                <Stack
                  direction="row"
                  alignItems="flex-start"
                  justifyContent="space-between"
                  gap={1}
                  flexWrap="wrap"
                >
                  <Box
                    sx={{
                      width: 46,
                      height: 46,
                      flexShrink: 0,
                      display: "grid",
                      placeItems: "center",
                      borderRadius: "13px",
                      bgcolor: c.ivory,
                      color: c.deep,
                    }}
                  >
                    <Truck size={24} strokeWidth={1.8} />
                  </Box>
                  <Chip
                    size="small"
                    label={
                      isReserved
                        ? v.loadCount
                          ? `${v.loadCount} staged`
                          : "Reserved"
                        : "Available"
                    }
                    icon={
                      <Box
                        component="span"
                        sx={{
                          width: 7,
                          height: 7,
                          borderRadius: "50%",
                          bgcolor: isReserved ? "#987029" : "#39734F",
                        }}
                      />
                    }
                    sx={{
                      maxWidth: "100%",
                      bgcolor: isReserved ? "#F2E8D7" : "#E4EEE4",
                      color: isReserved ? "#805D29" : "#39734F",
                      fontWeight: 750,
                      borderRadius: "8px",
                      "& .MuiChip-icon": { ml: 1 },
                      "& .MuiChip-label": { px: 1 },
                    }}
                  />
                </Stack>
                <Box sx={{ minWidth: 0 }}>
                  <Typography
                    component="h3"
                    sx={{
                      fontWeight: 850,
                      color: c.ink,
                      fontSize: "1.15rem",
                      letterSpacing: "-0.3px",
                      overflowWrap: "anywhere",
                      lineHeight: 1.3,
                    }}
                  >
                    {v.registration}
                  </Typography>
                  <Typography
                    sx={{
                      color: c.muted,
                      fontSize: "0.8rem",
                      mt: 0.5,
                      overflowWrap: "anywhere",
                    }}
                  >
                    {v.name} · {numberFormat(v.capacityKg)} kg payload
                  </Typography>
                </Box>
                <Stack
                  gap={1.1}
                  sx={{
                    minWidth: 0,
                    borderTop: `1px solid ${c.line}`,
                    pt: 1.5,
                  }}
                >
                  {[
                    { label: "Operating branch", text: v.branch.label },
                    { label: "Recorded position", text: locationLabel(v) },
                  ].map((place) => (
                    <Stack
                      key={place.label}
                      direction="row"
                      alignItems="flex-start"
                      gap={1}
                    >
                      <Box sx={{ mt: 0.2, flexShrink: 0, color: c.deep }}>
                        <MapPin size={15} />
                      </Box>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography
                          sx={{
                            color: c.muted,
                            fontSize: "0.67rem",
                            fontWeight: 650,
                          }}
                        >
                          {place.label}
                        </Typography>
                        <Typography
                          sx={{
                            color: c.ink,
                            fontSize: "0.8rem",
                            lineHeight: 1.5,
                            overflowWrap: "anywhere",
                          }}
                        >
                          {place.text}
                        </Typography>
                        {place.label === "Recorded position" &&
                          v.location.at && (
                            <Typography
                              sx={{
                                color: c.muted,
                                fontSize: "0.67rem",
                                mt: 0.25,
                              }}
                            >
                              {dateTime(v.location.at)}
                            </Typography>
                          )}
                      </Box>
                    </Stack>
                  ))}
                </Stack>
                <Box
                  sx={{
                    p: 1.5,
                    border: `1px solid ${c.line}`,
                    bgcolor: "#FFFFFF",
                    borderRadius: "13px",
                    display: "grid",
                    gap: 1.2,
                    minWidth: 0,
                  }}
                >
                  <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                    flexWrap="wrap"
                    gap={0.75}
                  >
                    <Stack direction="row" alignItems="center" gap={0.75}>
                      <Fuel size={17} color={isLow ? c.deep : c.muted} />
                      <Typography
                        sx={{
                          fontSize: "0.75rem",
                          fontWeight: 750,
                          color: c.muted,
                        }}
                      >
                        Fuel readiness
                      </Typography>
                    </Stack>
                    <Typography
                      sx={{
                        color: isLow ? c.deep : "#39734F",
                        fontSize: "0.78rem",
                        fontWeight: 850,
                      }}
                    >
                      {Math.round(percentage)}%
                    </Typography>
                  </Stack>
                  <Typography
                    sx={{
                      fontWeight: 850,
                      fontSize: "1.3rem",
                      color: c.ink,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {numberFormat(v.fuelLitres)}{" "}
                    <Box
                      component="span"
                      sx={{
                        fontWeight: 600,
                        color: c.muted,
                        fontSize: "0.8rem",
                      }}
                    >
                      / {numberFormat(v.tankLitres)} L
                    </Box>
                  </Typography>
                  <LinearProgress
                    variant="determinate"
                    value={percentage}
                    aria-label="Current fuel as a percentage of tank capacity"
                    sx={{
                      height: 7,
                      borderRadius: 5,
                      bgcolor: c.ivory,
                      "& .MuiLinearProgress-bar": {
                        borderRadius: 5,
                        bgcolor: isLow ? c.coral : "#39734F",
                        transition: "none",
                      },
                    }}
                  />
                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: "repeat(2, minmax(0,1fr))",
                      gap: 1.25,
                      pt: 0.5,
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Stack direction="row" alignItems="center" gap={0.5}>
                        <Gauge size={13} color={c.muted} />
                        <Typography
                          sx={{ color: c.muted, fontSize: "0.66rem" }}
                        >
                          Mileage
                        </Typography>
                      </Stack>
                      <Typography
                        sx={{
                          color: c.ink,
                          fontWeight: 800,
                          fontSize: "0.8rem",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {numberFormat(v.kmPerLitre)} km/L
                      </Typography>
                    </Box>
                    <Box
                      sx={{
                        minWidth: 0,
                        borderLeft: `1px solid ${c.line}`,
                        pl: 1.25,
                      }}
                    >
                      <Typography sx={{ color: c.muted, fontSize: "0.66rem" }}>
                        Nominal range
                      </Typography>
                      <Typography
                        sx={{
                          color: c.ink,
                          fontWeight: 800,
                          fontSize: "0.8rem",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {numberFormat(Math.floor(v.fuelLitres * v.kmPerLitre))}{" "}
                        km
                      </Typography>
                    </Box>
                  </Box>
                  {v.fuelUpdatedAt && (
                    <Typography
                      sx={{
                        color: c.muted,
                        fontSize: "0.67rem",
                        overflowWrap: "anywhere",
                      }}
                    >
                      Last reading: {dateTime(v.fuelUpdatedAt)} IST
                    </Typography>
                  )}
                  {isLow && (
                    <Typography
                      sx={{
                        color: c.deep,
                        fontSize: "0.72rem",
                        fontWeight: 650,
                      }}
                    >
                      Low fuel · plan refuelling before the next trip.
                    </Typography>
                  )}
                </Box>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Stack
                    direction="row"
                    alignItems="center"
                    gap={0.75}
                    sx={{ mb: 1 }}
                  >
                    <History size={15} color={c.muted} />
                    <Typography
                      sx={{
                        fontSize: "0.78rem",
                        fontWeight: 800,
                        color: c.ink,
                      }}
                    >
                      Recent fuel history
                    </Typography>
                  </Stack>
                  {history.length ? (
                    <Stack gap={0.75}>
                      {history.map((h, i) => (
                        <Box
                          key={`${h.at}-${i}`}
                          sx={{
                            borderLeft: `2px solid ${c.sand}`,
                            pl: 1,
                            minWidth: 0,
                          }}
                        >
                          <Stack
                            direction="row"
                            alignItems="center"
                            justifyContent="space-between"
                            flexWrap="wrap"
                            gap={0.5}
                          >
                            <Typography
                              sx={{
                                color: c.ink,
                                fontSize: "0.76rem",
                                fontWeight: 750,
                              }}
                            >
                              {numberFormat(h.litres)} L
                            </Typography>
                            <Typography
                              sx={{ color: c.muted, fontSize: "0.64rem" }}
                            >
                              {dateTime(h.at)}
                            </Typography>
                          </Stack>
                          <Typography
                            sx={{
                              fontSize: "0.72rem",
                              color: c.muted,
                              overflowWrap: "anywhere",
                              lineHeight: 1.5,
                            }}
                          >
                            {h.note || "—"}
                          </Typography>
                        </Box>
                      ))}
                    </Stack>
                  ) : (
                    <Typography sx={{ color: c.muted, fontSize: "0.73rem" }}>
                      No fuel reports recorded yet.
                    </Typography>
                  )}
                </Box>
                <Box
                  sx={{
                    display: "grid",
                    gap: 1,
                    mt: "auto",
                    pt: 1.5,
                    borderTop: `1px solid ${c.line}`,
                  }}
                >
                  <Button
                    fullWidth
                    variant="outlined"
                    startIcon={<Fuel size={17} />}
                    disabled={action.busy}
                    onClick={() => startFuel(v)}
                    sx={outlinedSx}
                  >
                    {isReserved ? "Record fuel" : "Record fuel / edit capacity"}
                  </Button>
                  {!isReserved && (
                    <Button
                      fullWidth
                      variant="outlined"
                      startIcon={<MapPin size={17} />}
                      disabled={action.busy}
                      onClick={() => startPosition(v)}
                      sx={outlinedSx}
                    >
                      Update recorded location
                    </Button>
                  )}
                </Box>
              </Paper>
            );
          })}
      </Box>

      {!initialLoading && !q.error && matches.length === 0 && (
        <Paper
          elevation={0}
          sx={{
            ...sectionSx,
            p: { xs: 3, sm: 5 },
            textAlign: "center",
            display: "grid",
            justifyItems: "center",
            gap: 1.25,
          }}
        >
          <Box
            sx={{
              width: 60,
              height: 60,
              display: "grid",
              placeItems: "center",
              borderRadius: "17px",
              bgcolor: c.ivory,
              color: c.deep,
            }}
          >
            {vehicles.length ? <Search size={27} /> : <Truck size={28} />}
          </Box>
          <Typography
            sx={{ color: c.ink, fontWeight: 850, fontSize: "1.05rem" }}
          >
            {vehicles.length
              ? "No matching vehicles"
              : "Your fleet is ready to grow"}
          </Typography>
          <Typography
            sx={{
              color: c.muted,
              fontSize: "0.82rem",
              maxWidth: 360,
              lineHeight: 1.65,
            }}
          >
            {vehicles.length
              ? "Try a different registration number or vehicle model."
              : "Register your first vehicle and select its actual operating branch."}
          </Typography>
          <Button
            variant="outlined"
            onClick={vehicles.length ? () => changeSearch("") : startRegister}
            disabled={!vehicles.length && registrationBlocked}
            sx={{ ...outlinedSx, mt: 0.75 }}
          >
            {vehicles.length ? "Clear search" : "Register a vehicle"}
          </Button>
        </Paper>
      )}
      {pageCount > 1 && (
        <Paper
          elevation={0}
          sx={{
            ...sectionSx,
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1.5,
            p: 1.5,
          }}
        >
          <Typography sx={{ color: c.muted, fontSize: "0.75rem" }}>
            Page {currentPage} of {pageCount}
          </Typography>
          <Pagination
            count={pageCount}
            page={currentPage}
            onChange={(_, value) => setPage(value)}
            siblingCount={0}
            boundaryCount={1}
            size="small"
            shape="rounded"
            color="primary"
            sx={{
              minWidth: 0,
              "& .MuiPagination-ul": { flexWrap: "wrap" },
              "& .MuiPaginationItem-root": {
                color: c.ink,
                fontWeight: 700,
                borderRadius: "8px",
              },
              "& .Mui-selected": {
                bgcolor: `${c.ink} !important`,
                color: `${c.ivory} !important`,
              },
            }}
          />
        </Paper>
      )}

      {/* Register vehicle */}
      <Dialog
        open={open}
        onClose={closeRegister}
        fullWidth
        maxWidth="sm"
        slotProps={{ paper: { sx: dialogPaperSx } }}
        aria-label="Register vehicle"
      >
        <DialogHeading
          title="Register vehicle"
          description="Add a vehicle, its operating base and current fuel specifications."
          icon={Truck}
          busy={action.busy}
          onClose={closeRegister}
        />
        <Box
          component="form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!branch || action.busy) return;
            const ok = await action.run(
              () =>
                fleetApi.createVehicle({
                  ...form,
                  capacityKg: Number(form.capacityKg),
                  tankLitres: Number(form.tankLitres),
                  fuelLitres: Number(form.fuelLitres),
                  kmPerLitre: Number(form.kmPerLitre),
                  branch,
                }),
              "Vehicle registered",
            );
            if (ok) {
              setOpen(false);
              q.refresh();
            }
          }}
        >
          <DialogContent sx={dialogContentSx}>
            <TextField
              fullWidth
              required
              disabled={action.busy}
              label="Registration number"
              value={form.registration}
              onChange={(e) =>
                setForm((old) => ({
                  ...old,
                  registration: e.target.value.toUpperCase(),
                }))
              }
              sx={fieldSx}
            />
            <TextField
              fullWidth
              required
              disabled={action.busy}
              label="Vehicle name / model"
              value={form.name}
              onChange={(e) =>
                setForm((old) => ({ ...old, name: e.target.value }))
              }
              sx={fieldSx}
            />
            <Box sx={formGridSx}>
              {(
                [
                  {
                    key: "capacityKg",
                    label: "Payload capacity (kg)",
                    min: 1,
                    max: 100000,
                  },
                  {
                    key: "tankLitres",
                    label: "Tank capacity (L)",
                    min: 1,
                    max: 2000,
                  },
                  {
                    key: "fuelLitres",
                    label: "Current fuel (L)",
                    min: 0,
                    max: Math.min(2000, Number(form.tankLitres)),
                  },
                  {
                    key: "kmPerLitre",
                    label: "Mileage (km/L)",
                    min: 0.5,
                    max: 100,
                  },
                ] as const
              ).map((f) => (
                <TextField
                  key={f.key}
                  required
                  fullWidth
                  disabled={action.busy}
                  type="number"
                  label={f.label}
                  value={form[f.key]}
                  slotProps={{
                    htmlInput: { min: f.min, max: f.max, step: "any" },
                  }}
                  onChange={(e) =>
                    setForm((old) => ({ ...old, [f.key]: e.target.value }))
                  }
                  sx={fieldSx}
                />
              ))}
            </Box>
            <Box sx={{ pt: 0.75, minWidth: 0 }}>
              <PlaceField
                label="FleetFlow operating branch / base"
                place={branch}
                onSelect={setBranch}
              />
            </Box>
            <Alert
              severity="info"
              sx={{ borderRadius: "12px", fontSize: "0.78rem" }}
            >
              This is the vehicle's registered base, not a live GPS reading.
            </Alert>
          </DialogContent>
          <DialogActions disableSpacing sx={dialogActionsSx}>
            <Button
              variant="outlined"
              disabled={action.busy}
              onClick={closeRegister}
              sx={outlinedSx}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              startIcon={
                action.busy ? (
                  <CircularProgress color="inherit" size={16} />
                ) : (
                  <Plus size={16} />
                )
              }
              disabled={!branch || registrationBlocked}
              sx={primarySx}
            >
              {action.busy ? "Registering…" : "Register vehicle"}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Fuel report */}
      <Dialog
        open={Boolean(edit)}
        onClose={closeFuel}
        fullWidth
        maxWidth="sm"
        slotProps={{ paper: { sx: dialogPaperSx } }}
        aria-label="Fuel report"
      >
        <DialogHeading
          title={`Fuel report${edit ? ` · ${edit.registration}` : ""}`}
          description="Record the actual fuel reading. Capacity and mileage can be edited when idle."
          icon={Fuel}
          busy={action.busy}
          onClose={closeFuel}
        />
        <Box
          component="form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!edit || !activeEdit || action.busy) return;
            const ok = await action.run(
              () =>
                fleetApi.fuel(activeEdit.id, {
                  fuelLitres: Number(reading.fuelLitres),
                  note: reading.note,
                  ...(!activeEdit.activeOrder &&
                  Number(reading.tankLitres) !== edit.tankLitres
                    ? { tankLitres: Number(reading.tankLitres) }
                    : {}),
                  ...(!activeEdit.activeOrder &&
                  Number(reading.kmPerLitre) !== edit.kmPerLitre
                    ? { kmPerLitre: Number(reading.kmPerLitre) }
                    : {}),
                }),
              "Fuel reading saved",
            );
            if (ok) {
              setEdit(null);
              q.refresh();
            }
          }}
        >
          <DialogContent sx={dialogContentSx}>
            {activeEdit?.activeOrder && (
              <Alert
                severity="info"
                sx={{ borderRadius: "12px", fontSize: "0.78rem" }}
              >
                Fuel readings may be recorded during a trip. Tank capacity and
                mileage can be edited after the vehicle becomes available.
              </Alert>
            )}
            <TextField
              fullWidth
              required
              disabled={action.busy}
              type="number"
              label="Reported fuel (L)"
              value={reading.fuelLitres}
              onChange={(e) =>
                setReading((old) => ({ ...old, fuelLitres: e.target.value }))
              }
              slotProps={{
                htmlInput: {
                  min: 0,
                  max: Math.min(
                    2000,
                    Number(
                      activeEdit &&
                        (activeEdit.activeOrder ||
                          Number(reading.tankLitres) === edit?.tankLitres)
                        ? activeEdit.tankLitres
                        : reading.tankLitres,
                    ),
                  ),
                  step: "any",
                },
              }}
              sx={fieldSx}
            />
            <Box sx={formGridSx}>
              <TextField
                fullWidth
                required
                disabled={action.busy || Boolean(activeEdit?.activeOrder)}
                type="number"
                label="Tank capacity (L)"
                value={
                  activeEdit?.activeOrder
                    ? String(activeEdit.tankLitres)
                    : reading.tankLitres
                }
                onChange={(e) =>
                  setReading((old) => ({ ...old, tankLitres: e.target.value }))
                }
                slotProps={{ htmlInput: { min: 1, max: 2000, step: "any" } }}
                sx={fieldSx}
              />
              <TextField
                fullWidth
                required
                disabled={action.busy || Boolean(activeEdit?.activeOrder)}
                type="number"
                label="Mileage (km/L)"
                value={
                  activeEdit?.activeOrder
                    ? String(activeEdit.kmPerLitre)
                    : reading.kmPerLitre
                }
                onChange={(e) =>
                  setReading((old) => ({ ...old, kmPerLitre: e.target.value }))
                }
                slotProps={{ htmlInput: { min: 0.5, max: 100, step: "any" } }}
                sx={fieldSx}
              />
            </Box>
            <TextField
              fullWidth
              required
              disabled={action.busy}
              multiline
              minRows={3}
              label="Driver report / reason"
              value={reading.note}
              onChange={(e) =>
                setReading((old) => ({ ...old, note: e.target.value }))
              }
              slotProps={{ htmlInput: { minLength: 3, maxLength: 300 } }}
              helperText={`${reading.note.length}/300 characters`}
              sx={fieldSx}
            />
          </DialogContent>
          <DialogActions disableSpacing sx={dialogActionsSx}>
            <Button
              variant="outlined"
              disabled={action.busy}
              onClick={closeFuel}
              sx={outlinedSx}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              startIcon={
                action.busy ? (
                  <CircularProgress color="inherit" size={16} />
                ) : (
                  <CheckCircle2 size={16} />
                )
              }
              disabled={action.busy || reading.note.trim().length < 3}
              sx={primarySx}
            >
              {action.busy ? "Saving…" : "Save report"}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Parked location */}
      <Dialog
        open={Boolean(moving)}
        onClose={closePosition}
        fullWidth
        maxWidth="sm"
        slotProps={{ paper: { sx: dialogPaperSx } }}
        aria-label="Update parked vehicle location"
      >
        <DialogHeading
          title="Update parked vehicle location"
          description={
            moving
              ? `Update the recorded parking position for ${moving.registration}.`
              : "Choose the vehicle's current parking position."
          }
          icon={MapPin}
          busy={action.busy}
          onClose={closePosition}
        />
        <DialogContent sx={dialogContentSx}>
          {activeMoving?.activeOrder && (
            <Alert severity="warning" sx={{ borderRadius: "12px" }}>
              This vehicle is now reserved. Its parked location cannot be
              changed until it is available.
            </Alert>
          )}
          <Box sx={{ pt: 0.75, minWidth: 0 }}>
            <PlaceField
              label="Parking / branch location"
              place={position}
              onSelect={setPosition}
            />
          </Box>
          <TextField
            fullWidth
            multiline
            minRows={2}
            disabled={action.busy}
            label="Source of location report"
            value={positionNote}
            onChange={(e) => setPositionNote(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 300 } }}
            helperText={`${positionNote.length}/300 characters · minimum 3 characters`}
            sx={fieldSx}
          />
          <Alert
            severity="info"
            sx={{ borderRadius: "12px", fontSize: "0.78rem" }}
          >
            Only an idle vehicle can be repositioned. This does not modify
            active shipment tracking.
          </Alert>
        </DialogContent>
        <DialogActions disableSpacing sx={dialogActionsSx}>
          <Button
            variant="outlined"
            disabled={action.busy}
            onClick={closePosition}
            sx={outlinedSx}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            startIcon={
              action.busy ? (
                <CircularProgress color="inherit" size={16} />
              ) : (
                <MapPin size={16} />
              )
            }
            disabled={
              !position ||
              !activeMoving ||
              Boolean(activeMoving.activeOrder) ||
              positionNote.trim().length < 3 ||
              action.busy
            }
            onClick={async () => {
              if (
                !activeMoving ||
                activeMoving.activeOrder ||
                !position ||
                action.busy
              )
                return;
              if (
                await action.run(
                  () =>
                    fleetApi.reposition(
                      activeMoving.id,
                      position,
                      positionNote,
                    ),
                  "Vehicle location updated",
                )
              ) {
                setMoving(null);
                q.refresh();
              }
            }}
            sx={primarySx}
          >
            {action.busy ? "Saving…" : "Save location"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
