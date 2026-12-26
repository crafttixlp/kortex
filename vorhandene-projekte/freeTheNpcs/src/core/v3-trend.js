// Vertiefung: Mode und Trends (14d, Mehr Welt). Ein Hut, ein Lied oder ein Spiel kommt in Mode: ein neugieriger Kopf zeigt es, Neugierige übernehmen es schnell,
// Skeptiker spät, es verbreitet sich über Freundeskreise und verschwindet nach zwei bis vier Wochen wieder. Wer vorn dabei ist, gewinnt Ansehen bei den Jungen.
// Einmal pro Nacht, Zufall nur über festen Hash mit der Startzahl; jedes Ereignis mit Akteur, Grund und Ursache.
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { feel } from './influence.js';
import { addEpisode } from './memory.js';
import { isKind } from './leben.js';
import { wortPraegen } from './v3-raetsel.js';
import { v3Stat, h, nv, npcByName, sortiert, tagVon, decke, lebendig, STELL } from './v3-basis.js';

const T = STELL.trend;
export const TREND_ART = {
  hut: { name: 'Hut', was: ['ein bunter Strohhut', 'eine Feder am Hut', 'ein gestrickter Bommelhut'], zeigt: 'trägt', wort: 'Hutmode' },
  lied: { name: 'Lied', was: ['ein Mitsing-Lied vom Fluss', 'ein neuer Kehrreim', 'ein Pfeiflied'], zeigt: 'singt', wort: 'Liedmode' },
  spiel: { name: 'Spiel', was: ['ein Würfelspiel', 'ein Steinchenspiel', 'Seilspringen'], zeigt: 'spielt', wort: 'Spielmode' },
};
const ARTEN = Object.keys(TREND_ART);
const aff = (a, b) => peekRelation(a.rel, b.name).affection;
const skeptisch = (n) => (n.grudge ?? 1) >= 1.3 || (n.age ?? 30) >= 60 || (n.w?.work ?? 1) >= 1.5;
export const mitmacher = (V) => Object.keys(V.trend?.mit ?? {});
export const imTrend = (V, name) => V.trend?.mit?.[name] != null;

export function trendNacht(state) {
  const V = state.v3, tag = tagVon(state);
  if (V.trend) { verbreiten(state, V, tag); if (tag - V.trend.tag >= V.trend.dauer) ende(state, V, tag); return; }
  if (tag - V.trendT < T.pause || h(state, 'trend', tag) >= T.pro) return;
  const kand = sortiert(state).filter((n) => !isKind(n) && lebendig(n)); if (kand.length < 4) return;
  const w = (n) => (n.curious ? 30 : 0) + 10 * (n.w?.social ?? 1) + 10 * h(state, 'trend-s', tag, n.name);
  const s = kand.sort((a, b) => w(b) - w(a))[0], art = ARTEN[Math.floor(h(state, 'trend-a', tag) * ARTEN.length)], A = TREND_ART[art], was = A.was[Math.floor(h(state, 'trend-w', tag) * A.was.length)];
  const id = emit(state, { type: 'trend-neu', actor: s.name, reason: `will etwas Neues zeigen und damit im Dorf auffallen`, text: `${s.name} ${A.zeigt} ${was}, und das fällt auf` });
  V.trend = { art, was, setzer: s.name, tag, ev: id, dauer: T.dauerMin + Math.floor(h(state, 'trend-d', tag) * T.dauerSpanne), mit: { [s.name]: tag } };
  V.trendT = tag; v3Stat(state, 'trendNeu'); feel(s, 5, 'bringt etwas Neues ins Dorf', state.t);
}
function verbreiten(state, V, tag) {
  const tr = V.trend;
  for (const n of sortiert(state)) {
    if (imTrend(V, n.name) || isKind(n) || !lebendig(n) || tag <= tr.tag) continue;
    const freunde = mitmacher(V).map((m) => npcByName(state, m)).filter((m) => m && aff(n, m) >= 25).length; if (!freunde) continue;
    const gespraech = (nv(n).modeT ?? -99) >= tag - 3 ? T.bonusGespraech : 0;
    const p = (n.curious ? T.neugierig : skeptisch(n) ? T.skeptisch : T.normal) * (1 + T.bonusFreund * Math.min(2, freunde - 1)) + gespraech;
    if (h(state, 'trend-u', tag, n.name) >= p) continue;
    const freund = mitmacher(V).map((m) => npcByName(state, m)).filter((m) => m && aff(n, m) >= 25).sort((a, b) => aff(n, b) - aff(n, a))[0], frueh = mitmacher(V).length <= 3;
    tr.mit[n.name] = tag; v3Stat(state, 'trendUebernommen'); if (skeptisch(n) && !n.curious) v3Stat(state, 'trendSkeptiker');
    emit(state, { type: 'trend-uebernimmt', actor: n.name, about: freund.name, cause: tr.ev, reason: n.curious ? `ist neugierig und will bei ${TREND_ART[tr.art].name === 'Hut' ? 'der Hutmode' : `dem neuen ${TREND_ART[tr.art].name}`} mitmachen, seit ${freund.name} damit angefangen hat` : `hat bei ${freund.name} gesehen, wie gut ${tr.was} ankommt, und macht jetzt mit`, text: `${n.name} macht mit: ${tr.was}` });
    addEpisode(n.mem, { t: state.t, who: [freund.name], kind: 'trend', feeling: 10, importance: 3, event: tr.ev, text: `Ich habe bei ${tr.was} mitgemacht, weil ${freund.name} damit angefangen hat.` });
    if (frueh) for (const j of sortiert(state)) if (j !== n && (j.age ?? 30) < 30 && !isKind(j) && lebendig(j) && !imTrend(V, j.name)) { adjust(j.rel, n.name, { affection: T.junge }, state.t); v3Stat(state, 'trendAnsehen'); }
  }
}
function ende(state, V, tag) {
  const tr = V.trend, s = npcByName(state, tr.setzer); V.trend = null;
  decke(V.moden, T.verlauf); V.moden.push({ art: tr.art, was: tr.was, setzer: tr.setzer, tag: tr.tag, ende: tag, n: Object.keys(tr.mit).length });
  v3Stat(state, 'trendVorbei');
  if (s && lebendig(s)) emit(state, { type: 'trend-vorbei', actor: s.name, cause: tr.ev, reason: `hat genug von ${tr.was} und sucht schon etwas anderes`, text: `${tr.was} ist aus der Mode, ${Object.keys(tr.mit).length} hatten mitgemacht` });
  if (s && Object.keys(tr.mit).length >= 3) wortPraegen(state, V, [TREND_ART[tr.art].wort, `die Zeit, als ${tr.was} im Dorf Mode war`], s, tr.ev); // viele machten mit: ein Wort bleibt
}
export const describeTrend = (state, n) => { const V = state.v3, tr = V?.trend; if (!tr) return []; return imTrend(V, n.name) ? [`macht bei ${tr.was} mit (seit Tag ${tr.mit[n.name]})`] : []; };
