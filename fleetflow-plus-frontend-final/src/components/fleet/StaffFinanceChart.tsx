import FeedbackAlert from "../common/FeedbackAlert";
import { fetchFleetAnalytics } from "../../redux/thunks/fleetThunks";
import { useState } from "react";
import { Box, Paper, Typography, TextField, MenuItem } from "@mui/material";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { useCustomerData } from "../../hooks/useCustomerData";
import { money } from "../../constants/shipment";
export default function StaffFinanceChart({
  driver = false,
}: {
  driver?: boolean;
}) {
  const current = Number(
    new Intl.DateTimeFormat("en-IN", {
      year: "numeric",
      timeZone: "Asia/Kolkata",
    }).format(new Date()),
  );
  const [year, setYear] = useState(current),
    [months, setMonths] = useState(3),
    [group, setGroup] = useState("weekly");
  const q = useCustomerData(
    fetchFleetAnalytics,
    { months, year, grouping: group },
    60000,
  );
  const chart = q.data?.chart;
  const rows =
    chart?.points.map((p) => ({
      ...p,
      primary: p.total / 100,
      tip: p.tips / 100,
    })) || [];
  const name = driver ? "Trip earnings" : "Delivery revenue";
  return (
    <Paper
      variant="outlined"
      sx={{ p: { xs: 2, md: 3 }, borderRadius: 3, minWidth: 0 }}
    >
      <Typography variant="h6" fontWeight={850}>
        {driver ? "Earnings & tips" : "Delivery revenue & driver tips"}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        Completed deliveries and captured tips - IST - INR - tips are not
        dispatcher income
      </Typography>
      <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", mt: 2 }}>
        <TextField
          select
          label="Year"
          value={year}
          onChange={(e) => {
            setYear(Number(e.target.value));
            if (months === 0) setMonths(3);
          }}
          sx={{ width: 130 }}
        >
          {Array.from({ length: 8 }, (_, i) => current + 2 - i).map((y) => (
            <MenuItem key={y} value={y}>
              {y}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Period"
          value={months}
          onChange={(e) => {
            setMonths(Number(e.target.value));
            if (Number(e.target.value) === 0) setYear(current);
          }}
          sx={{ width: 130 }}
        >
          {[0, 3, 6, 12].map((m) => (
            <MenuItem key={m} value={m}>
              {m ? `${m} months` : "Today"}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Group"
          value={months === 0 ? "daily" : group}
          disabled={months === 0}
          onChange={(e) => setGroup(e.target.value)}
          sx={{ width: 130 }}
        >
          <MenuItem value="weekly">Weekly</MenuItem>
          <MenuItem value="daily">Daily</MenuItem>
        </TextField>
      </Box>
      {q.error && (
        <FeedbackAlert background severity="warning" sx={{ mt: 1 }}>
          {q.error}
        </FeedbackAlert>
      )}
      {chart && (
        <Typography fontWeight={850} sx={{ mt: 2 }}>
          {name}: {money(chart.total)} - Tips:{" "}
          {money(chart.points.reduce((a, p) => a + p.tips, 0))}
        </Typography>
      )}
      <Box sx={{ height: 290, mt: 2, minWidth: 0 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows}>
            <CartesianGrid vertical={false} strokeDasharray="4 4" />
            <XAxis
              dataKey="start"
              minTickGap={24}
              tick={{ fontSize: 11 }}
              tickFormatter={(v) => String(v).slice(5)}
            />
            <YAxis
              width={65}
              tick={{ fontSize: 11 }}
              domain={[0, (max: number) => Math.max(100, max)]}
            />
            <Tooltip
              formatter={(v) => money(Number(v) * 100)}
              labelFormatter={(v) => String(v)}
            />
            <Legend />
            <Bar
              isAnimationActive={false}
              dataKey="primary"
              name={name}
              fill="#E85A4F"
              maxBarSize={16}
              radius={[4, 4, 0, 0]}
            />
            <Bar
              isAnimationActive={false}
              dataKey="tip"
              name="Tips"
              fill="#8E8D8A"
              maxBarSize={16}
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </Box>
    </Paper>
  );
}
