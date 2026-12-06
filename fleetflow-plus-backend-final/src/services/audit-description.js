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
  [/\/checkout$/, "Shipment checkout"],
  [/\/verify$/, "Payment verification"],
  [/\/sync$/, "Payment reconciliation"],
  [/\/logs\/export$/, "Audit CSV export"],
  [/\/receipts\/verify$/, "Receipt integrity verification"],
  [/\/notifications/, "Notification update"],
  [/\/webhooks\/razorpay$/, "Payment gateway event"],
  [/\/contact$/, "Support message"],
];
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
    const value =
      typeof v === "boolean"
        ? v
          ? "Yes"
          : "No"
        : k === "errorCode" ||
            k === "event" ||
            k === "mode" ||
            k === "before" ||
            k === "after"
          ? human(v)
          : String(v);
    return [`${labels[k] || human(k)}: ${value}.`];
  });
  return {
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
