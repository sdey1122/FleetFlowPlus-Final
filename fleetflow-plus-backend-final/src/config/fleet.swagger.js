const paths = {};
for (const [method, path, summary, fields] of [
  [
    "get",
    "/fleet/analytics",
    "Role-scoped earnings / revenue chart; months, year, grouping query",
  ],
  ["get", "/fleet/tips", "Driver-only paginated captured tip history"],
  ["get", "/fleet/overview", "Dispatcher / driver overview"],
  [
    "post",
    "/fleet/orders/{id}/report-failure",
    "Driver reports issue for dispatcher review",
    "reason (required)",
  ],
  [
    "post",
    "/fleet/orders/{id}/fail",
    "Fail delivery and credit customer wallet",
    "reason (required)",
  ],
  [
    "post",
    "/fleet/vehicles",
    "Register vehicle",
    "registration, name, capacityKg, tankLitres, fuelLitres, kmPerLitre, branch {label,lat,lon}",
  ],
  [
    "patch",
    "/fleet/vehicles/{id}/fuel",
    "Record fuel / tank capacity / mileage",
    "fuelLitres, note, optional tankLitres, kmPerLitre",
  ],
  [
    "post",
    "/fleet/orders/{id}/inspection",
    "Record parcel inspection",
    "description, condition, weight, length, width, height, optional imageData",
  ],
  [
    "get",
    "/fleet/orders/{id}/candidates",
    "Rank available vehicles and verified drivers",
  ],
  [
    "patch",
    "/fleet/vehicles/{id}/location",
    "Update idle vehicle recorded location",
    "location {label,lat,lon}, note",
  ],
  [
    "post",
    "/fleet/orders/{id}/plan",
    "Calculate combined load fuel estimate",
    "vehicleId",
  ],
  ["post", "/fleet/orders/{id}/release", "Return inspected shipment to queue"],
  [
    "post",
    "/fleet/orders/{id}/assign",
    "Add parcel to pre-departure vehicle load",
    "vehicleId, driverId, confirmRefuelPlan (required if top-ups needed), optional plannedRefuelStops",
  ],
  [
    "post",
    "/fleet/location/trip-manual",
    "Report active trip position manually (self-reported, not GPS)",
    "lat, lon, label",
  ],
  [
    "post",
    "/fleet/location/manual",
    "Set idle driver self-reported availability location (not shipment GPS)",
    "lat, lon, label",
  ],
  [
    "post",
    "/fleet/location",
    "Share driver GPS; explicitly resume after a manual trip pin",
    "lat, lon, accuracy, optional resumeGps",
  ],
  [
    "post",
    "/fleet/orders/{id}/progress",
    "Advance shipment",
    "eventId (UUIDv4), event, fuelLitres, optional cumulative refuelCount, note, GPS location {lat,lon,accuracy} or manualReport=true without GPS, recipient on delivery",
  ],
  [
    "post",
    "/fleet/orders/{id}/received",
    "Customer optionally confirms receipt",
  ],
  [
    "post",
    "/fleet/orders/{id}/finalize",
    "Dispatcher final approval after driver handover",
    "mode: normal or early; reason required for early",
  ],
  ["get", "/fleet/orders/{id}", "Authorized shipment operations detail"],
  ["get", "/fleet/orders/{id}/image", "Authorized inspection photograph"],
  [
    "post",
    "/fleet/orders/{id}/tip/checkout",
    "Create optional driver tip in paise",
    "amount",
  ],
  [
    "post",
    "/fleet/orders/{id}/tip/verify",
    "Verify tip payment",
    "razorpay_order_id, razorpay_payment_id, razorpay_signature",
  ],
  ["post", "/fleet/orders/{id}/tip/sync", "Reconcile tip payment"],
]) {
  paths[path] ??= {};
  paths[path][method] = {
    tags: ["Fleet operations"],
    summary,
    security: [{ bearerAuth: [] }],
    ...(path.includes("{id}")
      ? {
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
        }
      : {}),
    ...(fields
      ? {
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { type: "object", description: fields },
              },
            },
          },
        }
      : {}),
    responses: {
      200: { description: "Success" },
      400: { description: "Invalid input" },
      401: { description: "Authentication required" },
      403: { description: "Forbidden" },
      409: { description: "Conflict" },
      503: { description: "Provider unavailable" },
    },
  };
}
paths["/fleet/tips"].get.parameters = [
  {
    name: "page",
    in: "query",
    schema: { type: "integer", minimum: 0, default: 0 },
  },
  {
    name: "limit",
    in: "query",
    schema: { type: "integer", minimum: 1, maximum: 100, default: 20 },
  },
];
module.exports = paths;
