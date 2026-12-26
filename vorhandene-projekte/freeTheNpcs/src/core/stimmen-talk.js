// Gesprächsstoff aus Etappe 13a: wer etwas Mitgehörtes weitererzählt und wer sich für einen Zettel bedankt. Aus m3-talk2.js aufgerufen (mx3 läuft dann schon).
// Zufall nur über festen Hash, nie über einen Strom. Jeder Inhalt zeigt auf echten Zustand (state.stimmen.gehoert, die Zettel-Erinnerung des Sprechers).
import { adjust } from './relations.js';
import { addEpisode, learnFact } from './memory.js';
import { hear } from './learning.js';
import { DAY, stimmenAktiv, zufall01, stStat, stm, seit } from './stimmen-basis.js';
import { ART_VERB } from './mithoeren.js';

export const STIMMEN_KINDS = ['mitgehoert', 'zettel'];
export const STIMMEN_PAUSE = 8 * 60; // eine Sperrzeit je Sprecher (n.stm.tT, eine Zahl)

export function stimmenChoice(state, S, L, intent, a) {
  if (!stimmenAktiv(state) || !state.stimmen || !['plaudern', 'geruecht', 'klagen', 'frage'].includes(intent) || seit(state, S, 'tT') < STIMMEN_PAUSE) return null;
  const ln = L.name, slot = Math.floor(state.t / 120);
  const ep = S.mem.episodes.find((x) => x.kind === 'zettel' && x.source === ln && state.t - x.t < 3 * DAY && !x.erwaehnt);
  if (ep && zufall01('stzettel', S.name, ln, ep.id) < 0.5) return { intent, topic: { kind: 'zettel', id: ep.id, von: ln }, reason: `hat einen Zettel von ${ln} bekommen und wollte sich dafür bedanken` };
  if (a < 20) return null;
  for (const e of state.stimmen.gehoert) {
    if (e.hoerer !== S.name || e.erz >= 1 || state.t - e.t > 3 * DAY || [e.a, e.b, e.thema].includes(ln) || zufall01('stthema', S.name, ln, e.id, slot) >= 0.12) continue;
    return { intent, topic: { kind: 'mitgehoert', id: e.id }, reason: `hat mitgehört, wie ${e.a} und ${e.b} ${ART_VERB[e.art]}, und wollte mit ${ln} darüber reden` };
  }
  return null;
}
export const stimmenSummary = (t) => ({ mitgehoert: `${t.listener} von etwas Mitgehörtem erzählt`, zettel: `${t.listener} für den Zettel gedankt` }[t.topic.kind]);

// Nach dem Gespräch: das Mitgehörte wandert weiter (als Hörensagen, abgeschwächt); der Dank für den Zettel stärkt die Bindung
export function stimmenDanach(state, S, L, t) {
  const tp = t.topic; stm(S).tT = Math.round(state.t);
  if (tp.kind === 'zettel') { const ep = S.mem.episodes.find((x) => x.id === tp.id); if (ep) ep.erwaehnt = true; adjust(S.rel, L.name, { affection: 0.5, familiarity: 0.5 }, state.t); adjust(L.rel, S.name, { trust: 0.5 }, state.t); stStat(state, 'zettel-erwaehnt'); return; }
  const e = state.stimmen?.gehoert.find((x) => x.id === tp.id); if (!e) return;
  e.erz++; adjust(S.rel, L.name, { familiarity: 0.5 }, state.t); adjust(L.rel, S.name, { trust: 0.5 }, state.t);
  const um = e.art === 'tratsch' ? e.thema : e.a, sign = e.art === 'tratsch' ? (e.ton || -1) : e.ton < 0 ? -1 : 1;
  if (um && um !== L.name) {
    learnFact(L.mem, { about: um, fact: e.art === 'tratsch' ? `wurde als ${sign < 0 ? 'unfreundlich' : 'freundlich'} beschrieben` : `hat sich mit ${e.b} gestritten`, source: S.name, certainty: Math.round(e.klar * 0.4), t: state.t, dim: 'freundlich', sign });
    if (e.art === 'tratsch') hear(L, { from: S.name, about: um, sign, t: state.t });
  }
  addEpisode(L.mem, { t: state.t, who: [e.a, e.b], kind: 'geruecht', feeling: e.ton * 8, importance: 3, source: S.name, certainty: Math.round(e.klar * 0.4), event: e.ev, text: `${S.name} hat erzählt, dass ${e.a} und ${e.b} ${ART_VERB[e.art]}.` });
  stStat(state, 'mitgehoert-erzaehlt');
}
