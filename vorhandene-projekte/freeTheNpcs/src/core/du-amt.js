// Du und das Amt der Dorfstimme: kandidieren, werben, die Wahl und als Dorfstimme das Dorf etwas fragen (Dorffrage, dorffrage.js).
// Gewählt wird wie bei den Bewohnern nach eigenen Zahlen (voteChoice in wahl.js): Zuneigung, Vertrauen, Ruf und Rückhalt. Alle Erwachsenen stimmen
// per Zettel ab (wie bei den Dorffragen). Die Wahl der Bewohner (state.macht.wahl) kennt dich nicht als Kandidaten und läuft deshalb nie gleichzeitig.
import { emit } from './events.js';
import { fmtTime, dayNo } from './world.js';
import { adjust } from './relations.js';
import { stir } from './inner.js';
import { feel } from './influence.js';
import { addEpisode } from './memory.js';
import { erwachsen } from './leben.js';
import { campaign, voteChoice } from './wahl.js';
import { closeTerm } from './amt.js';
import { DAY as MDAY, TERM, CAMPAIGN_DAYS, VOTE_HOUR, MIN_VOTERS, LOSS_PAUSE } from './macht.js';
import { DISKUSSION_TAGE, PAUSE_TAGE, KEY_PAUSE, updateStances, dorfStat, openFrage } from './dorffrage.js';
import { FRAGEN, FRAGE_KEYS } from './dorf-fragen.js';
import { DU, fail, good, bereit, ortFehlt, naechster } from './du-basis.js';

const adults = (state) => state.npcs.filter(erwachsen);

export function wahlFehlt(state) {
  const d = state.du, m = state.macht;
  return bereit(state) ?? (d.amt ? 'Du bist schon Dorfstimme.' : d.wahl ? 'Du stehst schon zur Wahl.' : m?.wahl ? 'Im Dorf läuft gerade schon eine Wahl.' : d.lostAt != null && state.t - d.lostAt < LOSS_PAUSE ? 'Nach der verlorenen Wahl musst du ein wenig warten.' : ortFehlt(state, 'platz'));
}
export function duCandidate(state) {
  const e = wahlFehlt(state), d = state.du, m = state.macht;
  if (e) return fail(e);
  const at = (Math.floor(state.t / MDAY) + CAMPAIGN_DAYS) * MDAY + VOTE_HOUR * 60, inc = m.stimme;
  const id = emit(state, { type: 'kandidatur', actor: DU, reason: inc ? `willst Dorfstimme werden und ${inc} ablösen` : 'willst Dorfstimme werden, weil das Dorf noch keine hat', text: `Du stellst dich zur Wahl als Dorfstimme; abgestimmt wird ${fmtTime(at)}` });
  d.wahl = { at, candidates: inc ? [DU, inc] : [DU], eventId: id, told: {} };
  return good(`Du stehst zur Wahl. Abgestimmt wird ${fmtTime(at)}. Wirb bis dahin bei den Bewohnern um Stimmen.`);
}

export const werbenFehlt = (state) => bereit(state) ?? (!state.du.wahl ? 'Du kandidierst gerade nicht.' : !naechster(state, 55) ? 'Dafür musst du bei einem Bewohner stehen.' : null);
// Werben bei dem Bewohner in deiner Nähe (campaign in wahl.js, ohne Versprechen); höchstens einmal am Tag je Bewohner
export function duCampaign(state) {
  const e = bereit(state), d = state.du;
  if (e) return fail(e);
  if (!d.wahl) return fail('Du kandidierst gerade nicht.');
  const L = naechster(state, 55);
  if (!L || !erwachsen(L)) return fail('Dafür musst du bei einem erwachsenen Bewohner stehen.');
  if (state.t - (d.wahl.told[L.name] ?? -Infinity) < MDAY) return fail(`Mit ${L.name} hast du heute schon gesprochen.`);
  d.wahl.told[L.name] = state.t;
  const r = campaign(state, { name: DU }, L);
  emit(state, { type: 'du-wahlkampf', actor: DU, about: L.name, cause: d.wahl.eventId, reason: `willst ${L.name} für die Wahl gewinnen`, text: `Du wirbst bei ${L.name} um eine Stimme` });
  return good(r.shift > 1 ? `${L.name} hört dir zu und ist offener für dich.` : r.shift < -1 ? `${L.name} hält nichts von dir.` : `${L.name} bleibt unentschieden.`, { shift: r.shift });
}

// Stündlich: ist die Zeit der Wahl da, stimmen alle Erwachsenen ab
export function duWahlStunde(state) {
  const d = state.du;
  if (!d.wahl || state.t < d.wahl.at) return;
  const w = d.wahl, voters = adults(state), cands = w.candidates, m = state.macht, inc = cands.find((c) => c !== DU) ?? null;
  d.wahl = null;
  if (voters.length < MIN_VOTERS) { emit(state, { type: 'wahl', actor: DU, reason: 'hast zur Wahl gerufen, aber es gab zu wenige Wähler', text: 'Die Wahl fällt aus, es sind zu wenige Wähler da' }); return; }
  const counts = Object.fromEntries(cands.map((c) => [c, 0])); let no = 0;
  for (const v of voters) { const { choice } = voteChoice(state, v, cands); if (choice) counts[choice]++; else no++; }
  const N = voters.length, top = Math.max(...Object.values(counts)), leaders = cands.filter((c) => counts[c] === top);
  const single = cands.length === 1, win = single ? (counts[DU] > no ? DU : null) : leaders.length === 1 ? leaders[0] : null;
  const text = win === DU ? `Du wirst mit ${counts[DU]} von ${N} Stimmen zur Dorfstimme gewählt` : win ? `${win} bleibt mit ${counts[win]} von ${N} Stimmen Dorfstimme, du verlierst die Wahl` : `Du verfehlst die Mehrheit (${counts[DU]} von ${N} Stimmen), alles bleibt wie es ist`;
  const id = emit(state, { type: 'wahl', actor: DU, cause: w.eventId, reason: `hast dich zur Wahl gestellt, ${N} Bewohner haben abgestimmt`, text });
  m.lastVote = { t: state.t, candidates: cands, counts, winner: win, text };
  if (win !== DU) { d.lostAt = state.t; return; }
  if (inc) {
    const x = state.npcs.find((n) => n.name === inc);
    emit(state, { type: 'abwahl', actor: DU, about: inc, cause: id, reason: `hast die Wahl gegen ${inc} gewonnen (${counts[DU]} von ${N} Stimmen)`, text: `Du löst ${inc} als Dorfstimme ab` });
    closeTerm(state, 'abgewählt');
    if (x) { stir(x, 'trauer', 45, { about: DU, why: 'hat eine Wahl gegen dich verloren', t: state.t }); feel(x, -12, 'hat eine Wahl verloren', state.t); adjust(x.rel, DU, { affection: -3 * (x.grudge ?? 1) }, state.t); }
  }
  d.amt = { since: state.t, votes: `${counts[DU]} von ${N}`, termCause: id, entscheidungen: 0 };
}

export function duAmtBeenden(state, reason, text) {
  const d = state.du, m = state.macht;
  if (!d.amt) return;
  emit(state, { type: 'amtsende', actor: DU, cause: d.amt.termCause, reason, text });
  m.history.push({ name: DU, from: d.amt.since, to: state.t, how: reason, votes: d.amt.votes }); if (m.history.length > 20) m.history.shift();
  d.amt = null;
}
export function duAmtTaeglich(state) {
  const d = state.du;
  if (!d.amt) return;
  if (state.macht.stimme) duAmtBeenden(state, 'wurdest abgelöst', 'Du bist nicht mehr Dorfstimme: eine neue Dorfstimme ist gewählt');
  else if (state.t - d.amt.since >= TERM) duAmtBeenden(state, `hast das Amt ${Math.round(TERM / MDAY)} Tage geführt`, `Du bist nicht mehr Dorfstimme: Die Amtszeit von ${Math.round(TERM / MDAY)} Tagen ist um`);
}

// Als Dorfstimme das Dorf etwas fragen: die Abstimmung läuft wie bei den Bewohnern (dorffrage.js) und wirkt im Dorf, wenn die Mehrheit zustimmt
export function dorffrageFehlt(state, key) {
  const d = state.du, dorf = state.dorf, Q = FRAGEN[key];
  if (bereit(state)) return bereit(state);
  if (!d.amt) return 'Das kannst du nur als Dorfstimme.';
  if (!Q) return 'Diese Frage gibt es nicht.';
  if (openFrage(state)) return 'Das Dorf hat gerade schon eine offene Frage.';
  if (dorf.lastEnd != null && state.t - dorf.lastEnd < PAUSE_TAGE * MDAY) return 'Das Dorf hat gerade erst abgestimmt.';
  if (!Q.possible(state)) return 'Das ist im Dorf schon beschlossen.';
  if (state.t - (dorf.rejected[key] ?? -Infinity) < KEY_PAUSE) return 'Das hat das Dorf vor Kurzem abgelehnt.';
  return null;
}
export function duDorffrage(state, key) {
  const e = dorffrageFehlt(state, key), d = state.du, dorf = state.dorf;
  if (e) return fail(e);
  const Q = FRAGEN[key], day = Math.floor(state.t / MDAY);
  const f = { id: ++dorf.seq, key, by: DU, since: state.t, voteAt: (day + DISKUSSION_TAGE) * MDAY + VOTE_HOUR * 60, eventId: null };
  f.eventId = emit(state, { type: 'dorffrage', actor: DU, cause: d.amt.termCause, reason: 'bist Dorfstimme und willst wissen, was das Dorf davon hält', text: `Du fragst das Dorf: ${Q.frage}` });
  dorf.frage = f; dorfStat(state, 'gefragt'); d.amt.entscheidungen++;
  updateStances(state);
  for (const n of adults(state)) addEpisode(n.mem, { t: state.t, who: [DU], kind: 'dorffrage', feeling: 3, event: f.eventId, text: `Du hast dem Dorf eine Frage gestellt: ${Q.frage}` });
  return good(`Du hast dem Dorf die Frage gestellt. Abgestimmt wird am ${dayNo(f.voteAt)}. Tag um ${VOTE_HOUR} Uhr.`);
}
export const DORFFRAGEN = FRAGE_KEYS.map((k) => ({ key: k, label: FRAGEN[k].label }));
