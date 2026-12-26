// Bereich Brauch: Bewohner bemerken, dass sich das Dorf wiederkehrend gleich trifft (Wochentag, Tageszeit, Ort, Rundengröße).
// Nur wenn mindestens 3 andere Bewohner im Umkreis von 90 sind. Wirkung: ein bekannter guter Brauch zieht zur Runde ('social').
import { PLACES, dayOf, hourOf } from '../world.js';
import { registriereBereich, wirkendeKonzepte, alsZahlen } from './schicht.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const UMKREIS = 90, MIN_RUNDE = 3, TAGE = ['montags', 'dienstags', 'mittwochs', 'donnerstags', 'freitags', 'samstags', 'sonntags'];
const ORTE = Object.keys(PLACES);
const zeit = (t) => { const h = hourOf(t); return h >= 5 && h < 11 ? 0 : h >= 11 && h < 17 ? 1 : h >= 17 && h < 22 ? 2 : 3; };
const imOrt = (p, x, y) => x >= p.x - 30 && x <= p.x + p.w + 30 && y >= p.y - 30 && y <= p.y + p.h + 30;
export function brauchMerkmale(state, n) {
  const nahe = state.npcs.filter((o) => o !== n && !o.tot && !o.dead && o.action !== 'sleep' && Math.hypot(o.x - n.x, o.y - n.y) < UMKREIS).length;
  if (nahe < MIN_RUNDE) return null;
  const x = new Array(11 + ORTE.length + 1).fill(0); x[dayOf(state.t)] = 1; x[7 + zeit(state.t)] = 1;
  const o = ORTE.findIndex((k) => imOrt(PLACES[k], n.x, n.y)); if (o >= 0) x[11 + o] = 1;
  x[11 + ORTE.length] = clamp((nahe - 2) / 6, 0, 1);
  return { x };
}
const top = (p, von, bis) => { let bi = -1, bv = 0.45; for (let i = von; i < bis; i++) if ((p[i] ?? 0) >= bv) { bv = p[i]; bi = i - von; } return bi; };
registriereBereich({
  id: 'brauch', art: 'Brauch', g: 'm', mehrzahl: 'Bräuche', minN: 5,
  namen: [...TAGE, 'am Morgen', 'am Tag', 'am Abend', 'in der Nacht', ...ORTE.map((k) => `bei ${PLACES[k].label}`), 'in großer Runde'],
  frag: ['Mont', 'Dienst', 'Mitt', 'Donner', 'Frei', 'Sams', 'Sonn', 'Früh', 'Mittag', 'Abend', 'Nacht', ...ORTE.map((k) => PLACES[k].label.replace(/[^A-Za-zÄÖÜäöü]/g, '').slice(0, 6)), 'Runde'],
  merkmale: brauchMerkmale,
  wahlImmer(state, n, scores) {
    if (!n.entd || scores.social == null) return;
    let best = 0;
    for (const kon of wirkendeKonzepte(state, n, 'brauch')) {
      if ((kon.wert ?? 0) <= 0.15) continue;
      const p = alsZahlen(kon.p), d = top(p, 0, 7), z = top(p, 7, 11);
      if ((d < 0 && z < 0) || (d >= 0 && d !== dayOf(state.t)) || (z >= 0 && z !== zeit(state.t))) continue;
      best = Math.max(best, Math.min(0.08, kon.wert * 0.12));
    }
    scores.social += best;
  },
  satz: (kon) => `${kon.wort} nenne ich es, wenn sich das Dorf trifft: ${kon.bedeutung}`,
});
