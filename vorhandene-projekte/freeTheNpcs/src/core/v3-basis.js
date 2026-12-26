// Vertiefungen Teil 3 (Etappe 14d): Mehr Welt, Mehr Werkzeuge für dich, Feinheiten der Sprache, Technik. Gemeinsame Kleinigkeiten.
// Schalter state.settings.vertiefung3: 'an' (Standard, auch wenn der Schlüssel fehlt) oder 'aus'. Bei 'aus' kehrt jeder Haken sofort zurück,
// legt nichts an und zieht keinen Zufall; der Standard 'an' wird nie in die Einstellungen geschrieben. Beginn erst nach Tag 76 (V3_START).
// Zufall nie aus dem Haupt-Strom: fester Hash mit der Startzahl (h) oder vr() (eigener Strom state.v3.rng).
import { fnv, zufall01, clamp, R2 } from './welt-basis.js';
import { STELL } from './v3-stell.js';

export { zufall01, clamp, R2, STELL };
export const DAY = 1440;
export const V3_START = STELL.start * DAY + 7 * 60; // nach genau 76 Tagen Laufzeit ist noch nichts passiert
export const V3_SALZ = fnv('v3-basis');

export const v3An = (state) => state.settings?.vertiefung3 !== 'aus';
export const v3Aktiv = (state) => v3An(state) && state.t > V3_START;
// Einstellung anlegen (ohne Zufall, schreibt bewusst nichts): ganz am Ende von createState und im Ladeschritt „< 32“
export function initVertiefung3(state) { state.settings ??= {}; }
const neu = (state) => ({ rng: ((state.seed ?? 1) ^ V3_SALZ) >>> 0, seq: 0, st: {}, ev: state.nextEventId ?? 0, bekannt: state.npcs.map((n) => n.name), neu: {}, ung: null, ungT: -99, ungV: [], raetsel: null, raetselT: -99, raetselV: [], trend: null, trendT: -99, moden: [], mus: null, musT: -99, ausT: -99, nachtT: -99, orte: {}, woerter: [], missv: [], karte: [], zeichen: [], zeichenSeq: 0, kartenT: -99 });
export function v3Zustand(state) { // der Zustand des Pakets (entsteht beim ersten Gebrauch nach Tag 76)
  if (!v3Aktiv(state)) return null;
  return (state.v3 ??= neu(state));
}
export function v3Fach(state) { return v3An(state) ? (state.v3 ??= neu(state)) : null; } // für Handlungen des Spielers (Lesezeichen), auch vor Tag 76
export function vr(state) { // eigener Zufallsstrom (0..1)
  const F = state.v3; F.rng = (F.rng + 0x6d2b79f5) >>> 0;
  let t = F.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const h = (state, ...teile) => zufall01('v3', state.seed ?? 1, ...teile); // fester Hash mit der Startzahl: in jedem Dorf anders, nie aus dem Haupt-Strom
export function v3Stat(state, key, n = 1) { const st = (state.v3.st ??= {}); st[key] = (st[key] || 0) + n; return st[key]; }
export const tagVon = (state) => Math.floor(state.t / DAY);
export const npcByName = (state, name) => state.npcs.find((n) => n.name === name) ?? null;
export const sortiert = (state) => [...state.npcs].sort((a, b) => a.id - b.id);
export const nv = (n) => (n.v3 ??= {});
export const decke = (liste, max) => { while (liste.length > max) liste.shift(); return liste; };
export const hat = (n, w) => `${n.trait ?? ''}`.includes(w);
export const lebendig = (n) => !n.tot && !n.dead && !n.reise;
