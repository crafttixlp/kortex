// Ernten, Sammeln, Angeln, Holzhacken und Vorräte. Alles aus dem Antrieb der Bewohner (Hobby, Beruf, Neugier, Vorsorge nach einem knappen Winter);
// nur Wachstum und Verderb gehören der Natur. n.vorrat = { e: Essen, h: Holz, s: Sorge 0..4 }, drei kleine Zahlen je Bewohner.
// Überschuss (ab 5 Essen) wird zum Gegenstand und geht über die vorhandenen Wege (Geschenk, Tausch, Verkauf) weiter; Freunde teilen im Winter.
import { emit, URHEBER_NATUR } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { addEpisode } from './memory.js';
import { stir } from './inner.js';
import { addItem, MAX_ITEMS } from './village.js';
import { payerOf } from './leben.js';
import { MEAL_COST } from './util.js';
import { jahrAn, zeitInfo, zufall01, jstat, clamp, R2, lebt, tagesDeckel, kindHaft, erwachsen } from './jahr-basis.js';
import { lichtGrenzen, lieblingszeit } from './jahr-zeit.js';
import { QUELLEN, CAP, knapp } from './natur-basis.js';

export const CAP_H = 8;
export const vorratVon = (n) => (n.vorrat ??= { e: 0, h: 0, s: 0 });
export const schuppen = (state) => (state.dinge ?? []).some((d) => d.bau && d.art === 'schuppen');
export const capE = (state) => 6 + (schuppen(state) ? 3 : 0);
const NAME = { garten: 'Gemüse', obst: 'Gemüse', pilze: 'Gemüse', fisch: 'Fisch' };
const TUN = { garten: 'erntet im Garten', obst: 'pflückt Obst', pilze: 'sammelt Pilze', fisch: 'angelt im Teich', holz: 'hackt Holz' };
const MUSSE = ['wander', 'relax', 'hobby'];

// Wie sehr es jemanden zu dieser Quelle zieht (0 = gar nicht): Hobby, Beruf, Neugier, Vorsorge, und wie viel es gerade gibt
function drang(state, n, q, Z) {
  const N = state.natur, V = n.vorrat ?? { e: 0, h: 0, s: 0 }, skill = (id) => (n.hobbies?.[id]?.skill ?? 0) / 100;
  if (N[q] < 1) return 0;
  let m;
  if (q === 'garten') m = 0.25 + 0.6 * skill('gaertnern') + (n.beruf?.art === 'garten' ? 0.3 : 0);
  else if (q === 'obst') m = 0.2 + (n.curious ? 0.1 : 0) + (lieblingszeit(n) === 2 ? 0.1 : 0);
  else if (q === 'pilze') m = 0.15 + (n.curious ? 0.15 : 0);
  else if (q === 'fisch') m = 0.15 + 0.7 * skill('angeln');
  else { if (V.h >= CAP_H) return 0; m = 0.1 + (Z.z >= 2 ? 0.3 : 0) + 0.1 * V.s + (V.h < 2 ? 0.1 : 0); }
  if (q !== 'holz') { m += 0.08 * V.s + (Z.z === 2 ? 0.1 : 0); if (V.e >= capE(state)) m *= 0.3; }
  return m * (0.4 + 0.6 * N[q] / CAP[q]);
}
function grund(state, n, q, Z) {
  const V = n.vorrat, skill = (id) => (n.hobbies?.[id]?.skill ?? 0) >= 25;
  if (V.s > 0) return `sorgt vor, weil im Winter der Vorrat knapp wurde (Essen ${V.e}, Holz ${V.h})`;
  if (Z.z === 2) return 'sammelt in der Erntezeit für die kalten Tage';
  if ((q === 'fisch' && skill('angeln')) || (q === 'garten' && skill('gaertnern'))) return q === 'fisch' ? 'angelt gern und kann es gut' : 'gärtnert gern und kann es gut';
  return n.curious ? 'ist neugierig, was draußen wächst und liegt' : 'hat Zeit und legt gern etwas zurück';
}
// Jede volle Stunde (bei Tageslicht): wer in Muße ist, zieht vielleicht los
export function ernteRunde(state) {
  const Z = zeitInfo(state), [auf, unter] = lichtGrenzen(state), N = state.natur, st = Math.floor(state.t / 60);
  if (!N || Z.hour < auf || Z.hour >= unter) return;
  for (const n of state.npcs) {
    if (!lebt(n) || kindHaft(n) || !MUSSE.includes(n.action) || n.nutzt || n.suche) continue;
    const w = QUELLEN.map((q) => drang(state, n, q, Z)), best = Math.max(...w);
    if (best <= 0 || zufall01('ernte', n.name, st) >= 0.6 * best) continue;
    let x = zufall01('quelle', n.name, st) * w.reduce((a, b) => a + b, 0), i = 0;
    for (; i < QUELLEN.length - 1; i++) { x -= w[i]; if (x <= 0) break; }
    ernte(state, n, QUELLEN[i], Z);
  }
}
function ernte(state, n, q, Z) {
  const N = state.natur, V = vorratVon(n), ueber = q !== 'holz' && V.e >= 5 && (n.items?.length ?? 0) < MAX_ITEMS - 1;
  N[q] = R2(N[q] - 1);
  if (q === 'holz') V.h = Math.min(CAP_H, V.h + 1);
  else if (ueber) addItem(n, { name: NAME[q], from: n.name, made: true, quality: 45, t: state.t });
  else V.e = Math.min(capE(state), V.e + 1);
  jstat(state, q === 'holz' ? 'holz' : 'geerntet'); if (ueber) jstat(state, 'ueberschuss');
  if (tagesDeckel(state, n, 'ernte')) emit(state, { type: 'ernte', actor: n.name, reason: grund(state, n, q, Z), cause: n.lastActionEvent ?? null, text: `${n.name} ${TUN[q]}${ueber ? ' und hat mehr, als der Vorrat fasst' : ''}` });
}

// Mahlzeit bezahlen (step.js): aus dem eigenen Vorrat kostet sie so viel wie sonst (das Geld wird nicht gespart, der Vorrat sichert nur das Essen), im knappen Winter ohne Vorrat mehr
export function mahlzeitPreis(state, p, cost) {
  if (!jahrAn(state)) return cost;
  const V = p.vorrat, Z = zeitInfo(state);
  if (V?.e >= 1 && cost >= MEAL_COST * 0.5) { V.e--; jstat(state, 'ausVorrat'); if (Z.z === 3) jstat(state, 'ausVorratWinter'); return cost; }
  if (Z.z === 3 && state.natur && knapp(state) && erwachsen(p) && cost >= MEAL_COST * 0.5) {
    const W = vorratVon(p); jstat(state, 'teuer');
    if (W.s < 4) { W.s++; if (W.s === 1 && tagesDeckel(state, p, 'sorge')) emit(state, { type: 'vorrat-sorge', actor: p.name, reason: 'musste im Winter teurer essen, weil kaum etwas wächst und der Vorrat fehlte', text: `${p.name} sorgt sich, dass es ohne Vorrat im Winter eng wird` }); }
    return cost * 1.3;
  }
  return cost;
}
export const essVorrat = (state, n) => jahrAn(state) && payerOf(state, n).vorrat?.e >= 1;

// Teilen: wer im Winter nichts mehr hat, bittet einen Freund mit Vorrat; der entscheidet nach Zuneigung und Großzügigkeit
export function teile(state, geber, nehmer, cause) {
  const G = vorratVon(geber), N = vorratVon(nehmer), n = Math.min(2, G.e); G.e -= n; N.e = Math.min(capE(state), N.e + n); N.s = Math.max(0, N.s - 1); jstat(state, 'geteilt');
  const id = emit(state, { type: 'vorrat-teilen', actor: geber.name, about: nehmer.name, cause, reason: `hat selbst genug (Vorrat ${G.e + n}) und ${nehmer.name} nichts mehr`, text: `${geber.name} gibt ${nehmer.name} etwas vom Vorrat ab` });
  adjust(nehmer.rel, geber.name, { affection: 4, trust: 2 }, state.t); adjust(geber.rel, nehmer.name, { affection: 1 }, state.t);
  stir(nehmer, 'dankbarkeit', 30, { about: geber.name, why: `${geber.name} hat vom Vorrat abgegeben`, t: state.t });
  addEpisode(nehmer.mem, { t: state.t, who: [geber.name], kind: 'geschenk', feeling: 35, dim: 'grosszuegig', event: id, text: `${geber.name} hat mir im Winter etwas vom Vorrat abgegeben.` });
  return id;
}
export const gebeAn = (state, nehmer) => state.npcs.filter((o) => o !== nehmer && lebt(o) && erwachsen(o) && o.vorrat?.e >= 3 && peekRelation(o.rel, nehmer.name).affection >= 10 && peekRelation(nehmer.rel, o.name).affection >= 10)
  .sort((a, b) => b.vorrat.e - a.vorrat.e || a.id - b.id)[0] ?? null;
function bitten(state, n, geber, Z) {
  const id = emit(state, { type: 'vorrat-bitte', actor: n.name, about: geber.name, reason: 'hat keinen Vorrat mehr, und es wächst kaum etwas', text: `${n.name} bittet ${geber.name} um etwas vom Vorrat` });
  const aff = peekRelation(geber.rel, n.name).affection;
  if (zufall01('teilen', geber.name, n.name, Z.tag) < clamp(0.35 + aff / 150 + (geber.attitudes?.geben ?? 0) / 200, 0.1, 0.9)) return teile(state, geber, n, id);
  jstat(state, 'abgelehnt');
  return emit(state, { type: 'vorrat-absage', actor: geber.name, about: n.name, cause: id, reason: `braucht den eigenen Vorrat selbst (Vorrat ${geber.vorrat.e})`, text: `${geber.name} kann ${n.name} nichts abgeben` });
}
// Jede volle Stunde im späten Herbst und Winter
export function bittenRunde(state) {
  const Z = zeitInfo(state); if (Z.z < 2 || (Z.z === 2 && Z.inZeit < 3)) return;
  for (const n of state.npcs) {
    const V = n.vorrat; if (!V || !lebt(n) || !erwachsen(n) || V.e >= 1 || V.s < 1 || V.b === Z.tag) continue;
    const g = gebeAn(state, n); if (!g) continue;
    V.b = Z.tag; bitten(state, n, g, Z);
  }
}
// Einmal pro Nacht: Frisches verdirbt (im Sommer schneller, mit Schuppen halb so schnell); mit dem Frühling vergeht die Sorge
export function vorratDaily(state) {
  const Z = zeitInfo(state), p = [0.12, 0.25, 0.08, 0.04][Z.z] * (schuppen(state) ? 0.5 : 1); let erster = null;
  for (const n of state.npcs) {
    const V = n.vorrat; if (!V) continue;
    if (V.e >= 3 && zufall01('verderb', n.name, Z.tag) < p) { V.e--; jstat(state, 'verdorben'); erster ??= n; }
    if (Z.z === 0 && Z.inZeit === 0) V.s = 0;
  }
  if (erster) emit(state, { type: 'vorrat-verdorben', actor: URHEBER_NATUR, about: erster.name, reason: 'Frisches hält sich ohne Kühlung nicht lange', text: `Bei ${erster.name} ist ein Teil des Vorrats verdorben` });
}
export const describeVorrat = (state, n) => (jahrAn(state) && n.vorrat ? [`Vorrat: Essen ${n.vorrat.e}, Holz ${n.vorrat.h}${n.vorrat.s ? `, Sorge vor dem Winter ${n.vorrat.s}` : ''}`] : []);
