/**
 * CSV and XLSX export without extra dependencies. XLSX is written as a minimal Office Open XML
 * package (stored zip, inline strings) that Excel, Numbers, LibreOffice and Google Sheets open.
 */

export type Cell = string | number | null | undefined;

export function toCsv(headers: string[], rows: Cell[][]) {
  const esc = (v: Cell) => {
    let s = v === null || v === undefined ? "" : String(v);
    // Neutralise spreadsheet formula injection from scraped data.
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + [headers, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
}

const xmlEsc = (s: string) =>
  s
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

function colName(i: number) {
  let s = "";
  let n = i + 1;
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function sheetXml(headers: string[], rows: Cell[][]) {
  const all = [headers, ...rows];
  const widths = headers.map((_, c) =>
    Math.min(60, Math.max(10, ...all.map((r) => String(r[c] ?? "").split("\n")[0]!.length + 2))),
  );
  const cols = `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>`;
  const body = all
    .map((r, ri) => {
      const cells = r
        .map((v, ci) => {
          const ref = `${colName(ci)}${ri + 1}`;
          const style = ri === 0 ? ' s="1"' : ' s="2"';
          if (typeof v === "number" && Number.isFinite(v))
            return `<c r="${ref}"${style}><v>${v}</v></c>`;
          const s = v === null || v === undefined ? "" : String(v);
          return `<c r="${ref}" t="inlineStr"${style}><is><t xml:space="preserve">${xmlEsc(s)}</t></is></c>`;
        })
        .join("");
      return `<row r="${ri + 1}">${cells}</row>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${cols}<sheetData>${body}</sheetData><autoFilter ref="A1:${colName(headers.length - 1)}${all.length}"/></worksheet>`;
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(data: Uint8Array) {
  let c = 0xffffffff;
  for (const b of data) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Builds an uncompressed ("stored") zip archive. */
export function zipStore(files: { name: string; data: string }[]): Uint8Array {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const data = enc.encode(f.data);
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true);
    local.setUint16(8, 0, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true);
    chunks.push(new Uint8Array(local.buffer), name, data);
    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true);
    cd.setUint16(4, 20, true);
    cd.setUint16(6, 20, true);
    cd.setUint16(8, 0x0800, true);
    cd.setUint32(16, crc, true);
    cd.setUint32(20, data.length, true);
    cd.setUint32(24, data.length, true);
    cd.setUint16(28, name.length, true);
    cd.setUint32(42, offset, true);
    central.push(new Uint8Array(cd.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const cdSize = central.reduce((n, c) => n + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true);
  end.setUint32(16, offset, true);
  const all = [...chunks, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((n, c) => n + c.length, 0));
  let o = 0;
  for (const c of all) {
    out.set(c, o);
    o += c.length;
  }
  return out;
}

export function toXlsx(sheetName: string, headers: string[], rows: Cell[][]): Uint8Array {
  const safeName = xmlEsc(sheetName.replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Sheet1");
  return zipStore([
    {
      name: "[Content_Types].xml",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    },
    {
      name: "_rels/.rels",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    },
    {
      name: "xl/workbook.xml",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${safeName}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${safeName}'!$A$1:$${colName(headers.length - 1)}$${rows.length + 1}</definedName></definedNames></workbook>`,
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    },
    {
      name: "xl/styles.xml",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8EEF4"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs></styleSheet>`,
    },
    { name: "xl/worksheets/sheet1.xml", data: sheetXml(headers, rows) },
  ]);
}

// --------------------------------------------------------------- export definitions
export interface ExportLead {
  name: string;
  contact_person: string;
  industry: string;
  city: string;
  country: string;
  website_url: string;
  website_status: string;
  issues: { title: string; evidence: string; evidence_url: string }[];
  source_url: string;
  email: string;
  phone: string;
  whatsapp: string;
  whatsapp_verified: boolean;
  whatsapp_evidence: string;
  address: string;
  opportunity_summary: string;
  outreach_angle: string;
  score: number | null;
  lead_status: string;
  email_status: string;
  whatsapp_proposal: string;
}

export const EXPORT_A_HEADERS = [
  "Business",
  "Contact Person",
  "Type",
  "City",
  "Country",
  "Website Problem + Evidence",
  "Source Link",
  "Email",
  "Phone",
  "WhatsApp",
  "Address",
  "Why They Are a Good Client",
  "Outreach Angle",
  "Lead Score",
  "Verification Status",
];

export const EXPORT_B_HEADERS = [
  "Business",
  "Contact Person",
  "Type",
  "City",
  "Country",
  "Email",
  "Phone",
  "Verified WhatsApp",
  "WhatsApp Evidence",
  "Address",
  "Website Problem",
  "Proposal Message",
];

const problemText = (l: ExportLead) =>
  l.issues.length
    ? l.issues
        .slice(0, 4)
        .map((i) => `${i.title} — ${i.evidence}${i.evidence_url ? ` (${i.evidence_url})` : ""}`)
        .join("\n")
    : l.website_status;

export function exportARows(leads: ExportLead[]): Cell[][] {
  return leads.map((l) => [
    l.name,
    l.contact_person,
    l.industry,
    l.city,
    l.country,
    problemText(l),
    l.source_url,
    l.email,
    l.phone,
    l.whatsapp_verified ? l.whatsapp : l.phone ? "Phone only — WhatsApp not verified" : "",
    l.address,
    l.opportunity_summary,
    l.outreach_angle,
    l.score,
    `${l.lead_status}; email ${l.email_status}`,
  ]);
}

/** Only leads whose WhatsApp number is verified by a source are included. */
export function exportBRows(leads: ExportLead[]): Cell[][] {
  return leads
    .filter((l) => l.whatsapp_verified && l.whatsapp && l.whatsapp_evidence)
    .map((l) => [
      l.name,
      l.contact_person,
      l.industry,
      l.city,
      l.country,
      l.email,
      l.phone,
      l.whatsapp,
      l.whatsapp_evidence,
      l.address,
      l.issues[0]?.title ?? l.website_status,
      l.whatsapp_proposal,
    ]);
}
