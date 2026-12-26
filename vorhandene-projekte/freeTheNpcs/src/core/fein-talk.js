// Gesprächsstoff aus den Feinheiten 13b: eine bemerkte oder vermisste Gewohnheit, ein Andenken, der Wettbewerb vor und nach dem Termin.
// Aus m3-talk2.js aufgerufen (mx3 läuft dann schon). Zufall nur über festen Hash, nie über einen Strom. Jeder Inhalt zeigt auf echten Zustand
// (n.fein.gw, state.fein.andenken, state.fein.wb). Eine Sperrzeit je Sprecher für Gewohnheit und Andenken (n.fein.talkT), eine kürzere für den Wettbewerb (n.fein.wbT).
import { adjust } from './relations.js';
import { stir } from './inner.js';
import { DAY, feinAktiv, zufall01, fn, tagVon, feinStat } from './fein-basis.js';
import { andenkenVon, andenkenById, A as ART } from './andenken.js';
import { gwVon } from './gewohnheit.js';
import { wbThema, WB_ARTEN } from './wettbewerb.js';
import { erwachsen } from './leben.js';

export const FEIN_KINDS = ['gewohnheit', 'andenken', 'wettbewerb'];
export const FEIN_PAUSE = 6 * DAY, WB_TALK_PAUSE = 2 * DAY, ANDENKEN_PAUSE = 14 * DAY;
const tot = (state, name) => !state.npcs.some((n) => n.name === name);

export function feinChoice(state, S, L, intent, a) {
  if (!feinAktiv(state) || !['plaudern', 'erinnerung'].includes(intent) || a < 15 || !erwachsen(S) || !erwachsen(L)) return null;
  const ln = L.name, c = S.fein ?? {}, halb = Math.floor(state.t / (DAY / 2));
  const w = wbThema(state);
  if (w && state.t - (c.wbT ?? -Infinity) >= WB_TALK_PAUSE && zufall01('fein-wb', S.name, ln, w.id, halb) < 0.08) {
    const nach = w.status === 'fertig';
    return { intent, topic: { kind: 'wettbewerb', sub: nach ? 'nach' : 'vor', id: w.id }, reason: `redet mit ${ln} über ${WB_ARTEN[w.art].akk} von ${w.ausr}, ${nach ? 'der gerade zu Ende ging' : 'der bald stattfindet'}` };
  }
  if (state.t - (c.talkT ?? -Infinity) < FEIN_PAUSE) return null;
  const gw = gwVon(state, ln), fragt = c.fragt?.[ln];
  if (fragt != null && state.t - fragt < 2 * DAY && gw.length && zufall01('fein-vermisst', S.name, ln, halb) < 0.5) return { intent, topic: { kind: 'gewohnheit', sub: 'vermisst', wer: ln, i: 0 }, reason: `hat ${ln} um die gewohnte Zeit vermisst und fragt nach` };
  const i = gw.findIndex((g) => g.kennt.includes(S.name));
  if (i >= 0 && zufall01('fein-gw', S.name, ln, tagVon(state) >> 1) < 0.03) return { intent, topic: { kind: 'gewohnheit', sub: 'kennt', wer: ln, i }, reason: `hat bemerkt, dass ${ln} um die gleiche Zeit am gleichen Ort ist, und spricht ${ln} darauf an` };
  for (const an of andenkenVon(state, S.name)) {
    if (state.t - (an.last ?? -Infinity) < ANDENKEN_PAUSE) continue;
    const vomGegenueber = an.von === ln;
    if (zufall01('fein-andenken', S.name, ln, an.id, tagVon(state) >> 1) < (vomGegenueber ? 0.1 : tot(state, an.von) ? 0.06 : 0.04)) return { intent, topic: { kind: 'andenken', id: an.id }, reason: vomGegenueber ? `hat noch ${ART(an.was)} von ${ln} und wollte ${ln} zeigen, wie viel das bedeutet` : `denkt an ${an.von} und erzählt ${ln} von ${ART(an.was)}` };
  }
  return null;
}
export const feinSummary = (t) => (t.topic.kind === 'wettbewerb' ? `mit ${t.listener} über den Wettbewerb geredet` : t.topic.kind === 'gewohnheit' ? (t.topic.sub === 'vermisst' ? `${t.listener} gefragt, wo ${t.listener} um die gewohnte Zeit war` : `${t.listener} auf die feste Gewohnheit angesprochen`) : `${t.listener} von einem Andenken erzählt`);

// Nach dem Gespräch: kleine Wirkung über die bestehenden Wege, die Sperrzeit läuft
export function feinDanach(state, S, L, t) {
  const tp = t.topic, c = fn(S), jetzt = Math.round(state.t);
  if (tp.kind === 'wettbewerb') {
    c.wbT = jetzt; adjust(S.rel, L.name, { familiarity: 0.3 }, state.t); adjust(L.rel, S.name, { familiarity: 0.3 }, state.t); feinStat(state, 'wbGespraech');
    const w = state.fein.wb; if (w && tp.sub === 'nach' && w.sieger === L.name && w.teil.includes(S.name) && S.name !== L.name) adjust(L.rel, S.name, { affection: 0.5 }, state.t); // Glückwunsch an den Sieger
    return;
  }
  c.talkT = jetzt;
  if (tp.kind === 'gewohnheit') {
    adjust(S.rel, L.name, { affection: 0.3, familiarity: 0.5 }, state.t); adjust(L.rel, S.name, { familiarity: 0.5 }, state.t);
    if (tp.sub === 'vermisst') { delete c.fragt?.[L.name]; adjust(L.rel, S.name, { affection: 1 }, state.t); stir(L, 'dankbarkeit', 3, { about: S.name, why: `${S.name} hat gemerkt, dass ich gefehlt habe`, t: state.t }); }
    feinStat(state, 'gwGesprochen'); return;
  }
  const a = andenkenById(state, tp.id); if (!a) return;
  a.n++; a.last = jetzt; a.bindung = Math.min(95, a.bindung + 1);
  if (a.von === L.name) { adjust(L.rel, S.name, { affection: 1 }, state.t); stir(L, 'freude', 4, { about: S.name, why: `${S.name} hebt ${ART(a.was)} von mir auf`, t: state.t }); }
  else { adjust(S.rel, L.name, { familiarity: 0.5 }, state.t); adjust(L.rel, S.name, { familiarity: 0.5 }, state.t); }
  feinStat(state, 'andenkenGesprochen');
}
