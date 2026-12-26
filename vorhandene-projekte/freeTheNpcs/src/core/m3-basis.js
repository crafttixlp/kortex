// Menschlicher, Teil 3: gemeinsame Kleinigkeiten (Schalter, eigener Zufallsstrom, Zähler, feste Auswahl ohne Zufall, Namen).
// Importiert nichts Schweres. Zufall nur über mx3 (eigener dritter Strom, state.m3.rng): so bleibt die Zahlenfolge der anderen Teile unberührt.
import { withX } from './util.js';

export const DAY = 1440;
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const DU = 'Du';

const fnv = (s) => { let h = 0x811c9dc5; for (const c of `${s}`) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193); return h >>> 0; };
export const M3_SALZ = fnv('m3-basis'); // fester Hash des Modulnamens, nicht nach Testergebnissen gewählt
export const hash = fnv;
// Feste Auswahl aus einer Liste ohne Zufall (gleicher Schlüssel, gleiche Wahl)
export const waehle = (liste, key) => liste[fnv(key) % liste.length];

// Schalter: state.settings.menschlich3 'an' (Standard) oder 'aus'. Ohne state.m3 (alter Stand mit 'aus') läuft ebenfalls nichts.
export const an = (state) => state.settings?.menschlich3 === 'an' && !!state.m3;

let inM3 = false;
export function mx3(state, fn) {
  if (inM3) return fn(); // verschachtelt: läuft im selben Strom weiter (wie mx in m2-basis.js), sonst zöge der innere Aufruf dieselben Zahlen wie der äußere danach
  return withX(state, () => {
    const x = state.rng, m = state.m3; state.rng = (m.rng ??= ((state.seed ?? 1) ^ M3_SALZ) >>> 0); inM3 = true;
    try { return fn(); } finally { inM3 = false; m.rng = state.rng; state.rng = x; }
  });
}

export function stat(state, key, n = 1) { const st = (state.m3.stats ??= {}); st[key] = (st[key] || 0) + n; return st[key]; }
export function sub(state, group, key, n = 1) { const st = ((state.m3.stats ??= {})[group] ??= {}); st[key] = (st[key] || 0) + n; return st[key]; }
export const tageSeit = (state, t) => (state.t - t) / DAY;
export const m3of = (n) => n.m3;
export const lebt = (state, name) => name === DU || state.npcs.some((o) => o.name === name);
