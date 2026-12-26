// Lebenslauf 12c (Humor und Spitznamen, Charakterwandel, Tod und Erbe, Rückblick, Regie): gemeinsame Kleinigkeiten.
// Schalter state.settings.lebenslauf: 'an' (Standard, auch wenn der Schlüssel fehlt) oder 'aus'. Bei 'aus' kehrt jeder Haken sofort zurück,
// legt nichts an und zieht keinen Zufall. Unterschalter state.settings.tod ('an'|'aus'): bei 'aus' altert und stirbt niemand (nur wirksam, wenn lebenslauf an ist).
// Der Standard 'an' wird weder bei neuen Spielständen noch beim Laden alter Stände in die Einstellungen geschrieben (ein fehlender Schlüssel gilt als 'an'),
// damit die bestehenden Fingerabdruck-Tests (die Einstellungen und Spielstände alter Fassungen vergleichen) unverändert bleiben. Die ersten 60 Tage (LL_START) bleiben unberührt: Insiderwitze und Wandel brauchen Zeit.
// Zufall nie aus dem Haupt-Strom: entweder fester Hash (zufall01) oder lr() (eigener Strom state.ll.rng, nur für Regie-Eingriffe).
import { fnv, zufall01, clamp, R2 } from './welt-basis.js';

export { zufall01, clamp, R2 };
export const DAY = 1440;
export const LL_START = 60 * DAY; // zweieinhalb Spieljahre Eingewöhnung: Insiderwitze und Wandel brauchen Zeit, und alle Bilanztests bis 60 Tage laufen bitgleich zu main
export const LL_SALZ = fnv('leben-basis'); // fester Hash des Modulnamens, nicht nach Testergebnissen gewählt

export const lebenslaufAn = (state) => state.settings?.lebenslauf !== 'aus';
export const todAn = (state) => state.settings?.tod !== 'aus';
// Laufende Arbeit (nachts, im Gespräch): nur mit Schalter und nach der Eingewöhnung
export const lebenAktiv = (state) => lebenslaufAn(state) && state.t > LL_START;

// Einstellung anlegen (ohne Zufall): ganz am Ende von createState und im Ladeschritt „< 26“. Schreibt bewusst nichts (siehe oben); der Zustand state.ll entsteht erst nach 60 Tagen.
export function initLebenslauf(state) { state.settings ??= {}; }
// Dorf-Zustand: nur mit Schalter. auch = true: schon in den ersten 60 Tagen (Regie)
export function llZustand(state, auch = false) {
  if (!lebenslaufAn(state) || (!auch && state.t <= LL_START)) return null;
  return (state.ll ??= { rng: ((state.seed ?? 1) ^ LL_SALZ) >>> 0, witze: [], wseq: 0, regie: 0, st: {} });
}
export function lr(state) { // eigener Zufallsstrom (0..1), unabhängig vom Haupt-Strom
  const L = state.ll; L.rng = (L.rng + 0x6d2b79f5) >>> 0;
  let t = L.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
// Läuft fn mit dem eigenen Strom als state.rng (für Kern-Funktionen, die rnd(state) ziehen); der Haupt-Strom bleibt, wie er war
export function mitLL(state, fn) {
  const haupt = state.rng; state.rng = state.ll.rng;
  try { return fn(); } finally { state.ll.rng = state.rng; state.rng = haupt; }
}
export function llStat(state, key, n = 1) { const st = (state.ll.st ??= {}); st[key] = (st[key] || 0) + n; return st[key]; }

export const tagVon = (state) => Math.floor(state.t / DAY);
export const spieljahr = (state) => Math.floor(tagVon(state) / (state.jahrTage ?? 24)) + 1;
export const npcByName = (state, name) => state.npcs.find((n) => n.name === name) ?? null;
export const tot = (state, name) => (state.verstorbene ?? []).find((v) => v.name === name) ?? null;
export const sortiert = (state) => [...state.npcs].sort((a, b) => a.id - b.id);
