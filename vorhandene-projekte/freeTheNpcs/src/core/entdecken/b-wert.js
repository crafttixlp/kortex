// Bereich Wert: Was ist einem Bewohner wichtig? Merkmale: normierte Anteile dessen, was gerade da ist (in guten Momenten)
// oder fehlt (in schlechten): Nähe, Sicherheit, Können, Ruhe, Geselligkeit, Freiheit, Wohlstand, Anerkennung, Ziel.
// Nur Felder ohne Gehirn (needs, rel, money, feelings, goal, hobbies). Bemerkt nur bei klar guter oder klar schlechter Laune.
// Ein entdeckter Wert verschiebt passende Handlungen leicht (höchstens +0.06 je Handlung). Rein, ohne Zufall.
import { goalProgress } from '../inner.js';
import { registriereBereich } from './schicht.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const WERT_NAMEN = ['Nähe', 'Sicherheit', 'Können', 'Ruhe', 'Geselligkeit', 'Freiheit', 'Wohlstand', 'Anerkennung', 'Ziel'];
const FRAG = ['Nah', 'Halt', 'Kunst', 'Still', 'Rund', 'Frei', 'Hab', 'Ehr', 'Streb'];
// welche Handlungen ein Wert stärkt
const WIRKT = [['social', 'greet'], ['work', 'eat'], ['hobby'], ['relax'], ['social'], ['wander', 'relax'], ['work'], ['work', 'hobby'], ['work']];
export const WERT_GRENZE = 0.06, KLARE_LAUNE = 30;

export function wertRoh(state, n) {
  const m = n.mood ?? 0; if (Math.abs(m) < KLARE_LAUNE) return null;
  const nd = n.needs ?? {}, f = n.feelings ?? {};
  const leute = state.npcs.filter((o) => o !== n && !o.tot && !o.dead && Math.hypot(o.x - n.x, o.y - n.y) < 70);
  let liebste = 0; for (const o of leute) liebste = Math.max(liebste, n.rel?.[o.name]?.affection ?? 0);
  let koennen = 0; for (const h of Object.values(n.hobbies ?? {})) koennen = Math.max(koennen, h.skill ?? 0);
  const frei = n.action === 'relax' || n.action === 'hobby' || n.action === 'wander';
  const r = [
    liebste / 80,
    clamp((n.money ?? 0) / 200, 0, 1) * 0.6 + ((nd.hunger ?? 50) >= 60 ? 0.4 : 0) - (n.gesund?.krank ? 0.4 : 0),
    clamp(koennen / 100, 0, 1) * (n.action === 'hobby' ? 1 : 0.6),
    leute.length === 0 && (nd.energy ?? 50) >= 50 ? 0.5 + (nd.fun ?? 50) / 200 : 0,
    clamp(leute.length / 3, 0, 1) * clamp((nd.social ?? 50) / 100, 0, 1),
    frei ? clamp((nd.fun ?? 50) / 100, 0, 1) : 0,
    (n.money ?? 0) / 300,
    ((f.stolz ?? 0) + (f.dankbarkeit ?? 0)) / 60,
    n.goal ? 0.3 + goalProgress(state, n) * 0.7 : 0,
  ].map((v) => clamp(v, 0, 1));
  const lage = m > 0 ? r : r.map((v) => 1 - v), top = Math.max(...lage, 0.4); // schlechte Momente: was fehlt
  return { x: lage.map((v) => clamp(v / top, 0, 1)) };
}
registriereBereich({
  id: 'wert', art: 'Wert', g: 'm', mehrzahl: 'Werte', namen: WERT_NAMEN, frag: FRAG, minN: 6, takt: 'stunde', max: 3,
  merkmale: wertRoh,
  wertung: (state, n) => ((n.mood ?? 0) >= 0 ? 0.6 : -0.6),
  wahl(state, n, kon, scores, k) {
    if (state.t - k.t > 60 || Math.abs(kon.wert) < 0.1) return;
    const d = {};
    for (const i of kon.merk ?? []) for (const a of WIRKT[i] ?? []) d[a] = (d[a] ?? 0) + WERT_GRENZE * clamp(k.s / 3, 0.3, 1);
    for (const [a, v] of Object.entries(d)) if (scores[a] > 0) scores[a] += Math.min(WERT_GRENZE, v);
  },
  satz: (kon) => `${kon.wort} ist mir wichtig, wenn es um ${kon.bedeutung} geht`,
});
