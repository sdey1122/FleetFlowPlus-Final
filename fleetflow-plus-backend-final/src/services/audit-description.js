const labels = {
  before: "Previous status",
  after: "New status",
  target: "Target account",
  vehicleId: "Vehicle",
  driverId: "Driver",
  plannedRefuelStops: "Planned refuelling stops",
  fuelLitres: "Reported fuel (L)",
  tankLitres: "Tank capacity (L)",
  kmPerLitre: "Mileage (km/L)",
  mode: "Approval mode",
  event: "Journey event",
  active: "Active",
  amount: "Amount",
  errorCode: "Reason",
  oldOwner: "Previous fleet",
  newOwner: "New fleet",
  registration: "Registration",
  id: "Record ID",
  from: "From",
  to: "To",
  format: "Export format",
  paymentStatus: "Payment status after request",
  receiptMatch: "Receipt seal matches",
  records: "Records exported",
  refuelCount: "Reported refuelling stops",
  capacityKg: "Payload capacity (kg)",
  condition: "Parcel condition",
  weight: "Reported weight (kg)",
  length: "Length (cm)",
  width: "Width (cm)",
  height: "Height (cm)",
  manualReport: "Manual location report",
  confirmRefuelPlan: "Refuelling plan confirmed",
};
const human = (value) =>
  String(value)
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/^./, (s) => s.toUpperCase());
const actions = [
  [/\/auth\/register$/, "Account registration"],
  [/\/auth\/login$/, "Account sign-in"],
  [/\/auth\/logout$/, "Account sign-out"],
  [/\/auth\/verify-email$/, "Email verification"],
  [/\/auth\/resend-otp$/, "Verification code requested"],
  [/\/auth\/forgot-password$/, "Password reset requested"],
  [/\/auth\/reset-password$/, "Password reset"],
  [/\/profile\/email\/request$/, "Email change requested"],
  [/\/profile\/email\/verify$/, "Email change verified"],
  [/\/profile$/, "Profile update"],
  [/\/users\/:id\/status$/, "Staff status change"],
  [/\/users\/:id$/, "Account removal"],
  [/\/vehicles\/:id\/owner$/, "Vehicle transfer"],
  [/\/vehicles\/:id\/fuel$/, "Vehicle fuel report"],
  [/\/vehicles\/:id\/location$/, "Vehicle parking location update"],
  [/\/vehicles$/, "Vehicle registration"],
  [/\/inspection$/, "Parcel inspection"],
  [/\/assign$/, "Driver and vehicle assignment"],
  [/\/plan$/, "Fuel plan calculated"],
  [/\/release$/, "Shipment released"],
  [/\/trip-manual$/, "Manual trip location report"],
  [/\/location\/manual$/, "Driver availability location report"],
  [/\/progress$/, "Shipment progress update"],
  [/\/received$/, "Customer receipt acknowledgement"],
  [/\/report-failure$/, "Delivery issue reported"],
  [/\/fail$/, "Delivery failure and refund"],
  [/\/finalize$/, "Final delivery approval"],
  [/\/tip\/checkout$/, "Driver tip checkout"],
  [/\/tip\/verify$/, "Driver tip verification"],
  [/\/tip\/sync$/, "Driver tip reconciliation"],
  [/\/receipts\/verify$/, "Receipt integrity verification"],
  [/\/quotes$/, "Shipment quotation"],
  [/\/shipments\/orders$/, "Shipment booking"],
  [/\/checkout$/, "Shipment checkout"],
  [/\/verify$/, "Payment verification"],
  [/\/sync$/, "Payment reconciliation"],
  [/\/logs\/export$/, "Audit report export"],
  [/\/notifications\/read-all$/, "All notifications marked read"],
  [/\/notifications/, "Notification update"],
  [/\/shipments\/route$/, "Shipment route calculated"],
  [/\/webhooks\/razorpay$/, "Payment gateway event"],
  [/\/contact$/, "Support message"],
];
const reasonText = {
  VEHICLE_BUSY:
    "The selected vehicle is already reserved for a conflicting journey",
  VEHICLE_UNAVAILABLE: "The vehicle is unavailable for this operation",
  DRIVER_BUSY:
    "The selected driver is already assigned to a conflicting journey",
  ACCOUNT_ON_HOLD:
    "The staff account is awaiting approval or has been deactivated",
  AUTH_REQUIRED: "The user must sign in first",
  SESSION_EXPIRED: "The session has expired; sign-in is required",
  FORBIDDEN: "The account does not have permission for this operation",
  INVALID_TOKEN: "The authentication token is invalid or expired",
  VALIDATION_ERROR: "The submitted information did not pass validation",
  NOT_FOUND: "The requested record was not found",
  INVALID_RANGE: "The selected date range is invalid",
  DUPLICATE_VEHICLE: "A vehicle with this registration already exists",
  VEHICLE_LIMIT: "The fleet has reached its vehicle registration limit",
  ACTIVE_SHIPMENTS:
    "This account has active shipments that must be resolved first",
  OPEN_SHIPMENTS:
    "Unresolved shipments prevent this account from being removed",
  WALLET_CREDIT: "The account has remaining refund credit",
  PENDING_TIPS: "The account has unsettled tips",
  OWNED_VEHICLES:
    "The dispatcher's vehicles must be transferred before account removal",
  EMAIL_NOT_VERIFIED:
    "The staff member must verify their email before activation",
  PAYMENT_GATEWAY_UNAVAILABLE: "The payment provider could not be reached",
  INVALID_OTP: "The verification code was not accepted",
  OTP_EXPIRED: "The verification code has expired",
};
function describe(row) {
  const path = String(row.action || "");
  const title =
    actions.find(([re]) => re.test(path))?.[1] ||
    (path
      ? human(
          path
            .split("/")
            .filter((x) => x && x !== ":id")
            .at(-1) || "Operation",
        )
      : "Operation");
  const detail = row.details || {};
  const statusChange =
    typeof detail.before === "string" && typeof detail.after === "string";
  const values = Object.entries(detail).flatMap(([k, v]) => {
    if (statusChange && (k === "before" || k === "after")) return [];
    if (v === null || v === undefined || v === "" || typeof v === "object")
      return [];
    if (k === "errorCode")
      return [`Reason: ${reasonText[v] || human(String(v).toLowerCase())}.`];
    if (
      (k === "from" || k === "to") &&
      /^\d{4}-\d{2}-\d{2}/.test(String(v)) &&
      Number.isFinite(+new Date(v))
    ) {
      const date = new Intl.DateTimeFormat("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Kolkata",
      }).format(new Date(v));
      return [`${labels[k]}: ${date} IST.`];
    }
    const value =
      typeof v === "boolean"
        ? v
          ? "Yes"
          : "No"
        : k === "errorCode" ||
            k === "paymentStatus" ||
            k === "condition" ||
            k === "event" ||
            k === "mode" ||
            k === "before" ||
            k === "after"
          ? human(v)
          : String(v);
    return [`${labels[k] || human(k)}: ${value}.`];
  });
  if (/\/tip\/checkout$/.test(path) && typeof detail.amount === "number") {
    const i = values.findIndex((v) => v.startsWith("Amount:"));
    if (i >= 0)
      values[i] = `Requested tip: INR ${(detail.amount / 100).toFixed(2)}.`;
  }
  const event = {
    pickup: "Parcel pickup",
    depart: "Journey departure",
    stop: "Intermediate stop",
    out_for_delivery: "Out for delivery",
    deliver: "Parcel handover",
  }[detail.event];
  if (event && /\/progress$/.test(path)) {
    const i = values.findIndex((v) => v.startsWith("Journey event:"));
    if (i >= 0) values[i] = `Journey event: ${event}.`;
  }
  return {
    activity: title,
    description: `${title} ${row.outcome === "failure" ? "was unsuccessful." : "completed successfully."}`,
    detailsText:
      [
        statusChange
          ? `The account status changed from ${human(detail.before)} to ${human(detail.after)}.`
          : "",
        ...values,
      ]
        .filter(Boolean)
        .join(" ") || "-",
  };
}
module.exports = { describe };
