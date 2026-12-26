// Gesprächsstoff aus den Vertiefungen 14d: Missverständnis aufklären, ein Hinweis zum Dorfrätsel, ein Unglück von früher, die Mode, das Dorfmuseum, ein Ort mit Geschichte,
// Lieblingsthema und Langweiler, Ironie, Schweigen mit Themenwechsel, ein Dorfwort. Aus m3-talk2.js aufgerufen. Zufall nur über festen Hash mit der Startzahl.
// Jeder Inhalt zeigt auf echten Zustand (state.v3, n.v3); eine Sperrzeit je Sprecher (n.v3.talkT).
import { adjust, peekRelation } from './relations.js';
import { stir } from './inner.js';
import { addEpisode } from './memory.js';
import { erwachsen } from './leben.js';
import { emit } from './events.js';
import { v3Aktiv, h, nv, tagVon, STELL, DAY, v3Stat } from './v3-basis.js';
import { aufklaeren, ironieDanach, ironisch, themenVon, kenntThemaVon, wortLernen } from './v3-rede.js';
import { hinweisGeben, kennt } from './v3-raetsel.js';
import { imTrend } from './v3-trend.js';
import { ortGeschichten } from './v3-orte.js';

export const V3_KINDS = ['vertiefung3'];
const R = STELL.rede;
const STIL = ['plaudern', 'erinnerung', 'klagen', 'frage', 'entschuldigung'];

export function v3Choice(state, S, L, intent, a) {
  if (!v3Aktiv(state) || !state.v3 || !STIL.includes(intent) || a < 10 || !erwachsen(S) || !erwachsen(L)) return null;
  const V = state.v3, c = S.v3; if (state.t - (c?.talkT ?? -Infinity) < STELL.talkPause * DAY) return null;
  const ln = L.name, tag = tagVon(state), p = (k, w) => h(state, 'talk', k, S.name, ln, tag >> 1) < w, T = (sub, extra, reason) => ({ intent, topic: { kind: 'vertiefung3', sub, ...extra }, reason });
  const m = V.missv.find((x) => x.a === S.name && x.b === ln && tag > x.tag);
  if (m && p('klaeren', R.klaeren)) return T('aufklaeren', { art: m.art }, `will nicht, dass ${ln} gekränkt bleibt, und erklärt, wie es gemeint war`);
  if (V.raetsel) { const k = kennt(V, S.name).find((x) => !kennt(V, ln).includes(x)); if (k != null && a >= 20 && p('hinweis', 0.2)) return T('hinweis', { k }, `weiß etwas zum Rätsel im Dorf und gibt ${ln} einen Hinweis`); }
  const u = V.ungV[V.ungV.length - 1]; if (u && tag - u.tag <= 12 && u.b !== S.name && ['plaudern', 'erinnerung', 'klagen'].includes(intent) && p('ung', 0.1)) return T('unglueck', { art: u.art, wer: u.b }, `denkt noch an das Unglück bei ${u.b} und redet mit ${ln} darüber`);
  if (V.trend && imTrend(V, S.name) && !imTrend(V, ln) && intent === 'plaudern' && p('mode', 0.15)) return T('mode', {}, `macht bei der neuen Mode mit und will ${ln} dafür begeistern`);
  if (V.mus?.stuecke.length && intent !== 'klagen' && a >= 15 && p('museum', 0.06)) { const s = V.mus.stuecke[Math.floor(h(state, 'talk-m', S.name, tag) * V.mus.stuecke.length)]; return T('museum', { idx: s.id }, `redet mit ${ln} über das Dorfmuseum`); }
  const o = ortGeschichten(state, S.action).filter((x) => x.a !== S.name && x.b !== S.name && x.a !== ln && x.b !== ln)[0]; if (o && ['plaudern', 'erinnerung'].includes(intent) && p('ort', 0.08)) return T('ort', { ort: o.ort, ev: o.ev }, `erzählt ${ln} etwas über den Ort, an dem beide gerade sind`);
  const cl = themenVon(state, L), cs = themenVon(state, S);
  if (kenntThemaVon(S, L) && ['plaudern', 'frage'].includes(intent) && p('lieb', R.lieblingsthema)) return T('lieblingsthema', { thema: cl.lieb[0] }, `weiß, dass ${ln} bei ${cl.lieb[0]} aufblüht, und spricht darüber`);
  if (!kenntThemaVon(S, L) && cs.lieb.some((x) => x === cl.fad) && intent === 'plaudern' && p('fad', R.langweiler)) return T('langweiler', { thema: cl.fad }, `redet über ${cl.fad} und merkt nicht, dass ${ln} das müde macht`);
  if (ironisch(state, S) && ['plaudern', 'klagen'].includes(intent) && state.wetter?.art && state.wetter.art !== 'sonnig' && p('ironie', R.ironie)) return T('ironie', { wetter: state.wetter.art }, `sagt über das Wetter das Gegenteil von dem, was gemeint ist`);
  const grund = (S.feelings?.aerger ?? 0) >= 15 && S.feelCause?.aerger?.about === ln ? 'aerger' : S.peinlich ? 'verlegen' : (S.secrets?.length ?? 0) > 0 && intent === 'frage' ? 'geheimnis' : null;
  if (grund && state.t - (c?.schweigT ?? -Infinity) >= R.schweigenPause * DAY && p('schweigen', R.schweigen)) return T('schweigen', { grund }, grund === 'aerger' ? `ist noch verärgert und will mit ${ln} nicht darüber reden` : grund === 'verlegen' ? `ist verlegen und wechselt lieber das Thema` : 'will ein Geheimnis wahren und weicht aus');
  const w = V.woerter.find((x) => x.kennt.includes(S.name) && !x.kennt.includes(ln) && V.neu[ln] != null); if (w && p('wort', R.dorfwort)) return T('dorfwort', { wort: w.wort }, `benutzt ein Dorfwort, das ${ln} noch nicht kennt, und erklärt es`);
  return null;
}
export const v3Summary = (t) => ({ aufklaeren: `${t.listener} ein Missverständnis aufgeklärt`, hinweis: `${t.listener} einen Hinweis zum Dorfrätsel gegeben`, unglueck: `mit ${t.listener} an das Unglück erinnert`, mode: `${t.listener} von der neuen Mode erzählt`, museum: `mit ${t.listener} über das Dorfmuseum geredet`, ort: `${t.listener} die Geschichte eines Ortes erzählt`, lieblingsthema: `mit ${t.listener} über ein Lieblingsthema geredet`, langweiler: `${t.listener} mit einem Lieblingsthema ermüdet`, ironie: `${t.listener} eine ironische Bemerkung gemacht`, schweigen: `${t.listener} nicht auf alles geantwortet und das Thema gewechselt`, dorfwort: `${t.listener} ein Dorfwort erklärt` }[t.topic.sub]);

// Nach dem Gespräch: kleine Wirkung über die bestehenden Wege, die Sperrzeit läuft
export function v3Danach(state, S, L, t, cause) {
  const tp = t.topic, c = nv(S), jetzt = Math.round(state.t); c.talkT = jetzt; v3Stat(state, `talk-${tp.sub}`);
  switch (tp.sub) {
    case 'aufklaeren': aufklaeren(state, S, L, cause); break;
    case 'hinweis': hinweisGeben(state, S.name, L.name, tp.k, 'gespraech'); adjust(L.rel, S.name, { familiarity: 0.5 }, state.t); break;
    case 'unglueck': adjust(S.rel, L.name, { familiarity: 0.5 }, state.t); adjust(L.rel, S.name, { familiarity: 0.5 }, state.t); break;
    case 'mode': nv(L).modeT = tagVon(state); adjust(L.rel, S.name, { familiarity: 0.5 }, state.t); break;
    case 'lieblingsthema': adjust(L.rel, S.name, { affection: 1.2, familiarity: 0.5 }, state.t); adjust(S.rel, L.name, { familiarity: 0.5 }, state.t); stir(L, 'freude', 4, { about: S.name, why: `${S.name} hat über ${tp.thema} gesprochen`, t: state.t }); break;
    case 'langweiler': adjust(L.rel, S.name, { affection: -0.4 }, state.t); break;
    case 'ironie': ironieDanach(state, S, L, cause); break;
    case 'schweigen': c.schweigT = jetzt; adjust(L.rel, S.name, { familiarity: 0.3 }, state.t); addEpisode(L.mem, { t: state.t, who: [S.name], kind: 'schweigen', feeling: -3, importance: 3, text: `${S.name} ist mir ausgewichen und hat das Thema gewechselt.` });
      emit(state, { type: 'schweigt', actor: S.name, about: L.name, cause: cause ?? null, reason: tp.grund === 'aerger' ? `ist noch verärgert und wollte mit ${L.name} nicht darüber reden` : tp.grund === 'verlegen' ? 'ist verlegen und wollte das Thema nicht vertiefen' : 'wollte ein Geheimnis wahren', text: `${S.name} schweigt und wechselt auffällig das Thema` }); break;
    case 'dorfwort': { const w = state.v3.woerter.find((x) => x.wort === tp.wort); if (w) wortLernen(state, L, S, w, 'gespraech'); break; }
    default: adjust(S.rel, L.name, { familiarity: 0.3 }, state.t); adjust(L.rel, S.name, { familiarity: 0.3 }, state.t);
  }
}
void peekRelation;
