// Selbst lebende Welt (Etappe 16): gemeinsame Kleinigkeiten. (Die Dateien welt-basis.js und welt-talk.js gehören zu Dinge, Sehen und Hören, Körpergefühl; dieses Paket heißt
// deshalb welt-grund.js, welt-rede.js und so weiter.)
// Schalter state.settings.welt: 'an' (Standard, auch wenn der Schlüssel fehlt) oder 'aus'. Bei 'aus' kehrt jeder Haken sofort zurück, legt nichts an und zieht keinen Zufall;
// der Standard 'an' wird nie in die Einstellungen geschrieben. Beginn erst nach Tag 76 (WELT_START). Zufall nie aus dem Haupt-Strom: fester Hash mit der Startzahl (h)
// oder wr() (eigener Strom state.welt.rng).
import { fnv, zufall01, clamp, R2 } from './welt-basis.js';
import { STELL } from './welt-stell.js';

export { zufall01, clamp, R2, STELL };
export const DAY = 1440;
export const WELT_START = STELL.start * DAY + 7 * 60; // nach genau 76 Tagen Laufzeit ist noch nichts passiert
export const WELT_SALZ = fnv('welt-grund');

export const weltAn = (state) => state.settings?.welt !== 'aus';
export const weltAktiv = (state) => weltAn(state) && state.t > WELT_START;
// Einstellung anlegen (ohne Zufall, schreibt bewusst nichts): ganz am Ende von createState und im Ladeschritt „< 34“
export function initWelt(state) { state.settings ??= {}; }
const neu = (state) => ({ rng: ((state.seed ?? 1) ^ WELT_SALZ) >>> 0, st: {}, seen: state.nextEventId ?? 0, tally: { z: {}, erst: {} }, jahre: [], namen: [], folgen: [], neidT: -99, modus: 'mitleben' });
export function weltZustand(state) { // der Zustand des Pakets (entsteht beim ersten Gebrauch nach Tag 76)
  if (!weltAktiv(state)) return null;
  return (state.welt ??= neu(state));
}
export function weltFach(state) { return weltAn(state) ? (state.welt ??= neu(state)) : null; } // für Handlungen des Spielers (Modus), auch vor Tag 76
export function wr(state) { // eigener Zufallsstrom (0..1)
  const W = state.welt; W.rng = (W.rng + 0x6d2b79f5) >>> 0;
  let t = W.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const h = (state, ...teile) => zufall01('welt', state.seed ?? 1, ...teile); // fester Hash mit der Startzahl: in jedem Dorf anders, nie aus dem Haupt-Strom
export function wStat(state, key, n = 1) { const st = (state.welt.st ??= {}); st[key] = (st[key] || 0) + n; return st[key]; }
export const tagVon = (state) => Math.floor(state.t / DAY);
export const npcByName = (state, name) => state.npcs.find((n) => n.name === name) ?? null;
export const sortiert = (state) => [...state.npcs].sort((a, b) => a.id - b.id);
export const nw = (n) => (n.wl ??= {}); // je Bewohner n.wl (n.welt wäre mit state.welt leicht zu verwechseln)
export const decke = (liste, max) => { while (liste.length > max) liste.shift(); return liste; };
export const lebendig = (n) => !n.tot && !n.dead && !n.reise;
