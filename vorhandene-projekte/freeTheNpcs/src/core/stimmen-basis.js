// Etappe 13a (Feinere Kommunikation: Gruppengespräche, Mithören, Briefe und Zettel, Körpersprache): gemeinsame Kleinigkeiten.
// Schalter state.settings.stimmen: 'an' (Standard, auch wenn der Schlüssel fehlt) oder 'aus'. Bei 'aus' kehrt jeder Haken sofort zurück,
// legt nichts an und zieht keinen Zufall: der Verlauf ist bitgleich zu dem ohne diese Etappe. Der Standard 'an' wird weder bei neuen Spielständen noch beim
// Laden alter Stände in die Einstellungen geschrieben (ein fehlender Schlüssel gilt als 'an'), damit die Fingerabdruck-Tests älterer Fassungen unverändert bleiben.
// Die ersten 60 Tage (STM_START) bleiben unberührt (wie beim Lebenslauf 12c): Gruppen, Mithören und Zettel brauchen ein eingelebtes Dorf.
// Zufall nie aus dem Haupt-Strom: entweder fester Hash (zufall01) oder sr()/mitSt() (eigener Strom state.stimmen.rng).
import { fnv, zufall01, clamp, R2 } from './welt-basis.js';

export { zufall01, clamp, R2 };
export const DAY = 1440;
export const STM_START = 60 * DAY + 7 * 60; // die Welt beginnt um 7 Uhr: nach genau 60 Tagen Laufzeit (advance(60 * DAY)) ist noch nichts passiert; davor geschieht nichts: alle Bilanz- und Fingerabdruck-Tests bis 60 Tage laufen bitgleich zu main
export const STM_SALZ = fnv('stimmen-basis'); // fester Hash des Modulnamens, nicht nach Testergebnissen gewählt
// Deckel (Speicher): so viele Einträge behält der Spielstand
export const MAX_GEHOERT = 40, MAX_GRUPPEN = 30, MAX_POST = 40;

export const stimmenAn = (state) => state.settings?.stimmen !== 'aus';
// Laufende Arbeit (nach Gesprächen, nachts): nur mit Schalter und nach der Eingewöhnung
export const stimmenAktiv = (state) => stimmenAn(state) && state.t > STM_START;

// Einstellung anlegen (ohne Zufall): ganz am Ende von createState und im Ladeschritt „< 27“. Schreibt bewusst nichts (siehe oben); state.stimmen entsteht erst nach 60 Tagen.
export function initStimmen(state) { state.settings ??= {}; }
// Dorf-Zustand: nur mit Schalter und nach der Eingewöhnung
export function stZustand(state) {
  if (!stimmenAktiv(state)) return null;
  return (state.stimmen ??= { rng: ((state.seed ?? 1) ^ STM_SALZ) >>> 0, gid: 0, hid: 0, zid: 0, gruppen: [], gehoert: [], post: [], naechste: 0, st: {} });
}
export function sr(state) { // eigener Zufallsstrom (0..1), unabhängig vom Haupt-Strom
  const L = state.stimmen; L.rng = (L.rng + 0x6d2b79f5) >>> 0;
  let t = L.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
// Läuft fn mit dem eigenen Strom als state.rng (für Kern-Funktionen, die rnd(state) ziehen, etwa ein weiteres Gespräch); der Haupt-Strom bleibt, wie er war
export function mitSt(state, fn) {
  const haupt = state.rng; state.rng = state.stimmen.rng;
  try { return fn(); } finally { state.stimmen.rng = state.rng; state.rng = haupt; }
}
export function stStat(state, key, n = 1) { const st = (state.stimmen.st ??= {}); st[key] = (st[key] || 0) + n; return st[key]; }
// Kleiner Zustand je Bewohner (n.stm): Sperrzeiten als Zahlen (Spielminuten)
export const stm = (n) => (n.stm ??= {});
export const seit = (state, n, key) => state.t - (n.stm?.[key] ?? -Infinity);

export const tagVon = (state) => Math.floor(state.t / DAY);
export const lebendig = (n) => !n.reise && !n.tot && !n.dead;
export const schlaeft = (n) => n.action === 'sleep' && !!n.arrived;
export const abstand = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const kuerzer = (s, n = 110) => (s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`);
