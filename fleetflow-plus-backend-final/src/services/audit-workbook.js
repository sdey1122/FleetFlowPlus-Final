const { deflateRawSync } = require("node:zlib");
const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PKG = "http://schemas.openxmlformats.org/package/2006/relationships";
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const esc = (v) =>
  String(v ?? "")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g, "")
    .replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&apos;",
        })[c],
    );
const col = (n) => {
  let s = "";
  while (n) {
    n--;
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26);
  }
  return s;
};
const cell = (r, c, v, s = 0) =>
  `<c r="${col(c)}${r}" s="${s}"${v && typeof v === "object" && typeof v.formula === "string" ? `><f>${esc(v.formula)}</f><v>${v.value}</v>` : typeof v === "number" && Number.isFinite(v) ? `><v>${v}</v>` : ` t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is>`}</c>`;
const formula = (formula, value) => ({ formula, value });
const row = (n, values, styles = [], h = 22) =>
  `<row r="${n}" ht="${h}" customHeight="1">${values.map((v, i) => cell(n, i + 1, v, styles[i] || 0)).join("")}</row>`;
const merged = (n, start, end, v, s, h) =>
  `<row r="${n}" ht="${h}" customHeight="1">${Array.from({ length: end - start + 1 }, (_, i) => cell(n, start + i, i ? "" : v, s)).join("")}</row>`;
const rels = (items) =>
  XML +
  `<Relationships xmlns="${PKG}">${items.map(([id, type, target]) => `<Relationship Id="${id}" Type="${REL}/${type}" Target="${target}"/>`).join("")}</Relationships>`;
const fmtDate = (value) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(new Date(value));
const serialDate = (value) => (+new Date(value) + 19800000) / 86400000 + 25569;
const roles = [
  "Admin",
  "Customer",
  "Dispatcher",
  "Driver",
  "Public",
  "System",
  "Unknown",
];
function summarize(rows, from, to) {
  const counts = new Map(roles.map((r) => [r, 0]));
  const outcomes = [0, 0, 0];
  const days = new Map();
  const week = (v) => {
    const d = new Date(+new Date(v) + 19800000);
    d.setUTCHours(0, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    return d.toISOString().slice(0, 10);
  };
  if (+new Date(from) <= +new Date(to))
    for (
      let d = new Date(week(from) + "T00:00:00Z");
      d <= new Date(week(to) + "T00:00:00Z");
      d.setUTCDate(d.getUTCDate() + 7)
    )
      days.set(d.toISOString().slice(0, 10), [0, 0, 0]);
  for (const r of rows) {
    const role = roles.includes(r.roleText) ? r.roleText : "Unknown";
    counts.set(role, counts.get(role) + 1);
    const i = r.outcome === "success" ? 0 : r.outcome === "failure" ? 1 : 2;
    outcomes[i]++;
    const k = week(r.at);
    if (!days.has(k)) days.set(k, [0, 0, 0]);
    days.get(k)[i]++;
  }
  return {
    roles: [...counts],
    outcomes: [
      ["Successful", outcomes[0]],
      ["Unsuccessful", outcomes[1]],
      ["Unknown", outcomes[2]],
    ],
    weeks: [...days]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => [k, ...v]),
    total: rows.length,
    success: outcomes[0],
    failure: outcomes[1],
    unknown: outcomes[2],
  };
}
function sheet(
  rows,
  widths,
  {
    merge = [],
    freeze = 0,
    filter = "",
    drawing = false,
    dimension = "A1",
    landscape = false,
    hidden = [],
  } = {},
) {
  return (
    XML +
    `<worksheet xmlns="${NS}" xmlns:r="${REL}"><dimension ref="${dimension}"/><sheetViews><sheetView showGridLines="0" workbookViewId="0">${freeze ? `<pane ySplit="${freeze}" topLeftCell="A${freeze + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${freeze + 1}" sqref="A${freeze + 1}"/>` : ""}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="20"/><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"${hidden.includes(i + 1) ? ' hidden="1"' : ""}/>`).join("")}</cols><sheetData>${rows.join("")}</sheetData>${filter ? `<autoFilter ref="${filter}"/>` : ""}${merge.length ? `<mergeCells count="${merge.length}">${merge.map((r) => `<mergeCell ref="${r}"/>`).join("")}</mergeCells>` : ""}<pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.2" footer="0.2"/>${landscape ? '<pageSetup orientation="landscape" paperSize="9"/>' : ""}${drawing ? '<drawing r:id="rId1"/>' : ""}</worksheet>`
  );
}
function styles() {
  const fonts = [
    ["282825", 11, false],
    ["FFFFFF", 21, true],
    ["D8C3A5", 10, false],
    ["FFFFFF", 11, true],
    ["282825", 23, true],
    ["62605A", 10, true],
    ["39734F", 11, true],
    ["A6342C", 11, true],
    ["62605A", 10, false],
  ];
  const fills = [
    "none",
    "gray125",
    "282825",
    "EAE7DC",
    "FAF9F5",
    "FFFFFF",
    "E4EEE4",
    "F7E2DE",
    "E85A4F",
    "D8C3A5",
  ];
  const specs = [
    [0, 0, 0, 0],
    [1, 2, 0, 0],
    [2, 2, 0, 0],
    [3, 2, 0, 0],
    [4, 3, 0, 0],
    [5, 3, 0, 0],
    [0, 5, 1, 0],
    [0, 4, 1, 0],
    [6, 6, 1, 0],
    [7, 7, 1, 0],
    [8, 4, 0, 0],
    [0, 5, 1, 164],
    [0, 4, 1, 164],
    [0, 5, 1, 1],
    [0, 4, 1, 1],
    [3, 8, 0, 0],
    [4, 3, 0, 165],
  ];
  return (
    XML +
    `<styleSheet xmlns="${NS}"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd mmm yyyy hh:mm:ss"/><numFmt numFmtId="165" formatCode="0.0%"/></numFmts><fonts count="${fonts.length}">${fonts.map(([c, z, b]) => `<font>${b ? "<b/>" : ""}<sz val="${z}"/><color rgb="FF${c}"/><name val="Aptos"/></font>`).join("")}</fonts><fills count="${fills.length}">${fills.map((c, i) => (i < 2 ? `<fill><patternFill patternType="${c}"/></fill>` : `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`)).join("")}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFE5DFD5"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${specs.length}">${specs.map(([f, fill, b, num], index) => `<xf numFmtId="${num}" fontId="${f}" fillId="${fill}" borderId="${b}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center" wrapText="1"${[4, 5, 16].includes(index) ? ' horizontal="center"' : ""}/></xf>`).join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
  );
}
function chart(type, title, categories, series) {
  const C = "http://schemas.openxmlformats.org/drawingml/2006/chart",
    A = "http://schemas.openxmlformats.org/drawingml/2006/main";
  const color = (c) => `<a:solidFill><a:srgbClr val="${c}"/></a:solidFill>`;
  const cat = (ref, values) =>
    `<c:cat><c:strRef><c:f>${esc(ref)}</c:f><c:strCache><c:ptCount val="${values.length}"/>${values.map((v, i) => `<c:pt idx="${i}"><c:v>${esc(v)}</c:v></c:pt>`).join("")}</c:strCache></c:strRef></c:cat>`;
  const val = (ref, values) =>
    `<c:val><c:numRef><c:f>${esc(ref)}</c:f><c:numCache><c:formatCode>0</c:formatCode><c:ptCount val="${values.length}"/>${values.map((v, i) => `<c:pt idx="${i}"><c:v>${v}</c:v></c:pt>`).join("")}</c:numCache></c:numRef></c:val>`;
  const ser = series
    .map(
      (s, i) =>
        `<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx><c:v>${esc(s.name)}</c:v></c:tx><c:spPr>${type === "line" ? `<a:ln w="30000">${color(s.color)}</a:ln>` : color(s.color)}</c:spPr>${type === "line" ? '<c:marker><c:symbol val="circle"/><c:size val="5"/></c:marker>' : ""}${type === "pie" ? s.values.map((_, j) => `<c:dPt><c:idx val="${j}"/><c:spPr>${color(["39734F", "E85A4F", "8E8D8A"][j])}</c:spPr></c:dPt>`).join("") : ""}${cat(categories.ref, categories.values)}${val(s.ref, s.values)}${type === "line" ? '<c:smooth val="0"/>' : ""}</c:ser>`,
    )
    .join("");
  const axis = (tag, id, cross, pos, extra) =>
    `<c:${tag}><c:axId val="${id}"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${pos}"/>${extra}<c:tickLblPos val="nextTo"/><c:crossAx val="${cross}"/><c:crosses val="autoZero"/>${tag === "catAx" ? '<c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/>' : '<c:crossBetween val="between"/>'}</c:${tag}>`;
  const body =
    type === "pie"
      ? `<c:pieChart><c:varyColors val="1"/>${ser}<c:dLbls><c:dLblPos val="outEnd"/><c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="1"/></c:dLbls></c:pieChart>`
      : type === "bar"
        ? `<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>${ser}<c:gapWidth val="80"/><c:axId val="100"/><c:axId val="200"/></c:barChart>`
        : `<c:lineChart><c:grouping val="standard"/>${ser}<c:marker val="1"/><c:smooth val="0"/><c:axId val="100"/><c:axId val="200"/></c:lineChart>`;
  return (
    XML +
    `<c:chartSpace xmlns:c="${C}" xmlns:a="${A}" xmlns:r="${REL}"><c:chart><c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1400" b="1"/></a:pPr><a:r><a:t>${esc(title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:plotArea><c:layout/>${body}${type === "pie" ? "" : axis("catAx", 100, 200, "b", "") + axis("valAx", 200, 100, "l", '<c:majorGridlines/><c:numFmt formatCode="0" sourceLinked="0"/>')}</c:plotArea>${type === "bar" ? "" : '<c:legend><c:legendPos val="b"/><c:overlay val="0"/></c:legend>'}<c:plotVisOnly val="1"/><c:dispBlanksAs val="zero"/></c:chart><c:spPr>${color("FAF9F5")}<a:ln>${color("DAD5C8")}</a:ln></c:spPr></c:chartSpace>`
  );
}
function drawing() {
  const anchor = (i, c1, r1, c2, r2) =>
    `<xdr:twoCellAnchor><xdr:from><xdr:col>${c1}</xdr:col><xdr:colOff>60000</xdr:colOff><xdr:row>${r1}</xdr:row><xdr:rowOff>60000</xdr:rowOff></xdr:from><xdr:to><xdr:col>${c2}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${r2}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${i}" name="Audit chart ${i}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="rId${i}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`;
  return (
    XML +
    `<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${REL}">${anchor(1, 0, 8, 6, 23)}${anchor(2, 6, 8, 12, 23)}${anchor(3, 0, 25, 12, 41)}</xdr:wsDr>`
  );
}
const CRC = Array.from({ length: 256 }, (_, n) => {
  for (let j = 0; j < 8; j++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function zip(files) {
  let offset = 0;
  const local = [],
    central = [];
  for (const [name, text] of Object.entries(files)) {
    const n = Buffer.from(name),
      raw = Buffer.from(text),
      packed = deflateRawSync(raw),
      crc =
        (raw.reduce((a, b) => CRC[(a ^ b) & 255] ^ (a >>> 8), 0xffffffff) ^
          0xffffffff) >>>
        0;
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50);
    h.writeUInt16LE(20, 4);
    h.writeUInt16LE(8, 8);
    h.writeUInt16LE(33, 12);
    h.writeUInt32LE(crc, 14);
    h.writeUInt32LE(packed.length, 18);
    h.writeUInt32LE(raw.length, 22);
    h.writeUInt16LE(n.length, 26);
    local.push(h, n, packed);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50);
    c.writeUInt16LE(20, 4);
    c.writeUInt16LE(20, 6);
    c.writeUInt16LE(8, 10);
    c.writeUInt16LE(33, 14);
    c.writeUInt32LE(crc, 16);
    c.writeUInt32LE(packed.length, 20);
    c.writeUInt32LE(raw.length, 24);
    c.writeUInt16LE(n.length, 28);
    c.writeUInt32LE(offset, 42);
    central.push(c, n);
    offset += h.length + n.length + packed.length;
  }
  const cd = Buffer.concat(central),
    end = Buffer.alloc(22),
    count = Object.keys(files).length;
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(count, 8);
  end.writeUInt16LE(count, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, cd, end]);
}
function buildWorkbook(
  records,
  { from, to, generatedAt = new Date(), filters = {} },
) {
  const s = summarize(records, from, to),
    percent = s.total ? s.success / s.total : 0;
  const rangeText =
    +new Date(from) > +new Date(to)
      ? "No retained dates within selection"
      : `${fmtDate(from)} – ${fmtDate(to)} IST`;
  const filterText = `Role: ${filters.role || "All"} | Outcome: ${filters.outcome || "All"} | Search: ${filters.search || "None"}`;
  const d = [
    merged(1, 1, 12, "FLEETFLOW PLUS  /  AUDIT INTELLIGENCE", 1, 36),
    merged(2, 1, 12, `Retained reporting period: ${rangeText}`, 2, 25),
    merged(3, 1, 12, filterText, 2, 25),
    merged(
      4,
      1,
      12,
      `Generated ${fmtDate(generatedAt)} IST  •  ${records.length} exported events`,
      10,
      23,
    ),
  ];
  const merges = ["A1:L1", "A2:L2", "A3:L3", "A4:L4"];
  const kpis = [
    ["VISIBLE EVENTS", formula("SUM('Chart data'!E5:E7)", s.total), 4],
    ["SUCCESSFUL", formula("'Chart data'!E5", s.success), 4],
    ["UNSUCCESSFUL", formula("'Chart data'!E6", s.failure), 4],
    ["SUCCESS RATE", formula("IFERROR(D7/A7,0)", percent), 16],
  ];
  for (const [r, isValue] of [
    [6, false],
    [7, true],
  ]) {
    const cells = [];
    for (let i = 0; i < 4; i++) {
      const [label, value, style] = kpis[i],
        start = i * 3 + 1;
      for (let j = 0; j < 3; j++)
        cells.push(
          cell(
            r,
            start + j,
            j ? "" : isValue ? value : label,
            isValue ? style : 5,
          ),
        );
      merges.push(`${col(start)}${r}:${col(start + 2)}${r}`);
    }
    d.push(
      `<row r="${r}" ht="${isValue ? 36 : 24}" customHeight="1">${cells.join("")}</row>`,
    );
  }
  d.push(
    merged(
      24,
      1,
      12,
      "WEEKLY ACTIVITY  /  Monday–Sunday, IST (boundary weeks may be partial)",
      3,
      26,
    ),
    merged(
      42,
      1,
      12,
      "Use the filters in Audit log to recalculate the dashboard and charts in Excel. This is an offline snapshot, not a live database connection.",
      10,
      32,
    ),
    merged(
      43,
      1,
      12,
      "Retention: 3 calendar months. Export selections may span 6 months; expired records are not recoverable.",
      10,
      28,
    ),
  );
  merges.push("A24:L24", "A42:L42", "A43:L43");
  const headers = [
    "Time (IST)",
    "Actor",
    "Role",
    "Account reference",
    "Activity",
    "Target",
    "Scope",
    "Outcome",
    "HTTP status",
    "Details",
    "Duration (ms)",
    "Visible row",
  ];
  const logs = [
    merged(1, 1, 11, "FLEETFLOW PLUS  /  AUDIT LOG", 1, 35),
    merged(2, 1, 11, `${rangeText}  •  ${records.length} events`, 2, 25),
    merged(
      3,
      1,
      11,
      "Filter using the column arrows. Names may reflect current account records where historical snapshots were unavailable.",
      10,
      26,
    ),
    row(
      4,
      headers,
      headers.map(() => 3),
      28,
    ),
  ];
  for (const [i, r] of records.entries()) {
    const base = i % 2 ? 7 : 6;
    const vals = [
      serialDate(r.at),
      r.actorDisplay,
      roles.includes(r.roleText) ? r.roleText : "Unknown",
      r.actorReference || "-",
      r.activity,
      r.targetText,
      r.scopeText,
      r.outcome === "success"
        ? "Successful"
        : r.outcome === "failure"
          ? "Unsuccessful"
          : "Unknown",
      r.status,
      r.detailsText,
      r.durationMs,
      formula(`SUBTOTAL(103,A${i + 5})`, 1),
    ];
    const height = Math.min(
      140,
      Math.max(
        38,
        Math.ceil(String(r.detailsText || "").length / 65) * 16 + 12,
        Math.ceil(String(r.targetText || "").length / 34) * 16 + 12,
        Math.ceil(String(r.scopeText || "").length / 34) * 16 + 12,
      ),
    );
    logs.push(
      row(
        i + 5,
        vals,
        [
          i % 2 ? 12 : 11,
          base,
          base,
          base,
          base,
          base,
          base,
          r.outcome === "success" ? 8 : r.outcome === "failure" ? 9 : base,
          i % 2 ? 14 : 13,
          base,
          i % 2 ? 14 : 13,
          base,
        ],
        height,
      ),
    );
  }
  const chartRows = [
    merged(1, 1, 10, "FLEETFLOW PLUS  /  CHART DATA", 1, 35),
    merged(
      2,
      1,
      10,
      "Formula-driven counts of visible audit rows. Filter the Audit log to update these charts.",
      10,
      24,
    ),
    row(
      4,
      [
        "Role",
        "Events",
        "",
        "Outcome",
        "Events",
        "",
        "Week starting (IST)",
        "Successful",
        "Unsuccessful",
        "Unknown",
      ],
      Array(10).fill(3),
      27,
    ),
  ];
  const weeks = s.weeks.length ? s.weeks : [["No retained weeks", 0, 0, 0]];
  const max = Math.max(s.roles.length, s.outcomes.length, weeks.length, 1);
  const auditRef = (c) =>
    `'Audit log'!$${c}$5:$${c}$${4 + Math.max(1, records.length)}`;
  for (let i = 0; i < max; i++) {
    const n = i + 5,
      role = s.roles[i],
      outcome = s.outcomes[i],
      w = weeks[i];
    const count = (c, key, value) =>
      formula(`SUMIF(${auditRef(c)},${key},${auditRef("L")})`, value);
    const weekly = (label, value) => {
      if (!w || !/^\d{4}-\d{2}-\d{2}$/.test(w[0])) return formula("0", 0);
      const [y, m, d] = w[0].split("-").map(Number),
        start = `DATE(${y},${m},${d})`;
      return formula(
        `SUMIFS(${auditRef("L")},${auditRef("A")},">="&${start},${auditRef("A")},"<"&(${start}+7),${auditRef("H")},"${label}")`,
        value,
      );
    };
    chartRows.push(
      row(
        n,
        [
          role?.[0] || "",
          role ? count("C", `A${n}`, role[1]) : "",
          "",
          outcome?.[0] || "",
          outcome ? count("H", `D${n}`, outcome[1]) : "",
          "",
          w?.[0] || "",
          w ? weekly("Successful", w[1]) : "",
          w ? weekly("Unsuccessful", w[2]) : "",
          w ? weekly("Unknown", w[3]) : "",
        ],
        Array(10).fill(i % 2 ? 7 : 6),
      ),
    );
  }
  const ref = (c, n) => `'Chart data'!$${c}$5:$${c}$${4 + Math.max(1, n)}`;
  const files = {};
  files["[Content_Types].xml"] =
    XML +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${[1, 2, 3].map((i) => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/charts/chart${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`).join("")}<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>`;
  files["_rels/.rels"] = rels([["rId1", "officeDocument", "xl/workbook.xml"]]);
  files["xl/workbook.xml"] =
    XML +
    `<workbook xmlns="${NS}" xmlns:r="${REL}"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${["Dashboard", "Audit log", "Chart data"].map((name, i) => `<sheet name="${name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets><calcPr calcId="191029" calcMode="auto" fullCalcOnLoad="1"/></workbook>`;
  files["xl/_rels/workbook.xml.rels"] = rels([
    ...[1, 2, 3].map((i) => [
      `rId${i}`,
      "worksheet",
      `worksheets/sheet${i}.xml`,
    ]),
    ["rId4", "styles", "styles.xml"],
  ]);
  files["xl/styles.xml"] = styles();
  files["xl/worksheets/sheet1.xml"] = sheet(d, Array(12).fill(12), {
    merge: merges,
    drawing: true,
    dimension: "A1:L43",
    landscape: true,
  });
  files["xl/worksheets/sheet2.xml"] = sheet(
    logs,
    [25, 25, 15, 23, 35, 39, 39, 19, 14, 76, 16, 12],
    {
      hidden: [12],
      merge: ["A1:K1", "A2:K2", "A3:K3"],
      freeze: 4,
      filter: `A4:K${4 + records.length}`,
      dimension: `A1:L${4 + records.length}`,
      landscape: true,
    },
  );
  files["xl/worksheets/sheet3.xml"] = sheet(
    chartRows,
    [22, 12, 3, 22, 12, 3, 25, 16, 16, 14],
    { merge: ["A1:J1", "A2:J2"], freeze: 4, dimension: `A1:J${4 + max}` },
  );
  files["xl/worksheets/_rels/sheet1.xml.rels"] = rels([
    ["rId1", "drawing", "../drawings/drawing1.xml"],
  ]);
  files["xl/drawings/drawing1.xml"] = drawing();
  files["xl/drawings/_rels/drawing1.xml.rels"] = rels(
    [1, 2, 3].map((i) => [`rId${i}`, "chart", `../charts/chart${i}.xml`]),
  );
  files["xl/charts/chart1.xml"] = chart(
    "bar",
    "Activity by role",
    { ref: ref("A", s.roles.length), values: s.roles.map((r) => r[0]) },
    [
      {
        name: "Events",
        ref: ref("B", s.roles.length),
        values: s.roles.map((r) => r[1]),
        color: "E85A4F",
      },
    ],
  );
  files["xl/charts/chart2.xml"] = chart(
    "pie",
    "Operation outcomes",
    { ref: ref("D", s.outcomes.length), values: s.outcomes.map((r) => r[0]) },
    [
      {
        name: "Outcomes",
        ref: ref("E", s.outcomes.length),
        values: s.outcomes.map((r) => r[1]),
        color: "39734F",
      },
    ],
  );
  files["xl/charts/chart3.xml"] = chart(
    "line",
    "Weekly activity trend",
    { ref: ref("G", weeks.length), values: weeks.map((r) => r[0]) },
    [
      {
        name: "Successful",
        ref: ref("H", weeks.length),
        values: weeks.map((r) => r[1]),
        color: "39734F",
      },
      {
        name: "Unsuccessful",
        ref: ref("I", weeks.length),
        values: weeks.map((r) => r[2]),
        color: "E85A4F",
      },
      {
        name: "Unknown",
        ref: ref("J", weeks.length),
        values: weeks.map((r) => r[3]),
        color: "8E8D8A",
      },
    ],
  );
  return zip(files);
}
module.exports = { buildWorkbook, summarize, fmtDate };
