const paths = {};
const query = (name) => ({ name, in: "query", schema: { type: "string" } });
function add(method, path, summary, params = [], body) {
  const parameters = [
    ...Array.from(path.matchAll(/\{(\w+)\}/g), (m) => ({
      name: m[1],
      in: "path",
      required: true,
      schema: { type: "string" },
    })),
    ...params,
  ];
  paths[path] ||= {};
  paths[path][method] = {
    tags: ["Administration"],
    summary,
    security: [{ bearerAuth: [] }],
    parameters,
    ...(body
      ? {
          requestBody: {
            required: true,
            content: { "application/json": { schema: body } },
          },
        }
      : {}),
    responses: {
      200: { description: "Request completed" },
      401: { description: "Authentication required" },
      403: { description: "Admin access required" },
      409: { description: "Conflicting account, vehicle or shipment state" },
    },
  };
}
const list = ["page", "limit", "search"].map(query);
add(
  "get",
  "/admin-api/overview",
  "Global finance, account, fleet and activity analytics",
);
add(
  "get",
  "/admin-api/dispatchers",
  "Lightweight dispatcher workspace directory",
);
add("get", "/admin-api/users", "Account directory", [...list, query("role")]);
add("get", "/admin-api/users/{id}", "Individual account analytics", list);
add(
  "patch",
  "/admin-api/users/{id}/status",
  "Activate or deactivate staff",
  [],
  {
    type: "object",
    required: ["status"],
    properties: { status: { type: "string", enum: ["active", "inactive"] } },
  },
);
add(
  "delete",
  "/admin-api/users/{id}",
  "Remove eligible account; preserve financial references",
);
add("get", "/admin-api/orders", "Global shipment directory", [
  ...list,
  query("status"),
]);
add("get", "/admin-api/orders/{id}", "Full shipment record");
add("get", "/admin-api/orders/{id}/image", "Inspection photograph");
add(
  "get",
  "/admin-api/orders/{id}/receipts/{paymentId}",
  "Transaction PDF receipt",
);
add(
  "post",
  "/admin-api/receipts/verify",
  "Verify transaction integrity seal",
  [],
  {
    type: "object",
    required: ["orderId", "paymentId", "code"],
    properties: {
      orderId: { type: "string" },
      paymentId: { type: "string" },
      code: { type: "string" },
    },
  },
);
add(
  "patch",
  "/admin-api/vehicles/{id}/owner",
  "Transfer idle vehicle between fleets",
  [],
  {
    type: "object",
    required: ["ownerId"],
    properties: { ownerId: { type: "string" } },
  },
);
const filters = ["from", "to", "role", "outcome", "search"].map(query);
add("get", "/admin-api/logs", "Paginated retained audit trail", [
  ...filters,
  query("page"),
  query("limit"),
]);
add(
  "get",
  "/admin-api/logs/export",
  "Download retained audit trail as a charted Excel workbook or CSV",
  [
    ...filters,
    {
      name: "format",
      in: "query",
      schema: { type: "string", enum: ["xlsx", "csv"], default: "csv" },
    },
  ],
);
paths["/admin-api/logs/export"].get.responses[200] = {
  description: "Audit report download",
  content: {
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {
      schema: { type: "string", format: "binary" },
    },
    "text/csv": { schema: { type: "string" } },
  },
};
paths["/admin-api/logs/export"].get.responses[413] = {
  description: "Excel event limit exceeded; narrow filters or export CSV",
};

for (const [path, ops] of Object.entries(require("./fleet.swagger"))) {
  const scope = path.replace(
    "/fleet/",
    "/admin-api/dispatchers/{dispatcherId}/fleet/",
  );
  for (const [method, op] of Object.entries(ops)) {
    if (
      ![
        "/fleet/overview",
        "/fleet/analytics",
        "/fleet/vehicles",
        "/fleet/vehicles/{id}/fuel",
        "/fleet/vehicles/{id}/location",
        "/fleet/orders/{id}/inspection",
        "/fleet/orders/{id}/candidates",
        "/fleet/orders/{id}/plan",
        "/fleet/orders/{id}/release",
        "/fleet/orders/{id}/assign",
        "/fleet/orders/{id}/fail",
        "/fleet/orders/{id}/finalize",
        "/fleet/orders/{id}",
        "/fleet/orders/{id}/image",
      ].includes(path)
    )
      continue;
    paths[scope] ||= {};
    paths[scope][method] = {
      ...op,
      tags: ["Administration"],
      summary: "Supervised fleet: " + op.summary,
      parameters: [
        {
          name: "dispatcherId",
          in: "path",
          required: true,
          schema: { type: "string" },
        },
        ...(op.parameters || []),
      ],
    };
  }
}
module.exports = paths;
