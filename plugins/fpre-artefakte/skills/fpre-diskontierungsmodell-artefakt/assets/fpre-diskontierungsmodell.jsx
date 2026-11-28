import React, { useState, useMemo, useEffect } from "react";

const STORE_KEY = "fpre-objekte";

const USAGES = [
  { k: "mwg", label: "Mietwohnung / MFH", gew: "gewMwg", mikro: "mikroMwg", objrat: "objratMwg", mietstr: "mietstrMwg", sfx: "MWG", rated: true, stand: "standMwg" },
  { k: "bue", label: "Büro", gew: "gewBue", mikro: "mikroBue", objrat: "objratBue", mietstr: "mietstrBue", sfx: "BUE", rated: true, stand: "standBue" },
  { k: "verk", label: "Verkauf", gew: "gewVerk", mikro: "mikroVerk", objrat: "objratVerk", mietstr: "mietstrVerk", sfx: "VERK", rated: true, stand: "standVerk" },
  { k: "gewe", label: "Gewerbe / Industrie", gew: "gewGewe", mikro: "mikroGewe", objrat: "objratGewe", mietstr: "mietstrGewe", sfx: "GEWE", rated: true, stand: "standGewe" },
  { k: "lager", label: "Lager", gew: "gewLager", mikro: "mikroLager", objrat: "objratLager", mietstr: "mietstrLager", sfx: "LAGER", rated: false },
  { k: "gastro", label: "Gastronomie", gew: "gewGastro", mikro: "mikroGastro", objrat: "objratGastro", mietstr: "mietstrGastro", sfx: "GASTRO", rated: true, stand: "standGastro" },
  { k: "ppi", label: "Parkplätze innen", gew: "gewPpI", mikro: "mikroPpI", objrat: "objratPpI", mietstr: "mietstrPpI", sfx: "PP_I", rated: false },
  { k: "ppa", label: "Parkplätze aussen", gew: "gewPpA", mikro: "mikroPpA", objrat: "objratPpA", mietstr: "mietstrPpA", sfx: "PP_A", rated: false },
];

const LAENDER = [
  { v: 1, t: "Schweiz" },
  { v: 2, t: "Deutschland" },
  { v: 3, t: "Liechtenstein" },
  { v: 4, t: "Luxemburg" },
];

const ENERGIE = [
  { v: "", t: "offen" },
  { v: "1", t: "1 hervorragend, ab 2017" },
  { v: "2", t: "2 sehr gut, ab 2010" },
  { v: "3", t: "3 vollständig, 2000 bis 2010" },
  { v: "4", t: "4 unvollständig, 1980 bis 1999" },
  { v: "5", t: "5 teilweise, vor 1980" },
  { v: "6", t: "6 keine Wärmedämmung" },
];

const ZCOLS = [
  { key: "nutz", t: "Nutzung", src: "DISKZ_NUTZ_" },
  { key: "makro", t: "Makro", src: "DISKZ_MAKRO_" },
  { key: "mikro", t: "Mikro", src: "DISKZ_MIKRO_" },
  { key: "obj", t: "Objekt", src: "DISKZ_OBJ_" },
  { key: "verm", t: "Verm.", src: "DISKZ_MIETR_" },
  { key: "man", t: "Manuell", src: null },
];

const NAV = [
  { s: 1, t: "Diskontierungsmodell" },
  { s: 15, t: "Objektrating" },
  { s: 2, t: "Ratings" },
  { s: 3, t: "Diskontierung" },
];

const n2 = (x) => (Math.round(x * 100) / 100).toFixed(2);
const pct = (x) => (x == null ? 0 : Math.round(x * 10000) / 100);

async function callFpre(tool, params) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 1000,
      messages: [
        {
          role: "user",
          content:
            "Rufe das FPRE-Tool " + tool + " mit exakt diesen Parametern auf: " +
            JSON.stringify(params) + ". Antworte danach nur mit OK.",
        },
      ],
      mcp_servers: [{ type: "url", url: "https://mcp.fpre.ch", name: "fpre" }],
    }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error("HTTP " + res.status + " " + text.slice(0, 300));
  const data = JSON.parse(text);
  const blocks = (data.content || []).filter((x) => x.type === "mcp_tool_result");
  for (const bl of blocks) {
    const t = bl && bl.content && bl.content[0] && bl.content[0].text;
    if (!t) continue;
    try {
      return JSON.parse(t);
    } catch (e) {
      const m = t.match(/\{[\s\S]*\}/);
      if (m) return JSON.parse(m[0]);
    }
  }
  const hinweis = (data.content || []).filter((x) => x.type === "text").map((x) => x.text).join(" ");
  throw new Error(hinweis ? hinweis.slice(0, 300) : "Keine Antwort von " + tool);
}

async function ladeAlle() {
  try {
    const r = await window.storage.get(STORE_KEY);
    const v = r ? JSON.parse(r.value) : [];
    return Array.isArray(v) ? v : [];
  } catch (e) {
    return [];
  }
}

async function schreibeAlle(liste) {
  await window.storage.set(STORE_KEY, JSON.stringify(liste));
}

const inp =
  "w-full h-10 px-3 border border-slate-300 rounded-md bg-white text-sm text-slate-800 tabular-nums focus:outline-none focus:border-slate-500";
const inpR = inp + " text-right";
const btn =
  "h-10 px-4 rounded-md border border-slate-300 text-sm text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-40";
const btnP =
  "h-10 px-5 rounded-md bg-blue-500 text-sm font-medium text-white hover:bg-blue-600 shadow-sm disabled:opacity-40";
const pillOn = "h-9 px-6 rounded-full bg-slate-500 text-sm text-white";
const pillOff = "h-9 px-6 rounded-full bg-slate-100 text-sm text-slate-500 hover:bg-slate-200";
const bar =
  "w-full py-2 rounded-md bg-slate-100 hover:bg-slate-200 text-sm text-slate-600";
const card = "bg-white border border-slate-200 rounded-xl shadow-sm p-6 mb-4";
const lab = "text-sm font-semibold text-slate-700 mb-1";

function Logo() {
  return (
    <svg viewBox="0 0 44 44" className="w-9 h-9" aria-label="FPRE">
      <text x="0" y="19" fontSize="20" fontWeight="800" fill="#0f172a" fontFamily="Arial, sans-serif">FP</text>
      <text x="0" y="41" fontSize="20" fontWeight="800" fill="#0f172a" fontFamily="Arial, sans-serif">RE</text>
    </svg>
  );
}

function Sektion({ nr, titel, children }) {
  return (
    <div className={card}>
      <div className="flex items-center gap-3 mb-5">
        <span className="w-7 h-7 rounded-full bg-slate-100 text-slate-500 text-xs flex items-center justify-center">{nr}</span>
        <span className="text-base font-semibold text-slate-800">{titel}</span>
      </div>
      {children}
    </div>
  );
}

function Field({ label, hint, children }) {
  return (
    <div>
      <div className={lab}>{label}</div>
      {children}
      {hint ? <div className="text-xs text-slate-400 mt-1">{hint}</div> : null}
    </div>
  );
}

function Aktion({ label, onLos, busy, fehler, weiter, weiterLabel }) {
  return (
    <div>
      {fehler ? (
        <div className="border border-red-200 bg-red-50 rounded-xl p-4 mb-4">
          <div className="text-sm font-semibold text-red-700 mb-1">FPRE-Aufruf fehlgeschlagen</div>
          <div className="text-xs text-red-700 mb-2">{fehler}</div>
          <div className="text-xs text-slate-500">Die Werte lassen sich in der nächsten Maske auch manuell erfassen.</div>
        </div>
      ) : null}
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-500">{busy ? "FPRE-Aufruf läuft" : ""}</span>
        <div className="flex gap-2">
          {weiter ? <button className={btn} onClick={weiter} disabled={busy}>{weiterLabel}</button> : null}
          <button className={btnP} onClick={onLos} disabled={busy}>{label}</button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [step, setStep] = useState(1);
  const [adr, setAdr] = useState({ street: "", number: "", zipCode: "", city: "", land: 1 });
  const [sel, setSel] = useState({});
  const [modus, setModus] = useState("gew");
  const [raw, setRaw] = useState({});
  const [objWahl, setObjWahl] = useState("herl");
  const [objIn, setObjIn] = useState({ bauj: "", energie: "", zustGeb: "", zustAusb: "", nutzbarWohnen: "", nutzbarGeschaeft: "", stand: {} });
  const [rat, setRat] = useState({});
  const [meta, setMeta] = useState({});
  const [tab, setTab] = useState({});
  const [basis, setBasis] = useState("1.10");
  const [lieg, setLieg] = useState("0.70");
  const [gespeichert, setGespeichert] = useState([]);
  const [ladeStatus, setLadeStatus] = useState("wird geladen");
  const [speicherMsg, setSpeicherMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState("");

  const [sig, setSig] = useState({});

  async function holeRatings() {
    const params = mikratParams();
    const ns = JSON.stringify(params);
    if (sig.mik === ns && sig.mikRes) {
      verteileMikrat(sig.mikRes);
      setStep(objWahl === "herl" ? 15 : 2);
      return;
    }
    setFehler("");
    setBusy(true);
    try {
      const r = await callFpre("mikrat", params);
      verteileMikrat(r);
      setSig((x) => ({ ...x, mik: ns, mikRes: r }));
      setStep(objWahl === "herl" ? 15 : 2);
    } catch (e) {
      setFehler(String((e && e.message) || e));
    } finally {
      setBusy(false);
    }
  }

  function verteileMikrat(mik) {
    const next = {};
    chosen.forEach((u) => {
      const mv = u.rated ? mik["MIKRAT_" + u.sfx] : null;
      next[u.k] = {
        mik: mv != null ? String(mv) : "",
        mikLabel: u.rated ? mik["MIKRAT_" + u.sfx + "_LABEL"] || "FPRE" : "nicht im Modell",
        obj: "",
        objSrc: "",
        mie: "",
      };
    });
    setRat(next);
    setMeta({ mikTotal: mik.MIKRAT_TOTAL_A, objTotal: null, version: mik.MODVERSOUT });
  }

  async function holeObjrat() {
    const params = objratParams();
    const ns = JSON.stringify(params);
    if (sig.obj === ns && sig.objRes) {
      verteileObjrat(sig.objRes);
      setStep(2);
      return;
    }
    setFehler("");
    setBusy(true);
    try {
      const r = await callFpre("objrat", params);
      verteileObjrat(r);
      setSig((x) => ({ ...x, obj: ns, objRes: r }));
      setStep(2);
    } catch (e) {
      setFehler(String((e && e.message) || e));
    } finally {
      setBusy(false);
    }
  }

  function verteileObjrat(obj) {
    setRat((prev) => {
      const next = { ...prev };
      chosen.forEach((u) => {
        const ov = u.rated ? obj["OBJRAT_" + u.sfx] : null;
        next[u.k] = { ...(next[u.k] || {}), obj: ov != null ? String(ov) : "", objSrc: ov != null ? "objrat hergeleitet" : "manuell" };
      });
      return next;
    });
    setMeta((m) => ({ ...m, objTotal: obj.OBJRAT_TOTAL_A }));
  }

  async function fpre(tool, params, dann) {
    setFehler("");
    setBusy(true);
    try {
      dann(await callFpre(tool, params));
    } catch (e) {
      setFehler(String((e && e.message) || e));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    let aktiv = true;
    ladeAlle().then((l) => {
      if (!aktiv) return;
      setGespeichert(l);
      setLadeStatus("");
    });
    return () => { aktiv = false; };
  }, []);

  const chosen = useMemo(() => USAGES.filter((u) => sel[u.k]), [sel]);
  const total = useMemo(() => chosen.reduce((a, u) => a + (parseFloat(raw[u.k]) || 0), 0), [chosen, raw]);
  const gewichte = useMemo(() => {
    const o = {};
    if (total > 0) chosen.forEach((u) => (o[u.k] = (parseFloat(raw[u.k]) || 0) / total));
    return o;
  }, [chosen, raw, total]);

  const adrOk = adr.street && adr.number && adr.zipCode && adr.city;
  const base = () => ({ ...adr, land: Number(adr.land), sprache: 3 });

  function ratWeights() {
    const sup = chosen.filter((u) => u.rated);
    const s = sup.reduce((a, u) => a + (gewichte[u.k] || 0), 0);
    const o = {};
    if (s > 0) sup.forEach((u) => (o[u.gew] = Math.round((gewichte[u.k] / s) * 10000) / 10000));
    return o;
  }

  function diskWeights() {
    const o = {};
    chosen.forEach((u) => (o[u.gew] = Math.round(gewichte[u.k] * 10000) / 10000));
    return o;
  }

  const mikratParams = () => ({ ...base(), ...ratWeights() });

  function objratParams() {
    const p = { ...base(), ...ratWeights() };
    if (objIn.bauj) p.bauj = parseInt(objIn.bauj, 10);
    if (objIn.energie) p.energie = parseInt(objIn.energie, 10);
    if (objIn.zustGeb) {
      const z = parseFloat(objIn.zustGeb);
      ["zustDach", "zustFassade", "zustFenster", "zustStruktur", "zustTechnik"].forEach((f) => (p[f] = z));
    }
    if (objIn.zustAusb) p.zustAusb = parseFloat(objIn.zustAusb);
    if (objIn.nutzbarWohnen) p.nutzbarWohnen = parseFloat(objIn.nutzbarWohnen);
    if (objIn.nutzbarGeschaeft) p.nutzbarGeschaeft = parseFloat(objIn.nutzbarGeschaeft);
    chosen.forEach((u) => {
      const v = objIn.stand[u.k];
      if (u.rated && u.stand && v) p[u.stand] = parseFloat(v);
    });
    return p;
  }

  function diskParams() {
    const p = { ...base(), ...diskWeights() };
    chosen.forEach((u) => {
      const r = rat[u.k] || {};
      if (r.mik) p[u.mikro] = parseFloat(r.mik);
      p[u.objrat] = r.obj ? parseFloat(r.obj) : 3.0;
      if (r.mie) p[u.mietstr] = parseFloat(r.mie);
    });
    return p;
  }

  function uebernehmeDisk(r) {
    if (r.DISK_BASIS != null) setBasis(n2(pct(r.DISK_BASIS)));
    if (r.DISKZ_LIEG != null) setLieg(n2(pct(r.DISKZ_LIEG)));
    const t = {};
    chosen.forEach((u) => {
      t[u.k] = {};
      ZCOLS.forEach((c) => { t[u.k][c.key] = c.src ? n2(pct(r[c.src + u.sfx])) : "0.00"; });
    });
    setTab(t);
    setStep(3);
  }

  const b = parseFloat(basis) || 0;
  const l = parseFloat(lieg) || 0;
  const rows = chosen.map((u) => {
    const c = tab[u.k] || {};
    const s = ZCOLS.reduce((a, x) => a + (parseFloat(c[x.key]) || 0), 0);
    return { u, c, disk: b + l + s };
  });
  const colTot = ZCOLS.map((x) => rows.reduce((a, r) => a + (parseFloat(r.c[x.key]) || 0) * (gewichte[r.u.k] || 0), 0));
  const totErtrag = rows.reduce((a, r) => a + r.disk * (gewichte[r.u.k] || 0), 0);

  async function speichern() {
    const id = [adr.zipCode, adr.street, adr.number].join("-").toLowerCase().replace(/[^a-z0-9-]/g, "");
    const eintrag = {
      id,
      titel: adr.street + " " + adr.number + ", " + adr.zipCode + " " + adr.city,
      datum: new Date().toISOString().slice(0, 10),
      stand: { adr, sel, modus, raw, objWahl, objIn, rat, meta, tab, basis, lieg, step },
    };
    try {
      const liste = await ladeAlle();
      const neu = [eintrag, ...liste.filter((x) => x.id !== id)].slice(0, 40);
      await schreibeAlle(neu);
      setGespeichert(neu);
      setSpeicherMsg("Gespeichert am " + eintrag.datum);
    } catch (e) {
      setSpeicherMsg("Speichern fehlgeschlagen");
    }
  }

  function laden(eintrag) {
    const s = eintrag.stand || {};
    setAdr(s.adr || adr);
    setSel(s.sel || {});
    setModus(s.modus || "gew");
    setRaw(s.raw || {});
    setObjWahl(s.objWahl || "herl");
    setObjIn(s.objIn || { bauj: "", energie: "", zustGeb: "", zustAusb: "", nutzbarWohnen: "", nutzbarGeschaeft: "", stand: {} });
    setRat(s.rat || {});
    setMeta(s.meta || {});
    setTab(s.tab || {});
    setBasis(s.basis || "1.10");
    setLieg(s.lieg || "0.70");
    setSpeicherMsg("Geladen, " + eintrag.titel);
    setStep(s.step || 1);
  }

  async function loeschen(id) {
    try {
      const liste = await ladeAlle();
      const neu = liste.filter((x) => x.id !== id);
      await schreibeAlle(neu);
      setGespeichert(neu);
    } catch (e) {
      setSpeicherMsg("Löschen fehlgeschlagen");
    }
  }

  const adrText = adrOk ? adr.street + " " + adr.number + ", " + adr.zipCode + " " + adr.city + (meta.version ? " · Modell " + meta.version : "") : "";
  const titel = { 1: "Diskontierungsmodell", 15: "Objektrating", 2: "Ratings", 3: "Diskontierung (real)" }[step];

  return (
    <div className="min-h-screen bg-slate-100 font-sans">
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-6 h-14 flex items-center gap-5">
          <Logo />
          <span className="text-sm font-semibold text-slate-800">FPRE-Diskontierungsmodell</span>
          <div className="flex items-center gap-5 ml-4">
            {NAV.map((x) => (
              <span key={x.s}
                className={"text-sm " + (step === x.s ? "text-slate-900 font-medium" : "text-slate-400")}>
                {x.t}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 py-8">
        <h1 className="text-2xl font-bold text-slate-800 mb-1">{titel}</h1>
        <div className="text-sm text-slate-500 mb-6">{adrText || "Adresse und Nutzungen erfassen"}</div>

        {step === 1 && (
          <>
            <Sektion nr="1" titel="Gespeicherte Objekte">
              {gespeichert.length === 0 ? (
                <div className="text-sm text-slate-400">
                  {ladeStatus || "Noch nichts gespeichert. In der Diskontierung lässt sich ein Stand sichern."}
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {gespeichert.map((g) => (
                    <div key={g.id} className="flex items-center justify-between py-3">
                      <div>
                        <div className="text-sm text-slate-800">{g.titel}</div>
                        <div className="text-xs text-slate-400">{g.datum}</div>
                      </div>
                      <div className="flex gap-2">
                        <button className={btn} onClick={() => laden(g)}>Laden</button>
                        <button className="h-10 px-3 rounded-md border border-slate-300 text-sm text-slate-500 hover:bg-slate-50" onClick={() => loeschen(g.id)}>Löschen</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {speicherMsg ? <div className="text-xs text-slate-500 mt-3">{speicherMsg}</div> : null}
            </Sektion>

            <Sektion nr="2" titel="Standort">
              <div className="grid grid-cols-3 gap-4 mb-4">
                <div className="col-span-2">
                  <Field label="Strasse">
                    <input className={inp} value={adr.street} placeholder="Bahnhofstrasse" onChange={(e) => setAdr({ ...adr, street: e.target.value })} />
                  </Field>
                </div>
                <Field label="Nummer">
                  <input className={inp} value={adr.number} placeholder="42a" onChange={(e) => setAdr({ ...adr, number: e.target.value })} />
                </Field>
              </div>
              <div className="grid grid-cols-4 gap-4">
                <Field label="PLZ">
                  <input className={inp} value={adr.zipCode} placeholder="5000" onChange={(e) => setAdr({ ...adr, zipCode: e.target.value })} />
                </Field>
                <div className="col-span-2">
                  <Field label="Ort">
                    <input className={inp} value={adr.city} placeholder="Aarau" onChange={(e) => setAdr({ ...adr, city: e.target.value })} />
                  </Field>
                </div>
                <Field label="Land">
                  <select className={inp} value={adr.land} onChange={(e) => setAdr({ ...adr, land: e.target.value })}>
                    {LAENDER.map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}
                  </select>
                </Field>
              </div>
            </Sektion>

            <Sektion nr="3" titel="Vorhandene Nutzungen">
              <div className="grid grid-cols-2 gap-3">
                {USAGES.map((u) => (
                  <label key={u.k} className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                    <input type="checkbox" checked={!!sel[u.k]} onChange={(e) => setSel({ ...sel, [u.k]: e.target.checked })} />
                    {u.label}
                  </label>
                ))}
              </div>
            </Sektion>

            <Sektion nr="4" titel="Gewichtung">
              <div className="flex gap-2 mb-4">
                <button className={modus === "gew" ? pillOn : pillOff} onClick={() => setModus("gew")}>Gewichte</button>
                <button className={modus === "ert" ? pillOn : pillOff} onClick={() => setModus("ert")}>Erträge</button>
              </div>
              {chosen.length === 0 ? (
                <div className="text-sm text-slate-400">Zuerst oben die Nutzungen auswählen.</div>
              ) : (
                <>
                  {chosen.map((u) => (
                    <div key={u.k} className="flex items-center justify-between py-1.5">
                      <span className="text-sm text-slate-700">{u.label}</span>
                      <div className="flex items-center gap-2">
                        <input className={inpR + " w-36"} type="number" value={raw[u.k] || ""} onChange={(e) => setRaw({ ...raw, [u.k]: e.target.value })} />
                        <span className="text-xs text-slate-400 w-8">{modus === "gew" ? "%" : "CHF"}</span>
                      </div>
                    </div>
                  ))}
                  <div className="flex items-center justify-between border-t border-slate-200 mt-3 pt-3 text-sm">
                    <span className="text-slate-500">Summe</span>
                    <span className="tabular-nums font-semibold text-slate-800">
                      {modus === "gew" ? n2(total) + " %" : Math.round(total).toLocaleString("de-CH") + " CHF"}
                    </span>
                  </div>
                </>
              )}
            </Sektion>

            <Sektion nr="5" titel="Objektrating">
              <div className="text-xs text-slate-400 mb-3">Herleiten öffnet die objrat-Maske, manuell führt direkt zu den Ratings.</div>
              <div className="flex gap-2">
                <button className={objWahl === "herl" ? pillOn : pillOff} onClick={() => setObjWahl("herl")}>Herleiten</button>
                <button className={objWahl === "man" ? pillOn : pillOff} onClick={() => setObjWahl("man")}>Manuell</button>
              </div>
            </Sektion>

            {adrOk && chosen.length > 0 && total > 0 ? (
              <Aktion
                label="Mikrolage holen und weiter"
                busy={busy}
                fehler={fehler}
                onLos={holeRatings}
              />
            ) : (
              <div className="text-sm text-slate-400">Adresse, mindestens eine Nutzung und Gewichte erfassen, danach erscheint der FPRE-Aufruf.</div>
            )}
          </>
        )}

        {step === 15 && (
          <>
            <Sektion nr="1" titel="Gebäude">
              <div className="grid grid-cols-3 gap-4">
                <Field label="Baujahr">
                  <input className={inpR} type="number" placeholder="offen" value={objIn.bauj} onChange={(e) => setObjIn({ ...objIn, bauj: e.target.value })} />
                </Field>
                <div className="col-span-2">
                  <Field label="Energiestandard">
                    <select className={inp} value={objIn.energie} onChange={(e) => setObjIn({ ...objIn, energie: e.target.value })}>
                      {ENERGIE.map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}
                    </select>
                  </Field>
                </div>
              </div>
            </Sektion>

            <Sektion nr="2" titel="Zustand">
              <div className="text-xs text-slate-400 mb-4">1 akut sanierungsbedürftig bis 5 neuwertig</div>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Zustand Gebäude" hint="wirkt auf Dach, Fassade, Fenster, Struktur, Technik">
                  <input className={inpR} type="number" step="0.1" placeholder="offen" value={objIn.zustGeb} onChange={(e) => setObjIn({ ...objIn, zustGeb: e.target.value })} />
                </Field>
                <Field label="Zustand Ausbau">
                  <input className={inpR} type="number" step="0.1" placeholder="offen" value={objIn.zustAusb} onChange={(e) => setObjIn({ ...objIn, zustAusb: e.target.value })} />
                </Field>
              </div>
            </Sektion>

            <Sektion nr="3" titel="Ausbaustandard">
              <div className="text-xs text-slate-400 mb-4">1 sehr bescheiden bis 5 luxuriös</div>
              <div className="grid grid-cols-3 gap-4">
                {chosen.filter((u) => u.rated && u.stand).map((u) => (
                  <Field key={u.k} label={u.label}>
                    <input className={inpR} type="number" step="0.1" placeholder="offen" value={objIn.stand[u.k] || ""} onChange={(e) => setObjIn({ ...objIn, stand: { ...objIn.stand, [u.k]: e.target.value } })} />
                  </Field>
                ))}
              </div>
            </Sektion>

            <Sektion nr="4" titel="Nutzbarkeit">
              <div className="text-xs text-slate-400 mb-4">1 sehr schlecht bis 5 sehr gut</div>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Nutzbarkeit Wohnen">
                  <input className={inpR} type="number" step="0.1" placeholder="offen" value={objIn.nutzbarWohnen} onChange={(e) => setObjIn({ ...objIn, nutzbarWohnen: e.target.value })} />
                </Field>
                <Field label="Nutzbarkeit Geschäft">
                  <input className={inpR} type="number" step="0.1" placeholder="offen" value={objIn.nutzbarGeschaeft} onChange={(e) => setObjIn({ ...objIn, nutzbarGeschaeft: e.target.value })} />
                </Field>
              </div>
            </Sektion>

            <Aktion
              label="Objektrating herleiten"
              busy={busy}
              fehler={fehler}
              onLos={holeObjrat}
              weiter={() => setStep(2)}
              weiterLabel="Überspringen"
            />
            <button className={bar + " mt-4"} onClick={() => setStep(1)}>Zurück</button>
          </>
        )}

        {step === 2 && (
          <>
            {(meta.mikTotal || meta.objTotal) ? (
              <div className="flex gap-8 mb-6">
                {meta.mikTotal ? (
                  <div>
                    <div className="text-xs text-slate-500">Mikrolage total</div>
                    <div className="text-xl font-semibold text-slate-800 tabular-nums">{meta.mikTotal}</div>
                  </div>
                ) : null}
                {meta.objTotal ? (
                  <div>
                    <div className="text-xs text-slate-500">Objektrating total</div>
                    <div className="text-xl font-semibold text-slate-800 tabular-nums">{meta.objTotal}</div>
                  </div>
                ) : null}
              </div>
            ) : null}

            {chosen.map((u, i) => {
              const r = rat[u.k] || {};
              const set = (f, v) => setRat({ ...rat, [u.k]: { ...r, [f]: v } });
              return (
                <div key={u.k} className={card}>
                  <div className="flex items-center justify-between mb-5">
                    <div className="flex items-center gap-3">
                      <span className="w-7 h-7 rounded-full bg-slate-100 text-slate-500 text-xs flex items-center justify-center">{i + 1}</span>
                      <span className="text-base font-semibold text-slate-800">{u.label}</span>
                    </div>
                    <span className="text-sm text-slate-500 tabular-nums">Gewicht {n2(gewichte[u.k] * 100)} %</span>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <Field label="Mikrolage" hint={r.mikLabel ? "FPRE " + r.mikLabel : "manuell"}>
                      <input className={inpR} type="number" step="0.01" placeholder="offen / optional" value={r.mik || ""} onChange={(e) => set("mik", e.target.value)} />
                    </Field>
                    <Field label="Objektrating" hint={r.objSrc || "leer ergibt Default 3.0"}>
                      <input className={inpR} type="number" step="0.01" placeholder="offen / optional" value={r.obj || ""} onChange={(e) => set("obj", e.target.value)} />
                    </Field>
                    <Field label="Mietvertragsstruktur" hint="5 lange Verträge, 1 hohe Fluktuation">
                      <input className={inpR} type="number" step="0.1" placeholder="offen / optional" value={r.mie || ""} onChange={(e) => set("mie", e.target.value)} />
                    </Field>
                  </div>
                </div>
              );
            })}

            <Aktion
              label="Diskontierung berechnen"
              busy={busy}
              fehler={fehler}
              onLos={() => {
                const p = diskParams();
                const ns = JSON.stringify(p);
                if (sig.disk === ns && sig.diskRes) { uebernehmeDisk(sig.diskRes); return; }
                fpre("disk", p, (r) => { setSig((x) => ({ ...x, disk: ns, diskRes: r })); uebernehmeDisk(r); });
              }}
            />
            <button className={bar} onClick={() => setStep(objWahl === "herl" ? 15 : 1)}>Zurück</button>
          </>
        )}

        {step === 3 && (
          <>

            <Sektion nr="1" titel="Basiswerte">
              <div className="grid grid-cols-2 gap-4">
                <Field label="Basissatz">
                  <input className={inpR} type="number" step="0.05" value={basis} onChange={(e) => setBasis(e.target.value)} />
                </Field>
                <Field label="Liegenschaftenzuschlag">
                  <input className={inpR} type="number" step="0.05" value={lieg} onChange={(e) => setLieg(e.target.value)} />
                </Field>
              </div>
            </Sektion>

            <Sektion nr="2" titel="Zuschläge je Nutzung">
              <div className="overflow-x-auto">
                <table className="w-full text-xs tabular-nums">
                  <thead>
                    <tr className="text-slate-500 border-b border-slate-200">
                      <th className="text-left font-semibold pb-2 w-40">Erträge</th>
                      <th className="text-right font-semibold pb-2 w-12">Gew.</th>
                      {ZCOLS.map((c) => <th key={c.key} className="text-center font-semibold pb-2">{c.t}</th>)}
                      <th className="text-right font-semibold pb-2 w-16">Disk.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.u.k}>
                        <td className="py-1.5 text-slate-700">{r.u.label}</td>
                        <td className="py-1.5 text-right text-slate-500">{n2(gewichte[r.u.k] * 100)}%</td>
                        {ZCOLS.map((c) => (
                          <td key={c.key} className="py-1.5 px-1">
                            <input
                              className="w-full h-8 px-1 border border-slate-300 rounded text-right text-xs tabular-nums focus:outline-none focus:border-slate-500"
                              type="number" step="0.05" value={r.c[c.key] ?? "0.00"}
                              onChange={(e) => setTab({ ...tab, [r.u.k]: { ...r.c, [c.key]: e.target.value } })} />
                          </td>
                        ))}
                        <td className="py-1.5 text-right font-semibold text-slate-800">{n2(r.disk)} %</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-slate-300">
                      <td className="pt-3 font-semibold text-slate-800">Total Ertrag</td>
                      <td className="pt-3 text-right text-slate-500">100%</td>
                      {colTot.map((v, i) => <td key={i} className="pt-3 px-2 text-right text-slate-500">{n2(v)}</td>)}
                      <td className="pt-3 text-right font-semibold text-slate-800">{n2(totErtrag)} %</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </Sektion>

            <div className="flex items-center justify-between mb-4">
              <span className="text-xs text-slate-500">{speicherMsg}</span>
              <button className={btnP} onClick={speichern}>Objekt speichern</button>
            </div>

            <button className={bar} onClick={() => setStep(2)}>Zurück zu den Ratings</button>
          </>
        )}
      </div>
    </div>
  );
}
