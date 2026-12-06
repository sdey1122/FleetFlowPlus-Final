import { colors as c } from "../../theme/palette";
export const adminPaper = {
  p: { xs: 2, md: 3 },
  borderRadius: 3,
  border: `1px solid ${c.line}`,
  bgcolor: c.paper,
  minWidth: 0,
};
export const human = (s: string) =>
  s.replace(/_/g, " ").replace(/^./, (v) => v.toUpperCase());
export const adminActionSx = {
  height: 36,
  minHeight: 36,
  borderRadius: 2,
  px: 1.5,
  fontSize: "0.78rem",
  fontWeight: 750,
  textTransform: "none",
  whiteSpace: "nowrap",
  boxShadow: "none",
  "&:hover": { boxShadow: "none" },
} as const;
export const adminTableSx = {
  "& .MuiTableCell-head": {
    bgcolor: c.ivory,
    color: c.ink,
    fontSize: "0.73rem",
    fontWeight: 800,
    letterSpacing: ".02em",
    py: 1.6,
    whiteSpace: "nowrap",
  },
  "& .MuiTableCell-body": {
    py: 1.4,
    borderColor: c.line,
    verticalAlign: "middle",
  },
  "& .MuiTableRow-root:hover": { bgcolor: "#EAE7DC66" },
  "& .MuiTableCell-root": { px: 1.5 },
} as const;
export const tableFrameSx = {
  border: `1px solid ${c.line}`,
  borderRadius: 2.5,
  overflowX: "auto",
} as const;
