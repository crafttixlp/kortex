// Gesprächsstoff aus den Vertiefungen 14c: eine bemerkte stille Sorge, Heimweh, Lebenstraum, Angst, Geschmack, Aberglaube, eine Ursprungsgeschichte, ein falscher Verdacht.
// Aus m3-talk2.js aufgerufen. Zufall nur über festen Hash, nie über einen Strom. Jeder Inhalt zeigt auf echten Zustand (n.v2, state.v2, state.glaube); eine Sperrzeit je Sprecher (n.v2.talkT).
import { adjust } from './relations.js';
import { relieve, stir } from './inner.js';
import { v2Aktiv, DAY, zufall01, nv, tagVon, npcByName } from './v2-basis.js';
import { ANGST_ART, TRAUM_ART } from './v2-innen.js';
import { living } from './glaube.js';
import { erwachsen } from './leben.js';

export const V2_KINDS = ['vertiefung'];
export const V2_PAUSE = 7 * DAY;

export function v2Choice(state, S, L, intent, a) {
  if (!v2Aktiv(state) || !state.v2 || !['plaudern', 'erinnerung', 'klagen'].includes(intent) || a < 15 || !erwachsen(S) || !erwachsen(L)) return null;
  const c = S.v2; if (!c || state.t - (c.talkT ?? -Infinity) < V2_PAUSE) return null;
  const ln = L.name, tag = tagVon(state), h = (k, p) => zufall01('v2-talk', k, S.name, ln, tag >> 1) < p, T = (sub, extra, reason) => ({ intent, topic: { kind: 'vertiefung', sub, ...extra }, reason });
  if (L.v2?.sorge?.bem === S.name && h('sorge', 0.3)) return T('sorge', { wer: ln }, `hat gemerkt, dass ${ln} etwas belastet, und fragt behutsam nach`);
  if (state.v2.neu?.[S.name] != null && (c.heim ?? 0) >= 15 && h('heim', 0.2)) return T('heimweh', {}, `hat Heimweh und erzählt ${ln} vom früheren Zuhause`);
  const v = state.v2.verdacht.find((x) => x.opfer === S.name && x.status === 'offen'); if (v && a >= 30 && h('verdacht', 0.25)) return T('verdacht', { id: v.id }, `wird zu Unrecht verdächtigt und vertraut sich ${ln} an`);
  if (c.traum && h('traum', 0.05)) return T('traum', {}, `hat einen großen Wunsch und erzählt ${ln} davon`);
  if (c.aengste?.length && a >= 30 && h('angst', 0.04)) return T('angst', { art: c.aengste[0] }, `vertraut ${ln} an, wovor die Angst besteht`);
  const b = living(state).find((x) => (x.followers[S.name] ?? 0) >= 40 && x.followers[ln] != null); if (b && h('legende', 0.08)) return T('legende', { id: b.id }, `erzählt ${ln}, wie der gemeinsame Glaube entstanden ist`);
  if (c.aber && h('aber', 0.05)) return T('aber', {}, `erzählt ${ln} von einem kleinen Aberglauben`);
  if (c.geschmack && L.v2?.geschmack && h('geschmack', 0.05)) return T('geschmack', { wer: ln }, `plaudert mit ${ln} über Lieblingsessen und Musik`);
  return null;
}
export const v2Summary = (t) => ({ sorge: `${t.listener} auf eine stille Sorge angesprochen`, heimweh: `${t.listener} vom früheren Zuhause erzählt`, verdacht: `${t.listener} erzählt, zu Unrecht verdächtigt zu werden`, traum: `${t.listener} vom Lebenstraum erzählt`, angst: `${t.listener} eine Angst anvertraut`, legende: `${t.listener} die Ursprungsgeschichte des Glaubens erzählt`, aber: `${t.listener} von einem Aberglauben erzählt`, geschmack: `mit ${t.listener} über den Geschmack geredet` }[t.topic.sub]);

// Nach dem Gespräch: kleine Wirkung über die bestehenden Wege, die Sperrzeit läuft
export function v2Danach(state, S, L, t) {
  const tp = t.topic, c = nv(S), jetzt = Math.round(state.t); c.talkT = jetzt;
  switch (tp.sub) {
    case 'sorge': if (L.v2?.sorge) L.v2.sorge.bem = 'gesprochen'; relieve(L, 'einsamkeit', 0.2); adjust(L.rel, S.name, { trust: 1.5, affection: 1 }, state.t); adjust(S.rel, L.name, { familiarity: 1 }, state.t); break;
    case 'heimweh': relieve(S, 'einsamkeit', 0.2); adjust(L.rel, S.name, { affection: 0.5, familiarity: 1 }, state.t); adjust(S.rel, L.name, { familiarity: 1, trust: 0.5 }, state.t); break;
    case 'verdacht': adjust(L.rel, S.name, { trust: 1 }, state.t); adjust(S.rel, L.name, { trust: 1 }, state.t); break;
    case 'angst': adjust(S.rel, L.name, { trust: 1 }, state.t); adjust(L.rel, S.name, { familiarity: 0.5 }, state.t); stir(S, 'dankbarkeit', 2, { about: L.name, why: `${L.name} hat zugehört`, t: state.t }); break;
    case 'legende': { const b = living(state).find((x) => x.id === tp.id); if (b && b.followers[L.name] != null) b.followers[L.name] = Math.min(100, b.followers[L.name] + 1); adjust(L.rel, S.name, { familiarity: 0.5 }, state.t); break; }
    case 'geschmack': if (S.v2?.geschmack?.essen === L.v2?.geschmack?.essen) { adjust(S.rel, L.name, { affection: 0.4 }, state.t); adjust(L.rel, S.name, { affection: 0.4 }, state.t); } adjust(S.rel, L.name, { familiarity: 0.5 }, state.t); adjust(L.rel, S.name, { familiarity: 0.5 }, state.t); break;
    default: adjust(S.rel, L.name, { familiarity: 0.5 }, state.t); adjust(L.rel, S.name, { familiarity: 0.5 }, state.t);
  }
}
void ANGST_ART; void TRAUM_ART; void npcByName;
