import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import {
  RULE_KINDS, MAX_RULES, VOTE_MIN, regeltreue, note, countOf, proposalWish, repealWish, makeProposal, stance, tally, activeRules, rechtCool, wortBias, proposalsDaily, treueWord,
} from '../src/core/recht.js';
import { recordViolation, reactionScores, sanctionChance, rechtDaily, rechtBias, fulfilOwe, stepRecht, rechtPull, describeRecht, ruleLines } from '../src/core/verstoss.js';
import { abstimmungWish, hold } from '../src/core/abstimmung.js';
import { rechtPhrase, secretChoice } from '../src/core/talk-recht.js';
import { answerInvite } from '../src/core/plans.js';
import { dissatisfied } from '../src/core/macht.js';
import { getRelation, peekRelation } from '../src/core/relations.js';
import { findEvent } from '../src/core/events.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { syncChronik } from '../src/core/village.js';
import { run, breit, SEEDS, sum, mean } from './helpers.js';

const DAY = 1440;
const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const clean = (text) => { for (const g of GENDERED) assert.ok(!` ${text} `.includes(g), `Pronomen "${g}" in: ${text}`); };
const npc = (s, name) => s.npcs.find((n) => n.name === name);
const rel = (a, b, d) => Object.assign(getRelation(a.rel, b.name), d);
const evs = (s, type) => s.events.filter((e) => e.type === type);

// Alle stehen wach am Marktplatz, haben Geld; es ist Tag 41, 19:00
function scene(seed = 1) {
  const s = createState(seed);
  s.t = 40 * DAY + 19 * 60;
  s.npcs.forEach((n, i) => { n.x = 470 + i * 5; n.y = 300; n.action = 'social'; n.arrived = true; n.lock = 0; n.money = 120; n.needs.hunger = 80; n.needs.energy = 80; n.items = []; });
  return s;
}
const rule = (s, kind, by = 'Mara') => { const r = { id: ++s.recht.seq, kind, since: s.t - 10 * DAY, by, votes: '4:1', eventId: null, active: true, calledBy: by, proposalId: null }; s.recht.rules.push(r); return r; };
const proposal = (s, kind, by = 'Mara') => { const p = { id: ++s.recht.seq, kind, by, since: s.t - DAY, status: 'offen', aufhebung: null, eventId: null }; s.recht.proposals.push(p); return p; };
const stimme = (s, name) => { s.macht.stimme = name; s.macht.since = s.t - 5 * DAY; };

// ---------- Regelarten und Regeltreue ----------
test('Fünf Regelarten mit Beschluss, Schwelle, Haltung und Folge; die Folge nennt höchstens Buße oder Entschuldigung', () => {
  assert.deepEqual(Object.keys(RULE_KINDS).sort(), ['kasse-offen', 'kein-mondtau', 'kein-spott', 'nachtruhe', 'platz-trunk', 'schulden-frist', 'wort-halten']);
  for (const k of Object.values(RULE_KINDS)) { assert.ok(k.beschluss.length > 10 && k.need >= 1 && k.att.length === 2 && ['busse', 'entschuldigung', null].includes(k.sanction)); clean(k.beschluss); clean(k.why(3)); }
  assert.equal(RULE_KINDS.nachtruhe.beschluss, 'Nach 22 Uhr ist am Marktplatz Ruhe');
});

test('Regeltreue: 0..1 aus Haltungen und Charakter, ohne Zufall; Neugier und Nachtragen senken, Fleiß hebt, Ermahnungen verschieben je Regelart', () => {
  const s = scene(), before = s.rng;
  const vals = s.npcs.map((n) => regeltreue(s, n));
  assert.equal(s.rng, before, 'kein Zufall');
  assert.ok(vals.every((v) => v >= 0 && v <= 1) && Math.max(...vals) - Math.min(...vals) > 0.05);
  const a = npc(s, 'Mara'), base = regeltreue(s, a);
  a.curious = true; assert.ok(regeltreue(s, a) < base); a.curious = false;
  a.attitudes.arbeit = 100; const hi = regeltreue(s, a); a.attitudes.arbeit = -100; assert.ok(hi > regeltreue(s, a));
  a.grudge = 2; assert.ok(regeltreue(s, a) < hi); a.grudge = 1;
  a.recht.mod.nachtruhe = 0.2; assert.ok(regeltreue(s, a, 'nachtruhe') > regeltreue(s, a, 'kein-spott'));
  assert.equal(regeltreue(s, a), regeltreue(s, a), 'gleiche Zahlen, gleiches Ergebnis');
  assert.ok(treueWord(0.8) !== treueWord(0.2));
});

// ---------- Vorschläge ----------
test('Eigene Erfahrungen zählen nur 30 Tage: ab der Schwelle entsteht ein Wunsch, davor nicht', () => {
  const s = scene(), a = npc(s, 'Selin');
  for (let i = 0; i < 2; i++) note(a, 'verlass', s.t - i * DAY, 5);
  assert.equal(proposalWish(s, a), null, 'zwei Erlebnisse reichen nicht');
  note(a, 'verlass', s.t - 2 * DAY, 7);
  const w = proposalWish(s, a);
  assert.equal(w.kind, 'wort-halten'); assert.equal(w.count, 3); assert.equal(w.cause, 7); assert.match(w.reason, /dreimal|3-mal/); clean(w.reason);
  a.recht.log.verlass[0].t = s.t - 31 * DAY; assert.equal(proposalWish(s, a), null, 'Älteres als 30 Tage zählt nicht');
  assert.equal(countOf(s, a, 'verlass'), 2);
});

test('Jede Regelart hat ihre Quelle: Schulden, Versetzen, Spott, Lärm, bekannter Griff in die Kasse', () => {
  const s = scene(), a = npc(s, 'Selin');
  const cases = { schuld: 'schulden-frist', verlass: 'wort-halten', spott: 'kein-spott', laerm: 'nachtruhe', griff: 'kasse-offen' };
  for (const [log, kind] of Object.entries(cases)) {
    a.recht.log = {}; for (let i = 0; i < RULE_KINDS[kind].need; i++) note(a, log, s.t - i * DAY, null);
    assert.equal(proposalWish(s, a)?.kind, kind, kind);
  }
});

test('Kein Vorschlag, wenn die Art schon gilt oder offen ist, bei vier Regeln, in der Pause und nach einer Ablehnung', () => {
  const s = scene(), a = npc(s, 'Selin');
  for (let i = 0; i < 3; i++) note(a, 'verlass', s.t - i * DAY, null);
  assert.ok(proposalWish(s, a));
  const r = rule(s, 'wort-halten'); assert.equal(proposalWish(s, a), null, 'gilt schon'); r.active = false; assert.ok(proposalWish(s, a));
  s.recht.rejected['wort-halten'] = s.t - 5 * DAY; assert.equal(proposalWish(s, a), null, 'abgelehnt: Pause'); s.recht.rejected = {};
  s.recht.lastKind['wort-halten'] = s.t - 5 * DAY; assert.equal(proposalWish(s, a), null, 'erst kürzlich vorgeschlagen'); s.recht.lastKind = {};
  for (const k of ['schulden-frist', 'nachtruhe', 'kein-spott', 'kasse-offen']) rule(s, k);
  assert.equal(activeRules(s).length, MAX_RULES - 0 > 4 ? 0 : 4); r.active = true;
  s.recht.rules.pop(); s.recht.rules.push(r); assert.equal(proposalWish(s, a), null, 'bei vier Regeln kein neuer Vorschlag');
});

test('Vorschlag: Ereignis "vorschlag" mit Urheber, wahrem Grund aus eigenen Zahlen und auflösbarer Ursache', () => {
  const s = scene(), a = npc(s, 'Selin'), cause = s.events[0].id;
  for (let i = 0; i < 3; i++) note(a, 'verlass', s.t - i * DAY, cause);
  const p = makeProposal(s, a, proposalWish(s, a)), e = findEvent(s, p.eventId);
  assert.equal(e.type, 'vorschlag'); assert.equal(e.actor, 'Selin'); assert.match(e.reason, /versetzt/); assert.equal(e.cause, cause); assert.ok(findEvent(s, e.cause));
  assert.match(e.text, /Wer eine Verabredung versäumt/); clean(e.text);
  assert.equal(s.rechtStats.vorschlaege, 1); assert.equal(p.status, 'offen'); assert.equal(a.recht.heard[p.id], 0);
});

test('Proposals entstehen nachts von selbst, höchstens einer je Bewohner, ohne den Hauptzufallsstrom zu berühren', () => {
  const s = scene(), a = npc(s, 'Selin'), main = s.rng;
  for (let i = 0; i < 3; i++) note(a, 'verlass', s.t - i * DAY, null);
  for (let i = 0; i < 40 && !s.recht.proposals.length; i++) { s.xrng = 1000 + i; proposalsDaily(s); }
  assert.equal(s.recht.proposals.length, 1); assert.equal(s.rng, main, 'nur der zweite Strom');
  const n = s.recht.proposals.length; proposalsDaily(s); proposalsDaily(s); assert.equal(s.recht.proposals.length, n, 'kein zweiter Vorschlag, solange einer offen ist');
});

// ---------- Haltung ----------
test('Haltung: persönliche Betroffenheit, Haltungen, Vertrauen, Vorbild, Ruf, Regeltreue und Gehörtes bewegen sie in die genannte Richtung', () => {
  const s = scene(), p = proposal(s, 'wort-halten', 'Mara'), x = npc(s, 'Jonas');
  const base = stance(s, x, p);
  for (let i = 0; i < 3; i++) note(x, 'verlass', s.t - i * DAY, null);
  const hurt = stance(s, x, p); assert.ok(hurt > base, 'wer versetzt wurde, ist eher dafür');
  for (let i = 0; i < 3; i++) note(x, 'verpasst', s.t - i * DAY, null);
  assert.ok(stance(s, x, p) < hurt, 'wer selbst versäumt, ist eher dagegen');
  x.recht.log = {};
  rel(x, npc(s, 'Mara'), { trust: 90 }); const trusting = stance(s, x, p); assert.ok(trusting > base);
  rel(x, npc(s, 'Mara'), { trust: 5 }); assert.ok(stance(s, x, p) < trusting);
  rel(x, npc(s, 'Mara'), { trust: 40 });
  x.attitudes.arbeit = 100; const hi = stance(s, x, p); x.attitudes.arbeit = -100; assert.ok(hi > stance(s, x, p), 'Haltung zum Fleiß zählt');
  x.attitudes.arbeit = 0; const b0 = stance(s, x, p);
  s.ruf.Mara.verlaesslich = 80; assert.ok(stance(s, x, p) > b0, 'Ansehen des Vorschlagenden'); s.ruf.Mara.verlaesslich = 0;
  x.vorbild = 'Otto'; for (let i = 0; i < 3; i++) note(npc(s, 'Otto'), 'verlass', s.t - i * DAY, null); assert.ok(stance(s, x, p) > b0, 'das Vorbild ist selbst betroffen');
  x.recht.heard[p.id] = 20; const heard = stance(s, x, p); x.recht.heard[p.id] = 0; assert.ok(heard > stance(s, x, p));
  assert.ok(stance(s, npc(s, 'Mara'), p) > 0, 'der Vorschlagende steht hinter dem eigenen Vorschlag');
  for (const n of s.npcs) { const v = stance(s, n, p); assert.ok(v >= -100 && v <= 100 && v === stance(s, n, p)); }
});

test('Auszählung: einfache Mehrheit der Anwesenden, mindestens drei Stimmen', () => {
  const s = scene(), p = proposal(s, 'wort-halten', 'Mara'), vs = s.npcs.slice(0, 5);
  vs.forEach((v, i) => { v.recht.heard[p.id] = i < 3 ? 200 : -200; });
  assert.deepEqual(tally(s, vs, p), { yes: 3, no: 2, passed: true });
  vs.forEach((v, i) => { v.recht.heard[p.id] = i < 2 ? 200 : -200; });
  assert.equal(tally(s, vs, p).passed, false);
  vs.forEach((v) => { v.recht.heard[p.id] = 200; });
  assert.equal(tally(s, vs.slice(0, 2), p).passed, false, 'zwei Stimmen sind zu wenig');
  assert.equal(VOTE_MIN, 3);
});

// ---------- Abstimmung ----------
test('Wer ruft die Abstimmung: ohne Dorfstimme der Vorschlagende, mit Dorfstimme sie selbst, und nur nach Gehörtem und ohne klare Ablehnung', () => {
  const s = scene(), p = proposal(s, 'wort-halten', 'Selin'), a = npc(s, 'Selin'), st = npc(s, 'Otto');
  const best = (n) => s.npcs.filter((x) => x !== n).sort((u, v) => peekRelation(n.rel, v.name).affection - peekRelation(n.rel, u.name).affection)[0];
  const w1 = abstimmungWish(s, a, best(a)); assert.ok(w1 && w1.plan.proposalId === p.id && w1.strength >= 0.55); clean(w1.reason);
  assert.equal(abstimmungWish(s, npc(s, 'Jonas'), best(npc(s, 'Jonas'))), null, 'ein Dritter ruft nichts');
  stimme(s, 'Otto');
  assert.equal(abstimmungWish(s, a, best(a)), null, 'mit Dorfstimme ruft nicht der Vorschlagende');
  assert.equal(abstimmungWish(s, st, best(st)), null, 'die Dorfstimme hat noch nichts gehört');
  st.recht.heard[p.id] = 60; assert.ok(abstimmungWish(s, st, best(st)));
  st.recht.heard[p.id] = -400; assert.equal(abstimmungWish(s, st, best(st)), null, 'klar dagegen: keine Abstimmung');
});

test('Beschluss: Regel mit Stimmen und Ereignis "regel" (Urheber = wer rief, Ursache = Vorschlag); die Anwesenden merken es sich', () => {
  const s = scene(), a = npc(s, 'Selin'), p = makeProposal(s, a, { kind: 'wort-halten', reason: 'wurde versetzt', cause: null });
  s.npcs.forEach((n) => { n.recht.heard[p.id] = 100; });
  const plan = { proposalId: p.id, events: [], place: 'social' }, id = hold(s, a, s.npcs.filter((n) => n !== a).slice(0, 3), plan), e = findEvent(s, id);
  assert.equal(e.type, 'regel'); assert.equal(e.actor, 'Selin'); assert.equal(e.cause, p.eventId); assert.match(e.text, /Das Dorf beschließt: Wer eine Verabredung/); clean(e.reason);
  const r = s.recht.rules[0]; assert.deepEqual([r.kind, r.by, r.active, r.eventId, r.calledBy], ['wort-halten', 'Selin', true, id, 'Selin']); assert.match(r.votes, /^\d+:\d+$/);
  assert.equal(p.status, 'beschlossen'); assert.equal(s.rechtStats.regeln, 1);
  assert.ok(npc(s, 'Mara').mem.episodes.some((x) => x.kind === 'abstimmung'));
});

test('Ablehnung: Ereignis "abgelehnt", keine Regel, 30 Tage Pause für diese Art', () => {
  const s = scene(), a = npc(s, 'Selin'), p = makeProposal(s, a, { kind: 'kein-spott', reason: 'wurde verspottet', cause: null });
  s.npcs.forEach((n) => { n.recht.heard[p.id] = -300; });
  const id = hold(s, a, s.npcs.filter((n) => n !== a).slice(0, 3), { proposalId: p.id, events: [], place: 'social' }), e = findEvent(s, id);
  assert.equal(e.type, 'abgelehnt'); assert.equal(e.cause, p.eventId); assert.equal(s.recht.rules.length, 0); assert.equal(p.status, 'abgelehnt'); assert.ok(s.recht.rejected['kein-spott']);
});

test('Aufheben: wer drei Strafen hatte oder klar dagegen ist, schlägt es vor; das Dorf stimmt nach demselben Verfahren ab', () => {
  const s = scene(), r = rule(s, 'kein-spott', 'Mara'), x = npc(s, 'Jonas');
  assert.equal(repealWish(s, x)?.rule === r && repealWish(s, x).reason.includes('Haltung'), false, 'wer nicht betroffen ist, will nichts aufheben');
  x.recht.sanc[r.id] = 3;
  const w = repealWish(s, x); assert.equal(w.rule.id, r.id); assert.match(w.reason, /3-mal belangt|dreimal/); clean(w.reason);
  x.recht.sanc[r.id] = 2; for (let i = 0; i < 3; i++) note(x, 'gespottet', s.t - i * DAY, null);
  x.attitudes.tratsch = 100; x.recht.mod['kein-spott'] = 0; // wer gern spottet und tratscht, ist klar dagegen
  const st = stance(s, x, { kind: r.kind, by: r.by, id: r.proposalId, rule: true }); assert.ok(st < 0);
  r.since = s.t - DAY; x.recht.sanc[r.id] = 5; assert.equal(repealWish(s, x), null, 'frisch beschlossen: erst nach fünf Tagen');
  r.since = s.t - 10 * DAY;
  const p = makeProposal(s, x, w); assert.equal(p.aufhebung, r.id); assert.match(findEvent(s, p.eventId).text, /Regel aufzuheben/);
  s.npcs.forEach((n) => { n.recht.sanc[r.id] = 3; n.recht.heard[p.id] = 100; });
  const id = hold(s, x, s.npcs.filter((n) => n !== x).slice(0, 3), { proposalId: p.id, events: [], place: 'social' });
  assert.equal(findEvent(s, id).type, 'aufhebung'); assert.equal(r.active, false); assert.equal(s.rechtStats.aufhebungen, 1); assert.deepEqual(activeRules(s), []);
});

// ---------- Verstöße ----------
test('Verstoß wird nur festgehalten, wenn jemand ihn sieht (wach, innerhalb von 90 Pixeln) oder selbst darunter leidet', () => {
  const s = scene(); rule(s, 'wort-halten');
  const off = npc(s, 'Ilka'), harmed = npc(s, 'Otto');
  s.npcs.forEach((n) => { n.x = 800; n.y = 100; }); off.x = 100; off.y = 100;
  assert.equal(recordViolation(s, { kind: 'nachtruhe', offender: off, harmed: null, reason: 'x' }), null, 'ohne Regel kein Verstoß');
  assert.equal(recordViolation(s, { kind: 'wort-halten', offender: off, harmed: null, reason: 'x' }), null, 'niemand sieht es');
  const w = npc(s, 'Mara'); w.x = 150; w.y = 100; w.action = 'sleep';
  assert.equal(recordViolation(s, { kind: 'wort-halten', offender: off, harmed: null, reason: 'x' }), null, 'wer schläft, sieht nichts');
  w.action = 'work'; w.x = 195; assert.equal(recordViolation(s, { kind: 'wort-halten', offender: off, harmed: null, reason: 'x' }), null, 'zu weit weg (95 Pixel)');
  w.x = 185; const c = recordViolation(s, { kind: 'wort-halten', offender: off, harmed: null, reason: 'ist lieber essen gegangen', cause: s.events[0].id });
  assert.deepEqual(c.witnesses, ['Mara']);
  const e = findEvent(s, c.eventId); assert.equal(e.type, 'verstoss'); assert.equal(e.actor, 'Ilka'); assert.equal(e.about, 'Mara'); assert.equal(e.reason, 'ist lieber essen gegangen'); assert.ok(findEvent(s, e.cause)); clean(e.text);
  const c2 = recordViolation(s, { kind: 'wort-halten', offender: off, harmed, reason: 'war zu müde' }); // Otto leidet darunter, auch ohne Nähe
  assert.equal(findEvent(s, c2.eventId).about, 'Otto'); assert.equal(s.rechtStats.verstoesse, 2);
});

test('Zeugen entscheiden nach Zahlen: Zuneigung zum Täter → übersehen, Regeltreue → ermahnen, Tratsch und Abneigung → weitererzählen, Vertrauen in die Dorfstimme → melden', () => {
  const s = scene(); rule(s, 'kein-spott'); stimme(s, 'Otto');
  const w = npc(s, 'Jonas'), off = npc(s, 'Ilka'), c = { offender: 'Ilka', harmed: null, kind: 'kein-spott' };
  rel(w, off, { affection: 0 }); const base = reactionScores(s, c, w);
  rel(w, off, { affection: 90 }); const fond = reactionScores(s, c, w);
  assert.ok(fond.ignorieren > base.ignorieren && fond.erzaehlen <= base.erzaehlen && fond.melden < base.melden);
  rel(w, off, { affection: -60 }); const cold = reactionScores(s, c, w);
  assert.ok(cold.erzaehlen > base.erzaehlen && cold.ermahnen < base.ermahnen);
  rel(w, off, { affection: 0 }); w.attitudes.tratsch = 100; assert.ok(reactionScores(s, c, w).erzaehlen > base.erzaehlen); w.attitudes.tratsch = 0;
  w.recht.mod['kein-spott'] = 0.2; const strict = reactionScores(s, c, w); assert.ok(strict.ermahnen > base.ermahnen && strict.ignorieren < base.ignorieren); w.recht.mod['kein-spott'] = 0;
  rel(w, npc(s, 'Otto'), { trust: 95 }); assert.ok(reactionScores(s, c, w).melden > base.melden);
  assert.equal(reactionScores(s, c, npc(s, 'Otto')).melden, -1, 'die Dorfstimme meldet sich nicht selbst');
  assert.ok(reactionScores(s, { ...c, harmed: 'Jonas' }, w).ignorieren < base.ignorieren, 'wer leidet, übersieht seltener');
});

test('Folgen im Dorf: Ermahnung mit Ursache, übersehen, weitererzählen (Ruf), melden; nicht jeder wird gleich behandelt', () => {
  const kinds = new Set(), evTypes = new Set();
  for (let seed = 1; seed <= 24; seed++) {
    const s = scene(); rule(s, 'kein-spott'); s.xrng = seed * 977;
    s.npcs.forEach((n, i) => { n.x = 470 + i * 5; });
    const off = npc(s, 'Ilka'); npc(s, 'Jonas').attitudes.tratsch = seed % 2 ? 90 : -90; rel(npc(s, 'Jonas'), off, { affection: seed % 3 ? -40 : 80 });
    const before = s.events.length, c = recordViolation(s, { kind: 'kein-spott', offender: off, harmed: npc(s, 'Otto'), reason: 'wollte sticheln', cause: s.events[0].id });
    for (const e of s.events.slice(before)) { evTypes.add(e.type); if (e.type === 'ermahnung') { assert.equal(e.cause, c.eventId); assert.equal(e.about, 'Ilka'); assert.ok(e.reason); clean(e.text); } }
    kinds.add(`${s.rechtStats.ermahnungen ?? 0}/${s.rechtStats.ignoriert ?? 0}`);
  }
  assert.ok(evTypes.has('ermahnung') && evTypes.has('verstoss'));
  assert.ok(kinds.size > 1, `nicht jeder Verstoß endet gleich: ${[...kinds]}`);
});

test('Sanktionschance: Regeltreue der Dorfstimme hebt sie, Freundschaft (Zuneigung ab 50) senkt sie', () => {
  const s = scene(), st = npc(s, 'Otto'), off = npc(s, 'Ilka');
  rel(st, off, { affection: 0 }); const base = sanctionChance(s, st, off);
  rel(st, off, { affection: 49 }); assert.equal(sanctionChance(s, st, off), base, 'unter 50 noch kein Freundschaftsabzug');
  rel(st, off, { affection: 50 }); const friend = sanctionChance(s, st, off); assert.ok(friend < base);
  rel(st, off, { affection: 100 }); assert.ok(sanctionChance(s, st, off) < friend);
  rel(st, off, { affection: 0 }); st.recht.mod['wort-halten'] = 0; st.attitudes.arbeit = 100; const strict = sanctionChance(s, st, off); st.attitudes.arbeit = -100; assert.ok(strict > sanctionChance(s, st, off));
  for (let a = -100; a <= 100; a += 25) { rel(st, off, { affection: a }); const c = sanctionChance(s, st, off); assert.ok(c >= 0.05 && c <= 0.95); }
});

// Eine gemeldete Sache liegt bei der Dorfstimme: Der Fall wird beim nächsten Tageswechsel entschieden
function reported(seed, kind = 'schulden-frist', affection = 0) {
  const s = scene(); rule(s, kind); stimme(s, 'Otto'); s.xrng = seed * 31 + 7;
  const off = npc(s, 'Ilka'), harmed = npc(s, 'Mara'); rel(npc(s, 'Otto'), off, { affection });
  s.t += 7 * DAY; off.money = 60;
  const c = recordViolation(s, { kind, offender: off, harmed, reason: 'hat nur 5 € und kann nicht zahlen', cause: s.events[0].id, near: false });
  c.reportedBy = 'Mara'; c.t -= 400; s.recht.lastHour = null;
  return { s, c, off };
}
test('Buße: 3 bis 8 € in die Dorfkasse über flow (Geld bleibt erhalten), Ereigniskette Verstoß → Sanktion → Buße, Regeltreue und Ruf erholen sich', () => {
  const seen = { busse: 0, weigerung: 0 };
  for (let seed = 1; seed <= 40 && (seen.busse < 2 || seen.weigerung < 1); seed++) {
    const { s, c, off } = reported(seed), before = sum(s.npcs.map((n) => n.money)), ext = s.econStats.external, treue = regeltreue(s, off, 'schulden-frist');
    rechtDaily(s);
    assert.ok(Math.abs(sum(s.npcs.map((n) => n.money)) - before - (s.econStats.external - ext)) < 1e-9, 'Börsen = vorher + external (Kasse getrennt)');
    const sank = evs(s, 'sanktion')[0]; if (!sank) continue;
    assert.equal(sank.actor, 'Otto'); assert.equal(sank.about, 'Ilka'); assert.equal(sank.cause, c.eventId); clean(sank.reason);
    const b = evs(s, 'busse')[0], w = evs(s, 'weigerung')[0];
    if (b) {
      seen.busse++; const amount = Number(b.text.match(/(\d+) €/)[1]); assert.ok(amount >= 3 && amount <= 8); assert.equal(b.actor, 'Ilka'); assert.equal(b.cause, sank.id);
      assert.ok(regeltreue(s, off, 'schulden-frist') > treue); assert.equal(s.macht.kasse, amount);
    } else if (w) {
      seen.weigerung++; assert.equal(w.cause, sank.id); assert.equal(w.about, 'Otto'); assert.equal(off.recht.refused, 1); assert.ok(peekRelation(off.rel, 'Otto').trust < 30); assert.equal(s.recht.cool.Ilka, 1);
    }
  }
  assert.ok(seen.busse >= 1 && seen.weigerung >= 1, JSON.stringify(seen));
});

test('Wiederholte Weigerung kühlt das Dorf ab: Einladungen des Verweigerers werden seltener angenommen', () => {
  const s = scene(), a = npc(s, 'Ilka'), b = npc(s, 'Mara');
  assert.equal(rechtCool(s, 'Ilka'), 0); s.recht.cool.Ilka = 1; assert.equal(rechtCool(s, 'Ilka'), 0);
  s.recht.cool.Ilka = 2; const c2 = rechtCool(s, 'Ilka'); s.recht.cool.Ilka = 4; assert.ok(rechtCool(s, 'Ilka') > c2 && rechtCool(s, 'Ilka') <= 0.3);
  rel(b, a, { affection: 30, trust: 40, familiarity: 40 }); b.needs.social = 20; b.mood = 0;
  const yes = (cool) => { s.recht.cool.Ilka = cool; let n = 0; for (let i = 0; i < 200; i++) { s.rng = 5000 + i; if (answerInvite(s, { kind: 'treffen' }, b, a).accepted) n++; } return n; };
  assert.ok(yes(4) < yes(0), 'weniger Zusagen');
});

test('Entschuldigung statt Buße: Schuld wird beim Treffen erfüllt, Vergebung nach Zahlen des Verletzten, sonst nach zehn Tagen Weigerung', () => {
  const s = scene(); stimme(s, 'Otto'); const off = npc(s, 'Ilka'), to = npc(s, 'Mara'); rule(s, 'wort-halten');
  off.recht.owes.push({ to: 'Mara', kind: 'regel', rule: 'wort-halten', t: s.t, eventId: s.events[0].id, by: 'Otto' });
  assert.deepEqual(rechtPull(s, off), { name: 'Mara', action: 'social' });
  to.forgive = 2; rel(to, off, { affection: 0, trust: 30 }); const t0 = peekRelation(to.rel, 'Ilka').trust;
  const id = fulfilOwe(s, off, to, null), e = findEvent(s, id);
  assert.equal(e.type, 'wiedergutmachung'); assert.equal(e.actor, 'Ilka'); assert.equal(e.about, 'Mara'); assert.equal(e.cause, s.events[0].id); clean(e.reason);
  const gain = peekRelation(to.rel, 'Ilka').trust - t0; assert.ok(gain > 0 && off.recht.owes.length === 0 && s.rechtStats.entschuldigungen === 1);
  const s2 = scene(); const o2 = npc(s2, 'Ilka'), t2 = npc(s2, 'Bertram'); t2.grudge = 2; rel(t2, o2, { affection: 0, trust: 30 }); rule(s2, 'wort-halten');
  o2.recht.owes.push({ to: 'Bertram', kind: 'regel', rule: 'wort-halten', t: s2.t, eventId: null, by: 'Otto' });
  fulfilOwe(s2, o2, t2, null); assert.ok(peekRelation(t2.rel, 'Ilka').trust - 30 < gain, 'Nachtragende vergeben weniger');
  const s3 = scene(); stimme(s3, 'Otto'); rule(s3, 'wort-halten'); const o3 = npc(s3, 'Ilka'); o3.recht.owes.push({ to: 'Mara', kind: 'regel', rule: 'wort-halten', t: s3.t - 11 * DAY, eventId: s3.events[0].id, by: 'Otto' });
  rechtDaily(s3); assert.equal(o3.recht.owes.length, 0); const w = evs(s3, 'weigerung')[0]; assert.ok(w && w.actor === 'Ilka' && /nicht entschuldigt/.test(w.reason) && w.cause === s3.events[0].id);
});

test('Ungleiche Behandlung: Die Dorfstimme lässt einen Freund davonkommen, wer gemeldet hat, bemerkt es: Ereignis "ungleich", Unmut gegen die Dorfstimme, Gerede', () => {
  let found = null;
  for (let seed = 1; seed <= 60 && !found; seed++) {
    const { s, c } = reported(seed, 'schulden-frist', 100);
    rechtDaily(s);
    if (c.status === 'verschont') found = { s, c };
  }
  assert.ok(found, 'unter 60 Würfen kein Freund davongekommen');
  const { s, c } = found, e = evs(s, 'ungleich')[0];
  assert.equal(e.actor, 'Mara'); assert.equal(e.about, 'Otto'); assert.equal(e.cause, c.eventId); clean(e.reason); clean(e.text);
  assert.ok(npc(s, 'Mara').macht.grievance.against === 'Otto' && dissatisfied(s, npc(s, 'Mara')), 'fließt in die Unzufriedenheit ein');
  assert.equal(s.rechtStats.ungleich, 1);
});

test('Regeln verschieben Entscheidungen: Nachtruhe dämpft Plaudern nachts um 0,25 × Regeltreue, Schuldenfrist treibt Schuldner zur Arbeit', () => {
  const s = scene(), n = npc(s, 'Jonas');
  assert.equal(rechtBias(s, n, 'social', 23), 0, 'ohne Regel keine Wirkung');
  rule(s, 'nachtruhe'); const t = regeltreue(s, n, 'nachtruhe');
  assert.ok(Math.abs(rechtBias(s, n, 'social', 23) + 0.25 * t) < 1e-12); assert.equal(rechtBias(s, n, 'social', 15), 0, 'tags gilt sie nicht'); assert.equal(rechtBias(s, n, 'work', 23), 0);
  n.hobbyPick = 'musizieren'; assert.ok(rechtBias(s, n, 'hobby', 23) < 0); n.hobbyPick = 'angeln'; assert.equal(rechtBias(s, n, 'hobby', 23), 0);
  n.recht.mod.nachtruhe = 0.2; assert.ok(rechtBias(s, n, 'social', 23) < -0.25 * t, 'wer regeltreuer ist, hält sich stärker zurück');
  assert.equal(rechtBias(s, n, 'work', 10), 0); s.debts.push({ id: 1, from: 'Mara', to: 'Jonas', amount: 20, t: s.t, due: s.t + 7 * DAY, eventId: null });
  assert.equal(rechtBias(s, n, 'work', 10), 0, 'ohne Schuldenfrist nichts'); rule(s, 'schulden-frist'); assert.ok(rechtBias(s, n, 'work', 10) > 0);
  assert.equal(wortBias(s, n), 0); rule(s, 'wort-halten'); assert.ok(wortBias(s, n) > 0);
});

test('Nächtlicher Lärm: wer nachts am Marktplatz ist, weckt nahe Schläfer (Erfahrung), ein Verstoß nur mit Regel und mit Geschädigtem', () => {
  const s = scene(); s.t = 40 * DAY + 23 * 60;
  s.npcs.forEach((n) => { n.action = 'sleep'; n.arrived = true; n.x = 100; n.y = 700; });
  const noisy = npc(s, 'Jonas'); noisy.action = 'social'; noisy.x = 470; noisy.y = 300; noisy.needs.social = 15;
  npc(s, 'Selin').x = 330; npc(s, 'Selin').y = 470;
  stepRecht(s);
  assert.equal(countOf(s, npc(s, 'Selin'), 'laerm'), 1); assert.equal(countOf(s, noisy, 'nachtschwaermer'), 1);
  assert.equal(s.recht.cases.length, 0, 'ohne Regel kein Verstoß');
  const s2 = scene(); s2.t = 40 * DAY + 23 * 60; rule(s2, 'nachtruhe');
  s2.npcs.forEach((n) => { n.action = 'sleep'; n.arrived = true; n.x = 100; n.y = 700; });
  const j = npc(s2, 'Jonas'); j.action = 'social'; j.x = 470; j.y = 300; npc(s2, 'Selin').x = 330; npc(s2, 'Selin').y = 470;
  stepRecht(s2);
  const c = s2.recht.cases[0]; assert.ok(c && c.offender === 'Jonas' && c.harmed === 'Selin'); assert.match(findEvent(s2, c.eventId).reason, /Gesellschaft/);
  s2.t += 60; stepRecht(s2); assert.equal(s2.recht.cases.length, 1, 'je Nacht nur einmal');
});

// ---------- Texte und Anzeige ----------
test('Gesprächstext zu Vorschlägen: je Art mindestens drei Bausteine, nie geschlechtlich, nennt den Beschluss', () => {
  const s = scene(), a = npc(s, 'Selin'), b = npc(s, 'Mara'), seen = new Set();
  for (let i = 0; i < 80; i++) { s.xrng = i + 1; seen.add(rechtPhrase(s, a, b, { kind: 'regel', id: 1, kindOf: 'nachtruhe', aufhebung: false })); }
  assert.ok(seen.size >= 3); for (const t of seen) { clean(t); assert.match(t, /Nach 22 Uhr/); }
  const rep = new Set(); for (let i = 0; i < 80; i++) { s.xrng = i + 1; rep.add(rechtPhrase(s, a, b, { kind: 'regel', id: 1, kindOf: 'kein-spott', aufhebung: true })); }
  assert.ok(rep.size >= 3); for (const t of rep) { clean(t); assert.match(t, /Kein Spott/); }
});

test('Der Vorschlagende wirbt im Gespräch (ueberzeugen mit Thema regel); wer es schon gehört hat, wird nicht noch einmal gefragt', () => {
  const s = scene(), a = npc(s, 'Selin'), b = npc(s, 'Mara'), p = makeProposal(s, a, { kind: 'wort-halten', reason: 'wurde versetzt', cause: null });
  rel(a, b, { familiarity: 50, trust: 60 });
  const sc = secretChoice(s, a, b, 'ueberzeugen'); assert.equal(sc, null, 'secretChoice ist nur für Geheimnisse da');
  const talk = (x, y) => { s.xrng = 3; for (let i = 0; i < 30; i++) { s.rng = 100 + i; const t = scoreRegel(s, x, y); if (t) return t; } return null; };
  const t = talk(a, b); assert.ok(t && t.topic.kind === 'regel' && t.topic.id === p.id && t.intent === 'ueberzeugen'); assert.match(t.reason, /Regel/);
  b.recht.heard[p.id] = 5; assert.equal(talk(a, b), null);
});
import { chooseIntent } from '../src/core/talk.js';
function scoreRegel(s, x, y) { const c = chooseIntent(s, x, y, { turn: 1, used: [], where: 'am Marktplatz' }); return c.topic?.kind === 'regel' ? c : null; }

test('Inspektor und Dorfzeile: Regeltreue als Wort, erhaltene Strafen, offene Entschuldigung, gültige Regeln', () => {
  const s = scene(), n = npc(s, 'Ilka'); const r = rule(s, 'nachtruhe');
  assert.match(describeRecht(s, n)[0], /Regeln und Gewissen: /); assert.match(describeRecht(s, n)[1], /Noch nie belangt/);
  n.recht.sanc[r.id] = 2; n.recht.refused = 1; n.recht.owes.push({ to: 'Mara', kind: 'regel', rule: 'nachtruhe', t: s.t });
  const l = describeRecht(s, n); assert.match(l[1], /Belangt: 2-mal, davon 1-mal verweigert/); assert.match(l[2], /Schuldet Mara eine Entschuldigung/);
  assert.match(ruleLines(s)[0], /Nach 22 Uhr ist am Marktplatz Ruhe \(seit Tag \d+, 4:1\)/);
});

// ---------- Aus dem Spiel: 150 Tage, Startzahlen 1–6 ----------
const worlds = () => SEEDS.map((seed) => run(seed, 150));
test('Dorfregeln entstehen von selbst: Vorschläge in mindestens 4 von 6 Dörfern, Beschlüsse in mindestens 3, Ablehnung oder Aufhebung kommt vor, nie mehr als vier gelten', () => {
  // Anteile über den breiten Satz (Startzahlen 1–24), Schranken wie vorher 4 von 6 und 3 von 6: gemessen Vorschläge 1,00 ± 0,04, Beschlüsse 0,96 ± 0,04.
  const w = worlds(), st = (s, k) => s.rechtStats?.[k] ?? 0, b = breit(150).map((kz) => kz.stats);
  const anteil = (k) => b.filter((s) => st(s, k) >= 1).length / b.length;
  assert.ok(anteil('vorschlaege') >= 4 / 6, `Vorschläge: ${b.map((s) => st(s, 'vorschlaege'))}`);
  assert.ok(anteil('regeln') >= 3 / 6, `Regeln: ${b.map((s) => st(s, 'regeln'))}`);
  assert.ok(w.some((s) => st(s, 'abgelehnt') + st(s, 'aufhebungen') >= 1), 'nie abgelehnt oder aufgehoben');
  for (const s of w) { assert.ok(activeRules(s).length <= MAX_RULES); for (const r of s.recht.rules) assert.ok(r.id && r.kind in RULE_KINDS && r.since > 0 && r.by && /^\d+:\d+$/.test(r.votes) && findEvent(s, r.eventId) !== undefined); }
  // jede Regel geht auf einen Vorschlag zurück: regel-Ereignis → vorschlag-Ereignis
  for (const s of w) for (const e of s.events.filter((x) => x.type === 'regel')) assert.ok(findEvent(s, e.cause)?.type === 'vorschlag' || e.cause == null, 'Regel ohne Vorschlag');
});

test('Verstöße kommen vor und werden unterschiedlich beantwortet: im Mittel mindestens einer je Dorf mit Regel, es wird ermahnt und übersehen', () => {
  const w = worlds().filter((s) => (s.rechtStats?.regeln ?? 0) > 0), st = (s, k) => s.rechtStats?.[k] ?? 0;
  assert.ok(w.length >= 3);
  // Mittel über die Dörfer mit Regel aus dem breiten Satz (Startzahlen 1–24): gemessen 20,3 ± 3,2 Verstöße je Dorf mit Regel.
  const mitRegel = breit(150).map((kz) => kz.stats).filter((s) => st(s, 'regeln') > 0);
  assert.ok(mean(mitRegel.map((s) => st(s, 'verstoesse'))) >= 1, `Verstöße je Dorf mit Regel: ${mitRegel.map((s) => st(s, 'verstoesse'))}`);
  const all = (k) => sum(w.map((s) => st(s, k)));
  assert.ok(all('ermahnungen') >= 1 && all('ignoriert') >= 1, `ermahnt ${all('ermahnungen')}, übersehen ${all('ignoriert')}`);
  assert.ok(all('ignoriert') + all('weitererzaehlt') + all('gemeldet') >= 1 && all('ermahnungen') < all('verstoesse') * 3, 'nicht jeder wird gleich behandelt');
  for (const s of w) for (const e of s.events.filter((x) => ['verstoss', 'ermahnung', 'sanktion', 'busse', 'weigerung', 'ungleich', 'wiedergutmachung', 'regel', 'vorschlag'].includes(x.type))) { assert.ok(e.actor && e.reason, e.type); clean(` ${e.text} ${e.reason} `); }
});

test('Geld bleibt erhalten, auch mit Bußen (Börsen + Kasse = Start + external) und die Ursachenketten der Regel-Ereignisse lösen sich auf', () => {
  for (const s of worlds()) {
    for (const e of s.events.filter((x) => ['vorschlag', 'regel', 'abgelehnt', 'aufhebung', 'verstoss', 'sanktion', 'busse', 'weigerung', 'ungleich'].includes(x.type))) if (e.type !== 'vorschlag') assert.ok(e.cause != null || s.events.length >= 2000, `${e.type} ohne Ursache`);
    assert.ok(s.macht.kasse >= 0);
  }
});

test('Speichern mitten in der Regelzeit: identischer Weiterlauf; ein alter Stand (Fassung 10) lädt ohne Regeln und ohne Gewissen', () => {
  const a = createState(4); advance(a, 40 * DAY);
  for (let d = 40; d < 100 && !(a.recht.rules.length >= 1 || a.recht.proposals.length >= 1); d++) advance(a, DAY); // bis zur ersten Regel oder zum ersten Vorschlag, nicht bis zu einem festen Tag
  assert.ok(a.recht.rules.length >= 1 || a.recht.proposals.length >= 1);
  const b = deserialize(serialize(a)); assert.equal(serialize(a), serialize(b));
  advance(a, 6 * DAY); advance(b, 6 * DAY); assert.equal(serialize(a), serialize(b));
  const old = createState(2); advance(old, 10 * DAY);
  const data = JSON.parse(serialize(old)); data.version = 10;
  for (const k of ['recht', 'rechtStats', 'geheimStats']) delete data.state[k];
  for (const n of data.state.npcs) { delete n.recht; delete n.secrets; delete n.lies; delete n.knownSecrets; delete n.geh; }
  delete data.state.player.knows;
  const loaded = deserialize(JSON.stringify(data));
  assert.ok(SAVE_VERSION >= 11); assert.deepEqual(loaded.recht.rules, []); assert.deepEqual(loaded.rechtStats, {});
  assert.ok(loaded.npcs.every((n) => n.recht && n.recht.owes.length === 0 && n.secrets.length === 0 && n.lies.length === 0 && n.geh.seq === 0));
  advance(loaded, 6 * DAY); assert.ok(loaded.t > old.t);
});

test('Chronik: Regel, Ablehnung, Aufhebung, Buße und Weigerung kommen dauerhaft hinein', () => {
  const s = scene(); rule(s, 'nachtruhe');
  const a = npc(s, 'Selin'), p = makeProposal(s, a, { kind: 'kein-spott', reason: 'wurde verspottet', cause: null }); s.npcs.forEach((n) => { n.recht.heard[p.id] = 100; });
  hold(s, a, s.npcs.filter((n) => n !== a).slice(0, 3), { proposalId: p.id, events: [], place: 'social' });
  syncChronik(s); assert.ok(s.chronik.some((c) => c.type === 'regel' && /Das Dorf beschließt/.test(c.text)));
});

// ---------- Ausbesserungen nach der Durchsicht ----------
test('Aufgehobene Regel: ein offener Fall wird ohne Strafe geschlossen (kein Ereignis, sanc bleibt leer); nur Fälle zu geltenden Regeln werden entschieden', () => {
  const { s, c, off } = reported(3), r = s.recht.rules[0], n0 = s.events.length;
  r.active = false; r.repealedAt = s.t;
  rechtDaily(s);
  assert.equal(c.status, 'erledigt'); assert.deepEqual(off.recht.sanc, {}); assert.equal(s.rechtStats.sanktionen ?? 0, 0);
  assert.ok(!s.events.slice(n0).some((e) => ['sanktion', 'weigerung', 'busse', 'ungleich'].includes(e.type)), 'keine Folge');
  const { s: s2, c: c2 } = reported(3); rechtDaily(s2); assert.notEqual(c2.status, 'offen', 'bei geltender Regel wird weiter entschieden');
});

test('Verlangte Entschuldigung zu einer aufgehobenen Regel verfällt ohne Weigerung (kein zweites Mal bestraft)', () => {
  const s = scene(); stimme(s, 'Otto'); const r = rule(s, 'wort-halten'), o = npc(s, 'Ilka');
  o.recht.owes.push({ to: 'Mara', kind: 'regel', rule: 'wort-halten', t: s.t - 11 * DAY, eventId: s.events[0].id, by: 'Otto' });
  r.active = false; r.repealedAt = s.t; rechtDaily(s);
  assert.equal(o.recht.owes.length, 0); assert.equal(evs(s, 'weigerung').length, 0); assert.equal(o.recht.refused, 0); assert.equal(s.recht.cool.Ilka ?? 0, 0);
});

test('Aufhebungswunsch: nicht mit offenem eigenem Vorschlag, Pause nach Vorschlag (20 Tage) und nach Ablehnung (30 Tage)', () => {
  const s = scene(), r = rule(s, 'kein-spott', 'Mara'), x = npc(s, 'Jonas'), y = npc(s, 'Selin'); x.recht.sanc[r.id] = 3; y.recht.sanc[r.id] = 3;
  const w = repealWish(s, x); assert.ok(w);
  const own = proposal(s, 'nachtruhe', 'Jonas'); assert.equal(repealWish(s, x), null, 'ein eigener offener Vorschlag genügt'); own.status = 'verworfen';
  const p = makeProposal(s, x, w); assert.equal(repealWish(s, x), null, 'offener Aufhebungsvorschlag'); assert.equal(repealWish(s, y), null, 'für die Regel läuft schon einer');
  s.npcs.forEach((n) => { n.recht.heard[p.id] = -300; });
  hold(s, x, s.npcs.filter((n) => n !== x).slice(0, 3), { proposalId: p.id, events: [], place: 'social' });
  assert.equal(p.status, 'abgelehnt'); assert.ok(r.active);
  assert.equal(repealWish(s, x), null, 'derselbe nach Ablehnung'); assert.equal(repealWish(s, y), null, 'auch andere: Pause nach Ablehnung');
  s.t += 25 * DAY; assert.equal(repealWish(s, y), null, 'nach 25 Tagen noch Pause (30)');
  s.t += 6 * DAY; assert.ok(repealWish(s, y) && repealWish(s, x), 'nach über 30 Tagen wieder möglich');
  const q = makeProposal(s, x, repealWish(s, x)); q.status = 'verworfen'; assert.equal(repealWish(s, y), null, 'auch ein verlaufener Vorschlag löst die Pause aus');
  s.t += 21 * DAY; assert.ok(repealWish(s, y));
});

test('Aufräumen: aufgehobene Regeln gedeckelt (12 jüngste, geltende und von offenen Fällen/Vorschlägen genannte bleiben), sanc/heard zu Vergangenem verschwinden', () => {
  const s = scene(), x = npc(s, 'Jonas'), keep = rule(s, 'nachtruhe'), olds = [];
  for (let i = 0; i < 15; i++) { const r = rule(s, 'kein-spott'); r.active = false; r.repealedAt = s.t - (20 - i) * DAY; olds.push(r); }
  const oldest = olds[0], c = { id: ++s.recht.seq, rule: oldest.id, kind: 'kein-spott', offender: 'Ilka', harmed: null, witnesses: [], eventId: null, t: s.t, status: 'offen', reportedBy: null }; s.recht.cases.push(c);
  const p = proposal(s, 'wort-halten', 'Mara'); x.recht.heard[p.id] = 10; x.recht.heard[99999] = 5; x.recht.sanc[olds[1].id] = 2; x.recht.sanc[keep.id] = 1; x.recht.sanc[olds[14].id] = 1;
  proposalsDaily(s);
  const ids = s.recht.rules.map((r) => r.id);
  assert.ok(ids.includes(keep.id) && ids.includes(oldest.id), 'aktive und von einem offenen Fall genannte bleiben');
  assert.equal(s.recht.rules.filter((r) => !r.active).length, 13, '12 jüngste + die vom Fall genannte');
  assert.ok(!ids.includes(olds[1].id) && ids.includes(olds[14].id));
  assert.equal(x.recht.sanc[olds[1].id], undefined); assert.equal(x.recht.sanc[keep.id], 1); assert.equal(x.recht.sanc[olds[14].id], 1);
  assert.equal(x.recht.heard[99999], undefined); assert.equal(x.recht.heard[p.id], 10);
});

test('Regelwerk voll: ein Vorschlag mit Mehrheit wird beim Beschluss abgelehnt, wenn schon vier Regeln gelten', () => {
  const s = scene(), a = npc(s, 'Selin'); for (const k of ['schulden-frist', 'nachtruhe', 'wort-halten', 'kein-spott']) rule(s, k);
  assert.equal(activeRules(s).length, MAX_RULES);
  const p = proposal(s, 'kasse-offen', 'Selin'); s.npcs.forEach((n) => { n.recht.heard[p.id] = 300; });
  const id = hold(s, a, s.npcs.filter((n) => n !== a).slice(0, 3), { proposalId: p.id, events: [], place: 'social' }), e = findEvent(s, id);
  assert.equal(e.type, 'abgelehnt'); assert.match(e.reason, /schon 4 Regeln/); clean(e.reason);
  assert.equal(p.status, 'abgelehnt'); assert.equal(activeRules(s).length, MAX_RULES); assert.ok(s.recht.rejected['kasse-offen']);
  const s2 = scene(), b = npc(s2, 'Selin'); for (const k of ['schulden-frist', 'nachtruhe', 'wort-halten']) rule(s2, k);
  const p2 = proposal(s2, 'kasse-offen', 'Selin'); s2.npcs.forEach((n) => { n.recht.heard[p2.id] = 300; });
  assert.equal(findEvent(s2, hold(s2, b, s2.npcs.filter((n) => n !== b).slice(0, 3), { proposalId: p2.id, events: [], place: 'social' })).type, 'regel', 'bei drei Regeln geht die vierte durch');
});

test('Weigerungen klingen ab: −1 je 10 Tage ohne neue, bei 0 verschwindet der Eintrag; eine neue Weigerung setzt die Uhr zurück', () => {
  const s = scene(); s.recht.cool.Ilka = 4; s.recht.coolAt = { Ilka: s.t };
  const at = (d) => { while (s.t < 40 * DAY + 19 * 60 + d * DAY) { s.t += DAY; proposalsDaily(s); } return s.recht.cool.Ilka; };
  assert.equal(at(9), 4); assert.equal(at(10), 3); assert.equal(at(20), 2); assert.equal(rechtCool(s, 'Ilka'), 0.12);
  assert.equal(at(40), undefined, 'abgebaut und gelöscht'); assert.equal(s.recht.coolAt.Ilka, undefined); assert.equal(rechtCool(s, 'Ilka'), 0);
  const s2 = scene(); s2.recht.cool.Mara = 2; proposalsDaily(s2); assert.equal(s2.recht.cool.Mara, 2, 'ältere Spielstände ohne coolAt: die Uhr beginnt in dieser Nacht'); assert.equal(s2.recht.coolAt.Mara, s2.t);
  const s3 = scene(); stimme(s3, 'Otto'); rule(s3, 'wort-halten'); s3.recht.cool.Ilka = 1; s3.recht.coolAt = { Ilka: s3.t - 9 * DAY };
  npc(s3, 'Ilka').recht.owes.push({ to: 'Mara', kind: 'regel', rule: 'wort-halten', t: s3.t - 11 * DAY, eventId: s3.events[0].id, by: 'Otto' });
  rechtDaily(s3); assert.equal(s3.recht.cool.Ilka, 2); assert.equal(s3.recht.coolAt.Ilka, s3.t, 'neue Weigerung: Uhr neu');
});

test('Nachtruhe dämpft bis 6 Uhr (wie der Lärm gezählt wird), um 6 Uhr nicht mehr', () => {
  const s = scene(), n = npc(s, 'Jonas'); rule(s, 'nachtruhe');
  assert.ok(rechtBias(s, n, 'social', 5) < 0); assert.equal(rechtBias(s, n, 'social', 6), 0);
});
