// Gesprächsstoff aus der Tiefe des Erlebens (Etappe 16): eine Frage ohne richtige Antwort unter Vertrauten (Philosophie) und das Ansprechen eines Tabus durch ein Kind, einen
// Zugezogenen oder einen Mutigen. Aus m3-talk2.js aufgerufen. Beide Themen sind selten, kommen nie bei der Absicht „plaudern“ (dort würden sie ältere Themen verdrängen)
// und haben eine Sperrzeit je Sprecher. Jeder Inhalt zeigt auf echten Zustand (n.tief.hal, state.tief.tabu). Zufall nur über festen Hash mit der Startzahl.
import { peekRelation } from './relations.js';
import { erwachsen } from './leben.js';
import { tiefAktiv, h, tn, tagVon, tiefStat, STELL } from './tief-basis.js';
import { FRAGEN, haltungVon, philoGespraech } from './tief-philo.js';
import { tabuWahl, tabuBruch } from './tief-tabu.js';

export const TIEF_KINDS = ['tiefe'];
const STIL = ['frage', 'erinnerung', 'klagen'];

export function tiefChoice(state, S, L, intent, a) {
  if (!tiefAktiv(state) || !state.tief || !STIL.includes(intent) || a < 10) return null;
  const c = tn(S); if (state.t - (c.tT ?? -Infinity) < STELL.talkPause * 1440) return null;
  const ln = L.name, tag = tagVon(state), p = (k, w) => h(state, 'talk', k, S.name, ln, tag >> 1) < w, T = (sub, extra, reason) => ({ intent, topic: { kind: 'tiefe', sub, ...extra }, reason });
  const t = tabuWahl(state, S, L); // Kinder, Zugezogene und Mutige (nicht jeder Zuhörer ist erwachsen: Kinder dürfen ahnungslos fragen)
  if (t && p('tabu', 0.5)) return T('tabu', { thema: t.thema }, `weiß nicht oder will nicht wissen, dass man im Dorf über ${t.thema} nicht spricht, und fragt ${ln} danach`);
  if (!erwachsen(S) || !erwachsen(L)) return null;
  const r = peekRelation(S.rel, ln), r2 = peekRelation(L.rel, S.name);
  if (a >= STELL.philo.naehe && r.trust >= STELL.philo.vertrauen && r2.trust >= STELL.philo.vertrauen && p('philo', STELL.philo.gespraech)) return T('philo', { frage: haltungVon(S)?.frage ?? FRAGEN[Math.floor(h(state, 'f2', S.name, ln, tag) * FRAGEN.length)] }, `vertraut ${ln} und will mit ${ln} über eine Frage reden, auf die es keine richtige Antwort gibt`);
  return null;
}
export const tiefSummary = (t) => ({ philo: `mit ${t.listener} über eine Frage ohne richtige Antwort geredet`, tabu: `${t.listener} auf ein Thema angesprochen, über das im Dorf geschwiegen wird` }[t.topic.sub]);
export function tiefDanach(state, S, L, t, cause) {
  const tp = t.topic; tn(S).tT = state.t;
  if (tp.sub === 'philo') philoGespraech(state, S, L, cause);
  else if (tp.sub === 'tabu') { const tb = state.tief.tabu.find((x) => x.thema === tp.thema); if (tb) tabuBruch(state, S, L, tb, cause); }
  tiefStat(state, `talk-${tp.sub}`);
}
