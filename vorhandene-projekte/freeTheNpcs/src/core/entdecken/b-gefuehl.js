// Bereich Gefühl: Bewohner finden eigene Mischgefühle. Merkmale: die acht Gefühle (n.feelings, 0..1) plus gute und schlechte Laune.
// Bemerkt wird nur, wenn ein Gefühl deutlich da ist (≥ 0.25) und ein zweites mitschwingt (≥ 0.10), also etwas Gemischtes. (Früher: zwei
// Gefühle ≥ 0.35 gleichzeitig; das kam im normalen Spiel nie vor, das stärkste Gefühl lag in 10 Tagen bei höchstens 0.5.)
// Wiedererkannt wirkt ein gutes Mischgefühl leicht nach (kleine Freude, höchstens 2 Punkte). Rein, ohne Zufall.
import { FEELINGS, stir } from '../inner.js';
import { registriereBereich } from './schicht.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const GEFUEHL_NAMEN = ['froh', 'traurig', 'zornig', 'bang', 'stolz', 'einsam', 'dankbar', 'neidisch', 'gut gelaunt', 'missmutig'];
const FRAG = ['Froh', 'Gram', 'Zorn', 'Bang', 'Stolz', 'Öd', 'Dank', 'Neid', 'Hoch', 'Grau'];
const STARK = 0.25, ZWEITES = 0.1, GUT = [0, 4, 6, 8], SCHLECHT = [1, 2, 3, 5, 7, 9];

export function gefuehlRoh(state, n) {
  const f = n.feelings; if (!f) return null;
  const mood = clamp((n.mood ?? 0) / 100, -1, 1);
  return { x: [...FEELINGS.map((k) => clamp((f[k] ?? 0) / 100, 0, 1)), Math.max(0, mood), Math.max(0, -mood)] };
}
registriereBereich({
  id: 'gefuehl', art: 'Gefühl', g: 'n', mehrzahl: 'Gefühle', namen: GEFUEHL_NAMEN, frag: FRAG, minN: 6, takt: 'stunde',
  merkmale: gefuehlRoh,
  bemerkt(x) { const f = x.slice(0, 8).sort((a, b) => b - a); return f[0] >= STARK && f[1] >= ZWEITES; },
  wertung(state, n, x) {
    const s = (ix) => ix.reduce((a, i) => a + (x[i] ?? 0), 0);
    return clamp((s(GUT) - s(SCHLECHT)) / 1.5, -1, 1);
  },
  erkannt(state, n, kon, nahe) {
    if (kon.wert <= 0.1) return;
    const s = clamp(kon.wert * nahe * 2.5, 0, 2); if (s < 0.3) return;
    stir(n, 'freude', s, { about: kon.wort, why: `kennt das Gefühl „${kon.wort}“ (${kon.bedeutung})`, t: state.t });
  },
  satz: (kon) => `${kon.wort} nenne ich das Gefühl, wenn es ${kon.bedeutung} zugleich ist`,
});
