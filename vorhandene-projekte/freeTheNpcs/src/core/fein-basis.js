// Feinheiten (Etappe 13b: Macken und Gewohnheiten, Dinge mit Bedeutung, Gewissen, Wettbewerbe, mehrere Spieler): gemeinsame Kleinigkeiten.
// Schalter state.settings.feinheiten: 'an' (Standard, auch wenn der Schlüssel fehlt) oder 'aus'. Bei 'aus' kehrt jeder Haken sofort zurück,
// legt nichts an und zieht keinen Zufall. Der Standard 'an' wird nie in die Einstellungen geschrieben (ein fehlender Schlüssel gilt als 'an'),
// damit die bestehenden Fingerabdruck-Tests unverändert bleiben. Die ersten 60 Tage (FEIN_START) bleiben unberührt: Gewohnheiten, Andenken,
// Gewissen und Wettbewerbe brauchen Zeit und Erlebtes. Mehrere Spieler (mitspieler.js) brauchen diese Wartezeit nicht.
// Zufall nie aus dem Haupt-Strom: entweder fester Hash (zufall01) oder fr() (eigener Strom state.fein.rng, nur für das Ergebnis eines Wettbewerbs).
import { fnv, zufall01, clamp, R2 } from './welt-basis.js';

export { zufall01, clamp, R2 };
export const DAY = 1440;
export const FEIN_START = 60 * DAY + 7 * 60; // wie beim Lebenslauf: alle Bilanztests bis 60 Tage laufen bitgleich zu main
export const FEIN_SALZ = fnv('fein-basis'); // fester Hash des Modulnamens, nicht nach Testergebnissen gewählt

export const feinAn = (state) => state.settings?.feinheiten !== 'aus';
// Laufende Arbeit (nachts, stündlich, im Gespräch): nur mit Schalter und nach der Eingewöhnung
export const feinAktiv = (state) => feinAn(state) && state.t > FEIN_START;

// Einstellung anlegen (ohne Zufall): ganz am Ende von createState und im Ladeschritt „< 28“. Schreibt bewusst nichts (siehe oben);
// der Zustand state.fein entsteht erst nach 60 Tagen, state.spieler erst mit dem ersten weiteren Spieler.
export function initFeinheiten(state) { state.settings ??= {}; }
// Dorf-Zustand: nur mit Schalter und nach der Eingewöhnung
export function feinZustand(state) {
  if (!feinAktiv(state)) return null;
  return (state.fein ??= { rng: ((state.seed ?? 1) ^ FEIN_SALZ) >>> 0, aseq: 0, andenken: [], ae: 0, gseq: 0, gc: 0, gk: 0, wseq: 0, wb: null, wbHist: [], wbLetzt: null, halb: -1, st: {} });
}
export function fr(state) { // eigener Zufallsstrom (0..1), unabhängig vom Haupt-Strom
  const F = state.fein; F.rng = (F.rng + 0x6d2b79f5) >>> 0;
  let t = F.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function feinStat(state, key, n = 1) { const st = (state.fein.st ??= {}); st[key] = (st[key] || 0) + n; return st[key]; }

export const tagVon = (state) => Math.floor(state.t / DAY);
export const npcByName = (state, name) => state.npcs.find((n) => n.name === name) ?? null;
export const sortiert = (state) => [...state.npcs].sort((a, b) => a.id - b.id);
// Je Bewohner ein kleiner eigener Zustand (nur nach der Eingewöhnung angelegt)
export const fn = (n) => (n.fein ??= {});
// Höchstens ein Eintrag je Schlüssel in der Liste behalten: die ältesten gehen zuerst
export const decke = (liste, max) => { while (liste.length > max) liste.shift(); return liste; };
