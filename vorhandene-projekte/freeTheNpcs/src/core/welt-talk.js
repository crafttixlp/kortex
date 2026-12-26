// Gesprächsstoff aus Dinge, Sehen und Hören, Körpergefühl: wann ein Bewohner über ein Ding, den Lieblingsplatz, Frieren, Schmerz,
// Dunkelheit oder Gehörtes redet. Aus m3-talk2.js aufgerufen (mx3 läuft dann schon). Zufall nur über festen Hash, nie über einen Strom.
import { adjust } from './relations.js';
import { DAY } from './m3-basis.js';
import { zufall01, sinneAn } from './welt-basis.js';
import { lieblingsding } from './dinge-nutzung.js';
import { lieblingsort } from './koerper-ort.js';
import { koerperThema, gehoertThema, WELT_THEMEN } from './sprache/inhalt-welt.js';

export const WELT_KINDS = WELT_THEMEN;
// Sperrzeit: eine je Sprecher (n.weltT, eine Zahl), höchstens ein solches Thema in zwölf Stunden. Früher teilten sich diese Themen die Sperrzeit
// je Gegenüber von Teil 3b (m3.cd): das legte für jedes Gegenüber einen Eintrag an (Teil 3b wuchs um rund 30 Byte je Bewohner) und sperrte
// zwei Tage lang auch Freundeskreis, Lied und Neugier. m3.cd wird nur noch gelesen: nach einem Thema von 3b wartet auch dieses.
export const WELT_PAUSE = DAY / 2;
export function weltChoice(state, S, L, intent, a) {
  if (!sinneAn(state) || !['plaudern', 'frage', 'klagen'].includes(intent) || state.t - (S.m3.cd?.[L.name] ?? -Infinity) < 2 * DAY || state.t - (S.weltT ?? -Infinity) < WELT_PAUSE) return null;
  const p = (k, f) => zufall01('weltthema', S.name, L.name, k, Math.floor(state.t / 30)) < f, ln = L.name;
  const k = koerperThema(S);
  if (k && (intent === 'klagen' || a >= 20) && p('k', 0.3)) return { intent, topic: { kind: 'koerper' }, reason: { kalt: `friert und wollte es ${ln} sagen`, schmerz: `hat Schmerzen und wollte es ${ln} sagen`, dunkel: `ist im Dunkeln mulmig zumute und wollte es ${ln} sagen`, laut: `ist der Lärm zu viel und wollte es ${ln} sagen` }[k.k] };
  if (gehoertThema(state, S) && p('g', 0.3)) return { intent, topic: { kind: 'gehoert' }, reason: `hat vorhin etwas gehört und wollte mit ${ln} darüber reden` };
  if (lieblingsding(S) && p('d', 0.1)) return { intent, topic: { kind: 'ding' }, reason: `hat ein Lieblingsding und wollte ${ln} davon erzählen` };
  if (lieblingsort(S) && p('o', 0.06)) return { intent, topic: { kind: 'platz' }, reason: `hat einen Lieblingsplatz gefunden und wollte ${ln} davon erzählen` };
  return null;
}
export const weltSummary = (t) => ({ ding: `${t.listener} von einem Lieblingsding erzählt`, platz: `${t.listener} vom Lieblingsplatz erzählt`, koerper: `${t.listener} gesagt, wie es dem Körper gerade geht`, gehoert: `${t.listener} von etwas Gehörtem erzählt` }[t.topic.kind]);
// Nach dem Gespräch: wer sich das Körperliche anvertraut, fasst Vertrauen; wer Schmerz oder Kälte hört, fühlt mit
export function weltDanach(state, S, L, t) {
  S.weltT = Math.round(state.t);
  adjust(S.rel, L.name, { familiarity: 0.5 }, state.t); adjust(L.rel, S.name, { trust: t.topic.kind === 'koerper' ? 1 : 0.5 }, state.t);
}
