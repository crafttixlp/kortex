// Bereich Bedürfnis: Bewohner entdecken EIGENE Bedürfnisse jenseits von Hunger, Schlaf, Geselligkeit und Spaß.
// Merkmale beschreiben die Lage in Momenten, in denen es deutlich besser geht als sonst (Ort, allein oder unter Leuten, Tageszeit,
// Wetter, Tätigkeit). Aus einer stabilen Häufung wird ein Konzept; der Erfinder bekommt einen Dauerzustand
//   n.entd.bed[konId] = { pegel: 0..1, was: Handlungsschlüssel, tag: letzter Tag der Mahnung }
// Der Pegel wächst stündlich (in merkmale), sinkt, wenn die Lage wieder erlebt wird (erkannt). Unbefriedigt zieht er die stillende
// Handlung (wahlImmer, bis +0.1) und drückt ab 0.8 einmal am Tag leicht aufs Gemüt. Rein, ohne Zufall.
import { hourOf, PLACES, HOMES, dayNo } from '../world.js';
import { stir } from '../inner.js';
import { registriereBereich, wohlJetzt, entdeckenAn } from './schicht.js';

const R2 = (v) => Math.round(v * 100) / 100 + 0;
export const BED_NAMEN = ['am Markt', 'im Park', 'zu Hause', 'allein', 'unter Leuten', 'früh am Tag', 'am Abend', 'draußen', 'bei schönem Wetter', 'beim Bummeln', 'beim Ausruhen', 'beim Tüfteln', 'im Gespräch', 'bei der Arbeit'];
const FRAG = ['Markt', 'Grün', 'Heim', 'Allein', 'Leut', 'Früh', 'Abend', 'Luft', 'Sonn', 'Bummel', 'Ruh', 'Tüft', 'Plausch', 'Werk'];
// Welche Handlung stillt es? (je Merkmal); Tätigkeiten (ab Index 9) haben Vorrang
const WAS = ['social', 'wander', 'relax', 'relax', 'social', 'wander', 'relax', 'wander', 'wander', 'wander', 'relax', 'hobby', 'social', 'work'];
export const BED_STEIGT = 0.02, BED_SINKT = 0.3, BED_MAHN = 0.8, BED_BONUS = 0.1, GUT_ABSTAND = 0.15; // GUT_ABSTAND war 0.25 (kam in 1446 Messungen 5-mal vor, nie ein Konzept); 0.2 brachte in der Probe noch keins
const innen = (p, x, y) => x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h;
const speicher = (n) => (n.entd ??= { w: null, b: {} });

// Nur der Takt-Aufruf (merkmale) lässt die Zeit laufen: Pegel wächst, Vergleichswert für „deutlich besser als sonst“ gleitet
function stundeFort(n, t) {
  const e = speicher(n), std = Math.floor(t / 60);
  if (e.bedStd === std) return false; e.bedStd = std;
  for (const b of Object.values(e.bed ?? {})) b.pegel = R2(Math.min(1, b.pegel + BED_STEIGT));
  return true;
}
export function bedRoh(state, n) {
  if (!entdeckenAn(state)) return null;
  const e = speicher(n), neueStunde = stundeFort(n, state.t), w = wohlJetzt(n), basis = e.bw ?? w;
  if (neueStunde) e.bw = R2(basis * 0.97 + w * 0.03);
  if (w - basis < GUT_ABSTAND) return null; // nur Momente, in denen es deutlich besser geht als sonst
  const h = hourOf(state.t), art = state.wetter?.art ?? '', a = n.action;
  const nahe = state.npcs.filter((o) => o !== n && !o.tot && !o.dead && Math.hypot(o.x - n.x, o.y - n.y) < 70).length;
  const daheim = a === 'sleep' || HOMES.some((H) => innen({ x: H.x - 20, y: H.y - 20, w: H.w + 40, h: H.h + 40 }, n.x, n.y));
  const drinnen = daheim || (a === 'work' && n.arrived);
  return { x: [
    innen(PLACES.platz, n.x, n.y) ? 1 : 0, innen(PLACES.park, n.x, n.y) ? 1 : 0, daheim ? 1 : 0, nahe === 0 ? 1 : 0, nahe >= 2 ? 1 : 0,
    h >= 5 && h < 11 ? 1 : 0, h >= 17 && h < 23 ? 1 : 0, drinnen ? 0 : 1, art === 'sonnig' && !drinnen ? 1 : 0,
    a === 'wander' ? 1 : 0, a === 'relax' ? 1 : 0, a === 'hobby' ? 1 : 0, a === 'social' ? 1 : 0, a === 'work' ? 1 : 0,
  ] };
}
const stillt = (merk = []) => WAS[merk.find((j) => j >= 9) ?? merk[0]] ?? 'wander';

registriereBereich({
  id: 'beduerfnis', art: 'Bedürfnis', g: 'n', mehrzahl: 'Bedürfnisse', namen: BED_NAMEN, frag: FRAG, minN: 6, max: 2, takt: 'stunde',
  merkmale: bedRoh,
  wertung: () => 0.6, // gewählt wurden nur Momente, in denen es besser ging
  bemerkt: (x) => x.filter((v) => v >= 0.5).length >= 2,
  entdeckt(state, n, kon) {
    if (!entdeckenAn(state)) return;
    const e = speicher(n); e.bed ??= {};
    if (Object.keys(e.bed).length >= 2) return;
    e.bed[kon.id] = { pegel: 0.2, was: stillt(kon.merk), tag: 0 };
  },
  erkannt(state, n, kon, nahe) {
    const b = n.entd?.bed?.[kon.id]; if (!b) return;
    const war = b.pegel; b.pegel = R2(Math.max(0, b.pegel - BED_SINKT * Math.max(0.5, nahe)));
    if (war >= 0.5) stir(n, 'freude', Math.min(2, (war - b.pegel) * 4), { about: kon.wort, why: `findet wieder, was „${kon.wort}“ meint`, t: state.t });
  },
  wahlImmer(state, n, scores) {
    if (!entdeckenAn(state)) return;
    for (const [id, b] of Object.entries(n.entd?.bed ?? {})) {
      const kon = state.entdeckungen?.[id]; if (!kon || !kon.kenner[n.name]) continue;
      if (scores[b.was] > 0) scores[b.was] += R2(Math.min(BED_BONUS, b.pegel * BED_BONUS));
      if (b.pegel > BED_MAHN && b.tag !== dayNo(state.t)) {
        b.tag = dayNo(state.t);
        stir(n, b.was === 'social' ? 'einsamkeit' : 'aerger', 2, { about: kon.wort, why: `vermisst ${kon.wort}`, t: state.t });
      }
    }
  },
  nacht(state, n) {
    for (const id of Object.keys(n.entd?.bed ?? {})) if (!state.entdeckungen?.[id]?.kenner[n.name]) delete n.entd.bed[id];
  },
  satz: (kon) => `${kon.wort} brauche ich, ${kon.bedeutung}`,
});
