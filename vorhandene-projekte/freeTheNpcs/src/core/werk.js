// Kunst und Werke: Wer in Zeichnen, Musizieren, Backen oder Gärtnern viel kann, schafft aus eigenem Antrieb ein Werk (Bild, Lied, Rezept)
// mit Urheber und Qualität. Andere sehen oder hören es und urteilen nach eigenem Geschmack: Lob bringt Ansehen, Spott verletzt; beides
// wird zum Gesprächsthema. W.werke: [{ id, art, titel, urheber, q, t, ev, urteile: [[Name, 'lob' | 'spott' | 'kuehl', t]] }] (höchstens 10, je Werk höchstens 8 Urteile).
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { stir } from './inner.js';
import { feel } from './influence.js';
import { addEpisode } from './memory.js';
import { talentOf, levelOf } from './hobbies.js';
import { likes, spreadRuf } from './village.js';
import { wissenZustand, wstat, zufall01, clamp, lebt, erwachsen, npcOf, deckel, DAY, MAX_WERKE } from './wissen-basis.js';
import { hobbyLabel } from './buch.js';

const ART = { zeichnen: 'bild', musizieren: 'lied', backen: 'rezept', gaertnern: 'rezept' };
const WORT = { bild: 'ein Bild', lied: 'ein Lied', rezept: 'ein Rezept' }, GUT = { bild: 'Zeichnung', lied: 'Lied', rezept: 'Kuchen' };
const TITEL = {
  bild: ['Der stille Teich', 'Morgenlicht über dem Platz', 'Das Dorf im Schnee', 'Blumen am Fenster', 'Der alte Steg', 'Abend im Park'],
  lied: ['Abendlied', 'Das Lied vom Teich', 'Marktplatzmelodie', 'Wiegenlied für den Winter', 'Erntetanz', 'Lied vom langen Weg'],
  rezept: ['Apfelkuchen nach Hausart', 'Kräutersuppe', 'Gemüsepfanne vom Herbst', 'Honigbrot', 'Wintereintopf', 'Beerenkompott'],
};
const PAUSE = 8 * DAY, MAX_URTEILE = 8;
export const werkWort = (art) => WORT[art];

export function werkSchaffen(state, W, T) {
  if (W.werke.length >= MAX_WERKE) deckel(W.werke, MAX_WERKE - 1); // das älteste Werk verblasst, ein neues darf entstehen
  for (let i = 0; i < state.npcs.length; i++) {
    const n = state.npcs[(i + T) % state.npcs.length];
    if (!lebt(n) || !erwachsen(n) || n.reise || state.t - (W.letzte[`w:${n.name}`] ?? -Infinity) < PAUSE) continue;
    const k = Object.entries(n.hobbies ?? {}).filter(([id, r]) => ART[id] && r.tries > 0 && r.skill >= 55).sort((a, b) => b[1].skill - a[1].skill || (a[0] < b[0] ? -1 : 1))[0];
    if (!k) continue;
    const [id, r] = k;
    if (zufall01('werk', n.name, T) >= 0.03 + 0.1 * (r.skill - 55) / 45 + (n.curious ? 0.03 : 0)) continue;
    return schaffen(state, W, n, id, r, T);
  }
}
function schaffen(state, W, n, id, r, T) {
  const art = ART[id], q = clamp(Math.round(r.skill * 0.75 + talentOf(n, id) * 20 + 10 * (zufall01('wq', n.name, T) - 0.5)), 10, 100), liste = TITEL[art];
  const w = { id: ++W.nid, art, titel: liste[Math.floor(zufall01('wtitel', n.name, T) * liste.length)], urheber: n.name, q, t: Math.round(state.t), ev: null, urteile: [] };
  w.ev = emit(state, { type: 'kunstwerk', actor: n.name, cause: n.lastActionEvent ?? null, reason: `kann ${hobbyLabel(id)} richtig gut (Können ${Math.round(r.skill)}) und will etwas Eigenes schaffen`, text: `${n.name} schafft ${WORT[art]}: „${w.titel}“ (${levelOf(q).label})` });
  W.werke.push(w); W.letzte[`w:${n.name}`] = state.t; wstat(state, 'werke'); wstat(state, `werk-${art}`);
  stir(n, 'stolz', 30, { why: `hat „${w.titel}“ geschaffen`, t: state.t }); feel(n, 8, `hat „${w.titel}“ geschaffen`, state.t);
  addEpisode(n.mem, { t: state.t, who: [], kind: 'werk-kunst', feeling: 45, dim: 'tuechtig', event: w.ev, text: `Ich habe ${WORT[art]} geschaffen: „${w.titel}“.` });
  return w;
}
// Geschmack und Urteil: halb Güte, halb persönlicher Geschmack, ein wenig Zuneigung zum Urheber (0..1)
export const urteilWert = (n, w) => 0.5 * (w.q / 100) + 0.35 * likes(n, GUT[w.art]) + 0.15 * clamp((peekRelation(n.rel, w.urheber).affection + 20) / 100, 0, 1);

export function werkUrteile(state, W, T) {
  for (const w of W.werke) {
    if (state.t - w.t > 8 * DAY || w.urteile.length >= MAX_URTEILE) continue;
    let n0 = 0;
    for (const n of state.npcs) {
      if (n0 >= 2) break;
      if (!lebt(n) || n.reise || n.name === w.urheber || w.urteile.some((u) => u[0] === n.name) || zufall01('urteil', n.name, w.id, T) >= 0.4) continue;
      n0++; urteilen(state, W, n, w);
    }
  }
}
function urteilen(state, W, n, w) {
  const v = urteilWert(n, w), u = npcOf(state, w.urheber), aff = peekRelation(n.rel, w.urheber).affection;
  const art = v >= 0.6 ? 'lob' : v <= 0.4 && (zufall01('spott', n.name, w.id) < 0.6 || aff < 0 || (n.grudge ?? 1) > 1) ? 'spott' : 'kuehl';
  w.urteile.push([n.name, art, Math.round(state.t)]);
  if (art === 'kuehl') return wstat(state, 'kuehl');
  const lob = art === 'lob', geschmack = likes(n, GUT[w.art]) >= 0.5 ? 'trifft den eigenen Geschmack' : 'ist gut gemacht';
  const id = emit(state, { type: lob ? 'werk-lob' : 'werk-spott', actor: n.name, about: w.urheber, cause: w.ev, reason: lob ? `findet „${w.titel}“ gelungen: ${geschmack}` : `findet „${w.titel}“ misslungen und passt nicht zum eigenen Geschmack`, text: lob ? `${n.name} lobt „${w.titel}“ von ${w.urheber}` : `${n.name} spottet über „${w.titel}“ von ${w.urheber}` });
  wstat(state, art);
  if (u) {
    adjust(u.rel, n.name, { affection: lob ? 1.5 : -2.5, familiarity: 1 }, state.t); adjust(n.rel, u.name, { affection: lob ? 1.5 : -1, familiarity: 1 }, state.t);
    if (lob) stir(u, 'stolz', 15, { about: n.name, why: `${n.name} lobt „${w.titel}“`, t: state.t }); else { stir(u, 'aerger', 15, { about: n.name, why: `${n.name} spottet über „${w.titel}“`, t: state.t }); stir(u, 'trauer', 8, { about: n.name, why: 'das Werk wurde verspottet', t: state.t }); feel(u, -4, `${n.name} spottet über „${w.titel}“`, state.t); }
  }
  const l = state.npcs.filter((o) => o !== n && o.name !== w.urheber && lebt(o) && !o.reise).sort((x, y) => peekRelation(n.rel, y.name).affection - peekRelation(n.rel, x.name).affection)[0];
  if (l) spreadRuf(state, { teller: n.name, listener: l.name, about: w.urheber, dim: 'tuechtig', sign: lob ? 1 : -1 }, id); // Ansehen oder Spott spricht sich herum (village.js: der einzige Weg zum Ruf)
}
