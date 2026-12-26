// Gemeinsame Läufe für alle Tests: rechnet eine Startzahl (mit optionaler Variante der Einstellungen) bis zu einem Tag und legt
// unterwegs Haltepunkte auf die Platte (Zustand, Kennzahlen, bei den Startzahlen 1–6 auch Tageszustände und Gesprächszeilen).
// Wird von helpers.js (Hauptfaden) und lauf-worker.js (Hilfsfäden) benutzt. Mehrere Testprozesse teilen sich die Arbeit über
// Sperrdateien: jede Startzahl rechnet genau einer, die anderen warten oder rechnen eine andere. Höchstens so viele Rechnende
// gleichzeitig, wie es Kerne gibt (Platzdateien), damit Laufzeitmessungen in Tests nicht unter Überlast leiden.
//
// Kennzahlen je Haltepunkt (Datei <Startzahl>-<Tag>.kz.json):
//   ev: Anzahl je Ereignisart (und einige Zusatzzähler, siehe ZUSATZ), erst: Zeitpunkt des ersten Ereignisses je Art,
//       über den GANZEN Lauf (stündlich mitgezählt, unabhängig vom auf 2000 gedeckelten Protokoll),
//   verpasst: Ereignisse, die beschnitten wurden, bevor sie gezählt waren (muss 0 sein), stats: alle *Stats-Objekte des Zustands,
//   npcs: Zahl der Bewohner am Haltepunkt.
// Der Verlauf ist bitgleich zu advance(state, Tage * DAY) in einem Stück (advance rechnet ohnehin Minute für Minute; geprüft in
// tests/breit.test.js).
import { createState, advance } from '../src/core/sim.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

export const DAY = 1440;
export const SEEDS = [1, 2, 3, 4, 5, 6];
const FORMAT = 'laeufe-1'; // bei Änderungen am Dateiformat erhöhen: macht den Speicher ungültig
export const PUNKTE = [10, 20, 30, 40, 48, 60, 90, 120, 150, 180, 240, 300, 360, 480, 600, 730];
const TAEGLICH_BIS = 240; // Tageszustände (für run mit onDay) nur bis Tag 240 und nur für die Startzahlen 1–6
const ZEILEN = (seed, v) => !v && SEEDS.includes(seed); // Gesprächszeilen nur dort, wo Tests sie lesen

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let cacheDir = null;
export function dir() {
  if (cacheDir) return cacheDir;
  const core = path.join(root, 'src/core'), h = crypto.createHash('sha1');
  for (const f of fs.readdirSync(core, { recursive: true }).sort()) {
    const p = path.join(core, f);
    if (fs.statSync(p).isFile()) h.update(f + '\0').update(fs.readFileSync(p)).update('\0');
  }
  h.update(FORMAT);
  const base = path.join(root, 'node_modules/.cache/kleinfeld'), sum = h.digest('hex').slice(0, 16);
  // alte Fassungen räumen, aber nur, was seit einer Stunde niemand mehr angefasst hat (ein zweiter Lauf mit anderem Kern rechnet vielleicht noch darin)
  try { for (const d of fs.readdirSync(base)) if (d !== sum && Date.now() - fs.statSync(path.join(base, d)).mtimeMs > 3600e3) fs.rmSync(path.join(base, d), { recursive: true, force: true }); } catch { /* noch nichts da */ }
  cacheDir = path.join(base, sum);
  fs.mkdirSync(path.join(cacheDir, 'sperren'), { recursive: true });
  return cacheDir;
}

// Variante: Einstellungen, die nach createState gesetzt werden ({ jahr: 'aus' }); '' ist der Standard
export const variantenName = (v) => (v && Object.keys(v).length ? Object.keys(v).sort().map((k) => `${k}=${v[k]}`).join(',') : '');
const praefix = (vn) => (vn ? `${vn.replace(/[^a-zA-Z0-9=,]/g, '_')}~` : '');
const datei = (vn, seed, name) => path.join(dir(), `${praefix(vn)}${seed}-${name}`);
export const zustandDatei = (vn, seed, tag) => datei(vn, seed, `${tag}.json`);
export const kzDatei = (vn, seed, tag) => datei(vn, seed, `${tag}.kz.json`);
const zeilenDatei = (vn, seed, tag) => datei(vn, seed, `${tag}.zseg.json`);
export const tagDatei = (vn, seed, tag) => datei(vn, seed, `d${tag}.json.gz`);
const fehlerDatei = (vn, seed) => datei(vn, seed, 'fehler.txt');

function schreib(f, text) {
  const tmp = `${f}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
  fs.writeFileSync(tmp, text); fs.renameSync(tmp, f);
}
export const lies = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
export const liesTag = (vn, seed, tag) => { try { return JSON.parse(zlib.gunzipSync(fs.readFileSync(tagDatei(vn, seed, tag)))); } catch { return null; } };
export const fertig = (vn, seed, tag) => fs.existsSync(kzDatei(vn, seed, tag)); // die Kennzahlen werden zuletzt geschrieben

// ---------- Sperren ----------
const lebt = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
function nimm(f) {
  try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); return true; } catch { /* belegt */ }
  const pid = Number(fs.readFileSync(f, { encoding: 'utf8', flag: 'a+' }) || 0); // a+: liest auch, wenn die Datei gerade verschwand
  if (pid && !lebt(pid)) { try { fs.rmSync(f, { force: true }); } catch { /* ein anderer räumt */ } }
  return false;
}
const gib = (f) => { try { fs.rmSync(f, { force: true }); } catch { /* schon weg */ } };
const sperre = (vn, seed) => path.join(dir(), 'sperren', `${praefix(vn)}${seed}.lock`);
const PLAETZE = Math.max(1, Number(process.env.KLEINFELD_KERNE) || os.availableParallelism()); // KLEINFELD_KERNE begrenzt die Rechnenden
export const schlaf = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
function mitPlatz(fn) {
  for (;;) {
    for (let i = 0; i < PLAETZE; i++) {
      const f = path.join(dir(), 'sperren', `platz-${i}`);
      if (nimm(f)) { try { return fn(); } finally { gib(f); } }
    }
    schlaf(50);
  }
}

// ---------- Rechnen ----------
function besterStart(vn, seed, bis) {
  let best = 0;
  try {
    const re = new RegExp(`^${praefix(vn).replace(/[~=,]/g, (c) => `\\${c}`)}${seed}-(\\d+)\\.kz\\.json$`);
    for (const f of fs.readdirSync(dir())) { const m = re.exec(f); if (m && +m[1] <= bis && +m[1] > best) best = +m[1]; }
  } catch { /* leer */ }
  if (best) {
    const s = lies(zustandDatei(vn, seed, best)), kz = lies(kzDatei(vn, seed, best));
    if (s && kz) return { s, kz, tag: best };
  }
  return null;
}
function zaehle(s, kz) {
  const ev = s.events; let i = ev.length - 1;
  while (i >= 0 && ev[i].id > kz.letzte) i--;
  const neu = ev.length - 1 - i, bis = s.nextEventId - 1;
  for (let k = i + 1; k < ev.length; k++) {
    const e = ev[k]; kz.ev[e.type] = (kz.ev[e.type] || 0) + 1; kz.erst[e.type] ??= e.t;
    for (const [name, f] of ZUSATZ) if (f(e)) kz.ev[name] = (kz.ev[name] || 0) + 1;
  }
  kz.verpasst += bis - kz.letzte - neu; kz.letzte = bis;
}
// Zusätzliche Zähler für Ereignisse, die Tests nach ihrem Grund unterscheiden (Name mit Doppelpunkt, damit er keiner Ereignisart gleicht)
const ZUSATZ = [['handlung:gelernt', (e) => e.type === 'handlung' && e.reason.includes(' und hat gelernt: ')]];
const statsVon = (s) => Object.fromEntries(Object.keys(s).filter((k) => k.endsWith('Stats')).sort().map((k) => [k, s[k]]));

// Rechnet (ohne Sperre, das macht der Aufrufer) Startzahl seed mit Variante v bis Tag bis und schreibt die Haltepunkte.
export function rechne(seed, bis, v = null) {
  const vn = variantenName(v);
  if (fertig(vn, seed, bis)) return;
  const start = besterStart(vn, seed, bis), zeilen = ZEILEN(seed, vn);
  let s, kz, tag;
  if (start) ({ s, kz, tag } = start);
  else { s = createState(seed); if (vn) Object.assign((s.settings ??= {}), v); kz = { tag: 0, ev: {}, erst: {}, letzte: 0, verpasst: 0 }; tag = 0; }
  const gesehen = new Set(), seg = [];
  const schluessel = (r) => `${r.t}|${r.turns.map((t) => t.speaker).join(',')}|${r.turns[0]?.text}`;
  if (zeilen) for (const r of s.talks ?? []) gesehen.add(schluessel(r)); // alles, was beim Haltepunkt im Zustand lag, war schon eingesammelt
  let von = tag;
  while (tag < bis) {
    for (let h = 0; h < 24; h++) { advance(s, 60); zaehle(s, kz); }
    tag++;
    if (zeilen) for (const r of s.talks ?? []) {
      const k = schluessel(r); if (gesehen.has(k)) continue; gesehen.add(k);
      r.turns.forEach((t, i) => seg.push({ t: r.t, wer: t.speaker, an: t.listener, text: t.text, i, intent: t.intent, inhalt: t.inhalt ?? null }));
    }
    if (!vn && SEEDS.includes(seed) && tag <= TAEGLICH_BIS) schreib(tagDatei(vn, seed, tag), zlib.gzipSync(JSON.stringify(s), { level: 1 }));
    if (PUNKTE.includes(tag) || tag === bis) {
      kz.tag = tag; kz.stats = statsVon(s); kz.npcs = s.npcs.length;
      if (zeilen) { schreib(zeilenDatei(vn, seed, tag), JSON.stringify({ von, zeilen: seg })); }
      schreib(zustandDatei(vn, seed, tag), JSON.stringify(s));
      schreib(kzDatei(vn, seed, tag), JSON.stringify(kz));
      if (zeilen) { seg.length = 0; von = tag; } // neues Segment ab diesem Haltepunkt (die Kette bleibt lückenlos)
    }
  }
}
// Gesprächszeilen ab Tag 0 bis Tag tag aus den Segmenten; null, wenn die Kette nicht vollständig ist
export function liesZeilen(vn, seed, tag) {
  const teile = [];
  for (let t = tag; t > 0;) { const z = lies(zeilenDatei(vn, seed, t)); if (!z) return null; teile.unshift(z.zeilen); t = z.von; }
  return teile.flat();
}

// Sorgt dafür, dass für alle Startzahlen der Haltepunkt bis existiert. Rechnet selbst mit, verteilt den Rest auf Hilfsfäden
// (einmal je Aufruf) und wartet auf Rechnungen anderer Prozesse. Synchron.
let Worker = null;
export function setzeWorker(W) { Worker = W; }
export function vorbereiten(seeds, bis, v = null, helfer = true) {
  const vn = variantenName(v), offen = () => seeds.filter((seed) => !fertig(vn, seed, bis));
  let o = offen(); if (!o.length) return;
  const n = helfer && Worker ? Math.min(o.length - 1, PLAETZE - 1) : 0;
  for (let i = 0; i < n; i++) new Worker(new URL('./lauf-worker.js', import.meta.url), { workerData: { seeds: o.slice(i + 1).concat(o.slice(0, i + 1)), bis, v } });
  const anfang = Date.now();
  while ((o = offen()).length) {
    for (const seed of o) { const f = lies(fehlerDatei(vn, seed)); if (f) throw new Error(`Lauf ${vn || 'Standard'} ${seed} bis ${bis}: ${f.text}`); }
    let gerechnet = false;
    for (const seed of o) {
      const f = sperre(vn, seed);
      if (!nimm(f)) continue;
      try { mitPlatz(() => rechne(seed, bis, v)); } catch (e) { schreib(fehlerDatei(vn, seed), JSON.stringify({ text: String(e?.stack ?? e) })); throw e; } finally { gib(f); }
      gerechnet = true; break;
    }
    if (!gerechnet) schlaf(100);
    if (Date.now() - anfang > 3 * 3600e3) throw new Error(`Warten auf Läufe ${o} (${vn || 'Standard'}) dauert zu lange`);
  }
}
// Für die Hilfsfäden: arbeitet die Liste ab, nimmt nur freie Startzahlen
export function abarbeiten(seeds, bis, v = null) {
  const vn = variantenName(v);
  for (let runde = 0; runde < 2; runde++) for (const seed of seeds) {
    if (fertig(vn, seed, bis)) continue;
    const f = sperre(vn, seed);
    if (!nimm(f)) continue;
    try { mitPlatz(() => rechne(seed, bis, v)); } catch (e) { schreib(fehlerDatei(vn, seed), JSON.stringify({ text: String(e?.stack ?? e) })); } finally { gib(f); }
  }
}
