// Gemeinsame Hilfen für Tests, die Zahlen über mehrere Startzahlen mitteln.
// Alle Läufe kommen aus einem gemeinsamen, zwischengespeicherten Satz (tests/laeufe.js): je Startzahl (und Variante der Einstellungen)
// wird genau einmal gerechnet, auch über Testprozesse hinweg, verteilt auf alle Kerne. Haltepunkte liegen unter
// node_modules/.cache/kleinfeld/<Prüfsumme von src/core>; jede Änderung am Kern macht den Speicher kalt.
//
// run(seed, days) gibt den vollen Zustand nach days Tagen (gemeinsam, nur lesen; zum Weiterlaufen clone()).
// kennzahlen(seed, days, variante) gibt nur die Zusammenfassung (Ereigniszahlen über den ganzen Lauf, *Stats), ohne den Zustand zu laden.
// breit(days, variante) sind die Kennzahlen über BREIT (Startzahlen 1–24): der gemeinsame Satz für Bilanztests. Statistische Aussagen
// werden dort als Anteil, Rate oder Mittel geprüft (gleich streng wie vorher über wenige Startzahlen, aber mit kleinerem Zufallsfehler).
// jeLauf(seeds, days, f, variante) wendet f auf jeden vollen Zustand an, ohne alle Zustände zugleich im Speicher zu halten.
import { createState, advance } from '../src/core/sim.js';
import { Worker } from 'node:worker_threads';
import { DAY, SEEDS, rechne, vorbereiten, setzeWorker, variantenName, zustandDatei, kzDatei, lies, liesTag, liesZeilen } from './laeufe.js';

export { DAY, SEEDS };
setzeWorker(Worker);
export const BREIT = Array.from({ length: 24 }, (_, i) => i + 1); // gemeinsamer breiter Satz für Bilanztests
export const BREIT40 = Array.from({ length: 40 }, (_, i) => i + 1); // für seltene Ereignisse (wenige je Dorf)
export const seedsBis = (n) => Array.from({ length: n }, (_, i) => i + 1);

const cache = new Map(); // "Variante|Startzahl:Tage" -> Zustand
const kzCache = new Map();

// Voller Zustand; Variante v (z. B. { jahr: 'aus' }) wird nach createState in state.settings gesetzt
export function lauf(seed, days, v = null) {
  const vn = variantenName(v), key = `${vn}|${seed}:${days}`;
  if (cache.has(key)) return cache.get(key);
  vorbereiten(!vn && SEEDS.includes(seed) ? [seed, ...SEEDS.filter((x) => x !== seed)] : [seed], days, v); // die Startzahlen 1–6 werden fast immer zusammen gebraucht
  const s = lies(zustandDatei(vn, seed, days));
  if (!s) throw new Error(`Lauf ${vn || 'Standard'} ${seed} bis ${days} fehlt im Zwischenspeicher`);
  cache.set(key, s);
  return s;
}

// run(seed, days, onDay): mit onDay läuft der Haken über jeden Tag 1..days (aus gespeicherten Tageszuständen, ohne neu zu rechnen)
// Wie bisher setzt ein späterer Aufruf mit Haken für dieselbe Startzahl fort: run(s, 60, f) und danach run(s, 150, f) rufen f für
// die Tage 1–60 und dann 61–150 (nicht noch einmal ab Tag 1); ein Aufruf mit weniger Tagen beginnt wieder bei Tag 1.
const hakenBis = new Map();
export function run(seed, days, onDay = null) {
  if (!onDay) return lauf(seed, days);
  const ab = (hakenBis.get(seed) ?? 0) < days ? (hakenBis.get(seed) ?? 0) + 1 : 1;
  hakenBis.set(seed, days);
  if (SEEDS.includes(seed) && days <= 240) {
    vorbereiten([seed], days);
    for (let d = ab; d <= days; d++) {
      const snap = liesTag('', seed, d);
      if (!snap) throw new Error(`Tageszustand ${d} für Startzahl ${seed} fehlt`);
      onDay(snap, d);
    }
    return lauf(seed, days);
  }
  const s = createState(seed); // andere Startzahlen: im Prozess rechnen
  for (let d = 1; d <= days; d++) { advance(s, DAY); if (d >= ab) onDay(s, d); }
  return s;
}

export function runAll(days, seeds = SEEDS, v = null) {
  vorbereiten(seeds, days, v);
  return seeds.map((seed) => lauf(seed, days, v));
}

export function kennzahlen(seed, days, v = null) {
  const vn = variantenName(v), key = `${vn}|${seed}:${days}`;
  if (kzCache.has(key)) return kzCache.get(key);
  vorbereiten([seed], days, v);
  const kz = lies(kzDatei(vn, seed, days));
  if (!kz) throw new Error(`Kennzahlen ${vn || 'Standard'} ${seed} bis ${days} fehlen`);
  kzCache.set(key, kz);
  return kz;
}
export function breit(days, v = null, seeds = BREIT) {
  vorbereiten(seeds, days, v);
  return seeds.map((seed) => kennzahlen(seed, days, v));
}
// f(state, seed) für jeden Lauf; die Zustände werden nur gelesen, nicht im Prozess behalten (außer sie liegen schon im Speicher)
export function jeLauf(seeds, days, f, v = null) {
  vorbereiten(seeds, days, v);
  const vn = variantenName(v);
  return seeds.map((seed) => f(cache.get(`${vn}|${seed}:${days}`) ?? lies(zustandDatei(vn, seed, days)), seed));
}
// Ereignisse einer Art über den ganzen Lauf (nicht nur die im Protokoll behaltenen)
export const ereignisse = (kz, ...typen) => typen.reduce((a, t) => a + (kz.ev[t] ?? 0), 0);

// Alle Gesprächszeilen eines Laufs, Tag für Tag eingesammelt (state.talks hält nur die letzten 40 Gespräche).
const zeilenCache = new Map();
export function gespraechsZeilen(seed, days) {
  const key = `${seed}:${days}`;
  if (zeilenCache.has(key)) return zeilenCache.get(key);
  let out = null;
  if (SEEDS.includes(seed)) { vorbereiten([seed], days); out = liesZeilen('', seed, days); }
  if (!out) {
    const s = createState(seed), gesehen = new Set(); out = [];
    for (let d = 0; d < days; d++) {
      advance(s, DAY);
      for (const r of s.talks ?? []) {
        const k = `${r.t}|${r.turns.map((t) => t.speaker).join(',')}|${r.turns[0]?.text}`;
        if (gesehen.has(k)) continue; gesehen.add(k);
        r.turns.forEach((t, i) => out.push({ t: r.t, wer: t.speaker, an: t.listener, text: t.text, i, intent: t.intent, inhalt: t.inhalt ?? null }));
      }
    }
  }
  zeilenCache.set(key, out);
  return out;
}
export const clone = (s) => structuredClone(s);
export { rechne };

export const sum = (xs) => xs.reduce((a, b) => a + b, 0);
export const mean = (xs) => (xs.length ? sum(xs) / xs.length : 0);
export const median = (xs) => { const v = [...xs].sort((a, b) => a - b), m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
// Mittel mit Standardfehler über Dörfer (für die Kommentare zu Messungen)
export const mittelSE = (xs) => { const m = mean(xs), n = xs.length; const sd = n > 1 ? Math.sqrt(sum(xs.map((x) => (x - m) ** 2)) / (n - 1)) : 0; return { m, se: n ? sd / Math.sqrt(n) : 0, n }; };
// Verhältnis zweier Summen über Dörfer mit Standardfehler (Delta-Methode, Dorf als Einheit)
export const quoteSE = (zaehler, nenner) => {
  const n = zaehler.length, Z = sum(zaehler), N = sum(nenner), r = N ? Z / N : 0, nm = N / n;
  const res = zaehler.map((z, i) => z - r * nenner[i]), v = n > 1 ? sum(res.map((x) => x * x)) / (n - 1) : 0;
  return { r, se: nm ? Math.sqrt(v / n) / nm : 0, n };
};

// Schalter der Pakete, die erst nach Tag 60 beginnen (ab Etappe 13), in Gruppen nach gemeinsamem Ausgangsstand. Ein Fingerabdruck-Test eines
// Pakets ("'aus' ist bitgleich zum Stand davor") muss die anderen Pakete derselben Gruppe und alle späteren Gruppen ebenfalls abschalten, weil
// der Fingerabdruck vom Stand vor ihnen stammt. Neue Pakete tragen sich hier ein (gleichzeitig gebaute in dieselbe Gruppe).
export const SPAETE_SCHALTER = [['stimmen', 'feinheiten'], ['zusammen', 'vertiefung1', 'vertiefung2', 'vertiefung3'], ['erwachen', 'welt'], ['tiefe']];
export function andereAus(s, name) {
  const g = SPAETE_SCHALTER.findIndex((gr) => gr.includes(name));
  const gesetzt = SPAETE_SCHALTER.slice(g).flat().filter((k) => k !== name && s.settings[k] === undefined);
  for (const k of gesetzt) s.settings[k] = 'aus';
  return () => { for (const k of gesetzt) delete s.settings[k]; };
}
// Le-Entscheid 26.11.2026: ältere Einzelfall-Prüfungen (feste Startzahl, feste Person) laufen ohne die später gebauten Pakete (ab Etappe 14),
// damit ein verschobener Verlauf sie nicht kippt. Die neuen Pakete haben eigene Prüfungen.
export const OHNE_NEUE = Object.fromEntries(SPAETE_SCHALTER.slice(1).flat().map((k) => [k, 'aus']));
export function neuereAus(s) { for (const k in OHNE_NEUE) if (s.settings[k] === undefined) s.settings[k] = 'aus'; return s; }
