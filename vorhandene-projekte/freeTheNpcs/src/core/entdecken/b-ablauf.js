// Bereich Ablauf (Gewohnheit): Bewohner finden eigene Abfolgen ("nach der Arbeit bummeln am Abend").
// Takt 'wechsel': bei jedem Handlungswechsel wird (vorige Handlung, neue Handlung, Tageszeit) als Erfahrung aufgenommen.
// Wirkung: wer eine Gewohnheit mit gutem Wert kennt und gerade deren erste Handlung ausführt, neigt zur zweiten (bei schlechtem Wert weniger).
import { hourOf } from '../world.js';
import { registriereBereich, wirkendeKonzepte, alsZahlen } from './schicht.js';

export const ABLAUF_AKT = ['eat', 'sleep', 'work', 'social', 'relax', 'hobby', 'wander', 'pflege', 'avoid', 'greet'];
const NACH = ['nach dem Essen', 'nach dem Schlafen', 'nach der Arbeit', 'nach dem Plaudern', 'nach dem Ausruhen', 'nach dem Hobby', 'nach dem Bummeln', 'nach dem Pflegen', 'nach dem Ausweichen', 'nach dem Begrüßen'];
const DANN = ['danach Essen', 'danach Schlafen', 'danach Arbeiten', 'danach Plaudern', 'danach Ausruhen', 'danach das Hobby', 'danach Bummeln', 'danach Pflegen', 'danach Ausweichen', 'danach Begrüßen'];
const ZEIT = ['am Morgen', 'am Tag', 'am Abend', 'in der Nacht'];
const FRAG = ['Mahl', 'Traum', 'Werk', 'Rede', 'Rast', 'Spiel', 'Streif', 'Hilf', 'Flucht', 'Gruß', 'Ess', 'Schlaf', 'Arbeit', 'Plausch', 'Ruh', 'Hobby', 'Bummel', 'Pfleg', 'Weich', 'Willkomm', 'Morgen', 'Tag', 'Abend', 'Nacht'];
const K = ABLAUF_AKT.length;
export const zeitBlock = (t) => { const h = hourOf(t); return h >= 5 && h < 11 ? 0 : h >= 11 && h < 17 ? 1 : h >= 17 && h < 22 ? 2 : 3; };

export function ablaufMerkmale(state, n, neu) {
  const a = ABLAUF_AKT.indexOf(n.action), b = ABLAUF_AKT.indexOf(neu);
  if (a < 0 || b < 0 || a === b) return null;
  const x = new Array(2 * K + 4).fill(0); x[a] = 1; x[K + b] = 1; x[2 * K + zeitBlock(state.t)] = 1;
  return { x };
}
// Aus einem Konzept: erste Handlung, zweite Handlung, Zeitblock oder -1 (nur was klar vorherrscht)
function lies(kon) {
  const p = alsZahlen(kon.p); if (!p.length) return null;
  const top = (von, bis) => { let bi = -1, bv = 0.45; for (let i = von; i < bis; i++) if ((p[i] ?? 0) >= bv) { bv = p[i]; bi = i - von; } return bi; };
  const a = top(0, K), b = top(K, 2 * K), z = top(2 * K, 2 * K + 4);
  return a < 0 || b < 0 ? null : { erst: ABLAUF_AKT[a], dann: ABLAUF_AKT[b], zeit: z };
}
function wirke(state, n, kon, scores) {
  const g = lies(kon); if (!g || n.action !== g.erst || scores[g.dann] == null) return;
  if (g.zeit >= 0 && g.zeit !== zeitBlock(state.t)) return;
  const w = kon.wert ?? 0;
  if (w > 0.15) scores[g.dann] += Math.min(0.07, w * 0.1);
  else if (w < -0.15) scores[g.dann] -= Math.min(0.05, -w * 0.07);
}
registriereBereich({
  id: 'ablauf', art: 'Gewohnheit', mehrzahl: 'Gewohnheiten', takt: 'wechsel', minN: 5,
  namen: [...NACH, ...DANN, ...ZEIT], frag: FRAG,
  merkmale: ablaufMerkmale,
  wahl(state, n, kon, scores) { wirke(state, n, kon, scores); },
  // Nur selbst Erlebtes (die vier stärksten), und nur was nicht schon über 'wahl' (in dieser Stunde wiedererkannt) gewirkt hat
  wahlImmer(state, n, scores) {
    if (!n.entd) return;
    const schon = n.entd.akt ?? [];
    for (const kon of wirkendeKonzepte(state, n, 'ablauf')) if (!schon.includes(kon.id)) wirke(state, n, kon, scores);
  },
  satz: (kon) => `${kon.wort} nenne ich es, wenn bei mir gilt: ${kon.bedeutung}`,
});
