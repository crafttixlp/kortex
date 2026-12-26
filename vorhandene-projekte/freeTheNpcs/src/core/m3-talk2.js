// Gesprächsstoff und Gesprächsfolgen für Menschlicher, Teil 3b: Freundeskreis und „die anderen“, Außenseiter, eigene Lieder, Neugier, Rückblick.
// m3-talk.js ruft dieses Modul auf. Themenwahl nur mit Zufall aus dem dritten Strom (mx3 läuft dann schon). Importiert bewusst nicht sim.js und talk.js.
import { rnd } from './rng.js';
import { adjust } from './relations.js';
import { relieve, stir } from './inner.js';
import { DAY, stat, sub } from './m3-basis.js';
import { kreisOf, kreisScores, gleicherKreis, istAussen, warm } from './m3-kreis.js';
import { liedWahl, vortragen } from './m3-werk.js';
import { neugierChoice, nachNeugier } from './m3-neugier.js';
import { wandelChoice } from './m3-wandel.js';
import { WELT_KINDS, weltChoice, weltSummary, weltDanach } from './welt-talk.js';
import { JAHR_KINDS, jahrChoice, jahrSummary, jahrDanach } from './jahr-talk.js';
import { WISSEN_KINDS, wissenChoice, wissenSummary, wissenDanach } from './wissen-talk.js';
import { LEBEN_KINDS, lebenChoice, lebenSummary, lebenDanach } from './leben-talk.js';
import { STIMMEN_KINDS, stimmenChoice, stimmenSummary, stimmenDanach } from './stimmen-talk.js';
import { V1_KINDS, v1Choice, v1Summary, v1Danach } from './v1-talk.js';
import { FEIN_KINDS, feinChoice, feinSummary, feinDanach } from './fein-talk.js';
import { ZUS_KINDS, zusChoice, zusSummary, zusDanach } from './zus-talk.js';
import { V2_KINDS, v2Choice, v2Summary, v2Danach } from './v2-talk.js';
import { V3_KINDS, v3Choice, v3Summary, v3Danach } from './v3-talk.js';
import { ERW_KINDS, erwChoice, erwSummary, erwDanach } from './erw-talk.js';
import { TIEF_KINDS, tiefChoice, tiefSummary, tiefDanach } from './tief-talk.js';
import { WELTLAUF_KINDS, weltlaufChoice, weltlaufSummary, weltlaufDanach } from './welt-rede.js';

export const M3B_KINDS = ['kreis', 'aussen', 'lied', 'neugier', 'rueckblick', ...WELT_KINDS, ...JAHR_KINDS, ...WISSEN_KINDS, ...LEBEN_KINDS, ...FEIN_KINDS, ...STIMMEN_KINDS, ...V2_KINDS, ...V1_KINDS, ...ZUS_KINDS, ...V3_KINDS, ...ERW_KINDS, ...WELTLAUF_KINDS, ...TIEF_KINDS];
export const m3bScores = kreisScores;

// Thema für die Absicht (aus m3Choice, mx3 läuft): { intent, topic, reason } oder null; a = Zuneigung des Sprechers zum Zuhörer
export function m3bChoice(state, S, L, intent, a) {
  const m = S.m3, ln = L.name, seit = () => state.t - (m.cd?.[ln] ?? -Infinity); // eine Sperrzeit je Gegenüber für alle Themen von 3b (spart Platz im Spielstand)
  if (gleicherKreis(state, S, L) && ['plaudern', 'kompliment', 'geruecht'].includes(intent) && seit() > 4 * DAY && rnd(state, 0, 1) < 0.12) {
    const k = kreisOf(state, S), x = state.npcs.find((o) => o !== S && o !== L && o.m3 && o.m3.kr == null && istAussen(o));
    if (x && rnd(state, 0, 1) < 0.5) return { intent, topic: { kind: 'kreis', sub: 'andere', x: x.name }, reason: `gehört mit ${ln} zum selben Freundeskreis und redet mit ${ln} über ${x.name}, der kaum dazugehört` };
    return { intent, topic: { kind: 'kreis', sub: 'wir' }, reason: `gehört mit ${ln} zum selben Freundeskreis (Wir-Gefühl ${Math.round(k.wir)}) und wollte das Zusammengehören pflegen` };
  }
  if (istAussen(S) && ['klagen', 'plaudern', 'frage'].includes(intent) && seit() > 8 * DAY && rnd(state, 0, 1) < 0.15)
    return { intent, topic: { kind: 'aussen' }, reason: `hat kaum Anschluss und wollte sich ${ln} anvertrauen` };
  if (liedWahl(S) && ['plaudern', 'kompliment', 'erinnerung'].includes(intent) && a >= 20 && seit() > 6 * DAY && rnd(state, 0, 1) < 0.08)
    return { intent, topic: { kind: 'lied' }, reason: `hat ein eigenes Lied geschrieben und wollte es ${ln} vorsingen` };
  return neugierChoice(state, S, L, intent) ?? wandelChoice(state, S, L, intent, a) ?? weltChoice(state, S, L, intent, a) ?? jahrChoice(state, S, L, intent, a) ?? wissenChoice(state, S, L, intent, a) ?? lebenChoice(state, S, L, intent, a) ?? feinChoice(state, S, L, intent, a) ?? stimmenChoice(state, S, L, intent, a) ?? v2Choice(state, S, L, intent, a) ?? v1Choice(state, S, L, intent, a) ?? zusChoice(state, S, L, intent, a) ?? v3Choice(state, S, L, intent, a) ?? erwChoice(state, S, L, intent, a) ?? weltlaufChoice(state, S, L, intent, a) ?? tiefChoice(state, S, L, intent, a);
}

export const m3bSummary = (t) => weltSummary(t) ?? (JAHR_KINDS.includes(t.topic.kind) ? jahrSummary(t) : null) ?? (WISSEN_KINDS.includes(t.topic.kind) ? wissenSummary(t) : null) ?? (LEBEN_KINDS.includes(t.topic.kind) ? lebenSummary(t) : null) ?? (FEIN_KINDS.includes(t.topic.kind) ? feinSummary(t) : null) ?? (STIMMEN_KINDS.includes(t.topic.kind) ? stimmenSummary(t) : null) ?? (V2_KINDS.includes(t.topic.kind) ? v2Summary(t) : null) ?? (V1_KINDS.includes(t.topic.kind) ? v1Summary(t) : null) ?? (ZUS_KINDS.includes(t.topic.kind) ? zusSummary(t) : null) ?? (V3_KINDS.includes(t.topic.kind) ? v3Summary(t) : null) ?? (ERW_KINDS.includes(t.topic.kind) ? erwSummary(t) : null) ?? (WELTLAUF_KINDS.includes(t.topic.kind) ? weltlaufSummary(t) : null) ?? (TIEF_KINDS.includes(t.topic.kind) ? tiefSummary(t) : null) ?? ({
  kreis: `mit ${t.listener} über den Freundeskreis geredet`, aussen: `${t.listener} anvertraut, kaum Anschluss zu haben`, lied: `${t.listener} ein eigenes Lied vorgesungen`,
  neugier: `${t.listener} etwas gefragt, das ${t.speaker} noch nicht wusste`, rueckblick: `${t.listener} erzählt, wie sich vieles verändert hat`,
}[t.topic.kind]);

// Wirkung nach dem Gespräch (cause: das Gesprächsereignis); i: Nummer des Zuges in rec.turns
export function m3bThemen(state, rec, S, L, t, i, cause) {
  const tp = t.topic, m = S.m3, ln = L.name;
  if (tp.kind === 'kreis') {
    (m.cd ??= {})[ln] = state.t; const k = kreisOf(state, S); if (k) k.wir = Math.min(100, k.wir + 1.5);
    adjust(S.rel, ln, { affection: 0.5 }, state.t); adjust(L.rel, S.name, { affection: 0.5 }, state.t); stat(state, 'kreisGespraech'); sub(state, 'kreisThema', tp.sub ?? 'wir');
  } else if (tp.kind === 'aussen') {
    (m.cd ??= {})[ln] = state.t; relieve(S, 'einsamkeit', 0.15); adjust(L.rel, S.name, { trust: 1, familiarity: 1 }, state.t); adjust(S.rel, ln, { trust: 1, familiarity: 1 }, state.t);
    if (istAussen(S)) S.m3.au = Math.max(0, S.m3.au - 3); stat(state, 'aussenAnvertraut'); if (warm(L)) sub(state, 'aussenWarm', 'zugehoert');
  } else if (tp.kind === 'lied') {
    (m.cd ??= {})[ln] = state.t; if (liedWahl(S)) vortragen(state, S, [L], 'gespraech', cause);
  } else if (tp.kind === 'neugier') nachNeugier(state, rec, S, L, t, i);
  else if (WELT_KINDS.includes(tp.kind)) weltDanach(state, S, L, t);
  else if (JAHR_KINDS.includes(tp.kind)) jahrDanach(state, S, L, t, cause);
  else if (WISSEN_KINDS.includes(tp.kind)) wissenDanach(state, S, L, t, cause);
  else if (LEBEN_KINDS.includes(tp.kind)) lebenDanach(state, S, L, t);
  else if (FEIN_KINDS.includes(tp.kind)) feinDanach(state, S, L, t);
  else if (STIMMEN_KINDS.includes(tp.kind)) stimmenDanach(state, S, L, t);
  else if (V2_KINDS.includes(tp.kind)) v2Danach(state, S, L, t);
  else if (V1_KINDS.includes(tp.kind)) v1Danach(state, S, L, t, cause);
  else if (ZUS_KINDS.includes(tp.kind)) zusDanach(state, S, L, t);
  else if (V3_KINDS.includes(tp.kind)) v3Danach(state, S, L, t, cause);
  else if (ERW_KINDS.includes(tp.kind)) erwDanach(state, S, L, t, cause);
  else if (WELTLAUF_KINDS.includes(tp.kind)) weltlaufDanach(state, S, L, t);
  else if (TIEF_KINDS.includes(tp.kind)) tiefDanach(state, S, L, t, cause);
  else if (tp.kind === 'rueckblick') { m.rueckAt = state.t; adjust(L.rel, S.name, { trust: 0.5 }, state.t); stir(S, 'stolz', 3, { why: 'hat auf die letzten Wochen zurückgeschaut', t: state.t }); stat(state, 'rueckblick'); }
}
