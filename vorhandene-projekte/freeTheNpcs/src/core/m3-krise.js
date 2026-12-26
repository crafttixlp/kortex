// Menschlicher, Teil 3, Trauer und Krisen: Nach dem Tod eines Nahestehenden, einer Trennung, dem Verlust der Stelle oder einer schweren Krankheit
// durchläuft ein Bewohner Phasen (Schock, Rückzug, langsame Rückkehr). Das dämpft Antrieb, Geselligkeit und Gespräche, aber nie Essen und Schlafen,
// und endet nach höchstens 20 Tagen. Andere merken es und stehen bei; Beistand verkürzt, Alleinsein verlängert. Zufall nur über mx3.
import { emit, findEvent } from './events.js';
import { rnd } from './rng.js';
import { addEpisode } from './memory.js';
import { adjust, peekRelation } from './relations.js';
import { stir, relieve } from './inner.js';
import { feel } from './influence.js';
import { kinship, isKind } from './leben.js';
import { partnerOf } from './paar.js';
import { streu } from './beruf-katalog.js';
import { DAY, DU, clamp, stat, sub } from './m3-basis.js';
import { staerkeOf, verlustKind } from './m3-praegung.js';

export const PHASEN = ['schock', 'rueckzug', 'rueckkehr'];
export const MAX_TAGE = 20, MIN_STUFE = 0.3;
export const ART_TEXT = { tod: 'trauert um einen nahen Menschen', trennung: 'leidet unter der Trennung', jobverlust: 'hat die Arbeit verloren und sorgt sich', krankheit: 'ist schwer krank gewesen und erholt sich' };
const PHASE_TEXT = { schock: 'steht unter Schock', rueckzug: 'zieht sich zurück', rueckkehr: 'kommt langsam zurück ins Leben' };
export const PHASE_WORT = { schock: 'im Schock', rueckzug: 'im Rückzug', rueckkehr: 'auf dem Weg zurück' };

// ---------- Beginn ----------
export function beginne(state, n, art, stufe0, { who = null, cause = null } = {}) {
  if (!n.m3 || isKind(n) || stufe0 < MIN_STUFE) return null;
  const stufe = clamp(stufe0 * (staerkeOf(n, 'verlust') && art === 'tod' ? 1.2 : 1), 0, 1), alt = n.m3.krise;
  if (alt) { if (stufe > alt.stufe) { alt.stufe = clamp(stufe + 0.1, 0, 1); alt.rest = Math.max(alt.rest, 1); } return alt; }
  const f = 0.8 + 0.5 * streu(n.name, 'trauer') * clamp(n.grudge ?? 1, 0.8, 1.4);
  const dauer = { schock: Math.max(1, Math.round((1 + 1.5 * stufe) * f)), rueckzug: Math.max(2, Math.round((3 + 5 * stufe) * f)), rueckkehr: Math.max(2, Math.round((4 + 4 * stufe) * f)) };
  const reason = `${who ? `${ART_TEXT[art].replace('einen nahen Menschen', who)}` : ART_TEXT[art]} (Stärke ${Math.round(stufe * 100)})`;
  const id = emit(state, { type: 'krise', actor: n.name, about: who, cause, reason, text: `${n.name} ${PHASE_TEXT.schock}` });
  n.m3.krise = { art, who, stufe, t: state.t, event: id, phase: 'schock', phaseT: state.t, dauer, rest: dauer.schock, beistand: 0, letzterBeistand: null, allein: 0, besucher: [] };
  stir(n, 'trauer', 25 + 40 * stufe, { about: who, why: ART_TEXT[art], t: state.t }); feel(n, -6 - 14 * stufe, ART_TEXT[art], state.t);
  addEpisode(n.mem, { t: state.t, who: who ? [who] : [], kind: 'krise', feeling: -Math.round(30 + 40 * stufe), importance: 7, event: id, text: { tod: `Ein naher Mensch ist gestorben, ich stehe unter Schock.`, trennung: 'Die Trennung hat mich getroffen, ich stehe unter Schock.', jobverlust: 'Ohne Arbeit weiß ich nicht weiter, ich stehe unter Schock.', krankheit: 'Die schwere Krankheit hat mich erschüttert.' }[art] });
  stat(state, 'krisen'); sub(state, 'krisenArt', art);
  return n.m3.krise;
}

// Ereignisse seit dem letzten Mal: Tod, Trennung, Kündigung (die Zuneigung zum Verstorbenen steht in der Erinnerung „verlust“)
export function krisenScan(state) {
  const m = state.m3, von = m.cursor ?? 0; let max = von;
  for (const e of state.events) {
    if (e.id <= von) continue;
    max = Math.max(max, e.id);
    if (e.type === 'tod') {
      for (const x of state.npcs) {
        const ep = x.mem.episodes.find((k) => k.kind === 'verlust' && k.event === e.id); if (!ep) continue;
        const a = clamp(2 * (-ep.feeling - 30), 0, 100);
        verlustKind(state, x, a); beginne(state, x, 'tod', a / 100, { who: e.about, cause: e.id });
      }
    } else if (e.type === 'trennung') {
      for (const [name, st] of [[e.actor, 0.5], [e.about, 0.9]]) { const x = state.npcs.find((o) => o.name === name); if (x) beginne(state, x, 'trennung', st, { who: name === e.actor ? e.about : e.actor, cause: e.id }); }
    } else if (e.type === 'kuendigung') { const x = state.npcs.find((o) => o.name === e.actor); if (x) beginne(state, x, 'jobverlust', 0.4, { cause: e.id }); }
  }
  m.cursor = max;
  for (const n of state.npcs) { const k = n.gesund?.krank; if (k && k.schwere >= 3 && n.m3 && !n.m3.krise && !(n.m3.krankGezaehlt === k.seit)) { n.m3.krankGezaehlt = k.seit; beginne(state, n, 'krankheit', 0.5, { cause: k.event }); } }
}

// ---------- Verlauf: jede Nacht ----------
export function krisenDaily(state, n) {
  const k = n.m3?.krise; if (!k) return;
  const tage = (state.t - k.t) / DAY;
  if (['schock', 'rueckzug'].includes(k.phase) && state.t - (k.letzterBeistand ?? k.t) >= 2 * DAY) { k.allein++; k.rest += 0.5; sub(state, 'krise', 'alleinTage'); } // Alleinsein verlängert
  k.rest -= 1;
  // Geprüft wird nur nachts: eine Krise, die um 7 Uhr begann, hätte nach „tage >= 20“ erst in der Nacht nach Tag 20 geendet (20,7 Tage).
  // Deshalb endet sie in der letzten Nacht, nach der die nächste schon jenseits der Grenze läge: nie länger als MAX_TAGE.
  const letzte = tage + 1 > MAX_TAGE;
  if (k.rest > 0 && !letzte) return;
  const i = PHASEN.indexOf(k.phase);
  if (i + 1 >= PHASEN.length || letzte) return ende(state, n, k, tage);
  k.phase = PHASEN[i + 1]; k.phaseT = state.t; k.rest = k.dauer[k.phase];
  emit(state, { type: 'krise-phase', actor: n.name, about: k.who, cause: k.event, reason: `${PHASE_TEXT[k.phase]}${k.beistand ? ` (${k.beistand}-mal Beistand erlebt)` : k.allein ? ' (viel allein gewesen)' : ''}`, text: `${n.name} ${PHASE_TEXT[k.phase]}` });
  stat(state, 'phasen');
}
function ende(state, n, k, tage) {
  n.m3.krise = null; (n.m3.krisen ??= []).push({ art: k.art, t: k.t, tage: Math.round(tage), beistand: k.beistand, allein: k.allein }); if (n.m3.krisen.length > 5) n.m3.krisen.shift();
  const id = emit(state, { type: 'krise-vorbei', actor: n.name, about: k.who, cause: k.event, reason: `hat die schwere Zeit nach ${Math.round(tage)} Tagen hinter sich${k.beistand ? `, auch dank ${k.beistand} Besuchen und Gesprächen` : ''}`, text: `${n.name} hat die schwere Zeit überstanden` });
  stir(n, 'freude', 10, { why: 'hat die schwere Zeit überstanden', t: state.t });
  addEpisode(n.mem, { t: state.t, who: k.who ? [k.who] : [], kind: 'krisenende', feeling: 25, importance: 6, event: id, text: k.beistand ? 'Ich habe die schwere Zeit hinter mir, andere haben mir beigestanden.' : 'Ich habe die schwere Zeit allein durchgestanden und hinter mir.' });
  stat(state, 'krisenEnde'); sub(state, 'krisenDauer', Math.round(tage));
}

// ---------- Wirkung auf die Nutzenwerte (actions.js); Essen und Schlafen bleiben unberührt, und bei Not gibt es keine Dämpfung ----------
export function krisenFaktor(n) {
  const k = n.m3?.krise; if (!k || n.needs.hunger < 35 || n.needs.energy < 25) return null;
  const f0 = { schock: { social: 0.5, work: 0.6, frei: 0.7 }, rueckzug: { social: 0.55, work: 0.8, frei: 0.75 }, rueckkehr: { social: 0.85, work: 0.95, frei: 0.9 } }[k.phase];
  const rampe = k.phase === 'rueckkehr' ? clamp(1 - k.rest / Math.max(1, k.dauer.rueckkehr), 0, 1) : 0;
  const f = (x) => 1 - (1 - x) * k.stufe * (1 - 0.6 * rampe);
  return { social: f(f0.social), work: f(f0.work), frei: f(f0.frei) };
}

// ---------- Beistand ----------
export function beistehen(state, helper, n, via, cause = null) {
  const k = n.m3?.krise; if (!k) return null;
  const aff = Math.round(peekRelation(helper.rel ?? {}, n.name).affection);
  const id = emit(state, { type: 'beistand', actor: helper.name, about: n.name, cause: cause ?? k.event, reason: `merkt, dass ${n.name} ${ART_TEXT[k.art].replace('einen nahen Menschen', k.who ?? 'jemanden')}, und mag ${n.name} (Zuneigung ${aff})`, text: `${helper.name} steht ${n.name} bei` });
  k.beistand++; k.letzterBeistand = state.t; k.besucher.push(helper.name); if (k.besucher.length > 6) k.besucher.shift();
  k.rest -= k.phase === 'rueckzug' ? 1.2 : 0.8; // Beistand verkürzt
  adjust(n.rel, helper.name, { affection: 1.5, trust: 1.5 }, state.t); adjust(helper.rel, n.name, { affection: 1, familiarity: 1 }, state.t);
  relieve(n, 'trauer', 0.12); stir(n, 'dankbarkeit', 12, { about: helper.name, why: `hat in der schweren Zeit beigestanden`, t: state.t });
  n.needs.social = Math.min(100, n.needs.social + 6); helper.needs.social = Math.min(100, helper.needs.social + 4);
  addEpisode(n.mem, { t: state.t, who: [helper.name], kind: 'beistand', feeling: 30, importance: 6, event: id, text: `${helper.name} hat mir in der schweren Zeit beigestanden.` });
  addEpisode(helper.mem, { t: state.t, who: [n.name], kind: 'beistand', feeling: 10, importance: 4, event: id, text: `Ich habe ${n.name} in der schweren Zeit beigestanden.` });
  stat(state, 'beistand'); sub(state, 'beistandVia', via);
  return id;
}
// Du sprichst jemanden an, der in der Krise steckt: Fragen, Plaudern und Kompliment zählen als Beistand (einmal am Tag)
export function beistehenDu(state, n, intent, event) {
  const k = n.m3?.krise; if (!k || !['frage', 'plaudern', 'kompliment'].includes(intent) || state.t - (k.duAt ?? -Infinity) < DAY) return false;
  k.duAt = state.t; k.beistand++; k.letzterBeistand = state.t; k.rest -= 0.8;
  addEpisode(n.mem, { t: state.t, who: [DU], kind: 'beistand', feeling: 20, importance: 5, event, text: 'Du hast mir in der schweren Zeit beigestanden.' });
  adjust(n.rel, DU, { affection: 1.5, trust: 1.5 }, state.t); relieve(n, 'trauer', 0.1); stat(state, 'beistandDu');
  return true;
}
// Stündlich: Freunde und Familie schauen vorbei (zwischen 9 und 20 Uhr)
export function krisenStunde(state, stunde) {
  if (stunde < 9 || stunde >= 20) return;
  for (const n of state.npcs) {
    const k = n.m3?.krise; if (!k || k.phase === 'rueckkehr' || n.action === 'sleep') continue;
    if (state.t - (k.letzterBeistand ?? -Infinity) < 8 * 60) continue;
    for (const h of state.npcs) {
      if (h === n || !h.m3 || !h.arrived || h.action === 'sleep' || isKind(h) || h.gesund?.krank || ['schock'].includes(h.m3.krise?.phase)) continue;
      const aff = peekRelation(h.rel, n.name).affection, kin = kinship(state, h, n) > 0 || partnerOf(state, h) === n;
      if (aff < 25 && !kin) continue;
      const p = clamp(0.02 + 0.1 * clamp(((h.w?.social ?? 1) - 0.4) / 1.3, 0, 1) + aff / 700 + (kin ? 0.04 : 0), 0, 0.2);
      if (rnd(state, 0, 1) < p) { beistehen(state, h, n, 'besuch'); break; }
    }
  }
}

export function describeKrise(state, n) {
  const k = n.m3?.krise;
  if (!k) { const l = n.m3?.krisen?.at(-1); return [l ? `Keine Krise. Zuletzt: ${ART_TEXT[l.art]} (vor ${Math.floor((state.t - l.t) / DAY)} Tagen, ${l.tage} Tage lang).` : 'Keine Krise.']; }
  return [`${PHASE_WORT[k.phase]}: ${ART_TEXT[k.art].replace('einen nahen Menschen', k.who ?? 'jemanden')} (Stärke ${Math.round(k.stufe * 100)}, seit ${Math.floor((state.t - k.t) / DAY)} Tagen)`, k.beistand ? `Beistand: ${k.beistand}-mal${k.besucher.length ? `, zuletzt ${k.besucher.at(-1)}` : ''}` : 'Bisher kein Beistand.'];
}
export const findKrisenEvent = (state, n) => findEvent(state, n.m3?.krise?.event);
