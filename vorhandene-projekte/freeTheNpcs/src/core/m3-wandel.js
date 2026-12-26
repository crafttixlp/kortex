// Menschlicher, Teil 3b, Langzeit-Wandel: Über Wochen und Monate verändern sich Bewohner sichtbar. Alle 30 Tage wird eine knappe Momentaufnahme
// gespeichert (höchstens vier: die älteste bleibt, damit ein Rückblick weit zurückreicht). Ansichten verschieben sich durch Erlebtes,
// Freundschaften schlafen ein oder leben wieder auf, Vorlieben wechseln von selbst (Hobbys). Der Rückblick („Früher war ich …, heute …“)
// nennt nur echte Unterschiede zwischen der ältesten Momentaufnahme und heute. Kein Zufall außer der Themenwahl im Gespräch (mx3).
import { emit } from './events.js';
import { rnd } from './rng.js';
import { addEpisode } from './memory.js';
import { adjust, peekRelation } from './relations.js';
import { stir } from './inner.js';
import { nudge, topicOf } from './influence.js';
import { activity } from './hobbies.js';
import { erwachsen } from './leben.js';
import { DAY, stat, sub, tageSeit } from './m3-basis.js';

export const MAX_MOMENTE = 3, ABSTAND = 30 * DAY, SCHLAEFT_NACH = 25;
const label = (id) => activity(id)?.label ?? id;
const POS = ['beistand', 'fest', 'einbezogen', 'brief', 'zusage', 'versoehnung', 'werk', 'kreis'], NEG = ['absage', 'streit', 'beleidigung', 'spott', 'verabredung-geplatzt', 'luege', 'rempler'];
const wort = (v) => (v >= 30 ? 'dafür' : v <= -30 ? 'dagegen' : 'unentschieden');

// Bester Freund (höchste Zuneigung ab 30) unter den lebenden Bewohnern
const freundVon = (state, n) => state.npcs.filter((o) => o !== n && erwachsen(o)).map((o) => [o.name, peekRelation(n.rel, o.name).affection]).filter(([, a]) => a >= 30).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
// Knapp gespeichert: [Tag, Hobby, bester Freund, stärkste Haltung, ihr Wert]
export function moment(state, n, mitHaltung = false) {
  const at = mitHaltung ? Object.entries(n.attitudes ?? {}).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0] : null;
  return [Math.floor(state.t / DAY), n.hobby ?? null, freundVon(state, n), ...(at ? [at[0], Math.round(at[1])] : [])];
}
const MOMENT_T = (m) => m[0] * DAY;

export function wandelDaily(state, n) {
  const m = n.m3, L = (m.moment ??= []);
  if (!L.length) { L.push(moment(state, n, true)); return; }
  if (state.t - MOMENT_T(L.at(-1)) >= ABSTAND) { ansichten(state, n, MOMENT_T(L.at(-1))); L.push(moment(state, n)); if (L.length > MAX_MOMENTE) L.splice(1, 1); stat(state, 'moment'); }
  freundschaften(state, n); aufraeumen(state, n);
}
// Erledigtes Vergessene verschwindet aus dem Spielstand: Zeitmerker älter als 12 Tage und leere Listen
function aufraeumen(state, n) {
  const m = n.m3;
  for (const k of ['cd']) { const o = m[k]; if (!o) continue; for (const x of Object.keys(o)) if (state.t - o[x] > 9 * DAY) delete o[x]; if (!Object.keys(o).length) delete m[k]; }
  if (m.eingeladenAt != null && state.t - m.eingeladenAt > 3 * DAY) delete m.eingeladenAt;
  if (m.schlaeft && !Object.keys(m.schlaeft).length) delete m.schlaeft;
}

// Ansichten verschieben sich durch das, was im letzten Monat geschah (Geselligkeit)
function ansichten(state, n, seit) {
  if (!n.attitudes || !erwachsen(n)) return;
  let pos = 0, neg = 0;
  for (const e of n.mem.episodes) { if (e.t <= seit || e.source !== 'selbst') continue; if (POS.includes(e.kind) && e.feeling > 0) pos++; else if (NEG.includes(e.kind) && e.feeling < 0) neg++; }
  const d = pos >= 3 && pos >= 2 * neg ? 4 : neg >= 3 && neg > pos ? -4 : 0;
  if (!d) return;
  const vor = n.attitudes.geselligkeit; nudge(n, 'geselligkeit', d);
  if (n.attitudes.geselligkeit === vor) return;
  emit(state, { type: 'wandel', actor: n.name, reason: d > 0 ? `hat im letzten Monat vieles Gute mit anderen erlebt (${pos} Mal) und ist offener für Geselligkeit geworden` : `hat im letzten Monat viel Ärger mit anderen erlebt (${neg} Mal) und zieht sich eher zurück`, text: `${n.name} sieht Geselligkeit inzwischen ${d > 0 ? 'positiver' : 'skeptischer'}` });
  stat(state, 'ansichtWandel'); sub(state, 'ansichtRichtung', d > 0 ? 'offener' : 'zurueckhaltender');
}

// Freundschaften schlafen ein, wenn man sich lange nicht sieht, und leben auf, wenn man sich wiedersieht
function freundschaften(state, n) {
  const m = n.m3, S = m.schlaeft ?? {};
  for (const o of state.npcs) {
    if (o === n || !o.m3 || !erwachsen(o)) continue;
    const seit = m.gesehen?.[o.name], gap = seit == null ? 0 : Math.floor(tageSeit(state, seit)), a = peekRelation(n.rel, o.name).affection;
    if (S[o.name] == null && a >= 35 && gap >= SCHLAEFT_NACH && Object.keys(S).length < 3) {
      (m.schlaeft ??= S)[o.name] = state.t; adjust(n.rel, o.name, { affection: -2 }, state.t);
      const id = emit(state, { type: 'freundschaft', actor: n.name, about: o.name, reason: `hat ${o.name} seit ${gap} Tagen nicht gesehen, und die Freundschaft schläft ein`, text: `Die Freundschaft zwischen ${n.name} und ${o.name} schläft ein` });
      addEpisode(n.mem, { t: state.t, who: [o.name], kind: 'freundschaft', feeling: -15, importance: 4, event: id, text: `Ich habe ${o.name} seit ${gap} Tagen nicht gesehen, die Freundschaft schläft ein.` });
      stat(state, 'freundschaftSchlaeft');
    } else if (S[o.name] != null && gap <= 2) {
      delete S[o.name]; adjust(n.rel, o.name, { affection: 2.5, trust: 0.5 }, state.t); stir(n, 'freude', 10, { about: o.name, why: `hat ${o.name} wiedergesehen, die Freundschaft lebt auf`, t: state.t });
      const id = emit(state, { type: 'freundschaft', actor: n.name, about: o.name, reason: `hat ${o.name} nach langer Zeit wiedergesehen, und die Freundschaft lebt wieder auf`, text: `Die Freundschaft zwischen ${n.name} und ${o.name} lebt wieder auf` });
      addEpisode(n.mem, { t: state.t, who: [o.name], kind: 'freundschaft', feeling: 25, importance: 4, event: id, text: `Mit ${o.name} ist es wieder wie früher.` });
      stat(state, 'freundschaftErwacht');
    }
  }
}

// Rückblick: nur echte Unterschiede zwischen der ältesten Momentaufnahme und heute; { saetze, t } oder null
export function rueckblick(state, n) {
  const L = n.m3?.moment; if (!L?.length || tageSeit(state, MOMENT_T(L[0])) < 25) return null;
  const [t0, h0, f0, aid, av] = L[0], [, h1, f1] = moment(state, n), s = [];
  if (h0 !== h1) s.push(h0 && h1 ? `Früher war ${label(h0)} mein Ding, heute ist es ${label(h1)}.` : h1 ? `Früher hatte ich kein Hobby, heute macht mir ${label(h1)} Freude.` : `Früher war ${label(h0)} mein Ding, heute habe ich kein festes Hobby mehr.`);
  if (f0 !== f1 && (!f0 || state.npcs.some((o) => o.name === f0))) s.push(f0 && f1 ? `Früher stand mir ${f0} am nächsten, heute ist es ${f1}.` : f1 ? `Früher hatte ich kaum enge Freunde, heute steht mir ${f1} nahe.` : `Früher stand mir ${f0} nahe, heute habe ich keinen engen Freund.`);
  if (aid && n.attitudes?.[aid] != null && wort(av) !== wort(n.attitudes[aid])) s.push(`Bei „${topicOf(aid).label}“ war ich früher ${wort(av)}, heute bin ich ${wort(n.attitudes[aid])}.`);
  return s.length ? { saetze: s.slice(0, 2), t: t0 } : null;
}
// Thema im Gespräch (mx3 läuft): jemand schaut zurück, wenn es wirklich etwas zu sagen gibt
export function wandelChoice(state, S, L, intent, a) {
  const m = S.m3;
  if (!['plaudern', 'erinnerung'].includes(intent) || a < 25 || state.t - (m.rueckAt ?? -Infinity) < 20 * DAY || rnd(state, 0, 1) >= 0.14 || !rueckblick(state, S)) return null;
  return { intent, topic: { kind: 'rueckblick' }, reason: `schaut auf die letzten Wochen zurück und wollte ${L.name} erzählen, was sich verändert hat` };
}

export function describeWandel(state, n) {
  const m = n.m3, out = [], r = rueckblick(state, n);
  if (r) out.push(`Rückblick: ${r.saetze.join(' ')}`);
  const L = m.moment ?? [];
  if (L.length) out.push(`Momentaufnahmen (Tag): ${L.map((x) => `${x[0] + 1}${x[1] ? ` ${label(x[1])}` : ''}${x[2] ? `, Freund ${x[2]}` : ''}`).join(' | ')}`);
  for (const [name, t] of Object.entries(m.schlaeft ?? {})) out.push(`Freundschaft zu ${name} schläft ein (seit ${Math.floor(tageSeit(state, t))} Tagen).`);
  return out;
}
