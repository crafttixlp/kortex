// Gesprächsstoff aus Wissen und Werken: Reisen ins Nachbardorf (Neuigkeiten, Gerüchte), Bücher, Kunstwerke (Lob und Spott), Vorbilder (Bewunderung, Enttäuschung).
// Aus m3-talk2.js aufgerufen (mx3 läuft dann schon). Zufall nur über festen Hash, nie über einen Strom. Jeder Inhalt zeigt auf echten Zustand (state.wissen).
import { adjust } from './relations.js';
import { spreadRuf } from './village.js';
import { DAY } from './m3-basis.js';
import { wissenAn, zufall01 } from './wissen-basis.js';
import { haltungAendern } from './nachbar.js';
import { bewundert } from './vorbild.js';

export const WISSEN_KINDS = ['reise', 'buch', 'werk', 'vorbild'];
export const WISSEN_PAUSE = 4 * DAY; // eine Sperrzeit je Sprecher (n.wissenT, eine Zahl): höchstens ein solches Thema in zwei Tagen (sonst verdrängt es andere Themen)

export function wissenChoice(state, S, L, intent, a) {
  const W = state.wissen;
  if (!wissenAn(state) || !W || !['plaudern', 'frage', 'klagen', 'kompliment'].includes(intent) || state.t - (S.wissenT ?? -Infinity) < WISSEN_PAUSE) return null;
  const p = (k, f) => zufall01('wissenthema', S.name, L.name, k, Math.floor(state.t / 30)) < f, ln = L.name;
  const e = W.enttaeuscht[S.name];
  if (e && state.t - e.t < 4 * DAY && intent !== 'frage' && e.wen !== ln && p('e', 0.3)) return { intent, topic: { kind: 'vorbild', sub: 'enttaeuscht' }, reason: `ist von ${e.wen} enttäuscht und wollte es ${ln} anvertrauen` };
  const nach = W.nach.findLast((x) => x.von === S.name && state.t - x.t < 2 * DAY);
  if (nach && p('r', 0.3)) return { intent, topic: { kind: 'reise', sub: nach.art, id: nach.id }, reason: `ist gerade aus ${W.ort.name} zurück und wollte ${ln} erzählen, was es dort Neues gibt` };
  const eigen = W.buecher.findLast((x) => x.urheber === S.name && state.t - x.t < 5 * DAY);
  if (eigen && p('b', 0.15)) return { intent, topic: { kind: 'buch', sub: 'eigen', id: eigen.id }, reason: `hat ein Buch geschrieben und wollte ${ln} davon erzählen` };
  const l = W.lese[S.name], gel = l && state.t - l.t < 3 * DAY && W.buecher.find((x) => x.id === l.id);
  if (gel && p('bl', 0.15)) return { intent, topic: { kind: 'buch', sub: 'gelesen', id: gel.id }, reason: `hat gerade ein Buch gelesen und wollte ${ln} davon erzählen` };
  const mein = W.werke.findLast((x) => x.urheber === S.name && state.t - x.t < 5 * DAY);
  if (mein && ['plaudern', 'kompliment'].includes(intent) && p('w', 0.15)) return { intent, topic: { kind: 'werk', sub: 'eigen', id: mein.id }, reason: `hat ein Werk geschaffen und wollte ${ln} davon erzählen` };
  const u = W.werke.findLast((x) => x.urheber !== ln && x.urteile.some((z) => z[0] === S.name && z[1] !== 'kuehl' && state.t - z[2] < 3 * DAY));
  if (u && p('wu', 0.2)) { const z = u.urteile.find((y) => y[0] === S.name); return { intent, topic: { kind: 'werk', sub: z[1], id: u.id }, reason: z[1] === 'lob' ? `fand „${u.titel}“ gelungen und wollte mit ${ln} darüber reden` : `hat sich über „${u.titel}“ geärgert und wollte es ${ln} sagen` }; }
  const v = bewundert(W, S.name);
  if (v && v.wen !== ln && p('v', 0.06)) return { intent, topic: { kind: 'vorbild', sub: 'lob' }, reason: `bewundert ${v.wen} und wollte ${ln} davon erzählen` };
  return null;
}
export const wissenSummary = (t) => ({
  reise: t.topic.sub === 'geruecht' ? `${t.listener} ein Gerücht aus dem Nachbardorf weitergegeben` : `${t.listener} Neuigkeiten aus dem Nachbardorf erzählt`,
  buch: t.topic.sub === 'eigen' ? `${t.listener} vom eigenen Buch erzählt` : `${t.listener} von einem gelesenen Buch erzählt`,
  werk: { eigen: `${t.listener} das eigene Werk gezeigt`, lob: `${t.listener} ein gelungenes Werk gelobt`, spott: `${t.listener} sdas Missfallen an einem Werk gesagt` }[t.topic.sub],
  vorbild: t.topic.sub === 'enttaeuscht' ? `${t.listener} die Enttäuschung über ein Vorbild anvertraut` : `${t.listener} vom bewunderten Vorbild erzählt`,
}[t.topic.kind]);

// Nach dem Gespräch: der Zuhörer nimmt etwas mit (Ursache: das Gesprächsereignis)
export function wissenDanach(state, S, L, t, cause) {
  const W = state.wissen, tp = t.topic; S.wissenT = Math.round(state.t);
  adjust(S.rel, L.name, { familiarity: 0.5 }, state.t); adjust(L.rel, S.name, { familiarity: 0.5 }, state.t);
  if (!W) return;
  if (tp.kind === 'reise') { const x = W.nach.find((n) => n.id === tp.id); if (x?.sub === 'prahlen') haltungAendern(state, W, S, 1, 0, cause, 'hat im Dorf von der Prahlerei in Auental erzählt'); else if (x?.sub === 'lob') haltungAendern(state, W, S, 0, 1, cause, 'hat im Dorf erzählt, wie gut Auental über Kleinfeld spricht'); }
  else if (tp.kind === 'werk' && tp.sub !== 'eigen') { const w = W.werke.find((x) => x.id === tp.id); if (w) { const s = tp.sub === 'lob' ? 1 : -1; adjust(L.rel, w.urheber, { affection: 0.5 * s }, state.t); spreadRuf(state, { teller: S.name, listener: L.name, about: w.urheber, dim: 'tuechtig', sign: s }, cause); } }
  else if (tp.kind === 'vorbild' && tp.sub === 'enttaeuscht') { const e = W.enttaeuscht[S.name]; if (e) { adjust(L.rel, e.wen, { trust: -0.5 }, state.t); spreadRuf(state, { teller: S.name, listener: L.name, about: e.wen, dim: 'verlaesslich', sign: -1 }, cause); } }
}
