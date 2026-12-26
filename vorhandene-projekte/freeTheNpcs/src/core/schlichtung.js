// Schlichtung: Die Dorfstimme lädt zwei Bewohner im Streit zu einem Gespräch ein. Ob es gelingt, entscheiden Vertrauen, Sturheit und Ansehen.
import { rnd } from './rng.js';
import { addEpisode } from './memory.js';
import { adjust, peekRelation } from './relations.js';
import { standing, feel } from './influence.js';
import { stir } from './inner.js';
import { stubbornness } from './economy.js';
import { answerInvite } from './plans.js';
import { makeGathering, gatherStep } from './gathering.js';
import { plog } from './planning.js';
import { npcNamed } from './util.js';
import { DAY, machtStat } from './macht.js';

const DISPUTE = -15, TRUST_MIN = 40, PAUSE = 8 * DAY, SUCCESS = 0.35;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const aff = (x, y) => peekRelation(x.rel, y.name).affection, tr = (x, y) => peekRelation(x.rel, y.name).trust;

// Das zerstrittenste Paar, das der Dorfstimme vertraut: gegenseitige Zuneigung unter −15 oder ein Schuldenstreit mit Abneigung
function worstPair(state, s) {
  let best = null;
  const pairs = state.npcs.filter((x) => x !== s);
  for (const [i, a] of pairs.entries()) for (const b of pairs.slice(i + 1)) {
    if (tr(a, s) < TRUST_MIN || tr(b, s) < TRUST_MIN || state.t - (s.macht.schlichtAt?.[[a.name, b.name].sort().join('|')] ?? -Infinity) < PAUSE) continue;
    const mutual = aff(a, b) < DISPUTE && aff(b, a) < DISPUTE;
    const row = !mutual && Math.min(aff(a, b), aff(b, a)) < -10 && state.events.some((e) => e.type === 'schuldenstreit' && state.t - e.t < 20 * DAY && [a.name, b.name].includes(e.actor) && [a.name, b.name].includes(e.about));
    if (!mutual && !row) continue;
    const w = aff(a, b) + aff(b, a);
    if (!best || w < best.w) best = { a, b, w, row };
  }
  return best;
}
export function schlichtungWish(state, n, o) {
  if (state.macht?.stimme !== n.name) return null;
  const p = worstPair(state, n);
  if (!p || p.a.name !== o.name) return null;
  return { strength: 0.55 + clamp(-p.w / 200, 0, 0.2), target: p.a.name, plan: { other: p.b.name },
    reason: `sieht, dass ${p.a.name} und ${p.b.name} im Streit liegen (${p.row ? 'Streit ums Geld' : `Zuneigung ${Math.round(aff(p.a, p.b))} und ${Math.round(aff(p.b, p.a))}`}), und beide vertrauen der Dorfstimme` };
}
export const makeSchlichtung = (state) => makeGathering(state, 'social');

const cfg = (p) => ({
  inviteText: 'zu einem klärenden Gespräch am Marktplatz', minGuests: 2, required: [p.target, p.other], noun: 'schlichtung',
  say: (o) => `${o.name}, lass uns am Marktplatz in Ruhe reden.`,
  eligible: (x) => [p.target, p.other].includes(x.name),
  accept: (state, plan, o, host) => (tr(o, host) < TRUST_MIN ? { accepted: false, reason: `traut ${host.name} bei dieser Sache nicht genug` } : answerInvite(state, { ...plan, kind: 'fest' }, o, host)),
  hold: (...a) => holdSchlichtung(...a),
});
export const runSchlichtung = (state, n, o, p) => gatherStep(state, n, p, cfg(p));

// Die Aussprache: Erfolg nach Zahlen. Bei Erfolg kommen sich beide näher und offene Schulden werden halbiert, bei Misserfolg verliert die Dorfstimme bei einer Seite.
export function holdSchlichtung(state, s, here, gone, p) {
  const A = npcNamed(state, p.target), B = npcNamed(state, p.other), pair = [A.name, B.name].sort().join('|');
  (s.macht.schlichtAt ??= {})[pair] = state.t;
  const f = (x) => (x.forgive ?? 1) - 1;
  const score = 0.2 + 0.25 * (tr(A, s) + tr(B, s)) / 200 + 0.2 * standing(state, s) + 0.15 * (f(A) + f(B)) / 2 - 0.3 * (stubbornness(A) + stubbornness(B)) / 2 + rnd(state, -0.08, 0.08);
  const ok = score >= SUCCESS, cause = p.events[0]?.id ?? null;
  let text, reason, id;
  if (ok) {
    for (const [x, y] of [[A, B], [B, A]]) { adjust(x.rel, y.name, { affection: 8, trust: 3, familiarity: 2 }, state.t); adjust(x.rel, s.name, { trust: 2 }, state.t); stir(x, 'freude', 25, { about: s.name, why: 'hat sich ausgesprochen', t: state.t }); feel(x, 6, 'hat sich ausgesprochen', state.t); }
    const settled = [];
    for (const d of [...state.debts]) { // Kompromiss: die Hälfte wird zurückgezahlt, der Rest erlassen
      if (!(d.from === A.name && d.to === B.name) && !(d.from === B.name && d.to === A.name)) continue;
      const L = npcNamed(state, d.from), Bo = npcNamed(state, d.to), half = Math.min(Math.round(d.amount / 2), Math.max(0, Math.floor(Bo.money - 5)));
      Bo.money -= half; L.money += half; state.debts.splice(state.debts.indexOf(d), 1); settled.push(`${d.to} zahlt ${half} € von ${d.amount} €, der Rest ist erlassen`);
    }
    machtStat(state, 'schlichtungOk');
    text = `${s.name} bringt ${A.name} und ${B.name} wieder an einen Tisch${settled.length ? `: ${settled.join('; ')}` : ''}`;
    reason = `hat ${A.name} und ${B.name} zum Gespräch geladen und beide vertrauten auf die Vermittlung`;
  } else {
    const side = stubbornness(A) >= stubbornness(B) ? A : B;
    adjust(side.rel, s.name, { trust: -6, affection: -4 }, state.t); side.macht.grievance = { against: s.name, t: state.t };
    stir(s, 'trauer', 20, { about: side.name, why: 'konnte einen Streit nicht schlichten', t: state.t });
    machtStat(state, 'schlichtungFehl');
    text = `Der Schlichtungsversuch von ${s.name} zwischen ${A.name} und ${B.name} scheitert`;
    reason = `hat ${A.name} und ${B.name} zum Gespräch geladen, aber die beiden sind zu verhärtet (Erfolgswert ${score.toFixed(2)})`;
  }
  id = plog(state, p, 'schlichtung', s.name, reason, text, cause, A.name);
  for (const x of [A, B, s]) addEpisode(x.mem, { t: state.t, who: [A, B, s].filter((y) => y !== x).map((y) => y.name), kind: 'schlichtung', feeling: ok ? 30 : -20, event: id, text: ok ? `${s.name} hat zwischen ${A.name} und ${B.name} vermittelt, und es wurde besser.` : `Die Aussprache zwischen ${A.name} und ${B.name} ist misslungen.` });
  return id;
}
