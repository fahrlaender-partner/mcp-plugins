import React, { useState, useMemo, useEffect, useRef } from "react";

/* ------------------------------------------------------------------ */
/*  Gestaltung                                                         */
/* ------------------------------------------------------------------ */
const CO = {
  page: "#F1F4F8",
  card: "#FFFFFF",
  border: "#E1E7ED",
  ink: "#1F3B54",
  label: "#33556F",
  muted: "#8A9AA8",
  field: "#D5DEE6",
  badge: "#E9EFF5",
  pill: "#56707F",
  pillOff: "#EDF1F5",
  edit: "#0E7C86",
  ref: "#A9761C",
  warn: "#9B3B2C",
  logo: "#000000",
};

const FONT_NUM = "'IBM Plex Mono', 'SFMono-Regular', Consolas, monospace";
const STORAGE_KEY = "eks-versionen-fpre-pbk";
const PROXY_NUMMER = "1";
const PROXY_STRASSEN = ["Bahnhofstrasse"];

// Reihenfolge der Versuche: schnelles Modell mit eingeschränkter Werkzeugliste zuerst
const KOMBIS = [
  { modell: "claude-haiku-5-5", filter: true },
  { modell: "claude-sonnet-4-6", filter: true },
  { modell: "claude-sonnet-4-6", filter: false },
];

const NUTZUNGEN = [
  { key: "mwg", label: "Mietwohnung", api: "MWG", gf: "mwgGFm2", gv: "mwgGVm3" },
  { key: "ewg", label: "Eigentumswohnung", api: "EWG", gf: "ewgGFm2", gv: "ewgGVm3" },
  { key: "bue", label: "Büro", api: "BUE", gf: "bueGFm2", gv: "bueGVm3" },
  { key: "verk", label: "Verkauf", api: "VERK", gf: "verkGFm2", gv: "verkGVm3" },
  { key: "gew", label: "Gewerbe", api: "GEW", gf: "gewGFm2", gv: "gewGVm3" },
  { key: "gastro", label: "Restaurant", api: "GASTRO", gf: "gastroGFm2", gv: "gastroGVm3" },
  { key: "tg", label: "Tiefgarage", api: "TG", gf: "tgGFm2", gv: "tgGVm3" },
  { key: "weitere", label: "Weitere", api: "Weitere", gf: "weitereGFm2", gv: "weitereGVm3" },
];

const leereFlaechen = () => {
  const o = {};
  NUTZUNGEN.forEach((n) => (o[n.key] = { gf: "", gv: "", ogf: "", ugf: "", gh: "" }));
  return o;
};

const mitFeldern = (f) => {
  const o = leereFlaechen();
  Object.keys(o).forEach((k) => {
    o[k] = { ...o[k], ...((f && f[k]) || {}) };
  });
  return o;
};

// Einheiten je Position, nur solche mit eigenem Modellvorschlag
const EINHEITEN = {
  A: [["CHF", "CHF"]],
  B: [["GF", "m² GF"], ["GSF", "m² GSF"], ["CHF", "CHF"]],
  C: [["GF", "m² GF"], ["GV", "m³ GV"], ["CHF", "CHF"]],
  E: [["FGA", "m² FGA"], ["CHF", "CHF"]],
  F: [["BRGA", "m² BRGA"], ["CHF", "CHF"]],
  H: [["CHF", "CHF"]],
  I: [["BUF", "m² BUF"], ["CHF", "CHF"]],
  J: [["CHF", "CHF"]],
  V: [["BJ", "Summe B-J"], ["GF", "m² GF"], ["CHF", "CHF"]],
  W: [["BJ", "Summe B-J"], ["GF", "m² GF"], ["CHF", "CHF"]],
  Y: [["BW", "Summe B-W"], ["GF", "m² GF"], ["CHF", "CHF"]],
  Z: [["BY", "Summe B-Y"], ["CHF", "CHF"]],
  cg: [["GF", "m² GF"], ["GV", "m³ GV"], ["CHF", "CHF"]],
  d: [["GF", "m² GF"], ["CHF", "CHF"]],
  g: [["GF", "m² GF"], ["CHF", "CHF"]],
};

const STANDARD_EINHEIT = {
  A: "CHF", B: "GF", C: "GF", E: "FGA", F: "BRGA", H: "CHF", I: "BUF", J: "CHF",
  V: "BJ", W: "BJ", Y: "BW", Z: "BY", cg: "GF", d: "GF", g: "GF",
};

const OPT = {
  energieNeubau: [
    [3, "Gesetzlicher Mindeststandard"],
    [2, "MINERGIE-Standard"],
    [1, "MINERGIE-P / SNBS / SGNI / LEED"],
  ],
  stand: [
    [1, "sehr bescheiden"],
    [2, "bescheiden"],
    [3, "durchschnittlich"],
    [4, "gehoben"],
    [5, "luxuriös"],
  ],
  standUmg: [
    [1, "bescheiden"],
    [2, "durchschnittlich"],
    [3, "erhöht"],
  ],
  baumat: [
    [1, "Massivbau"],
    [2, "Holzbau"],
    [3, "Holzhybridbau"],
  ],
  oefFass: [
    [1, "gering (bis 25%)"],
    [2, "mittel (bis 40%)"],
    [3, "hoch (mehr als 40%)"],
    [4, "sehr hoch (mehr als 65%)"],
  ],
  artFass: [
    [1, "bescheiden"],
    [2, "mittel"],
    [3, "aufwändig"],
    [4, "Systemfassade"],
  ],
  komplTrag: [
    [1, "gering"],
    [2, "mittel"],
    [3, "hoch"],
  ],
  kostRisk: [
    [1, "gering"],
    [2, "mittel"],
    [3, "hoch"],
  ],
  boolean: [
    ["false", "nein"],
    ["true", "ja"],
  ],
};

/* ------------------------------------------------------------------ */
/*  Hilfsfunktionen                                                    */
/* ------------------------------------------------------------------ */
const num = (s) => {
  if (s === null || s === undefined || s === "") return 0;
  const v = parseFloat(String(s).replace(/[’'\s]/g, "").replace(",", "."));
  return Number.isFinite(v) ? v : 0;
};

const fmt = (v, dec = 0) =>
  new Intl.NumberFormat("de-CH", {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  }).format(Number.isFinite(v) ? v : 0);

/* ------------------------------------------------------------------ */
/*  XLSX-Schreiber mit Formatierung                                    */
/* ------------------------------------------------------------------ */
const enc = new TextEncoder();

const crcTab = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();

const crc32 = (b) => {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = crcTab[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const zipErstellen = (dateien) => {
  const teile = [];
  const zentral = [];
  let offset = 0;
  dateien.forEach((f) => {
    const name = enc.encode(f.name);
    const crc = crc32(f.daten);
    const lokal = new Uint8Array(30 + name.length);
    const dv = new DataView(lokal.buffer);
    dv.setUint32(0, 0x04034b50, true);
    dv.setUint16(4, 20, true);
    dv.setUint16(6, 0, true);
    dv.setUint16(8, 0, true);
    dv.setUint16(10, 0, true);
    dv.setUint16(12, 0x21, true);
    dv.setUint32(14, crc, true);
    dv.setUint32(18, f.daten.length, true);
    dv.setUint32(22, f.daten.length, true);
    dv.setUint16(26, name.length, true);
    dv.setUint16(28, 0, true);
    lokal.set(name, 30);
    teile.push(lokal, f.daten);

    const z = new Uint8Array(46 + name.length);
    const dz = new DataView(z.buffer);
    dz.setUint32(0, 0x02014b50, true);
    dz.setUint16(4, 20, true);
    dz.setUint16(6, 20, true);
    dz.setUint16(8, 0, true);
    dz.setUint16(10, 0, true);
    dz.setUint16(12, 0, true);
    dz.setUint16(14, 0x21, true);
    dz.setUint32(16, crc, true);
    dz.setUint32(20, f.daten.length, true);
    dz.setUint32(24, f.daten.length, true);
    dz.setUint16(28, name.length, true);
    dz.setUint32(42, offset, true);
    z.set(name, 46);
    zentral.push(z);
    offset += lokal.length + f.daten.length;
  });

  const zLen = zentral.reduce((s, z) => s + z.length, 0);
  const ende = new Uint8Array(22);
  const de = new DataView(ende.buffer);
  de.setUint32(0, 0x06054b50, true);
  de.setUint16(8, dateien.length, true);
  de.setUint16(10, dateien.length, true);
  de.setUint32(12, zLen, true);
  de.setUint32(16, offset, true);

  const alles = [...teile, ...zentral, ende];
  const gesamt = alles.reduce((s, a) => s + a.length, 0);
  const out = new Uint8Array(gesamt);
  let p = 0;
  alles.forEach((a) => {
    out.set(a, p);
    p += a.length;
  });
  return out;
};

const xmlEsc = (t) =>
  String(t)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const spalte = (i) => {
  let s = "";
  let n = i;
  do {
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return s;
};

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0"/><numFmt numFmtId="165" formatCode="#,##0.00"/><numFmt numFmtId="166" formatCode="0.00&quot;%&quot;"/></numFmts>
<fonts count="9">
<font><sz val="11"/><color rgb="FF1F3B54"/><name val="Calibri"/></font>
<font><b/><sz val="16"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
<font><sz val="10"/><color rgb="FFC9DAE4"/><name val="Calibri"/></font>
<font><b/><sz val="11"/><color rgb="FF1F3B54"/><name val="Calibri"/></font>
<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
<font><sz val="11"/><color rgb="FF33556F"/><name val="Calibri"/></font>
<font><b/><sz val="11"/><color rgb="FF1F3B54"/><name val="Calibri"/></font>
<font><sz val="9"/><color rgb="FF8A9AA8"/><name val="Calibri"/></font>
<font><b/><sz val="12"/><color rgb="FF1F3B54"/><name val="Calibri"/></font>
</fonts>
<fills count="5">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF1F3B54"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFE9EFF5"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFF4F7F9"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="4">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left/><right/><top/><bottom style="thin"><color rgb="FFE1E7ED"/></bottom><diagonal/></border>
<border><left/><right/><top style="thin"><color rgb="FF1F3B54"/></top><bottom/><diagonal/></border>
<border><left/><right/><top style="double"><color rgb="FF1F3B54"/></top><bottom/><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="23">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="3" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="4" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="4" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
<xf numFmtId="0" fontId="5" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>
<xf numFmtId="0" fontId="5" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" indent="2"/></xf>
<xf numFmtId="164" fontId="5" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right"/></xf>
<xf numFmtId="165" fontId="5" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right"/></xf>
<xf numFmtId="166" fontId="5" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right"/></xf>
<xf numFmtId="0" fontId="5" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left"/></xf>
<xf numFmtId="0" fontId="6" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="164" fontId="6" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right"/></xf>
<xf numFmtId="0" fontId="6" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left"/></xf>
<xf numFmtId="0" fontId="8" fillId="0" borderId="3" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="164" fontId="8" fillId="0" borderId="3" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
<xf numFmtId="0" fontId="8" fillId="0" borderId="3" xfId="0" applyFont="1" applyBorder="1"/>
<xf numFmtId="0" fontId="7" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="5" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right"/></xf>
<xf numFmtId="0" fontId="5" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="164" fontId="6" fillId="3" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right"/></xf>
<xf numFmtId="0" fontId="5" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" indent="1"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

const blattXml = (blatt) => {
  const cols = (blatt.cols || [])
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join("");
  const rows = blatt.rows
    .map((r, ri) => {
      const zellen = (r.zellen || [])
        .map((z, ci) => {
          if (!z) return "";
          const ref = `${spalte(ci)}${ri + 1}`;
          const st = z.s || 0;
          if (z.t === "n" && z.v !== "" && z.v !== null && z.v !== undefined)
            return `<c r="${ref}" s="${st}"><v>${z.v}</v></c>`;
          if (z.v === "" || z.v === null || z.v === undefined)
            return `<c r="${ref}" s="${st}"/>`;
          return `<c r="${ref}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(
            z.v
          )}</t></is></c>`;
        })
        .join("");
      const h = r.h ? ` ht="${r.h}" customHeight="1"` : "";
      return `<row r="${ri + 1}"${h}>${zellen}</row>`;
    })
    .join("");
  const merges = (blatt.merges || []).length
    ? `<mergeCells count="${blatt.merges.length}">${blatt.merges
        .map((m) => `<mergeCell ref="${spalte(m.c1)}${m.r + 1}:${spalte(m.c2)}${m.r + 1}"/>`)
        .join("")}</mergeCells>`
    : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/>${
    cols ? `<cols>${cols}</cols>` : ""
  }<sheetData>${rows}</sheetData>${merges}</worksheet>`;
};

const xlsxBauen = (blaetter) => {
  const dateien = [];
  const txt = (name, inhalt) => dateien.push({ name, daten: enc.encode(inhalt) });

  txt(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${blaetter
      .map(
        (b, i) =>
          `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
      )
      .join(
        ""
      )}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`
  );
  txt(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`
  );
  txt(
    "xl/workbook.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${blaetter
      .map(
        (b, i) =>
          `<sheet name="${xmlEsc(b.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
      )
      .join("")}</sheets></workbook>`
  );
  txt(
    "xl/_rels/workbook.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${blaetter
      .map(
        (b, i) =>
          `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${
            i + 1
          }.xml"/>`
      )
      .join("")}<Relationship Id="rId${
      blaetter.length + 1
    }" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`
  );
  txt("xl/styles.xml", STYLES);
  blaetter.forEach((b, i) => txt(`xl/worksheets/sheet${i + 1}.xml`, blattXml(b)));
  return zipErstellen(dateien);
};


/* ------------------------------------------------------------------ */
/*  Bausteine                                                          */
/* ------------------------------------------------------------------ */
function Logo() {
  return (
    <div
      className="flex flex-col justify-center"
      style={{
        color: "#000000",
        fontWeight: 700,
        fontSize: 12,
        lineHeight: 1.05,
        letterSpacing: "0.01em",
      }}
    >
      <span>FP</span>
      <span>RE</span>
    </div>
  );
}

function Card({ nr, titel, children, hinweis }) {
  return (
    <section
      className="mb-4 px-5 py-5 rounded-xl"
      style={{ background: CO.card, border: `1px solid ${CO.border}` }}
    >
      <div className="flex items-center gap-3 mb-4">
        {nr ? (
          <span
            className="flex items-center justify-center w-6 h-6 rounded-full text-xs font-semibold"
            style={{ background: CO.badge, color: CO.label }}
          >
            {nr}
          </span>
        ) : null}
        <h2 className="text-sm font-semibold" style={{ color: CO.ink }}>
          {titel}
        </h2>
      </div>
      {hinweis ? (
        <p className="-mt-2 mb-4 text-xs" style={{ color: CO.muted }}>
          {hinweis}
        </p>
      ) : null}
      {children}
    </section>
  );
}

function Lab({ text, sub, children }) {
  return (
    <div>
      <div className="mb-1">
        <span className="text-xs font-medium" style={{ color: CO.label }}>
          {text}
        </span>
        {sub ? (
          <span className="block text-xs" style={{ color: CO.muted }}>
            {sub}
          </span>
        ) : null}
      </div>
      {children}
    </div>
  );
}

function Inp({ value, onChange, placeholder, right, tone }) {
  return (
    <input
      type="text"
      value={value ?? ""}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full px-3 py-2 text-sm bg-white rounded-md outline-none focus:ring-2 ${
        right ? "text-right" : ""
      }`}
      style={{
        border: `1px solid ${tone === "edit" ? CO.edit : CO.field}`,
        color: tone === "edit" ? CO.edit : CO.ink,
        fontFamily: right ? FONT_NUM : "inherit",
      }}
    />
  );
}

function Selc({ value, onChange, options }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full px-3 py-2 text-sm bg-white rounded-md outline-none focus:ring-2"
      style={{ border: `1px solid ${CO.field}`, color: CO.ink }}
    >
      {options.map(([v, l]) => (
        <option key={v} value={String(v)}>
          {l}
        </option>
      ))}
    </select>
  );
}

function Pill({ aktiv, onClick, children, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="px-4 py-1.5 text-xs font-medium rounded-full disabled:opacity-40"
      style={{
        background: aktiv ? CO.pill : CO.pillOff,
        color: aktiv ? "#FFFFFF" : CO.label,
      }}
    >
      {children}
    </button>
  );
}

function MiniSel({ value, onChange, options }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="px-1 py-1 text-xs bg-white rounded outline-none"
      style={{ border: `1px solid ${CO.field}`, color: CO.label }}
    >
      {options.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  );
}

function NumCell({ value, onChange, tone }) {
  return (
    <input
      type="text"
      inputMode="decimal"
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      className="w-24 px-2 py-1 text-sm text-right bg-white rounded outline-none focus:ring-2"
      style={{
        border: `1px solid ${tone === "edit" ? CO.edit : CO.field}`,
        color: tone === "edit" ? CO.edit : CO.ink,
        fontFamily: FONT_NUM,
      }}
    />
  );
}

function Zelle({ value, onChange, vorschlag, onUebernehmen }) {
  const offen =
    vorschlag != null &&
    vorschlag > 0 &&
    Math.abs(num(value) - vorschlag) > 0.0001;
  return (
    <div>
      <Inp right value={value} onChange={onChange} />
      {vorschlag != null && vorschlag > 0 ? (
        <button
          type="button"
          onClick={onUebernehmen}
          disabled={!offen}
          title="Vorschlag übernehmen"
          className="mt-1 w-full text-right text-xs disabled:opacity-40"
          style={{ color: CO.ref, fontFamily: FONT_NUM }}
        >
          {fmt(vorschlag, Number.isInteger(vorschlag) ? 0 : 1)}
        </button>
      ) : (
        <div className="mt-1 text-right text-xs" style={{ color: "#C6D0D8" }}>
          –
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Zeile der Kostenherleitung                                         */
/* ------------------------------------------------------------------ */
function Row({
  label,
  level = 1,
  qty,
  qtyUnit,
  unitSelect,
  value,
  onChange,
  reference,
  onReset,
  total,
  strong,
}) {
  const changed =
    reference !== null &&
    reference !== undefined &&
    Math.abs(num(value) - reference) > 0.0001;
  return (
    <tr style={{ borderBottom: `1px solid ${CO.border}` }}>
      <td
        className={`py-1.5 pr-2 text-sm ${strong ? "font-semibold" : ""}`}
        style={{
          paddingLeft: level === 0 ? 0 : level === 1 ? 12 : 26,
          color: level === 0 || strong ? CO.ink : CO.label,
        }}
      >
        {label}
      </td>
      <td
        className="py-1.5 px-2 text-right text-xs whitespace-nowrap"
        style={{ fontFamily: FONT_NUM, color: CO.muted }}
      >
        {qty === null || qty === undefined ? "" : fmt(qty, 0)}
      </td>
      <td className="py-1.5 px-2 text-xs" style={{ color: CO.muted }}>
        {unitSelect ? unitSelect : qtyUnit}
      </td>
      <td className="py-1.5 px-2 text-right">
        {onChange ? (
          <NumCell value={value} onChange={onChange} tone={changed ? "edit" : undefined} />
        ) : null}
      </td>
      <td className="py-1.5 px-1 text-xs whitespace-nowrap">
        {reference !== null && reference !== undefined ? (
          <button
            type="button"
            onClick={onReset}
            title="Referenzwert der Schnittstelle übernehmen"
            className="px-1 hover:underline"
            style={{ color: CO.ref, fontFamily: FONT_NUM }}
          >
            {fmt(reference, reference % 1 === 0 ? 0 : 2)}
          </button>
        ) : (
          <span className="px-1" style={{ color: "#C6D0D8" }}>
            –
          </span>
        )}
      </td>
      <td
        className={`py-1.5 pl-2 text-right text-sm whitespace-nowrap ${
          strong ? "font-semibold" : ""
        }`}
        style={{ fontFamily: FONT_NUM, color: CO.ink }}
      >
        {fmt(total, 0)}
      </td>
    </tr>
  );
}

function GroupRow({ label, total }) {
  return (
    <tr style={{ background: CO.page }}>
      <td className="py-2 pr-2 text-sm font-semibold" style={{ color: CO.ink }}>
        {label}
      </td>
      <td colSpan={4}></td>
      <td
        className="py-2 pl-2 text-right text-sm font-semibold"
        style={{ fontFamily: FONT_NUM, color: CO.ink }}
      >
        {fmt(total, 0)}
      </td>
    </tr>
  );
}

/* ------------------------------------------------------------------ */
/*  Hauptkomponente                                                    */
/* ------------------------------------------------------------------ */
export default function ErstellungskostenFPRE() {
  const [adr, setAdr] = useState({ zipCode: "", city: "" });
  const [geschosse, setGeschosse] = useState({ og: "", ug: "" });
  const [einheiten, setEinheiten] = useState({ mwg: "", ewg: "" });
  const [flaechen, setFlaechen] = useState(() => leereFlaechen());
  const [erfassung, setErfassung] = useState("global");
  const [anzpp, setAnzpp] = useState("");
  const [geb, setGeb] = useState(null);
  const [gebLaden, setGebLaden] = useState(false);
  const [gebFehler, setGebFehler] = useState(null);
  const [grund, setGrund] = useState({ gsf: "", buf: "", fga: "", brga: "" });
  const [eig, setEig] = useState({
    energieNeubau: "3",
    stand: "3",
    standtechnik: "3",
    standUmg: "2",
    baumat: "1",
    oefFass: "2",
    artFass: "2",
    komplTrag: "2",
    gutu: "false",
    aufwPlan: "false",
    kostRisk: "2",
  });

  const [api, setApi] = useState(null);
  const [proxyAdresse, setProxyAdresse] = useState("");
  const [laden, setLaden] = useState(false);
  const [fehler, setFehler] = useState(null);

  const [vals, setVals] = useState({});
  const [units, setUnits] = useState({ B: "GF", C: "GF", V: "BJ", W: "BJ", Y: "BW", Z: "BY" });
  const [modus, setModus] = useState("uebergeordnet");

  const [versionen, setVersionen] = useState([]);
  const [versionName, setVersionName] = useState("");
  const [aktiveVersion, setAktiveVersion] = useState(null);
  const [speicherInfo, setSpeicherInfo] = useState("");
  const [versionenGeladen, setVersionenGeladen] = useState(false);

  /* ---------- Mengen ---------- */
  const geschosseTotal = num(geschosse.og) + num(geschosse.ug);
  const gfTotal = NUTZUNGEN.reduce((s, n) => s + num(flaechen[n.key].gf), 0);
  const gvTotal = NUTZUNGEN.reduce((s, n) => s + num(flaechen[n.key].gv), 0);
  const bufVorschlag =
    num(grund.gsf) > 0 && geschosseTotal > 0
      ? Math.max(0, Math.round(num(grund.gsf) - gfTotal / geschosseTotal))
      : 0;
  const bufUebernommen = bufVorschlag > 0 && num(grund.buf) === bufVorschlag;

  const aktive = NUTZUNGEN.filter(
    (n) => num(flaechen[n.key].gf) > 0 || num(flaechen[n.key].gv) > 0
  );

  const detailMoeglich = num(grund.fga) > 0 && num(grund.brga) > 0;
  useEffect(() => {
    if (!detailMoeglich && modus === "detail") setModus("uebergeordnet");
  }, [detailMoeglich, modus]);

  const cache = useRef(new Map());
  const kombi = useRef(null);

  /* ---------- Modellvorschläge der Gebäudeherleitung ---------- */
  const vorschlag = (nkey, feld) => {
    if (!geb) return null;
    const n = NUTZUNGEN.find((x) => x.key === nkey);
    const schluessel = {
      ugf: `uGF_${n.api}`,
      gf: `GF_${n.api}_MV`,
      gh: `GH_${n.api}`,
      gv: `GV_${n.api}`,
    }[feld];
    const v = schluessel ? geb[schluessel] : null;
    return v != null && v > 0 ? v : null;
  };

  const setzeFeld = (nkey, feld, wert) =>
    setFlaechen((s) => ({ ...s, [nkey]: { ...s[nkey], [feld]: wert } }));

  const uebernimm = (nkey, feld) => () => {
    const v = vorschlag(nkey, feld);
    if (v != null && v > 0) setzeFeld(nkey, feld, String(v));
  };

  const alleVorschlaegeUebernehmen = () => {
    setFlaechen((st) => {
      const neu = { ...st };
      NUTZUNGEN.forEach((n) => {
        const f = { ...neu[n.key] };
        ["ogf", "ugf", "gf", "gh", "gv"].forEach((feld) => {
          const v = vorschlag(n.key, feld);
          if (v != null && v > 0) f[feld] = String(v);
        });
        neu[n.key] = f;
      });
      return neu;
    });
    if (geb) {
      setGrund((g) => ({
        ...g,
        fga: geb.FGA > 0 ? String(Math.round(geb.FGA)) : g.fga,
        brga: geb.BRGA > 0 ? String(Math.round(geb.BRGA)) : g.brga,
      }));
    }
  };

  /* ---------- Versionen ---------- */
  useEffect(() => {
    (async () => {
      try {
        const speicher =
          typeof window !== "undefined" && window.storage ? window.storage : null;
        if (!speicher) {
          setVersionen([]);
        } else {
          const r = await speicher.get(STORAGE_KEY);
          const liste = r && r.value ? JSON.parse(r.value) : [];
          setVersionen(Array.isArray(liste) ? liste : []);
        }
      } catch {
        setVersionen([]);
      }
      setVersionenGeladen(true);
    })();
  }, []);

  const adresseText = () =>
    [adr.zipCode, adr.city].filter(Boolean).join(" ") || "";

  const schreibeVersionen = async (liste) => {
    setVersionen(liste);
    try {
      const speicher =
        typeof window !== "undefined" && window.storage ? window.storage : null;
      if (!speicher) throw new Error("kein Speicher");
      await speicher.set(STORAGE_KEY, JSON.stringify(liste));
      return true;
    } catch {
      setSpeicherInfo("Speichern fehlgeschlagen. Nochmals versuchen.");
      return false;
    }
  };

  const versionSpeichern = async () => {
    const name = versionName.trim();
    if (!name) {
      setSpeicherInfo("Versionsname erfassen, dann speichern.");
      return;
    }
    const datensatz = {
      id: `${Date.now()}`,
      name,
      adresse: adresseText(),
      gespeichertAm: new Date().toISOString(),
      stand: {
        adr, geschosse, einheiten, flaechen, grund, eig,
        erfassung, anzpp, geb,
        api, proxyAdresse, vals, units, modus,
      },
    };
    const rest = versionen.filter((v) => v.name.toLowerCase() !== name.toLowerCase());
    const ok = await schreibeVersionen([datensatz, ...rest].slice(0, 40));
    if (ok) {
      setAktiveVersion(datensatz.id);
      setSpeicherInfo(`Gespeichert, ${name}`);
    }
  };

  const versionLaden = (v) => {
    const s = v.stand || {};
    setAdr(s.adr || { zipCode: "", city: "" });
    setGeschosse(s.geschosse || { og: "", ug: "" });
    setEinheiten(s.einheiten || { mwg: "", ewg: "" });
    setFlaechen(mitFeldern(s.flaechen));
    setAnzpp(s.anzpp || "");
    setGeb(s.geb || null);
    setErfassung(s.erfassung || "global");
    setGebFehler(null);
    setGrund(s.grund || { gsf: "", buf: "", fga: "", brga: "" });
    if (s.eig) setEig(s.eig);
    setApi(s.api || null);
    setProxyAdresse(s.proxyAdresse || "");
    setVals(s.vals || {});
    setUnits({ B: "GF", C: "GF", V: "BJ", W: "BJ", Y: "BW", Z: "BY", ...(s.units || {}) });
    setModus(s.modus || "uebergeordnet");
    setVersionName(v.name);
    setAktiveVersion(v.id);
    setFehler(null);
    setSpeicherInfo(`Geladen, ${v.name}`);
  };

  const versionLoeschen = async (v) => {
    const ok = await schreibeVersionen(versionen.filter((x) => x.id !== v.id));
    if (ok) {
      if (aktiveVersion === v.id) setAktiveVersion(null);
      setSpeicherInfo(`Gelöscht, ${v.name}`);
    }
  };

  const neueErfassung = () => {
    setAdr({ zipCode: "", city: "" });
    setGeschosse({ og: "", ug: "" });
    setEinheiten({ mwg: "", ewg: "" });
    setFlaechen(leereFlaechen());
    setAnzpp("");
    setGeb(null);
    setGebFehler(null);
    setGrund({ gsf: "", buf: "", fga: "", brga: "" });
    setApi(null);
    setProxyAdresse("");
    setVals({});
    setUnits({ B: "GF", C: "GF", V: "BJ", W: "BJ", Y: "BW", Z: "BY" });
    setModus("uebergeordnet");
    setVersionName("");
    setAktiveVersion(null);
    setFehler(null);
    setSpeicherInfo("Neue Erfassung gestartet");
  };

  /* ---------- Referenzwerte ---------- */
  const refAus = (p) => {
    const z = (x) => (x === null || x === undefined ? null : x);
    const r = {
      A_CHF: z(p.KG_A),
      B_GF: z(p.KG_B_GF),
      B_GSF: z(p.KG_B_GSF),
      B_CHF: z(p.KG_B),
      C_GF: z(p.KG_C_GF),
      C_GV: z(p.KG_C_GV),
      C_CHF: z(p.KG_C),
      E_FGA: z(p.KG_E_FGA),
      E_CHF: z(p.KG_E),
      F_BRGA: z(p.KG_F_BRGA),
      F_CHF: z(p.KG_F),
      H_CHF: z(p.KG_H),
      I_BUF: z(p.KG_I_BUF),
      I_CHF: z(p.KG_I),
      J_CHF: z(p.KG_J),
      V_BJ: z(p.KG_V_ant),
      V_GF: z(p.KG_V_GF),
      V_CHF: z(p.KG_V),
      W_BJ: z(p.KG_W_ant),
      W_GF: z(p.KG_W_GF),
      W_CHF: z(p.KG_W),
      Y_BW: z(p.KG_Y_ant),
      Y_GF: z(p.KG_Y_GF),
      Y_CHF: z(p.KG_Y),
      Z_BY: z(p.KG_Z_ant),
      Z_CHF: z(p.KG_Z),
    };
    NUTZUNGEN.forEach((n) => {
      r[`cg_${n.key}_GF`] = z(p[`KG_CG_${n.api}_GF`]);
      r[`cg_${n.key}_GV`] = z(p[`KG_CG_${n.api}_GV`]);
      r[`cg_${n.key}_CHF`] = z(p[`KG_CG_${n.api}`]);
      r[`d_${n.key}_GF`] = z(p[`KG_D_${n.api}_GF`]);
      r[`d_${n.key}_CHF`] = z(p[`KG_D_${n.api}`]);
      r[`g_${n.key}_GF`] = z(p[`KG_G_${n.api}_GF`]);
      r[`g_${n.key}_CHF`] = z(p[`KG_G_${n.api}`]);
    });
    return r;
  };

  const ref = useMemo(() => (api ? refAus(api) : {}), [api]);

  const prefill = (r) => {
    const v = { B_spez: "", C_spez: "", D_spez: "", G_spez: "", CG_spez: "" };
    const setze = (id, gruppe) => {
      const e = STANDARD_EINHEIT[gruppe];
      const w = r[`${id}_${e}`];
      v[id] = w != null ? String(w) : "";
    };
    ["A", "B", "C", "E", "F", "H", "I", "J", "V", "W", "Y", "Z"].forEach((id) => setze(id, id));
    NUTZUNGEN.forEach((n) => {
      setze(`cg_${n.key}`, "cg");
      setze(`d_${n.key}`, "d");
      setze(`g_${n.key}`, "g");
    });
    return v;
  };

  /* ---------- Schnittstelle ---------- */
  const basisParameter = () => {
    const p = {
      land: 1,
      sprache: 3,
      zipCode: adr.zipCode.trim(),
      city: adr.city.trim(),
      anzwge: Math.max(1, Math.round(num(geschosse.og))),
      anzug: Math.round(num(geschosse.ug)),
      anzwe: Math.round(num(einheiten.mwg) + num(einheiten.ewg)) || null,
      landFlaeche: num(grund.gsf) || null,
      bufM2: num(grund.buf) || null,
      fgaM2: num(grund.fga) || null,
      brgaM2: num(grund.brga) || null,
      energieNeubau: parseInt(eig.energieNeubau, 10),
      stand: parseFloat(eig.stand),
      standtechnik: parseFloat(eig.standtechnik),
      standUmg: parseInt(eig.standUmg, 10),
      baumat: parseInt(eig.baumat, 10),
      oefFass: parseInt(eig.oefFass, 10),
      artFass: parseInt(eig.artFass, 10),
      komplTrag: parseInt(eig.komplTrag, 10),
      kostRisk: parseInt(eig.kostRisk, 10),
      gutu: eig.gutu === "true",
      aufwPlan: eig.aufwPlan === "true",
    };
    NUTZUNGEN.forEach((n) => {
      const gf = num(flaechen[n.key].gf);
      const gv = num(flaechen[n.key].gv);
      if (gf > 0) p[n.gf] = gf;
      if (gv > 0) p[n.gv] = gv;
    });
    Object.keys(p).forEach((key) => {
      if (p[key] === null || p[key] === undefined || p[key] === "") delete p[key];
    });
    return p;
  };

  const einAufruf = async (werkzeug, p, pruefung) => {
    const auswerten = (data) => {
      let payload = null;
      for (const b of (data.content || []).filter((x) => x.type === "mcp_tool_result")) {
        const t = b && b.content && b.content[0] ? b.content[0].text : null;
        if (!t) continue;
        try {
          payload = JSON.parse(t);
        } catch {
          const m = t.match(/\{[\s\S]*\}/);
          if (m) {
            try {
              payload = JSON.parse(m[0]);
            } catch {
              /* weiter */
            }
          }
        }
      }
      if (!payload) {
        const txt = (data.content || [])
          .filter((b) => b.type === "text")
          .map((b) => b.text)
          .join("\n");
        const m = txt.match(/\{[\s\S]*\}/);
        if (m) {
          try {
            payload = JSON.parse(m[0]);
          } catch {
            /* weiter */
          }
        }
      }
      return payload;
    };

    const kombis = kombi.current ? [kombi.current] : KOMBIS;
    for (const k of kombis) {
      try {
        const server = { type: "url", url: "https://mcp.fpre.ch", name: "fpre-tools" };
        if (k.filter) {
          server.tool_configuration = { enabled: true, allowed_tools: [werkzeug] };
        }
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: k.modell,
            max_tokens: 1000,
            messages: [
              {
                role: "user",
                content:
                  `Rufe genau einmal das Tool ${werkzeug} des FPRE Servers mit exakt diesen Parametern auf. Erfinde keine zusätzlichen Parameter und ändere keine Werte.\n\n` +
                  JSON.stringify(p) +
                  "\n\nAntworte danach nur mit dem Wort ok.",
              },
            ],
            mcp_servers: [server],
          }),
        });
        if (!res.ok) continue;
        const data = await res.json();
        if (data.error) continue;
        const payload = auswerten(data);
        if (payload && pruefung(payload)) {
          kombi.current = k;
          return payload;
        }
        if (payload) return null;
      } catch {
        /* nächste Kombination */
      }
    }
    return null;
  };

  /* ---------- Gebäude herleiten über geb_ch ---------- */
  const gebParameter = () => {
    const p = {
      land: 1,
      sprache: 3,
      zipCode: adr.zipCode.trim(),
      city: adr.city.trim(),
      anzwge: Math.round(num(geschosse.og)) || null,
      anzug: Math.round(num(geschosse.ug)) || null,
      anzmwg: Math.round(num(einheiten.mwg)) || null,
      anzewg: Math.round(num(einheiten.ewg)) || null,
      anzpp: Math.round(num(anzpp)) || null,
      landFlaeche: num(grund.gsf) || null,
    };
    NUTZUNGEN.forEach((n) => {
      const f = flaechen[n.key];
      const ogf = num(f.ogf);
      const ugf = num(f.ugf);
      const gf = num(f.gf) || (ogf > 0 && ugf > 0 ? ogf + ugf : 0);
      if (n.key !== "tg" && ogf > 0) p[`${n.key}OGFm2`] = ogf;
      if (gf > 0) p[n.gf] = gf;
      if (num(f.gh) > 0) p[`${n.key}GH`] = num(f.gh);
    });
    Object.keys(p).forEach((key) => {
      if (p[key] === null || p[key] === undefined || p[key] === "") delete p[key];
    });
    return p;
  };

  const gebaeudeHerleiten = async () => {
    setGebFehler(null);
    if (!adr.zipCode.trim() || !adr.city.trim()) {
      setGebFehler("PLZ und Ort erfassen.");
      return;
    }
    const basis = gebParameter();
    const schluessel = "geb:" + JSON.stringify(basis);
    const treffer = cache.current.get(schluessel);
    if (treffer) {
      setGeb(treffer.payload);
      return;
    }
    setGebLaden(true);
    const kandidaten = [...PROXY_STRASSEN, adr.city.trim()];
    let payload = null;
    try {
      for (const strasse of kandidaten) {
        const antwort = await einAufruf(
          "geb_ch",
          { ...basis, street: strasse, number: PROXY_NUMMER },
          (x) => x.GV_Total !== undefined || x.FGA !== undefined
        );
        if (!antwort) continue;
        payload = antwort;
        const plzZurueck = String(antwort?.GeocodedLocation?.ZipCode ?? "");
        if (!plzZurueck || plzZurueck === adr.zipCode.trim()) break;
      }
    } catch {
      setGebFehler("Der Aufruf ist fehlgeschlagen. Nochmals versuchen.");
      setGebLaden(false);
      return;
    }
    if (!payload) {
      setGebFehler("Keine Modellvorschläge erhalten. Eingaben prüfen.");
      setGebLaden(false);
      return;
    }
    cache.current.set(schluessel, { payload });
    setGeb(payload);
    setGebLaden(false);
  };

  const berechnen = async () => {
    setFehler(null);
    if (!adr.zipCode.trim() || !adr.city.trim()) {
      setFehler("PLZ und Ort erfassen.");
      return;
    }
    if (num(geschosse.og) < 1) {
      setFehler("Anzahl Obergeschosse inkl. Erdgeschoss muss mindestens eins sein.");
      return;
    }
    if (gfTotal <= 0) {
      setFehler("Mindestens eine Geschossfläche erfassen.");
      return;
    }
    const basis = basisParameter();
    const schluessel = JSON.stringify(basis);
    const treffer = cache.current.get(schluessel);
    if (treffer) {
      setApi(treffer.payload);
      setProxyAdresse(treffer.adresse);
      setVals(prefill(refAus(treffer.payload)));
      setUnits({ B: "GF", C: "GF", V: "BJ", W: "BJ", Y: "BW", Z: "BY" });
      return;
    }
    setLaden(true);
    const kandidaten = [...PROXY_STRASSEN, adr.city.trim()];
    let payload = null;
    let verwendet = "";
    try {
      for (const strasse of kandidaten) {
        const antwort = await einAufruf(
          "eks_ch",
          { ...basis, street: strasse, number: PROXY_NUMMER },
          (x) => x.KG_CG !== undefined
        );
        if (!antwort) continue;
        payload = antwort;
        verwendet = `${strasse} ${PROXY_NUMMER}, ${adr.zipCode.trim()} ${adr.city.trim()}`;
        const plzZurueck = String(antwort?.GeocodedLocation?.ZipCode ?? "");
        if (!plzZurueck || plzZurueck === adr.zipCode.trim()) break;
      }
    } catch {
      setFehler("Der Aufruf ist fehlgeschlagen. Verbindung prüfen und nochmals berechnen.");
      setLaden(false);
      return;
    }
    if (!payload) {
      setFehler(
        "Die Schnittstelle hat keine auswertbaren Kostenwerte geliefert. PLZ und Ort prüfen und nochmals berechnen."
      );
      setLaden(false);
      return;
    }
    cache.current.set(schluessel, { payload, adresse: verwendet });
    setApi(payload);
    setProxyAdresse(verwendet);
    setVals(prefill(refAus(payload)));
    setUnits({ B: "GF", C: "GF", V: "BJ", W: "BJ", Y: "BW", Z: "BY" });
    setLaden(false);
  };

  /* ---------- Kostenberechnung ---------- */
  const k = useMemo(() => {
    const gfOf = (key) => num(flaechen[key].gf);
    const gvOf = (key) => num(flaechen[key].gv);
    const buf = num(grund.buf);
    const gsf = num(grund.gsf);
    const fga = num(grund.fga);
    const brga = num(grund.brga);

    const einheit = (id, gruppe) => units[id] || STANDARD_EINHEIT[gruppe || id];
    const mengeZu = (e, nkey) => {
      if (e === "CHF") return null;
      if (e === "GSF") return gsf;
      if (e === "FGA") return fga;
      if (e === "BRGA") return brga;
      if (e === "BUF") return buf;
      if (nkey) return e === "GV" ? gvOf(nkey) : gfOf(nkey);
      return e === "GV" ? gvTotal : gfTotal;
    };
    const wert = (id, gruppe, nkey, basen) => {
      const e = einheit(id, gruppe);
      const w = num(vals[id]);
      if (e === "CHF") return w;
      if (basen && basen[e] !== undefined) return (basen[e] * w) / 100;
      return w * (mengeZu(e, nkey) || 0);
    };

    const teile = {};
    teile.A = wert("A");
    teile.B = wert("B");
    const B = teile.B + num(vals.B_spez);

    let cgUeber = num(vals.CG_spez);
    NUTZUNGEN.forEach((n) => {
      teile[`cg_${n.key}`] = wert(`cg_${n.key}`, "cg", n.key);
      if (aktive.some((a) => a.key === n.key)) cgUeber += teile[`cg_${n.key}`];
    });

    teile.C = wert("C");
    const C = teile.C + num(vals.C_spez);
    let D = num(vals.D_spez);
    let G = num(vals.G_spez);
    NUTZUNGEN.forEach((n) => {
      teile[`d_${n.key}`] = wert(`d_${n.key}`, "d", n.key);
      teile[`g_${n.key}`] = wert(`g_${n.key}`, "g", n.key);
      if (aktive.some((a) => a.key === n.key)) {
        D += teile[`d_${n.key}`];
        G += teile[`g_${n.key}`];
      }
    });
    teile.E = wert("E");
    teile.F = wert("F");
    const E = teile.E;
    const F = teile.F;

    const CG = modus === "uebergeordnet" ? cgUeber : C + D + E + F + G;
    teile.H = wert("H");
    teile.I = wert("I");
    teile.J = wert("J");
    const H = teile.H;
    const I = teile.I;
    const J = teile.J;

    const sumBJ = B + CG + H + I + J;
    teile.V = wert("V", "V", null, { BJ: sumBJ });
    teile.W = wert("W", "W", null, { BJ: sumBJ });
    const V = teile.V;
    const W = teile.W;
    const sumBW = sumBJ + V + W;
    teile.Y = wert("Y", "Y", null, { BW: sumBW, BJ: sumBJ });
    const Y = teile.Y;
    const sumBY = sumBW + Y;
    teile.Z = wert("Z", "Z", null, { BY: sumBY });
    const Z = teile.Z;
    const erstellung = sumBY + Z;

    return {
      teile,
      A: teile.A, B, C, D, E, F, G, CG, H, I, J,
      sumBJ, V, W, sumBW, Y, sumBY, Z,
      erstellung,
      anlage: erstellung + teile.A,
      proGF: gfTotal > 0 ? erstellung / gfTotal : 0,
      proGV: gvTotal > 0 ? erstellung / gvTotal : 0,
    };
  }, [vals, units, modus, flaechen, grund, gfTotal, gvTotal, aktive]);

  /* ---------- Export ---------- */
  const optLabel = (liste, wert) => {
    const t = liste.find(([v]) => String(v) === String(wert));
    return t ? t[1] : String(wert);
  };

  const kostenZeilen = () => {
    const z = [];
    const add = (bez, menge, einheit, ansatz, total, typ) =>
      z.push({ bez, menge, einheit, ansatz, total, typ: typ || "zeile" });
    const pos = (id, bez, typ) => {
      const e = einheitVon(id);
      const menge = mengeFuer(id);
      add(
        bez,
        menge === null ? "" : menge,
        einheitLabel(id),
        num(vals[id]),
        k.teile[id] || 0,
        typ || (e === "BJ" || e === "BW" || e === "BY" ? "prozent" : "zeile")
      );
    };

    pos("A", "A Grundstück", "gruppe");
    add("B Vorbereitung", "", "", "", k.B, "gruppe");
    pos("B", "Vorbereitung, allgemein");
    if (num(vals.B_spez) > 0) add("Vorbereitung, spezifisch", "", "CHF", "", num(vals.B_spez));

    add("C bis G Bauwerk", "", "", "", k.CG, "gruppe");
    if (modus === "uebergeordnet") {
      aktive.forEach((n) => pos(`cg_${n.key}`, n.label));
      if (num(vals.CG_spez) > 0) add("Bauwerk, spezifisch", "", "CHF", "", num(vals.CG_spez));
    } else {
      pos("C", "C Konstruktion Gebäude", "gruppe");
      if (num(vals.C_spez) > 0) add("Konstruktion, spezifisch", "", "CHF", "", num(vals.C_spez));
      add("D Technik Gebäude", "", "", "", k.D, "gruppe");
      aktive.forEach((n) => pos(`d_${n.key}`, n.label));
      if (num(vals.D_spez) > 0) add("Technik, spezifisch", "", "CHF", "", num(vals.D_spez));
      pos("E", "E Äussere Wandbekleidung", "gruppe");
      pos("F", "F Bedachung Gebäude", "gruppe");
      add("G Ausbau Gebäude", "", "", "", k.G, "gruppe");
      aktive.forEach((n) => pos(`g_${n.key}`, n.label));
      if (num(vals.G_spez) > 0) add("Ausbau, spezifisch", "", "CHF", "", num(vals.G_spez));
    }

    pos("H", "H Nutzungsspezifische Anlage Gebäude", "gruppe");
    pos("I", "I Umgebung Gebäude", "gruppe");
    pos("J", "J Ausstattung Gebäude", "gruppe");
    add("Zwischentotal B bis J", "", "", "", k.sumBJ, "zwischen");
    pos("V", "V Planungskosten");
    pos("W", "W Nebenkosten Erstellung");
    pos("Y", "Y Reserve, Teuerung");
    pos("Z", "Z Mehrwertsteuer");
    return z;
  };

  const dateiName = () => {
    const ort = (adr.city || "Objekt").replace(/[^0-9A-Za-zÄÖÜäöüß ]/g, "").trim();
    const datum = new Date().toISOString().slice(0, 10);
    return `Erstellungskosten ${ort} ${datum}`;
  };

  const exportExcel = () => {
    const B = 5; // Spalten
    const blatt = (name, cols) => ({ name, cols, rows: [], merges: [] });
    const zeile = (bl, zellen, h) => {
      bl.rows.push({ zellen, h });
      return bl.rows.length - 1;
    };
    const band = (bl, text, stil, h) => {
      const r = zeile(
        bl,
        Array.from({ length: B }, (_, i) => ({ v: i === 0 ? text : "", s: stil })),
        h
      );
      bl.merges.push({ r, c1: 0, c2: B - 1 });
    };
    const leer = (bl) => zeile(bl, []);
    const paar = (bl, label, wert, einheit, stil) => {
      const istZahl = typeof wert === "number";
      const r = zeile(bl, [
        { v: label, s: 6 },
        istZahl ? { v: Math.round(wert * 100) / 100, t: "n", s: stil || 8 } : { v: wert, s: 22 },
        { v: istZahl ? einheit || "" : "", s: istZahl ? 11 : 22 },
        { v: "", s: istZahl ? 6 : 22 },
        { v: "", s: istZahl ? 6 : 22 },
      ]);
      if (!istZahl) bl.merges.push({ r, c1: 1, c2: B - 1 });
    };

    /* ---------- Blatt 1, Erfassung ---------- */
    const b1 = blatt("Erfassung", [46, 16, 14, 14, 16]);
    band(b1, "Erstellungskostenservice FPRE und PBK", 1, 30);
    band(
      b1,
      [
        adresseText() || "Standort nicht erfasst",
        api && api.MODVERSOUT ? `Modell ${api.MODVERSOUT}` : null,
        new Date().toLocaleDateString("de-CH"),
      ]
        .filter(Boolean)
        .join("   ·   "),
      2,
      18
    );
    leer(b1);

    band(b1, "Zusammenfassung", 3, 20);
    zeile(b1, [
      { v: "Erstellungskosten B bis Z", s: 12 },
      { v: Math.round(k.erstellung), t: "n", s: 13 },
      { v: "CHF", s: 14 },
      { v: "", s: 14 },
      { v: "", s: 14 },
    ]);
    paar(b1, "davon Mehrwertsteuer", Math.round(k.Z), "CHF");
    paar(b1, "Anlagekosten A bis Z", Math.round(k.anlage), "CHF");
    paar(b1, "Erstellungskosten pro m² GF", Math.round(k.proGF), "CHF/m²");
    if (k.proGV > 0) paar(b1, "Erstellungskosten pro m³ GV", Math.round(k.proGV), "CHF/m³");
    leer(b1);

    band(b1, "Geschosse und Einheiten", 3, 20);
    paar(b1, "Obergeschosse inkl. Erdgeschoss", num(geschosse.og), "");
    paar(b1, "Untergeschosse", num(geschosse.ug), "");
    paar(b1, "Geschosse total", geschosseTotal, "");
    paar(b1, "Anzahl Mietwohnungen", num(einheiten.mwg), "");
    paar(b1, "Anzahl Eigentumswohnungen", num(einheiten.ewg), "");
    if (erfassung === "herleiten") paar(b1, "Anzahl Parkplätze", num(anzpp), "");
    leer(b1);

    band(b1, "Flächen und Rauminhalte", 3, 20);
    const detail = erfassung === "herleiten";
    zeile(
      b1,
      detail
        ? [
            { v: "Nutzung", s: 4 },
            { v: "oGF m²", s: 5 },
            { v: "uGF m²", s: 5 },
            { v: "GF m²", s: 5 },
            { v: "GV m³", s: 5 },
          ]
        : [
            { v: "Nutzung", s: 4 },
            { v: "GF m²", s: 5 },
            { v: "GV m³", s: 5 },
            { v: "", s: 4 },
            { v: "", s: 4 },
          ],
      18
    );
    NUTZUNGEN.forEach((n) => {
      const f = flaechen[n.key];
      if (!(num(f.gf) > 0 || num(f.gv) > 0 || num(f.ogf) > 0 || num(f.ugf) > 0)) return;
      zeile(
        b1,
        detail
          ? [
              { v: n.label, s: 6 },
              { v: num(f.ogf), t: "n", s: 8 },
              { v: num(f.ugf), t: "n", s: 8 },
              { v: num(f.gf), t: "n", s: 8 },
              { v: num(f.gv), t: "n", s: 8 },
            ]
          : [
              { v: n.label, s: 6 },
              { v: num(f.gf), t: "n", s: 8 },
              { v: num(f.gv), t: "n", s: 8 },
              { v: "", s: 6 },
              { v: "", s: 6 },
            ]
      );
    });
    const summe = (feld) => NUTZUNGEN.reduce((t, n) => t + num(flaechen[n.key][feld]), 0);
    zeile(
      b1,
      detail
        ? [
            { v: "Total", s: 12 },
            { v: summe("ogf"), t: "n", s: 13 },
            { v: summe("ugf"), t: "n", s: 13 },
            { v: gfTotal, t: "n", s: 13 },
            { v: gvTotal, t: "n", s: 13 },
          ]
        : [
            { v: "Total", s: 12 },
            { v: gfTotal, t: "n", s: 13 },
            { v: gvTotal, t: "n", s: 13 },
            { v: "", s: 12 },
            { v: "", s: 12 },
          ]
    );
    leer(b1);

    band(b1, "Grundstück", 3, 20);
    paar(b1, "Grundstücksfläche", num(grund.gsf), "m² GSF");
    paar(b1, "Bearbeitete Umgebungsfläche", num(grund.buf), "m² BUF");
    leer(b1);

    band(b1, "Detaillierte Erfassung", 3, 20);
    paar(b1, "Fläche Aussenwand", num(grund.fga), "m² FGA");
    paar(b1, "Fläche Bedachung Gebäude", num(grund.brga), "m² BRGA");
    leer(b1);

    band(b1, "Objekteigenschaften", 3, 20);
    paar(b1, "Energiestandard", optLabel(OPT.energieNeubau, eig.energieNeubau), "");
    paar(b1, "Standard Ausbau", optLabel(OPT.stand, eig.stand), "");
    paar(b1, "Standard technische Anlagen", optLabel(OPT.stand, eig.standtechnik), "");
    paar(b1, "Standard der Aussenanlagen", optLabel(OPT.standUmg, eig.standUmg), "");
    paar(b1, "Materialisierung", optLabel(OPT.baumat, eig.baumat), "");
    paar(b1, "Öffnungsflächenanteil der Aussenwand", optLabel(OPT.oefFass, eig.oefFass), "");
    paar(b1, "Art der äusseren Wandbekleidung", optLabel(OPT.artFass, eig.artFass), "");
    paar(b1, "Komplexität des Tragwerks", optLabel(OPT.komplTrag, eig.komplTrag), "");
    paar(b1, "GU- oder TU-Vergabe", optLabel(OPT.boolean, eig.gutu), "");
    paar(b1, "Erhöhter Aufwand Objekt- bzw. Fachplanung", optLabel(OPT.boolean, eig.aufwPlan), "");
    paar(b1, "Kostenrisiken", optLabel(OPT.kostRisk, eig.kostRisk), "");
    leer(b1);
    zeile(b1, [
      {
        v: "Kostengliederung nach eBKP-H, Baukostenservice Schweiz von FPRE und PBK",
        s: 18,
      },
    ]);

    /* ---------- Blatt 2, Erstellungskosten ---------- */
    const b2 = blatt("Erstellungskosten", [46, 14, 16, 12, 16]);
    band(b2, "Berechnung Erstellungskosten", 1, 30);
    band(
      b2,
      [
        adresseText() || "Standort nicht erfasst",
        modus === "uebergeordnet" ? "Bauwerk übergeordnet" : "Bauwerk im Detail",
        new Date().toLocaleDateString("de-CH"),
      ].join("   ·   "),
      2,
      18
    );
    leer(b2);
    zeile(
      b2,
      [
        { v: "Bezeichnung", s: 4 },
        { v: "Menge", s: 5 },
        { v: "Einheit", s: 4 },
        { v: "Ansatz", s: 5 },
        { v: "CHF Total", s: 5 },
      ],
      18
    );

    kostenZeilen().forEach((r) => {
      const gruppe = r.typ !== "zeile" && r.typ !== "prozent";
      const sLabel = gruppe ? 12 : 7;
      const sZahl = gruppe ? 13 : 8;
      const sText = gruppe ? 14 : 11;
      zeile(b2, [
        { v: r.bez, s: sLabel },
        r.menge === "" ? { v: "", s: sText } : { v: Math.round(r.menge), t: "n", s: sZahl },
        { v: r.einheit || "", s: sText },
        r.ansatz === ""
          ? { v: "", s: sText }
          : {
              v: Math.round(r.ansatz * 100) / 100,
              t: "n",
              s: r.typ === "prozent" ? 10 : gruppe ? 13 : 9,
            },
        { v: Math.round(r.total), t: "n", s: sZahl },
      ]);
    });

    leer(b2);
    const schluss = [["Erstellungskosten B bis Z", Math.round(k.erstellung)]];
    schluss.forEach(([bez, wert]) => {
      zeile(
        b2,
        [
          { v: bez, s: 15 },
          { v: "", s: 17 },
          { v: "", s: 17 },
          { v: "", s: 17 },
          { v: wert, t: "n", s: 16 },
        ],
        22
      );
    });
    paar(b2, "Anlagekosten A bis Z", Math.round(k.anlage), "CHF");
    paar(b2, "Erstellungskosten pro m² GF", Math.round(k.proGF), "CHF/m²");
    if (k.proGV > 0) paar(b2, "Erstellungskosten pro m³ GV", Math.round(k.proGV), "CHF/m³");

    const daten = xlsxBauen([b1, b2]);
    const blob = new Blob([daten], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${dateiName()}.xlsx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const gruppeVon = (id) =>
    EINHEITEN[id] ? id : id.split("_")[0];
  const optionenFuer = (id) => {
    const alle = EINHEITEN[gruppeVon(id)] || [["CHF", "CHF"]];
    if (!api) return alle;
    const nutzbar = alle.filter(([v]) => {
      const r = ref[`${id}_${v}`];
      return r !== null && r !== undefined;
    });
    return nutzbar.length ? nutzbar : alle;
  };
  const einheitVon = (id) => {
    const opts = optionenFuer(id);
    const gewaehlt = units[id] || STANDARD_EINHEIT[gruppeVon(id)];
    return opts.some(([v]) => v === gewaehlt) ? gewaehlt : opts[0][0];
  };
  const einheitLabel = (id) => {
    const t = optionenFuer(id).find(([v]) => v === einheitVon(id));
    return t ? t[1] : einheitVon(id);
  };
  const nutzungVon = (id) => (EINHEITEN[id] ? null : id.split("_").slice(1).join("_"));
  const mengeFuer = (id) => {
    const e = einheitVon(id);
    if (e === "CHF") return null;
    if (e === "GSF") return num(grund.gsf);
    if (e === "FGA") return num(grund.fga);
    if (e === "BRGA") return num(grund.brga);
    if (e === "BUF") return num(grund.buf);
    if (e === "BJ") return k.sumBJ;
    if (e === "BW") return k.sumBW;
    if (e === "BY") return k.sumBY;
    const nkey = nutzungVon(id);
    if (nkey) return e === "GV" ? num(flaechen[nkey].gv) : num(flaechen[nkey].gf);
    return e === "GV" ? gvTotal : gfTotal;
  };

  const set = (key) => (v) => setVals((s) => ({ ...s, [key]: v }));
  const reset = (key, refKey) => () =>
    setVals((s) => ({ ...s, [key]: ref[refKey] != null ? String(ref[refKey]) : "" }));
  const setEinheit = (id, e) => {
    setUnits((st) => ({ ...st, [id]: e }));
    const r = ref[`${id}_${e}`];
    setVals((st) => ({ ...st, [id]: r != null ? String(r) : "" }));
  };

  const kzeile = (id, label, level, strong) => {
    const opts = optionenFuer(id);
    const e = einheitVon(id);
    return (
      <Row
        key={id}
        label={label}
        level={level === undefined ? 1 : level}
        strong={strong}
        qty={mengeFuer(id)}
        unitSelect={
          opts.length > 1 ? (
            <MiniSel value={e} onChange={(v) => setEinheit(id, v)} options={opts} />
          ) : undefined
        }
        qtyUnit={opts.length > 1 ? undefined : opts[0][1]}
        value={vals[id]}
        onChange={set(id)}
        reference={ref[`${id}_${e}`]}
        onReset={reset(id, `${id}_${e}`)}
        total={k.teile[id] || 0}
      />
    );
  };

  const navLink = (id, text, aktiv) => (
    <a
      key={id}
      href={`#${id}`}
      className="text-sm"
      style={{ color: aktiv ? CO.ink : CO.muted, fontWeight: aktiv ? 600 : 400 }}
    >
      {text}
    </a>
  );

  /* ------------------------------------------------------------------ */
  return (
    <div className="w-full min-h-screen" style={{ background: CO.page, color: CO.ink }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap');
        * { font-family: Inter, 'Helvetica Neue', Arial, sans-serif; }
        input:focus, select:focus { box-shadow: 0 0 0 3px ${CO.ink}22; }
      `}</style>

      <div className="bildschirm">
      {/* Navigation */}
      <div
        className="w-full"
        style={{ background: "#FFFFFF", borderBottom: `1px solid ${CO.border}` }}
      >
        <div className="max-w-4xl mx-auto px-4 md:px-6 py-3 flex items-center gap-6 flex-wrap">
          <Logo />
          <span className="text-sm font-semibold" style={{ color: CO.ink }}>
            FPRE-Baukostenservice
          </span>
          <nav className="flex items-center gap-6">
            {navLink("objekt", "Objekt", true)}
            {navLink("eigenschaften", "Objekteigenschaften", Boolean(gfTotal))}
            {navLink("kosten", "Erstellungskosten", Boolean(api))}
          </nav>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 md:px-6 pb-20">
        <div className="pt-8 pb-4" id="objekt">
          <h1 className="text-2xl font-bold" style={{ color: CO.ink }}>
            Baukostenservice nach eBKP-H von FPRE und PBK
          </h1>
          <p className="text-sm mt-1" style={{ color: CO.muted }}>
            {adresseText() || "Standort noch nicht erfasst"}
            {api ? ` · Modell ${api.MODVERSOUT ?? ""}` : ""}
            {api && api.DATEN_JA ? ` · Daten ${api.DATEN_JA}_${api.DATEN_QUA}Q` : ""}
          </p>
        </div>

        {/* 1 Versionen */}
        <Card nr={1} titel="Gespeicherte Versionen">
          {!versionenGeladen ? (
            <p className="text-sm" style={{ color: CO.muted }}>
              Versionen werden geladen
            </p>
          ) : versionen.length === 0 ? (
            <p className="text-sm mb-4" style={{ color: CO.muted }}>
              Noch keine Version gespeichert
            </p>
          ) : (
            <div className="mb-4">
              {versionen.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between gap-3 py-2 flex-wrap"
                  style={{ borderBottom: `1px solid ${CO.border}` }}
                >
                  <div>
                    <div
                      className="text-sm font-medium"
                      style={{ color: aktiveVersion === v.id ? CO.pill : CO.ink }}
                    >
                      {v.name}
                    </div>
                    <div className="text-xs" style={{ color: CO.muted }}>
                      {v.adresse || "ohne Standort"} ·{" "}
                      {new Date(v.gespeichertAm).toLocaleDateString("de-CH")}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => versionLaden(v)}
                      className="px-3 py-1.5 text-xs rounded-md"
                      style={{ border: `1px solid ${CO.field}`, color: CO.label }}
                    >
                      Laden
                    </button>
                    <button
                      type="button"
                      onClick={() => versionLoeschen(v)}
                      className="px-3 py-1.5 text-xs rounded-md"
                      style={{ border: `1px solid ${CO.field}`, color: CO.warn }}
                    >
                      Löschen
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-end gap-3 flex-wrap">
            <div className="flex-1" style={{ minWidth: 200 }}>
              <Lab text="Versionsname">
                <Inp
                  value={versionName}
                  onChange={setVersionName}
                  placeholder="zum Beispiel Variante Massivbau"
                />
              </Lab>
            </div>
            <button
              type="button"
              onClick={versionSpeichern}
              className="px-4 py-2 text-sm font-medium text-white rounded-md"
              style={{ background: CO.pill }}
            >
              Speichern
            </button>
            <button
              type="button"
              onClick={neueErfassung}
              className="px-4 py-2 text-sm rounded-md"
              style={{ border: `1px solid ${CO.field}`, color: CO.label }}
            >
              Neue Erfassung
            </button>
          </div>
          {speicherInfo ? (
            <p className="mt-3 text-xs" style={{ color: CO.pill }}>
              {speicherInfo}
            </p>
          ) : null}
        </Card>

        {/* 2 Standort */}
        <Card nr={2} titel="Standort">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Lab text="PLZ">
              <Inp value={adr.zipCode} onChange={(v) => setAdr({ ...adr, zipCode: v })} />
            </Lab>
            <Lab text="Ort">
              <Inp value={adr.city} onChange={(v) => setAdr({ ...adr, city: v })} />
            </Lab>
          </div>
          {proxyAdresse ? (
            <p className="mt-3 text-xs" style={{ color: CO.muted }}>
              Abruf erfolgt mit {proxyAdresse}
            </p>
          ) : null}
        </Card>

        {/* 3 Geschosse und Einheiten */}
        <Card nr={3} titel="Geschosse und Einheiten">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Lab text="Obergeschosse" sub="inkl. Erdgeschoss">
              <Inp
                right
                value={geschosse.og}
                onChange={(v) => setGeschosse({ ...geschosse, og: v })}
              />
            </Lab>
            <Lab text="Untergeschosse">
              <Inp
                right
                value={geschosse.ug}
                onChange={(v) => setGeschosse({ ...geschosse, ug: v })}
              />
            </Lab>
            <Lab text="Geschosse total" sub="berechnet">
              <div
                className="px-3 py-2 text-sm text-right rounded-md"
                style={{ background: CO.page, color: CO.ink, fontFamily: FONT_NUM }}
              >
                {geschosseTotal > 0 ? fmt(geschosseTotal) : "–"}
              </div>
            </Lab>
            <Lab text="Anzahl Mietwohnungen">
              <Inp
                right
                value={einheiten.mwg}
                onChange={(v) => setEinheiten({ ...einheiten, mwg: v })}
              />
            </Lab>
            <Lab text="Anzahl Eigentumswohnungen">
              <Inp
                right
                value={einheiten.ewg}
                onChange={(v) => setEinheiten({ ...einheiten, ewg: v })}
              />
            </Lab>
          </div>
        </Card>

        {/* 4 Flächen und Rauminhalte */}
        <Card nr={4} titel="Flächen und Rauminhalte">
          <div className="flex items-center gap-2 mb-4 flex-wrap">
            <Pill aktiv={erfassung === "global"} onClick={() => setErfassung("global")}>
              Globale Erfassung
            </Pill>
            <Pill aktiv={erfassung === "herleiten"} onClick={() => setErfassung("herleiten")}>
              Gebäude herleiten
            </Pill>
            <span className="text-xs" style={{ color: CO.muted }}>
              {erfassung === "global"
                ? "Geschossfläche und Volumen direkt erfassen"
                : "Teilangaben erfassen, fehlende Werte schlägt das FPRE Gebäudemodell vor"}
            </span>
          </div>

          {erfassung === "global" ? (
            <div className="overflow-x-auto">
              <table className="w-full" style={{ minWidth: 420 }}>
                <thead>
                  <tr className="text-xs" style={{ color: CO.muted }}>
                    <th className="text-left font-normal pb-2">Nutzung</th>
                    <th className="text-right font-normal pb-2 pr-3">GF m²</th>
                    <th className="text-right font-normal pb-2">GV m³</th>
                  </tr>
                </thead>
                <tbody>
                  {NUTZUNGEN.map((n) => (
                    <tr key={n.key}>
                      <td className="py-1 text-sm" style={{ color: CO.label }}>
                        {n.label}
                      </td>
                      <td className="py-1 pr-3 text-right" style={{ width: 140 }}>
                        <Inp
                          right
                          value={flaechen[n.key].gf}
                          onChange={(v) => setzeFeld(n.key, "gf", v)}
                        />
                      </td>
                      <td className="py-1 text-right" style={{ width: 140 }}>
                        <Inp
                          right
                          value={flaechen[n.key].gv}
                          onChange={(v) => setzeFeld(n.key, "gv", v)}
                        />
                      </td>
                    </tr>
                  ))}
                  <tr style={{ borderTop: `1px solid ${CO.border}` }}>
                    <td className="pt-2 text-sm font-semibold" style={{ color: CO.ink }}>
                      Total
                    </td>
                    <td
                      className="pt-2 pr-6 text-right text-sm font-semibold"
                      style={{ fontFamily: FONT_NUM, color: CO.ink }}
                    >
                      {gfTotal > 0 ? fmt(gfTotal) : "–"}
                    </td>
                    <td
                      className="pt-2 pr-3 text-right text-sm font-semibold"
                      style={{ fontFamily: FONT_NUM, color: CO.ink }}
                    >
                      {gvTotal > 0 ? fmt(gvTotal) : "–"}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <>
              <div className="mb-4" style={{ maxWidth: 220 }}>
                <Lab text="Anzahl Parkplätze" sub="nur für die Herleitung">
                  <Inp right value={anzpp} onChange={setAnzpp} />
                </Lab>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full" style={{ minWidth: 760 }}>
                  <thead>
                    <tr className="text-xs" style={{ color: CO.muted }}>
                      <th className="text-left font-normal pb-2">Nutzung</th>
                      <th className="text-right font-normal pb-2 px-1">oGF m²</th>
                      <th className="text-right font-normal pb-2 px-1">uGF m²</th>
                      <th className="text-right font-normal pb-2 px-1">GF m²</th>
                      <th className="text-right font-normal pb-2 px-1">Geschosshöhe m</th>
                      <th className="text-right font-normal pb-2 px-1">GV m³</th>
                    </tr>
                  </thead>
                  <tbody>
                    {NUTZUNGEN.map((n) => (
                      <tr key={n.key}>
                        <td className="py-1 pr-2 text-sm align-top" style={{ color: CO.label }}>
                          <span className="inline-block pt-2">{n.label}</span>
                        </td>
                        {["ogf", "ugf", "gf", "gh", "gv"].map((feld) => (
                          <td key={feld} className="py-1 px-1 align-top" style={{ width: 125 }}>
                            <Zelle
                              value={flaechen[n.key][feld]}
                              onChange={(v) => setzeFeld(n.key, feld, v)}
                              vorschlag={vorschlag(n.key, feld)}
                              onUebernehmen={uebernimm(n.key, feld)}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                    <tr style={{ borderTop: `1px solid ${CO.border}` }}>
                      <td className="pt-2 text-sm font-semibold" style={{ color: CO.ink }}>
                        Total
                      </td>
                      {["ogf", "ugf", "gf", "gh", "gv"].map((feld) => (
                        <td
                          key={feld}
                          className="pt-2 px-1 text-right text-sm font-semibold"
                          style={{ fontFamily: FONT_NUM, color: CO.ink }}
                        >
                          {feld === "gh"
                            ? ""
                            : (() => {
                                const t = NUTZUNGEN.reduce(
                                  (sum, n) => sum + num(flaechen[n.key][feld]),
                                  0
                                );
                                return t > 0 ? fmt(t) : "–";
                              })()}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={gebaeudeHerleiten}
                  disabled={gebLaden}
                  className="px-4 py-2 text-sm font-medium text-white rounded-md disabled:opacity-60"
                  style={{ background: CO.pill }}
                >
                  {gebLaden
                    ? "Vorschläge werden geladen"
                    : geb
                    ? "Vorschläge aktualisieren"
                    : "Vorschläge laden"}
                </button>
                <button
                  type="button"
                  onClick={alleVorschlaegeUebernehmen}
                  className="px-4 py-2 text-sm rounded-md"
                  style={{ border: `1px solid ${CO.field}`, color: CO.label }}
                >
                  Alle Vorschläge übernehmen
                </button>
                {gebFehler ? (
                  <span className="text-sm" style={{ color: CO.warn }}>
                    {gebFehler}
                  </span>
                ) : null}
                {geb && !gebFehler ? (
                  <span className="text-xs" style={{ color: CO.muted }}>
                    Modell {geb.MODVERSOUT ?? ""}
                  </span>
                ) : null}
              </div>
              <p className="mt-3 text-xs" style={{ color: CO.muted }}>
                Erfassen Sie, was bekannt ist, und klicken Sie auf Vorschläge laden. Die orangen
                Werte sind dann die Modellvorschläge aus dem FPRE Gebäudemodell und lassen sich
                einzeln oder gesammelt übernehmen. Für die Kostenberechnung sind nur die
                eingegebenen Geschossflächen (GF) und Gebäudevolumina (GV) relevant.
              </p>
            </>
          )}
        </Card>

        {/* 5 Grundstück */}
        <Card nr={5} titel="Grundstück">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Lab text="Grundstücksfläche" sub="m² GSF">
              <Inp right value={grund.gsf} onChange={(v) => setGrund({ ...grund, gsf: v })} />
            </Lab>
            <div>
              <Lab text="Bearbeitete Umgebungsfläche" sub="m² BUF">
                <Inp right value={grund.buf} onChange={(v) => setGrund({ ...grund, buf: v })} />
              </Lab>
              <div className="mt-2 flex items-center justify-between gap-3">
                <span
                  className="text-xs"
                  style={{
                    color: bufVorschlag > 0 ? CO.ref : CO.muted,
                    fontFamily: bufVorschlag > 0 ? FONT_NUM : "inherit",
                  }}
                >
                  Vorschlag {bufVorschlag > 0 ? `${fmt(bufVorschlag)} m²` : "–"}
                </span>
                <Pill
                  aktiv={false}
                  disabled={bufVorschlag <= 0 || bufUebernommen}
                  onClick={() => setGrund({ ...grund, buf: String(bufVorschlag) })}
                >
                  {bufUebernommen ? "übernommen" : "übernehmen"}
                </Pill>
              </div>
            </div>
          </div>
        </Card>

        {/* 6 Detaillierte Erfassung */}
        <Card
          nr={6}
          titel="Detaillierte Erfassung, optional"
          hinweis="Nur nötig, wenn das Bauwerk im Detail nach den Kostengruppen C bis G ausgewiesen werden soll."
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Lab text="Fläche Aussenwand" sub="m² FGA">
                <Inp right value={grund.fga} onChange={(v) => setGrund({ ...grund, fga: v })} />
              </Lab>
              {geb && geb.FGA > 0 ? (
                <div className="mt-2 flex items-center justify-between gap-3">
                  <span className="text-xs" style={{ color: CO.ref, fontFamily: FONT_NUM }}>
                    Vorschlag {fmt(geb.FGA)} m²
                  </span>
                  <Pill
                    aktiv={false}
                    disabled={num(grund.fga) === Math.round(geb.FGA)}
                    onClick={() => setGrund({ ...grund, fga: String(Math.round(geb.FGA)) })}
                  >
                    {num(grund.fga) === Math.round(geb.FGA) ? "übernommen" : "übernehmen"}
                  </Pill>
                </div>
              ) : null}
            </div>
            <div>
              <Lab text="Fläche Bedachung Gebäude" sub="m² BRGA">
                <Inp right value={grund.brga} onChange={(v) => setGrund({ ...grund, brga: v })} />
              </Lab>
              {geb && geb.BRGA > 0 ? (
                <div className="mt-2 flex items-center justify-between gap-3">
                  <span className="text-xs" style={{ color: CO.ref, fontFamily: FONT_NUM }}>
                    Vorschlag {fmt(geb.BRGA)} m²
                  </span>
                  <Pill
                    aktiv={false}
                    disabled={num(grund.brga) === Math.round(geb.BRGA)}
                    onClick={() => setGrund({ ...grund, brga: String(Math.round(geb.BRGA)) })}
                  >
                    {num(grund.brga) === Math.round(geb.BRGA) ? "übernommen" : "übernehmen"}
                  </Pill>
                </div>
              ) : null}
            </div>
          </div>
        </Card>

        {/* 7 Objekteigenschaften */}
        <div id="eigenschaften">
          <Card nr={7} titel="Objekteigenschaften">
            <p className="-mt-2 mb-3 text-xs font-medium uppercase tracking-wider" style={{ color: CO.muted }}>
              Standard
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <Lab text="Energiestandard">
                <Selc
                  value={eig.energieNeubau}
                  onChange={(v) => setEig({ ...eig, energieNeubau: v })}
                  options={OPT.energieNeubau}
                />
              </Lab>
              <Lab text="Standard Ausbau">
                <Selc value={eig.stand} onChange={(v) => setEig({ ...eig, stand: v })} options={OPT.stand} />
              </Lab>
              <Lab text="Standard technische Anlagen">
                <Selc
                  value={eig.standtechnik}
                  onChange={(v) => setEig({ ...eig, standtechnik: v })}
                  options={OPT.stand}
                />
              </Lab>
              <Lab text="Standard der Aussenanlagen">
                <Selc
                  value={eig.standUmg}
                  onChange={(v) => setEig({ ...eig, standUmg: v })}
                  options={OPT.standUmg}
                />
              </Lab>
            </div>

            <p className="mb-3 text-xs font-medium uppercase tracking-wider" style={{ color: CO.muted }}>
              Konstruktion und Komplexität
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <Lab text="Materialisierung">
                <Selc value={eig.baumat} onChange={(v) => setEig({ ...eig, baumat: v })} options={OPT.baumat} />
              </Lab>
              <Lab text="Öffnungsflächenanteil der Aussenwand">
                <Selc value={eig.oefFass} onChange={(v) => setEig({ ...eig, oefFass: v })} options={OPT.oefFass} />
              </Lab>
              <Lab text="Art der äusseren Wandbekleidung">
                <Selc value={eig.artFass} onChange={(v) => setEig({ ...eig, artFass: v })} options={OPT.artFass} />
              </Lab>
              <Lab text="Komplexität des Tragwerks">
                <Selc
                  value={eig.komplTrag}
                  onChange={(v) => setEig({ ...eig, komplTrag: v })}
                  options={OPT.komplTrag}
                />
              </Lab>
            </div>

            <p className="mb-3 text-xs font-medium uppercase tracking-wider" style={{ color: CO.muted }}>
              Realisierung
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Lab text="GU- oder TU-Vergabe">
                <Selc value={eig.gutu} onChange={(v) => setEig({ ...eig, gutu: v })} options={OPT.boolean} />
              </Lab>
              <Lab text="Erhöhter Aufwand Objekt- bzw. Fachplanung">
                <Selc value={eig.aufwPlan} onChange={(v) => setEig({ ...eig, aufwPlan: v })} options={OPT.boolean} />
              </Lab>
              <Lab text="Kostenrisiken">
                <Selc value={eig.kostRisk} onChange={(v) => setEig({ ...eig, kostRisk: v })} options={OPT.kostRisk} />
              </Lab>
            </div>
          </Card>
        </div>

        {/* Abruf */}
        <div className="mb-6 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={berechnen}
            disabled={laden}
            className="px-5 py-2.5 text-sm font-medium text-white rounded-md disabled:opacity-60"
            style={{ background: CO.ink }}
          >
            {laden
              ? "Kostenkennwerte werden abgerufen"
              : api
              ? "Kennwerte neu abrufen"
              : "Erstellungskosten herleiten"}
          </button>
          {api ? (
            <button
              type="button"
              onClick={() => {
                setUnits({});
                setVals(prefill(ref));
              }}
              className="text-sm hover:underline"
              style={{ color: CO.ref }}
            >
              Alle Ansätze auf Referenz zurücksetzen
            </button>
          ) : null}
          {fehler ? (
            <span className="text-sm" style={{ color: CO.warn }}>
              {fehler}
            </span>
          ) : null}
        </div>

        {/* Ergebnis */}
        {api ? (
          <div id="kosten">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
              {[
                ["Erstellungskosten B bis Z", `${fmt(k.erstellung)} CHF`],
                ["Pro m² GF", `${fmt(k.proGF)} CHF`],
                ["Pro m³ GV", k.proGV > 0 ? `${fmt(k.proGV)} CHF` : "–"],
                ["Anlagekosten A bis Z", `${fmt(k.anlage)} CHF`],
              ].map(([l, v]) => (
                <div
                  key={l}
                  className="px-4 py-3 rounded-xl"
                  style={{ background: CO.card, border: `1px solid ${CO.border}` }}
                >
                  <div className="text-xs" style={{ color: CO.muted }}>
                    {l}
                  </div>
                  <div
                    className="text-lg font-semibold mt-1"
                    style={{ fontFamily: FONT_NUM, color: CO.ink }}
                  >
                    {v}
                  </div>
                </div>
              ))}
            </div>

            <Card
              titel="Berechnung Erstellungskosten"
              hinweis="Ansätze lassen sich überschreiben, die Totale rechnen sofort neu. Ein Klick auf den Referenzwert stellt den Wert der Schnittstelle wieder her."
            >
              <div className="flex items-center gap-2 mb-4">
                <Pill aktiv={modus === "uebergeordnet"} onClick={() => setModus("uebergeordnet")}>
                  Bauwerk übergeordnet
                </Pill>
                {detailMoeglich ? (
                  <Pill aktiv={modus === "detail"} onClick={() => setModus("detail")}>
                    Bauwerk im Detail
                  </Pill>
                ) : null}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full" style={{ minWidth: 680 }}>
                  <thead>
                    <tr
                      className="text-xs"
                      style={{ color: CO.muted, borderBottom: `1px solid ${CO.border}` }}
                    >
                      <th className="text-left font-normal pb-2">Bezeichnung</th>
                      <th className="text-right font-normal pb-2 px-2">Menge</th>
                      <th className="text-left font-normal pb-2 px-2">Einheit</th>
                      <th className="text-right font-normal pb-2 px-2">Ansatz</th>
                      <th className="text-left font-normal pb-2 px-1">Referenz</th>
                      <th className="text-right font-normal pb-2 pl-2">CHF Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {kzeile("A", "A Grundstück", 0, true)}

                    <GroupRow label="B Vorbereitung" total={k.B} />
                    {kzeile("B", "Vorbereitung, allgemein")}
                    <Row
                      label="Vorbereitung, spezifisch"
                      qtyUnit="CHF"
                      value={vals.B_spez}
                      onChange={set("B_spez")}
                      total={num(vals.B_spez)}
                    />

                    <GroupRow label="C bis G Bauwerk" total={k.CG} />

                    {modus === "uebergeordnet" ? (
                      <>
                        {aktive.map((n) => kzeile(`cg_${n.key}`, n.label))}
                        <Row
                          label="Bauwerk, spezifisch"
                          qtyUnit="CHF"
                          value={vals.CG_spez}
                          onChange={set("CG_spez")}
                          total={num(vals.CG_spez)}
                        />
                      </>
                    ) : (
                      <>
                        {kzeile("C", "C Konstruktion Gebäude", 1, true)}
                        <Row
                          label="Konstruktion, spezifisch"
                          level={2}
                          qtyUnit="CHF"
                          value={vals.C_spez}
                          onChange={set("C_spez")}
                          total={num(vals.C_spez)}
                        />

                        <Row label="D Technik Gebäude" strong total={k.D} />
                        {aktive.map((n) => kzeile(`d_${n.key}`, n.label, 2))}
                        <Row
                          label="Technik, spezifisch"
                          level={2}
                          qtyUnit="CHF"
                          value={vals.D_spez}
                          onChange={set("D_spez")}
                          total={num(vals.D_spez)}
                        />

                        {kzeile("E", "E Äussere Wandbekleidung", 1, true)}
                        {kzeile("F", "F Bedachung Gebäude", 1, true)}

                        <Row label="G Ausbau Gebäude" strong total={k.G} />
                        {aktive.map((n) => kzeile(`g_${n.key}`, n.label, 2))}
                        <Row
                          label="Ausbau, spezifisch"
                          level={2}
                          qtyUnit="CHF"
                          value={vals.G_spez}
                          onChange={set("G_spez")}
                          total={num(vals.G_spez)}
                        />
                      </>
                    )}

                    {kzeile("H", "H Nutzungsspezifische Anlage Gebäude", 0, true)}
                    {kzeile("I", "I Umgebung Gebäude", 0, true)}
                    {kzeile("J", "J Ausstattung Gebäude", 0, true)}

                    <GroupRow label="Zwischentotal B bis J" total={k.sumBJ} />
                    {kzeile("V", "V Planungskosten", 0, true)}
                    {kzeile("W", "W Nebenkosten Erstellung", 0, true)}
                    {kzeile("Y", "Y Reserve, Teuerung", 0, true)}
                    {kzeile("Z", "Z Mehrwertsteuer", 0, true)}

                    <tr style={{ borderTop: `2px solid ${CO.ink}` }}>
                      <td className="py-2 text-sm font-semibold" style={{ color: CO.ink }}>
                        Erstellungskosten B bis Z
                      </td>
                      <td colSpan={4}></td>
                      <td
                        className="py-2 pl-2 text-right text-base font-semibold"
                        style={{ fontFamily: FONT_NUM, color: CO.ink }}
                      >
                        {fmt(k.erstellung)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 text-sm" style={{ color: CO.label }}>
                        Anlagekosten A bis Z
                      </td>
                      <td colSpan={4}></td>
                      <td
                        className="py-1 pl-2 text-right text-sm"
                        style={{ fontFamily: FONT_NUM, color: CO.label }}
                      >
                        {fmt(k.anlage)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={exportExcel}
                  className="px-4 py-2 text-sm rounded-md"
                  style={{ border: `1px solid ${CO.field}`, color: CO.label }}
                >
                  Excel exportieren
                </button>
                <span className="text-xs" style={{ color: CO.muted }}>
                  Enthalten sind die Eingaben und die Berechnung der Erstellungskosten.
                </span>
              </div>
            </Card>
          </div>
        ) : null}
      </div>
      </div>

    </div>
  );
}
