// Macht: das Amt der Dorfstimme. Zustand, Ehrgeiz und der Wunsch zu kandidieren, alles aus eigenen Zahlen.
// Rein; Zufall nur über rng.js. Importiert bewusst nicht sim.js (sim.js zieht dieses Modul herein).
import { peekRelation } from './relations.js';
import { standing } from './influence.js';
import { rufScore } from './village.js';

export const DAY = 1440;
export const TERM = 30 * DAY, CHALLENGE_AFTER = 10 * DAY, CAMPAIGN_DAYS = 3, MIN_VOTERS = 3, VOTE_HOUR = 19;
export const MATTERS = ['fest', 'schuld', 'schuldenstreit', 'streit'], MATTER_WINDOW = 30 * DAY, MATTERS_NEEDED = 2;
export const WISH_MIN = 0.5, LOSS_PAUSE = 15 * DAY, STAND_PAUSE = 10 * DAY, MIN_LIKERS = 2;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const emptyMacht = () => ({ stimme: null, since: null, term: TERM, promises: [], lastVote: null, history: [], wahl: null, kasse: 0, soll: 0, contrib: {}, seq: 0, griff: null, proposeAt: null, lastHour: null, termCause: null });
export const initMachtVillager = (n) => { n.macht ??= { support: {}, lostAt: null, stoodAt: null, grievance: null }; };
// Zähler für Bericht und Tests (das Protokoll ist begrenzt)
export function machtStat(state, key, n = 1) { const st = (state.machtStats ??= {}); st[key] = (st[key] || 0) + n; return st[key]; }
export function initMacht(state) {
  state.macht ??= emptyMacht(); state.machtStats ??= {};
  state.macht.lastHour ??= Math.floor(state.t / 60);
  state.npcs.forEach(initMachtVillager);
}
export const stimmeOf = (state) => state.macht?.stimme ?? null;
export const isStimme = (state, name) => stimmeOf(state) === name;
export const isCandidate = (state, name) => !!state.macht?.wahl?.candidates.some((c) => c.name === name);

// Wie viele Bewohner jemanden mögen (Zuneigung ab 25), als Anzahl
export const likers = (state, n) => Math.round(standing(state, n) * (state.npcs.length - 1));

// Ehrgeiz 0..1 aus dem Charakter: Geselligkeit, Fleiß, Ansehen, Haltungen und Ziel; ohne Zufall.
export function ehrgeiz(state, n) {
  const w = n.w ?? {}, a = n.attitudes ?? {};
  const v = 0.3 + 0.25 * ((w.social ?? 1) - 1) + 0.2 * ((w.work ?? 1) - 1) + 0.25 * standing(state, n) + 0.1 * ((a.geselligkeit ?? 0) / 100) + 0.1 * ((a.geben ?? 0) / 100)
    + (n.goal?.kind === 'ansehen' ? 0.2 : 0) + (n.curious ? 0.05 : 0) + 0.05 * ((n.feelings?.stolz ?? 0) / 100) - 0.1 * Math.max(0, (n.grudge ?? 1) - 1);
  return clamp(v, 0, 1);
}

// Dorfangelegenheiten, bei denen jemand sich kümmern musste, aus dem eigenen Gedächtnis (letzte 30 Tage)
export const mattersKnown = (state, n) => n.mem.episodes.filter((e) => MATTERS.includes(e.kind) && state.t - e.t < MATTER_WINDOW).length;

// Unzufrieden mit der Dorfstimme: Zuneigung unter 0 oder in dieser Amtszeit eine Sache gegen einen entschieden
export function dissatisfied(state, n) {
  const m = state.macht, s = m.stimme;
  if (!s || s === n.name) return null;
  const aff = peekRelation(n.rel, s).affection;
  if (aff < 0) return `ist mit ${s} unzufrieden (Zuneigung ${Math.round(aff)})`;
  if (n.macht.grievance && n.macht.grievance.against === s && n.macht.grievance.t >= m.since) return `fühlt sich von ${s} in einer Streitsache übergangen`;
  return null;
}

const best = (state, n, pred) => state.npcs.filter((o) => o !== n && pred(o)).sort((a, b) => peekRelation(n.rel, b.name).affection - peekRelation(n.rel, a.name).affection)[0] ?? null;

// Wunsch, Dorfstimme zu werden: { strength, reason, target } oder null (verändert den Zustand nicht).
export function kandidaturWish(state, n) {
  const me = n.macht, m = state.macht, w = m.wahl, t = state.t;
  if (state.du?.wahl || state.du?.amt) return null; // du stehst zur Wahl oder hältst das Amt (du-amt.js)
  if (n.plan || m.stimme === n.name || (me.lostAt != null && t - me.lostAt < LOSS_PAUSE) || (me.stoodAt != null && t - me.stoodAt < STAND_PAUSE)) return null;
  if (w && (w.candidates.some((c) => c.name === n.name) || w.at - t < 360 || w.candidates.length >= 3)) return null;
  const eh = ehrgeiz(state, n), lk = likers(state, n), ansehen = n.goal?.kind === 'ansehen';
  const foe = w ? w.candidates.map((c) => ({ c: c.name, a: peekRelation(n.rel, c.name).affection })).filter((x) => x.a < -10).sort((x, y) => x.a - y.a)[0] : null;
  if ((eh < WISH_MIN - (foe ? Math.min(0.2, -foe.a / 200) : 0) && !ansehen) || lk < MIN_LIKERS || rufScore(state, n.name) <= -10) return null;
  const known = mattersKnown(state, n), s = m.stimme, age = s ? t - m.since : 0, diss = dissatisfied(state, n);
  let reason, target;
  if (w) {
    if (!foe) return null;
    reason = `kann ${foe.c} nicht leiden (Zuneigung ${Math.round(foe.a)}) und will die Wahl nicht kampflos überlassen`; target = foe.c;
  } else if (!s && known >= MATTERS_NEEDED) {
    reason = `hat ${known === 2 ? 'zweimal' : `${known}-mal`} erlebt, dass sich im Dorf jemand kümmern müsste, und hat Rückhalt bei ${lk} Bewohnern`; target = best(state, n, () => true)?.name;
  } else if (s && age > TERM) {
    reason = `sieht, dass die Amtszeit von ${s} länger als 30 Tage dauert, und traut sich das Amt zu`; target = s;
  } else if (s && age >= CHALLENGE_AFTER && diss) {
    reason = `${diss} und will selbst Dorfstimme werden`; target = s;
  } else return null;
  if (!target) return null;
  return { strength: clamp(0.5 + 0.35 * (eh - 0.5) + (diss || foe ? 0.1 : 0), 0.5, 0.9), reason, target };
}

// Zeilen fürs Inspektor-Fenster und den Bericht
export function describeMacht(state, n) {
  const m = state.macht, out = [];
  if (m?.stimme === n.name) out.push(`Amt: Dorfstimme seit Tag ${Math.floor(m.since / DAY) + 1}`);
  if (isCandidate(state, n.name) && m.stimme !== n.name) out.push('Kandidiert für das Amt der Dorfstimme.');
  return out;
}
