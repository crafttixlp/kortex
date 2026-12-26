// Abstimmung über eine Dorfregel: ein Treffen am Marktplatz nach dem Muster der Schlichtung (gathering.js).
// Wer abstimmt, entscheidet nach der eigenen Haltung (recht.js). Mehrheit der Anwesenden, mindestens drei Stimmen.
import { peekRelation } from './relations.js';
import { addEpisode } from './memory.js';
import { answerInvite } from './plans.js';
import { plog, endPlan } from './planning.js';
import { makeGathering, gatherStep, names } from './gathering.js';
import { stir } from './inner.js';
import { ruleKind, VOTE_MIN, MAX_RULES, stance, tally, rechtStat, activeRules } from './recht.js';
import { isStimme, stimmeOf } from './macht.js';
import { erwachsen } from './leben.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Wer ruft die Abstimmung? Gibt es eine Dorfstimme, ruft sie (wenn sie vom Vorschlag gehört hat und ihn nicht klar ablehnt); sonst der Vorschlagende.
// Das Ziel des Vorhabens ist der Mitbewohner, den n am meisten mag; nur er gilt als Wunsch (wie bei der Schlichtung).
function pending(state, n) {
  const r = state.recht, stimme = stimmeOf(state);
  if (!r || r.voting != null) return null;
  for (const p of r.proposals) {
    if (p.status !== 'offen' || state.t - p.since < 60) continue;
    if (stimme ? (stimme === n.name && (p.by === n.name || n.recht?.heard?.[p.id] != null) && stance(state, n, p) >= -20) : p.by === n.name) return p;
  }
  return null;
}
export function abstimmungWish(state, n, o) {
  const p = pending(state, n);
  if (!p) return null;
  const best = state.npcs.filter((x) => x !== n).sort((a, b) => peekRelation(n.rel, b.name).affection - peekRelation(n.rel, a.name).affection)[0];
  if (!best || best.name !== o.name) return null;
  const rule = p.aufhebung != null ? ruleKind(state, p.kind).label : null, caller = isStimme(state, n.name);
  return { strength: 0.55 + clamp(stance(state, n, p) / 400, 0, 0.2), target: o.name, plan: { proposalId: p.id },
    reason: caller ? (p.by === n.name ? `will ${rule ? 'die Regel aufheben' : 'eine Regel im Dorf'}: ${ruleKind(state, p.kind).beschluss}, und ruft dazu als Dorfstimme eine Abstimmung aus` : `hat von ${p.by}s Vorschlag gehört und ruft als Dorfstimme eine Abstimmung aus`)
      : `hat ${rule ? 'die Aufhebung' : 'eine Regel'} vorgeschlagen und will, dass das Dorf darüber abstimmt` };
}
export const makeAbstimmung = (state) => makeGathering(state, 'social');

const cfg = (state, p) => ({
  inviteText: 'zu einer Abstimmung am Marktplatz', minGuests: VOTE_MIN - 1, noun: 'abstimmung',
  say: (o) => `${o.name}, komm zur Abstimmung am Marktplatz.`,
  eligible: (x) => erwachsen(x),
  accept: (st, plan, o, host) => answerInvite(st, { ...plan, kind: 'fest' }, o, host),
  hold: (st, host, here, gone, plan) => hold(st, host, here, plan),
});
export const runAbstimmung = (state, n, o, p) => {
  const prop = state.recht.proposals.find((x) => x.id === p.proposalId);
  if (!prop) return endPlan(state, p, 'abgesagt');
  if (p.status === 'einladend' && prop.status === 'offen') { prop.status = 'ladung'; state.recht.voting = prop.id; }
  return gatherStep(state, n, p, cfg(state, p));
};

// Die Abstimmung selbst: jeder Anwesende nach seiner Haltung; Ergebnis als Ereignis (regel, aufhebung oder abgelehnt)
export function hold(state, host, here, p) {
  const prop = state.recht.proposals.find((x) => x.id === p.proposalId), r = state.recht, k = ruleKind(state, prop.kind), voters = [host, ...here];
  const res = tally(state, voters, prop), cause = prop.eventId, rep = prop.aufhebung != null ? r.rules.find((x) => x.id === prop.aufhebung) : null;
  const sum = `${res.yes} von ${voters.length} Anwesenden (${names(voters.map((v) => v.name))}) stimmten dafür`;
  const full = res.passed && !rep && activeRules(state).length >= MAX_RULES, ok = res.passed && !full; // Mehrheit, aber das Regelwerk ist schon voll: abgelehnt
  let id;
  if (ok && rep) {
    rep.active = false; rep.repealedAt = state.t; prop.status = 'beschlossen'; rechtStat(state, 'aufhebungen');
    id = plog(state, p, 'aufhebung', host.name, `hat zur Abstimmung geladen, und ${sum}, die Regel von ${rep.by} aufzuheben`, `Das Dorf hebt die Regel auf: ${k.beschluss}`, cause);
  } else if (ok) {
    const rule = { id: ++r.seq, kind: prop.kind, since: state.t, by: prop.by, votes: `${res.yes}:${res.no}`, eventId: null, active: true, calledBy: host.name, proposalId: prop.id };
    const whose = prop.by === host.name ? 'den eigenen Vorschlag' : `den Vorschlag von ${prop.by}`;
    id = plog(state, p, 'regel', host.name, `hat zur Abstimmung geladen, und ${sum}, ${whose} anzunehmen`, `Das Dorf beschließt: ${k.beschluss}`, cause);
    rule.eventId = id; r.rules.push(rule); prop.status = 'beschlossen'; rechtStat(state, 'regeln');
  } else {
    prop.status = 'abgelehnt'; if (!rep) r.rejected[prop.kind] = state.t; else rep.repealNo = state.t; rechtStat(state, 'abgelehnt');
    id = plog(state, p, 'abgelehnt', host.name, full ? `hat zur Abstimmung geladen, und ${sum}, aber im Dorf gelten schon ${MAX_RULES} Regeln, mehr sind nicht möglich` : `hat zur Abstimmung geladen, aber nur ${res.yes} von ${voters.length} Anwesenden waren ${rep ? 'für die Aufhebung' : `für den Vorschlag von ${prop.by}`}`, `Das Dorf lehnt ab: ${k.beschluss}`, cause);
  }
  r.voting = null; rechtStat(state, 'abstimmungen');
  for (const v of voters) {
    const yes = stance(state, v, prop) > 0;
    addEpisode(v.mem, { t: state.t, place: p.place, who: voters.filter((x) => x !== v).map((x) => x.name), kind: 'abstimmung', feeling: yes === ok ? 15 : -10, event: id, text: `Das Dorf hat über „${k.label}“ abgestimmt: ${ok ? (rep ? 'aufgehoben' : 'beschlossen') : 'abgelehnt'}.` });
    if (yes !== ok) stir(v, 'aerger', 10, { about: host.name, why: 'wurde bei einer Abstimmung überstimmt', t: state.t });
  }
  return id;
}
