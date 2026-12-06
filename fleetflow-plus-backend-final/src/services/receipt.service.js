const PDFDocument = require("pdfkit");
const fs = require("node:fs");
const { apiError } = require("../utils/apiResponse");
const { seal } = require("./receipt-seal");
const money = (p) =>
  `INR ${((p || 0) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const date = (d) =>
  new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
const C = {
  ink: "#282825",
  paper: "#FAF9F5",
  ivory: "#EAE7DC",
  sand: "#D8C3A5",
  coral: "#E85A4F",
  deep: "#A6342C",
  muted: "#62605A",
  line: "#DAD5C8",
  green: "#39734F",
};
function receipt(order, paymentId, res) {
  const a = order.attempts.find((x) => x.paymentId === paymentId);
  if (!a || !["captured", "failed"].includes(a.status))
    throw apiError(
      404,
      "RECEIPT_NOT_FOUND",
      "No final transaction record found.",
    );
  const paid = a.status === "captured",
    signature = seal(order, a);
  const doc = new PDFDocument({
    size: "A4",
    margin: 42,
    bufferPages: true,
    info: {
      Title: `FleetFlow Plus ${paid ? "payment receipt" : "transaction report"} ${order.number}`,
      Author: "FleetFlow Plus",
      Subject: "Test-mode shipment transaction",
    },
  });
  res.set({
    "Content-Type": "application/pdf",
    "Content-Disposition": `inline; filename="${order.number}-${paymentId}.pdf"`,
    "Cache-Control": "no-store",
  });
  doc.pipe(res);
  const custom = process.env.RECEIPT_FONT_PATH,
    normal = custom && fs.existsSync(custom) ? "ReceiptUnicode" : "Helvetica",
    bold = normal === "ReceiptUnicode" ? normal : "Helvetica-Bold";
  if (normal === "ReceiptUnicode") doc.registerFont(normal, custom);
  const left = 42,
    width = doc.page.width - 84;
  const bottom = () => doc.page.height - 66;
  const font = (size = 10, color = C.ink, heavy = false) =>
    doc
      .font(heavy ? bold : normal)
      .fontSize(size)
      .fillColor(color);
  function header() {
    doc.rect(0, 0, doc.page.width, 104).fill(C.ink);
    doc.rect(0, 104, doc.page.width, 5).fill(C.coral);
    font(23, C.ivory, true).text("FleetFlow Plus", left, 27, {
      width: width - 110,
    });
    font(9, C.sand).text(
      "LOGISTICS IN MOTION  /  TRANSACTION RECORD",
      left,
      58,
      { width },
    );
    font(9, C.sand, true).text("TEST MODE", doc.page.width - 140, 32, {
      width: 98,
      align: "right",
    });
    doc.x = left;
    doc.y = 127;
  }
  doc.on("pageAdded", header);
  header();
  function need(h) {
    if (doc.y + h > bottom()) doc.addPage();
  }
  function section(title) {
    need(34);
    font(10, C.deep, true).text(title.toUpperCase(), left, doc.y, { width });
    doc.moveDown(0.35);
    doc
      .moveTo(left, doc.y)
      .lineTo(left + width, doc.y)
      .strokeColor(C.line)
      .stroke();
    doc.y += 10;
  }
  function field(label, value) {
    const text = String(value ?? "-");
    font(10, C.ink);
    const h = doc.heightOfString(text, { width: width - 145 });
    need(Math.max(20, h + 8));
    const y = doc.y;
    font(9, C.muted, true).text(label, left, y, { width: 135 });
    font(10).text(text, left + 145, y, { width: width - 145 });
    doc.x = left;
    doc.y = y + Math.max(20, h + 8);
  }
  function row(label, value, em = false) {
    need(25);
    const y = doc.y;
    if (em) doc.roundedRect(left, y - 2, width, 24, 4).fill(C.ivory);
    font(10, em ? C.deep : C.ink, em).text(label, left + 6, y + 4, {
      width: width * 0.66,
    });
    font(10, em ? C.deep : C.ink, true).text(
      value,
      left + width * 0.66,
      y + 4,
      { width: width * 0.34 - 6, align: "right" },
    );
    doc.x = left;
    doc.y = y + 25;
  }
  font(22, C.ink, true).text(
    paid ? "Payment receipt" : "Failed transaction report",
    left,
    doc.y,
    { width },
  );
  doc.moveDown(0.2);
  font(10, paid ? C.green : C.deep, true).text(
    paid ? "PAYMENT RECORDED" : "TRANSACTION UNSUCCESSFUL",
  );
  font(9, C.muted).text(
    "Razorpay test mode / prototype wallet. Not a GST tax invoice.",
  );
  doc.moveDown(1);
  section("Transaction details");
  field("Order / tracking", `${order.number} / ${order.trackingId}`);
  field("Internal record ID", String(order._id || order.id));
  field("Booked (IST)", date(order.createdAt));
  field("Payment reference", a.paymentId);
  field("Payment date (IST)", date(a.at));
  field("Payment method", a.method || "-");
  field(
    "Customer",
    `${order.customerSnapshot.name} | ${order.customerSnapshot.email} | ${order.customerSnapshot.phone || "-"}`,
  );
  const s = order.shipment;
  section("Shipment particulars");
  field(
    "Sender / pickup",
    `${s.senderName} | ${s.senderPhone} | ${s.pickupAddress} | ${s.pickup.label}`,
  );
  field(
    "Recipient / delivery",
    `${s.recipientName} | ${s.recipientPhone} | ${s.deliveryAddress} | ${s.destination.label}`,
  );
  field(
    "Parcel",
    `${s.category} | ${s.description} | ${s.weight} kg | ${s.length} x ${s.width} x ${s.height} cm`,
  );
  field(
    "Service / route",
    `${order.price.label} | ${(order.route.distance / 1000).toFixed(1)} km | Chargeable ${order.price.chargeable} kg`,
  );
  section("Payment breakdown");
  row("Delivery charge", money(order.price.delivery));
  if (order.price.fuelCharge !== undefined) {
    const rate =
      order.price.fuelSurchargePercent !== undefined
        ? ` (${order.price.fuelSurchargePercent}%)`
        : "";
    row(`Prepaid fuel surcharge${rate}`, money(order.price.fuelCharge));
  }
  row("Platform fee", money(order.price.platformFee));
  row("GST (18%)", money(order.price.tax));
  row("Quoted shipment total", money(order.price.total), true);
  if (order.walletUsed) row("Refund credit applied", money(order.walletUsed));
  if (order.gatewayDue !== undefined)
    row("External payment due", money(order.gatewayDue));
  row(
    paid ? "Amount captured for this attempt" : "Amount captured",
    money(paid ? a.amount : 0),
    true,
  );
  if (!paid) field("Failure code", a.errorCode || "PAYMENT_FAILED");
  if (order.refund?.status === "credited")
    field(
      "Refund credited to wallet",
      `${money(order.refund.amount)} | ${date(order.refund.at)}`,
    );
  need(105);
  section("Electronic authorization");
  font(13, C.ink, true).text(
    "FleetFlow Plus  /  System authorized",
    left,
    doc.y,
    { width },
  );
  doc.moveDown(0.3);
  font(9, C.muted).text(
    "HMAC-SHA256 transaction integrity seal (v1). This is a server-verifiable record authentication code, not a certificate-signed PDF or legal digital signature.",
    left,
    doc.y,
    { width },
  );
  doc.moveDown(0.4);
  font(8, C.deep).text(signature.match(/.{1,32}/g).join(" "), left, doc.y, {
    width,
  });
  const pages = doc.bufferedPageRange();
  for (let i = pages.start; i < pages.start + pages.count; i++) {
    doc.switchToPage(i);
    const y = doc.page.height - 39;
    const previousBottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc
      .moveTo(left, y - 10)
      .lineTo(left + width, y - 10)
      .strokeColor(C.line)
      .stroke();
    font(8, C.muted).text(
      `${order.number}  |  Generated electronically  |  Page ${i - pages.start + 1} of ${pages.count}`,
      left,
      y,
      { width, align: "center", lineBreak: false },
    );
    doc.page.margins.bottom = previousBottom;
  }
  doc.end();
}
module.exports = { receipt };
