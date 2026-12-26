// Gesprächsstoff aus dem Lebenslauf 12c: Insiderwitze und Spitznamen. Aus m3-talk2.js aufgerufen (mx3 läuft dann schon).
// Nur wer den Witz kennt (dabei war oder eng befreundet ist), spricht ihn an, und nur mit jemandem, der ihn ebenfalls kennt.
// Zufall nur über festen Hash, nie über einen Strom. Jeder Inhalt zeigt auf echten Zustand (state.ll.witze).
import { adjust } from './relations.js';
import { DAY, lebenAktiv, zufall01, llStat, tagVon } from './leben-basis.js';
import { kenntWitz, witzById } from './spitzname.js';

export const LEBEN_KINDS = ['witz'];
export const LEBEN_PAUSE = 10 * DAY; // eine Sperrzeit je Sprecher (n.ll.talkT, eine Zahl)
const tot = (state, name) => !state.npcs.some((n) => n.name === name);

export function lebenChoice(state, S, L, intent, a) {
  if (!lebenAktiv(state) || !state.ll?.witze.length || !['plaudern', 'erinnerung'].includes(intent) || a < 25 || state.t - (S.ll?.talkT ?? -Infinity) < LEBEN_PAUSE) return null;
  const ln = L.name, tag = tagVon(state);
  for (const w of state.ll.witze) {
    if (!kenntWitz(state, w, S.name) || !kenntWitz(state, w, ln) || zufall01('lebenthema', S.name, ln, w.id, Math.floor(tag / 2)) >= 0.025) continue;
    const reason = tot(state, w.holder) ? `denkt an ${w.holder}, den alle „${w.nick}“ genannt haben, und wollte mit ${ln} daran erinnern`
      : w.holder === ln ? `wollte ${ln} an den Spitznamen „${w.nick}“ erinnern und zusammen darüber schmunzeln`
        : `erinnert sich mit ${ln} an den Spitznamen „${w.nick}“ und wollte darüber lachen`;
    return { intent, topic: { kind: 'witz', id: w.id, nick: w.nick, holder: w.holder }, reason };
  }
  return null;
}
export const lebenSummary = (t) => `mit ${t.listener} über den Spitznamen „${t.topic.nick}“ geschmunzelt`;

// Nach dem Gespräch: gemeinsam gelacht (kleine Wirkung über die bestehenden Wege), der Witz zählt mit
export function lebenDanach(state, S, L, t) {
  const w = witzById(state, t.topic.id); (S.ll ??= {}).talkT = Math.round(state.t);
  if (!w) return;
  w.n++; w.last = Math.round(state.t);
  adjust(S.rel, L.name, { affection: 0.3, familiarity: 0.5 }, state.t); adjust(L.rel, S.name, { affection: 0.3, familiarity: 0.5 }, state.t);
  llStat(state, 'witzGesprochen');
}
