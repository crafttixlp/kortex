// Vertiefungen Teil 2 (Etappe 14c): Taktiken, Innenleben, Geld, Macht, Glaube, Lebenswege, Recht, Kultur. Gemeinsame Kleinigkeiten.
// Schalter state.settings.vertiefung2: 'an' (Standard, auch wenn der Schlüssel fehlt) oder 'aus'. Bei 'aus' kehrt jeder Haken sofort zurück,
// legt nichts an und zieht keinen Zufall; der Standard 'an' wird nie in die Einstellungen geschrieben. Die ersten 60 Tage (V2_START) bleiben unberührt.
// Zufall nie aus dem Haupt-Strom: fester Hash (zufall01) oder vr() (eigener Strom state.v2.rng).
import { fnv, zufall01, clamp, R2 } from './welt-basis.js';

export { zufall01, clamp, R2 };
export const DAY = 1440;
export const V2_START = 60 * DAY + 7 * 60; // wie FEIN_START: Läufe bis 60 Tage bleiben bitgleich
export const V2_SALZ = fnv('v2-basis');

export const v2An = (state) => state.settings?.vertiefung2 !== 'aus';
export const v2Aktiv = (state) => v2An(state) && state.t > V2_START;
// Einstellung anlegen (ohne Zufall, schreibt bewusst nichts): ganz am Ende von createState und im Ladeschritt „< 31“
export function initVertiefung2(state) { state.settings ??= {}; }
export function v2Zustand(state) {
  if (!v2Aktiv(state)) return null;
  return (state.v2 ??= { rng: ((state.seed ?? 1) ^ V2_SALZ) >>> 0, seq: 0, st: {}, ev: state.nextEventId ?? 0, bekannt: state.npcs.map((n) => n.name), neu: {}, hilfe: {}, fuehrer: null, stille: null, rat: [], stil: {}, verdacht: [], hueter: {}, saga: {}, marke: null, bund: [], zusagen: [] });
}
export function vr(state) { // eigener Zufallsstrom (0..1)
  const F = state.v2; F.rng = (F.rng + 0x6d2b79f5) >>> 0;
  let t = F.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function v2Stat(state, key, n = 1) { const st = (state.v2.st ??= {}); st[key] = (st[key] || 0) + n; return st[key]; }
export const tagVon = (state) => Math.floor(state.t / DAY);
export const npcByName = (state, name) => state.npcs.find((n) => n.name === name) ?? null;
export const sortiert = (state) => [...state.npcs].sort((a, b) => a.id - b.id);
export const nv = (n) => (n.v2 ??= {});
export const decke = (liste, max) => { while (liste.length > max) liste.shift(); return liste; };
export const hat = (n, w) => `${n.trait ?? ''}`.includes(w);
