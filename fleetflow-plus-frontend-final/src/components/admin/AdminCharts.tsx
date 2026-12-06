import { useState, type ReactNode } from "react";
import {
  Box,
  Paper,
  Typography,
  ToggleButton,
  ToggleButtonGroup,
  Stack,
} from "@mui/material";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  LineChart,
  Line,
} from "recharts";
import { colors as c } from "../../theme/palette";
import type {
  IAdminStatus,
  IAdminDay,
  IAdminOverview,
  IAdminFinance,
  IAdminTip,
} from "../../types/interface/IAdmin";
import { money } from "../../constants/shipment";
const palette = [
  c.coral,
  c.sand,
  "#537764",
  c.stone,
  "#8D6A9F",
  "#C6984A",
  "#577A8D",
  c.deep,
  c.ink,
];
import { adminPaper, human } from "./adminStyles";
export { adminPaper, human } from "./adminStyles";
export function FinanceTiles({
  finance,
  tips,
}: {
  finance: IAdminFinance;
  tips: IAdminTip;
}) {
  const values = [
    ["Paid shipment value", finance.gross],
    ["Completed freight revenue", finance.delivery],
    ["Completed fuel surcharge", finance.fuel],
    ["Completed platform fees", finance.platform],
    ["GST on paid bookings", finance.gst],
    ["Refunds credited", finance.refunds],
    ["Wallet credit applied", finance.wallet],
    ["Driver commission", finance.earnings],
    ["Driver tips", tips.amount],
  ] as const;
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: {
          xs: "repeat(2,minmax(0,1fr))",
          md: "repeat(3,minmax(0,1fr))",
        },
        gap: 1.5,
      }}
    >
      {values.map(([label, value]) => (
        <Paper key={label} elevation={0} sx={adminPaper}>
          <Typography variant="caption" color="text.secondary">
            {label}
          </Typography>
          <Typography
            variant="h6"
            fontWeight={850}
            sx={{ overflowWrap: "anywhere", mt: 0.5 }}
          >
            {money(value || 0)}
          </Typography>
          {label === "Driver tips" && (
            <Typography variant="caption">
              {tips.count || 0} captured tips
            </Typography>
          )}
        </Paper>
      ))}
    </Box>
  );
}
function frame(title: string, child: ReactNode, sub?: string) {
  return (
    <Paper elevation={0} sx={adminPaper}>
      <Typography fontWeight={850} variant="h6">
        {title}
      </Typography>
      {sub && (
        <Typography variant="caption" color="text.secondary">
          {sub}
        </Typography>
      )}
      <Box sx={{ height: 280, mt: 2, minWidth: 0 }}>{child}</Box>
    </Paper>
  );
}
export function AdminCharts({
  statuses,
  daily,
  hourly,
}: {
  statuses: IAdminStatus[];
  daily: IAdminDay[];
  hourly?: IAdminOverview["hourly"];
}) {
  const [days, setDays] = useState(30);
  const stateData = statuses.map((s) => ({
    name: human(s._id),
    value: s.count,
  }));
  const rows = daily.slice(-days).map((d) => ({
    name: d._id.slice(5),
    bookings: d.count || 0,
    paid: (d.gross || 0) / 100,
    freight: (d.delivery || 0) / 100,
    refunds: (d.refunds || 0) / 100,
  }));
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "1fr", lg: "repeat(2,minmax(0,1fr))" },
        gap: 2,
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ gridColumn: "1 / -1" }}
      >
        <Typography variant="h6" fontWeight={850}>
          Performance analytics
        </Typography>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={days}
          onChange={(_, v: number | null) => {
            if (v) setDays(v);
          }}
        >
          {[7, 14, 30].map((d) => (
            <ToggleButton key={d} value={d}>
              {d}d
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Stack>
      {frame(
        "Shipment distribution",
        stateData.length ? (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                isAnimationActive={false}
                data={stateData}
                dataKey="value"
                nameKey="name"
                innerRadius={55}
                outerRadius={85}
                paddingAngle={2}
              >
                {stateData.map((s, i) => (
                  <Cell key={s.name} fill={palette[i % palette.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <Typography color="text.secondary">No shipments yet.</Typography>
        ),
        "All recorded statuses",
      )}
      {frame(
        "Booking activity",
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Bar
              isAnimationActive={false}
              dataKey="bookings"
              name="Shipments"
              fill={c.coral}
              radius={[5, 5, 0, 0]}
              maxBarSize={18}
            />
          </BarChart>
        </ResponsiveContainer>,
        `Last ${days} days - by order creation date`,
      )}
      {frame(
        "Financial trend",
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={rows}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
            <YAxis />
            <Tooltip />
            <Legend />
            <Area
              isAnimationActive={false}
              type="monotone"
              dataKey="paid"
              name="Paid value"
              stroke={c.coral}
              fill={c.soft}
              fillOpacity={0.25}
            />
            <Area
              isAnimationActive={false}
              type="monotone"
              dataKey="freight"
              name="Completed freight"
              stroke="#537764"
              fill="#537764"
              fillOpacity={0.1}
            />
            <Area
              isAnimationActive={false}
              type="monotone"
              dataKey="refunds"
              name="Refunds"
              stroke={c.stone}
              fill={c.stone}
              fillOpacity={0.12}
            />
          </AreaChart>
        </ResponsiveContainer>,
        "INR - grouped by booking date, not cash settlement date",
      )}
      {hourly &&
        frame(
          "Live activity monitor",
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={hourly.map((h) => ({
                ...h,
                errors: h.errors || 0,
                name: h._id.slice(11),
              }))}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Line
                isAnimationActive={false}
                type="monotone"
                dataKey="count"
                name="Actions"
                stroke={c.ink}
                strokeWidth={2}
              />
              <Line
                isAnimationActive={false}
                type="monotone"
                dataKey="errors"
                name="Failed actions"
                stroke={c.coral}
              />
            </LineChart>
          </ResponsiveContainer>,
          "Last 24 hours - refreshes automatically",
        )}
    </Box>
  );
}
