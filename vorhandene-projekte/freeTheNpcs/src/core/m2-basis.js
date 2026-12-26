// Menschlicher, Teil 2: gemeinsame Kleinigkeiten (Zähler, Wirkungsmeldung, Namen). Importiert nichts Schweres.
import { withX } from './util.js';

export const DAY = 1440;
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Salz des dritten Stroms: fester Hash (FNV-1a) des Modulnamens, nicht nach Testergebnissen gewählt.
const salz = (name) => { let h = 0x811c9dc5; for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193); return h >>> 0; };
export const M2_SALZ = salz('m2-basis');

// Eigener Zufallsstrom (state.m2rng, aus der Startzahl abgeleitet) innerhalb von withX: So bleibt die Zahlenfolge der anderen Teile im zweiten Strom unberührt.
let inM2 = false;
export function mx(state, fn) {
  if (inM2) return fn(); // verschachtelt: läuft im selben Strom weiter (wie withX), sonst zöge der innere Aufruf dieselben Zahlen wie der äußere danach
  return withX(state, () => {
    const x = state.rng; state.rng = (state.m2rng ??= ((state.seed ?? 1) ^ M2_SALZ) >>> 0); inM2 = true;
    try { return fn(); } finally { inM2 = false; state.m2rng = state.rng; state.rng = x; }
  });
}

// Zähler für Bericht und Tests, weil das Protokoll begrenzt ist
export function m2stat(state, key, n = 1) { const st = (state.m2Stats ??= {}); st[key] = (st[key] || 0) + n; return st[key]; }
export function m2sub(state, group, key, n = 1) { const st = ((state.m2Stats ??= {})[group] ??= {}); st[key] = (st[key] || 0) + n; return st[key]; }

// Eine Eigenheit hat gewirkt: wird gezählt, je Bewohner und Art höchstens einmal pro Stunde
export function wirkt(state, n, id) {
  const w = ((n.m2 ??= {}).wk ??= {});
  if (state.t - (w[id] ?? -Infinity) < 60) return false;
  w[id] = state.t; m2sub(state, 'marotte', id); return true;
}

// Zähler mit Stundenpause je Bewohner (die Bewertung läuft oft: nur zählen, wenn es etwas Neues ist)
export function stundeStat(state, n, key) {
  const w = ((n.m2 ??= {}).wk ??= {});
  if (state.t - (w[key] ?? -Infinity) < 60) return;
  w[key] = state.t; m2stat(state, key);
}

// Beste Handlung eines Satzes von Nutzenwerten
export function bestOf(s) { let b = 'wander', v = -1; for (const k in s) if (s[k] > v) { v = s[k]; b = k; } return b; }

// Was jemand (vermutlich) gerade will: Schlüssel und Klartext
export const WILL = {
  ruhe: 'Ruhe haben', gesellschaft: 'Gesellschaft suchen', arbeit: 'arbeiten', hilfe: 'Hilfe brauchen', versoehnung: 'sich versöhnen',
  streit: 'Streit suchen', essen: 'etwas essen', nichts: 'nichts Besonderes', ueberraschung: 'etwas Neues ausprobieren', tratsch: 'über andere reden',
};
