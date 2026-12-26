// Bereich Ort: eigene Plätze, unabhängig von den festen Orten. Position als weiche Stützstellen (Dreiecksfunktionen über Welt-
// breite und -höhe) plus Tag/Nacht. Bemerkt wird nur, wenn der Bewohner angekommen ist und die Laune klar vom Üblichen abweicht.
import { W, H, hourOf } from '../world.js';
import { registriereBereich, kenntKonzepte, wirkendeKonzepte, alsZahlen } from './schicht.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const STUETZ = 6, MOOD_SCHWELLE = 25;
const NX = ['am westlichen Rand', 'im Westen', 'westlich der Mitte', 'östlich der Mitte', 'im Osten', 'am östlichen Rand'];
const NY = ['im hohen Norden', 'im Norden', 'nördlich der Mitte', 'südlich der Mitte', 'im Süden', 'im tiefen Süden'];
const FX = ['Westrand', 'West', 'Mittwest', 'Mitteost', 'Ost', 'Ostrand'], FY = ['Nordhöh', 'Nord', 'Mittnord', 'Mittsüd', 'Süd', 'Südtief'];
const mitte = (i, g) => (i / (STUETZ - 1)) * g;
const weich = (v, g) => { const br = g / (STUETZ - 1); return Array.from({ length: STUETZ }, (_, i) => Math.max(0, 1 - Math.abs(v - mitte(i, g)) / br)); };
export function ortMerkmale(state, n) {
  if (!n.arrived || Math.abs(n.mood ?? 0) < MOOD_SCHWELLE) return null;
  const h = hourOf(state.t), tag = h >= 7 && h < 20;
  return { x: [...weich(n.x, W), ...weich(n.y, H), tag ? 1 : 0, tag ? 0 : 1] };
}
// Ort aus einem Prototyp zurückrechnen (gewichteter Schwerpunkt der Stützstellen)
function schwerpunkt(p) {
  const ax = p.slice(0, STUETZ), ay = p.slice(STUETZ, 2 * STUETZ), sx = ax.reduce((a, b) => a + b, 0), sy = ay.reduce((a, b) => a + b, 0);
  if (sx <= 0 || sy <= 0) return null;
  return [Math.round(ax.reduce((a, v, i) => a + v * mitte(i, W), 0) / sx), Math.round(ay.reduce((a, v, i) => a + v * mitte(i, H), 0) / sy)];
}
registriereBereich({
  id: 'ort', art: 'Ort', g: 'm', mehrzahl: 'Orte', minN: 5,
  namen: [...NX, ...NY, 'bei Tag', 'bei Nacht'], frag: [...FX, ...FY, 'Tag', 'Nacht'],
  merkmale: ortMerkmale,
  wertung: (state, n) => clamp((n.mood ?? 0) / 60, -1, 1),
  entdeckt(state, n, kon) { kon.xy = schwerpunkt(alsZahlen(kon.p)) ?? [Math.round(n.x), Math.round(n.y)]; },
  wahlImmer(state, n, scores) {
    if (!n.entd || (n.mood ?? 0) > -15) return;
    let best = 0;
    for (const kon of wirkendeKonzepte(state, n, 'ort')) if (kon.xy && kon.wert > 0.15) best = Math.max(best, Math.min(0.06, kon.wert * 0.08));
    if (best <= 0) return;
    if (scores.relax != null) scores.relax += best; else if (scores.wander != null) scores.wander += best;
  },
  satz: (kon) => `${kon.wort} nenne ich meinen Platz, ${kon.bedeutung}`,
});
// Eigene Plätze eines Bewohners für Ansichten: [{ wort, x, y, wert }]
export function eigeneOrte(state, n) {
  return kenntKonzepte(state, n, 'ort').filter((k) => Array.isArray(k.xy)).map((k) => ({ wort: k.wort, x: k.xy[0], y: k.xy[1], wert: k.wert }));
}
