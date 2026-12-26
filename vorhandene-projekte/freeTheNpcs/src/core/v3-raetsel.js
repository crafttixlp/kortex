// Vertiefung: Dorfgeheimnis (14d, Mehr Welt). Ein Rätsel zieht sich über Wochen, etwa ein verschwundenes Erbstück oder Lichter am Teich. Ein Bewohner will es wissen,
// ein anderer hat es (aus eigenem Grund) verursacht. Jeder kennt nur einen Teil: die Hinweise liegen bei verschiedenen Bewohnern und wandern in Gesprächen
// (v3-talk.js) und unter Freunden. Wer drei verschiedene Hinweise zusammenträgt, löst es. Einmal pro Nacht, Zufall nur über festen Hash mit der Startzahl.
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { stir } from './inner.js';
import { feel } from './influence.js';
import { addEpisode } from './memory.js';
import { RUF_STEP } from './village.js';
import { erwachsen } from './leben.js';
import { v3Stat, h, clamp, nv, npcByName, sortiert, tagVon, decke, lebendig, STELL } from './v3-basis.js';

const R = STELL.raetsel;
const DINGE = ['die Taschenuhr', 'der Silberlöffel', 'das Medaillon', 'die Pfeife', 'der Wollschal'];
export const RAETSEL_ART = {
  erbstueck: {
    start: (o, d) => `vermisst ${d}, das in der Familie weitergegeben wurde, und will wissen, wo es geblieben ist`,
    titel: (o, d) => `${o} vermisst ${d}`,
    hinweise: (y, d) => [`${y} wurde am Abend des Verschwindens mit einem Päckchen unter dem Arm gesehen`, `${y} hat sich Werkzeug zum Reparieren geliehen`, `${y} hat vor dem Verschwinden gefragt, wo ${d} aufbewahrt wird`, `${y} war kurz vorher zu Besuch und hat ${d} bewundert`],
    loesung: (y, d) => `${y} hat ${d} mitgenommen, um das Stück heimlich zu reparieren und als Überraschung zurückzubringen`,
    wort: ['Taschenuhr-Geschichte', 'eine Geschichte um ein verschwundenes Erbstück, die gut ausgeht'],
  },
  lichter: {
    start: () => 'hat nachts Lichter am Teich gesehen und will wissen, woher das Licht kommt',
    titel: (o) => `${o} sah Lichter am Teich`,
    hinweise: (y) => [`${y} war an diesem Abend nicht zu Hause`, `${y} hat sich eine Laterne ausgeborgt`, `${y} hatte morgens nasse Schuhe`, `${y} hat Fische erwähnt, die nachts besser beißen`],
    loesung: (y) => `${y} geht nachts heimlich mit einer Laterne zum Teich, um in Ruhe zu angeln`,
    wort: ['Teichlicht', 'eine harmlose Erklärung für etwas, das erst rätselhaft wirkt'],
  },
};
const ARTEN = Object.keys(RAETSEL_ART);
const aff = (a, b) => peekRelation(a.rel, b.name).affection;
const kenntLeute = (V) => Object.entries(V.raetsel?.kennt ?? {});
export const kennt = (V, name) => V.raetsel?.kennt?.[name] ?? [];

export function raetselNacht(state) {
  const V = state.v3, tag = tagVon(state);
  if (V.raetsel) { teilen(state, V, tag); loesen(state, V, tag); frist(state, V, tag); return; }
  if (tag - V.raetselT < R.pause || h(state, 'rae', tag) >= R.pro) return;
  const alle = sortiert(state).filter((n) => erwachsen(n) && lebendig(n)); if (alle.length < 4) return;
  const art = ARTEN[Math.floor(h(state, 'rae-art', tag) * ARTEN.length)], rang = (k) => alle.map((n) => ({ n, w: h(state, k, tag, n.name) })).sort((a, b) => a.w - b.w).map((x) => x.n);
  const o = rang('rae-o')[0], y = rang('rae-y').find((n) => n !== o), ding = DINGE[Math.floor(h(state, 'rae-d', tag) * DINGE.length)], A = RAETSEL_ART[art];
  const halter = rang('rae-h').filter((n) => n !== y).slice(0, R.hinweise), txt = A.hinweise(y.name, ding);
  const id = emit(state, { type: 'raetsel', actor: o.name, reason: A.start(o.name, ding), text: A.titel(o.name, ding) });
  V.raetsel = { art, o: o.name, y: y.name, ding, tag, ev: id, hw: halter.map((n, k) => ({ k, bei: n.name, text: txt[k] })), kennt: {} };
  for (const x of V.raetsel.hw) V.raetsel.kennt[x.bei] = [x.k];
  V.raetselT = tag; v3Stat(state, 'raetsel'); stir(o, 'angst', 6, { why: 'ein Rätsel lässt keine Ruhe', t: state.t });
  addEpisode(o.mem, { t: state.t, who: [], kind: 'raetsel', feeling: -10, importance: 6, event: id, text: A.titel(o.name, ding) + '.' });
}
// Ein Hinweis wandert von einem Bewohner zum anderen (im Gespräch oder nachts unter Freunden)
export function hinweisGeben(state, von, an, k, grund) {
  const V = state.v3, R0 = V.raetsel; if (!R0 || !kennt(V, von).includes(k) || kennt(V, an).includes(k)) return false;
  (R0.kennt[an] ??= []).push(k); decke(R0.kennt[an], R.hinweise); v3Stat(state, 'hinweisGeteilt');
  const hw = R0.hw.find((x) => x.k === k); if (!hw) return true;
  const L = npcByName(state, an); if (L) addEpisode(L.mem, { t: state.t, who: [von], kind: 'raetsel', feeling: 4, importance: 4, source: von, certainty: 70, event: R0.ev, text: `${von} hat mir etwas zum Rätsel erzählt: ${hw.text}.` });
  void grund; return true;
}
function teilen(state, V, tag) {
  let n = 0;
  for (const [von, ks] of kenntLeute(V)) {
    if (n >= R.teilenMax) break;
    const S = npcByName(state, von); if (!S || !lebendig(S)) continue;
    for (const L of sortiert(state)) {
      if (L === S || !erwachsen(L) || !lebendig(L) || aff(S, L) < 30 || aff(L, S) < 20) continue;
      const k = ks.find((x) => !kennt(V, L.name).includes(x)); if (k == null || h(state, 'rae-t', tag, von, L.name) >= R.teilenNacht) continue;
      if (hinweisGeben(state, von, L.name, k, 'nachts')) { n++; break; }
    }
  }
}
function loesen(state, V, tag) {
  const r = V.raetsel, noetig = Math.min(R.loesenMin, r.hw.length);
  for (const n of sortiert(state)) {
    const ks = kennt(V, n.name); if (ks.length < noetig || !lebendig(n) || n.name === r.y) continue;
    if (h(state, 'rae-l', tag, n.name) >= (n.curious ? R.loesenCurious : R.loesenSonst)) continue;
    return aufloesen(state, V, n);
  }
}
function aufloesen(state, V, s) {
  const r = V.raetsel, A = RAETSEL_ART[r.art], y = npcByName(state, r.y), o = npcByName(state, r.o); V.raetsel = null;
  decke(V.raetselV, R.verlauf); V.raetselV.push({ art: r.art, tag: r.tag, geloest: tagVon(state), von: s.name, o: r.o, y: r.y, ev: r.ev });
  const id = emit(state, { type: 'raetsel-geloest', actor: s.name, about: r.y, cause: r.ev, reason: `hat die Hinweise aus Gesprächen zusammengesetzt und weiß jetzt, was dahintersteckt`, text: `${s.name} löst das Rätsel: ${A.loesung(r.y, r.ding)}` });
  v3Stat(state, 'raetselGeloest'); feel(s, 6, 'hat ein Rätsel im Dorf gelöst', state.t); stir(s, 'stolz', 10, { why: 'das Rätsel gelöst', t: state.t });
  if (state.ruf?.[s.name]) state.ruf[s.name].tuechtig = clamp(state.ruf[s.name].tuechtig + RUF_STEP / 2, -100, 100);
  if (y && o) {
    const id2 = emit(state, { type: 'raetsel-aufgeklaert', actor: y.name, about: o.name, cause: id, reason: 'will nicht länger schweigen und erklärt, was hinter dem Rätsel steckt', text: `${y.name} klärt das Rätsel um ${o.name} auf` });
    adjust(o.rel, y.name, { trust: 1, affection: 1 }, state.t); adjust(y.rel, o.name, { affection: 0.5, familiarity: 0.5 }, state.t); stir(o, 'freude', 12, { about: y.name, why: 'das Rätsel ist aufgeklärt', t: state.t });
    for (const [nm] of kenntLeute({ raetsel: r })) { const x = npcByName(state, nm); if (x && x !== o && x !== y) addEpisode(x.mem, { t: state.t, who: [y.name, o.name], kind: 'raetsel', feeling: 8, importance: 4, event: id2, text: `Das Rätsel ist gelöst: ${A.loesung(y.name, r.ding)}.` }); }
    addEpisode(o.mem, { t: state.t, who: [y.name], kind: 'raetsel', feeling: 20, importance: 6, event: id2, text: `Das Rätsel ist gelöst: ${A.loesung(y.name, r.ding)}.` });
  }
  (V.fund ??= []).push({ art: r.art, ding: r.ding, tag: tagVon(state), von: r.o, ev: id });
  decke(V.fund, 4);
  nv(s).geloest = (nv(s).geloest ?? 0) + 1;
  wortPraegen(state, V, A.wort, s, id);
}
// Ein Wort wird zum Dorfwort (siehe v3-rede.js, dorfwoerter)
function wortPraegen(state, V, wort, wer, ev) {
  if (V.woerter.some((w) => w.wort === wort[0])) return;
  V.woerter.push({ wort: wort[0], sinn: wort[1], von: wer.name, tag: tagVon(state), ev, kennt: sortiert(state).filter((n) => !(V.neu[n.name] != null)).map((n) => n.name) });
  decke(V.woerter, STELL.rede.maxWoerter);
}
export { wortPraegen };
function frist(state, V, tag) {
  const r = V.raetsel; if (!r || tag - r.tag < R.frist) return;
  const o = npcByName(state, r.o); V.raetsel = null; decke(V.raetselV, R.verlauf); V.raetselV.push({ art: r.art, tag: r.tag, geloest: null, o: r.o, y: r.y, ev: r.ev });
  v3Stat(state, 'raetselVergessen');
  if (o) { emit(state, { type: 'raetsel-vergessen', actor: o.name, cause: r.ev, reason: 'hat lange gesucht, aber keine Spur gefunden, und gibt die Suche auf', text: `${o.name} gibt die Suche auf: ${RAETSEL_ART[r.art].titel(o.name, r.ding)}` }); stir(o, 'trauer', 6, { why: 'das Rätsel bleibt offen', t: state.t }); }
}
export const describeRaetsel = (state, n) => { const r = state.v3?.raetsel; if (!r) return []; const k = kennt(state.v3, n.name); return r.o === n.name ? ['will ein Rätsel lösen: ' + RAETSEL_ART[r.art].titel(n.name, r.ding)] : k.length ? [`kennt ${k.length} von ${r.hw.length} Hinweisen zum Dorfrätsel`] : []; };
