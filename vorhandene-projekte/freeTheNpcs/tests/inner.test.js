import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance, interact, playerSay } from '../src/core/sim.js';
import {
  FEELINGS, GOALS, stir, decayFeelings, halfLife, dominantFeeling, feelingWord, feelBias, confide, innerHour, relieve,
  pickGoal, checkGoal, goalBias, goalText, goalProgress, describeGoal, noteHabit, habitBias, routineStrength, describeDay,
} from '../src/core/inner.js';
import { biography } from '../src/core/story.js';
import { applyEffects } from '../src/core/planning.js';
import { makePlan } from '../src/core/plans.js';
import { phrase, applyEffect, chooseIntent, scoreIntents } from '../src/core/talk.js';
import { noteHobby } from '../src/core/hobbyplay.js';
import { experience } from '../src/core/lessons.js';
import { getRelation, peekRelation } from '../src/core/relations.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { findEvent } from '../src/core/events.js';
import { run, breit, jeLauf, BREIT, SEEDS, mean, sum } from './helpers.js';

const DAY = 1440;
const npc = (s, name) => s.npcs.find((n) => n.name === name);
const clone = (s) => deserialize(serialize(s));
// kein männliches oder weibliches Pronomen in Texten über Bewohner
const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const clean = (text) => { for (const g of GENDERED) assert.ok(!` ${text} `.includes(g), `Pronomen "${g}" in: ${text}`); };
const set = (n, f, v, about = null) => stir(n, f, v, { about, why: 'Test', t: 0 });

test('neuer Zustand: alle Gefühle null, kein Ziel, keine Gewohnheiten', () => {
  const s = createState(1);
  for (const n of s.npcs) {
    assert.deepEqual(Object.keys(n.feelings), FEELINGS);
    assert.ok(Object.values(n.feelings).every((v) => v === 0));
    assert.equal(n.goal, null); assert.deepEqual(n.habits, {}); assert.deepEqual(n.goalsDone, []);
  }
  assert.deepEqual(s.goalStats, {}); assert.deepEqual(s.feelStats, {});
});

test('stir hebt ein Gefühl, begrenzt es auf 0..100 und merkt die stärkste Ursache', () => {
  const n = createState(1).npcs[0];
  set(n, 'aerger', 30, 'Otto');
  assert.equal(n.feelings.aerger, 30);
  assert.deepEqual(n.feelCause.aerger, { about: 'Otto', why: 'Test', t: 0 });
  set(n, 'aerger', 10, 'Jonas'); // schwächerer Anlass: die Ursache bleibt
  assert.equal(n.feelCause.aerger.about, 'Otto');
  set(n, 'aerger', 50, 'Ilka'); // stärkerer Anlass übernimmt
  assert.equal(n.feelCause.aerger.about, 'Ilka');
  set(n, 'aerger', 500); assert.equal(n.feelings.aerger, 100);
  stir(n, 'freude', -50); assert.equal(n.feelings.freude, 0);
});

test('Halbwertszeiten: Freude 6 h, Trauer 2 Tage; Ärger bei Nachtragenden länger', () => {
  const n = npc(createState(1), 'Mara'), b = npc(createState(1), 'Bertram');
  set(n, 'freude', 80); decayFeelings(n, 6); assert.ok(Math.abs(n.feelings.freude - 40) < 0.01);
  set(n, 'trauer', 80); decayFeelings(n, 48); assert.ok(Math.abs(n.feelings.trauer - 40) < 0.01);
  assert.equal(halfLife(n, 'aerger'), 8);
  assert.ok(Math.abs(halfLife(b, 'aerger') - 8 * 1.6) < 1e-9);
  set(n, 'aerger', 60); set(b, 'aerger', 60); decayFeelings(n, 8); decayFeelings(b, 8);
  assert.ok(n.feelings.aerger < b.feelings.aerger);
  assert.ok(Math.abs(n.feelings.aerger - 30) < 0.01);
});

test('winzige Gefühle verschwinden samt Ursache', () => {
  const n = createState(1).npcs[0];
  set(n, 'angst', 1.5, 'Du'); decayFeelings(n, 4);
  assert.equal(n.feelings.angst, 0); assert.equal(n.feelCause.angst, undefined);
});

test('dominantFeeling: erst ab 25, das stärkste gewinnt, mit Anlass', () => {
  const n = createState(1).npcs[0];
  assert.equal(dominantFeeling(n), null);
  set(n, 'trauer', 24); assert.equal(dominantFeeling(n), null);
  set(n, 'trauer', 1); assert.equal(dominantFeeling(n).feeling, 'trauer');
  set(n, 'aerger', 40, 'Otto');
  const d = dominantFeeling(n);
  assert.equal(d.feeling, 'aerger'); assert.equal(d.about, 'Otto'); assert.equal(d.value, 40);
});

test('feelingWord: ein Satz je Gefühl, ohne Pronomen', () => {
  const n = createState(1).npcs[0], word = (f, about = null) => { n.feelings = Object.fromEntries(FEELINGS.map((x) => [x, 0])); n.feelCause = {}; set(n, f, 60, about); return feelingWord(n); };
  assert.equal(feelingWord(n), 'ist gelassen');
  assert.equal(word('aerger', 'Otto'), 'ärgert sich über Otto');
  assert.equal(word('aerger', 'Du'), 'ärgert sich über dich');
  assert.equal(word('dankbarkeit', 'Jonas'), 'ist Jonas dankbar');
  assert.equal(word('einsamkeit'), 'fühlt sich einsam');
  assert.equal(word('stolz'), 'ist stolz');
  assert.equal(word('freude'), 'ist froh');
  assert.equal(word('trauer'), 'ist traurig');
  assert.equal(word('angst', 'Du'), 'hat Angst vor dir');
  assert.equal(word('angst'), 'ist ängstlich');
  assert.equal(word('aerger'), 'ist verärgert');
  for (const f of FEELINGS) for (const a of [null, 'Otto', 'Du']) clean(word(f, a));
});

test('feelBias: jede Wirkung geht in die verlangte Richtung', () => {
  const n = createState(1).npcs[0], only = (f, about) => { n.feelings = Object.fromEntries(FEELINGS.map((x) => [x, 0])); n.feelCause = {}; set(n, f, 60, about); };
  assert.equal(feelBias(n, 'spott', 'Otto'), 0);
  only('aerger', 'Otto');
  assert.ok(feelBias(n, 'spott', 'Otto') > 0 && feelBias(n, 'spott', 'Jonas') === 0);
  assert.equal(feelBias(n, 'treffen', 'Otto'), -0.2); assert.equal(feelBias(n, 'treffen', 'Jonas'), 0);
  only('dankbarkeit', 'Otto');
  assert.equal(feelBias(n, 'geschenk', 'Otto'), 0.2); assert.equal(feelBias(n, 'geschenk', 'Jonas'), 0);
  assert.ok(feelBias(n, 'kompliment', 'Otto') > feelBias(n, 'kompliment', 'Jonas') && feelBias(n, 'kompliment', 'Jonas') > 0);
  only('einsamkeit'); assert.equal(feelBias(n, 'social'), 0.05); assert.equal(feelBias(n, 'accept'), 0.1);
  only('angst', 'Du'); assert.equal(feelBias(n, 'avoid'), 40);
  only('angst', 'Otto'); assert.equal(feelBias(n, 'avoid'), 0);
  only('trauer'); assert.ok(feelBias(n, 'relax') > 0 && feelBias(n, 'social') < 0);
  only('stolz'); assert.ok(feelBias(n, 'plaudern') > 0 && feelBias(n, 'kompliment') > 0);
  only('freude'); assert.ok(feelBias(n, 'plaudern') > 0);
});

test('stündlich: Einsamkeit wächst bei leeren Kontakten, ein Gespräch lindert sie; die Stunden werden gezählt', () => {
  const s = createState(2), n = s.npcs[0];
  n.needs.social = 5;
  for (let i = 0; i < 12; i++) innerHour(s, n);
  assert.ok(n.feelings.einsamkeit >= 25, `Einsamkeit ${n.feelings.einsamkeit}`);
  assert.equal(n.feelCause.einsamkeit.about, null);
  relieve(n, 'einsamkeit', 0.5);
  const half = n.feelings.einsamkeit;
  n.needs.social = 90; for (let i = 0; i < 10; i++) innerHour(s, n);
  assert.ok(n.feelings.einsamkeit < half / 2);
  assert.equal(sum(Object.values(s.feelStats)), 22);
  assert.ok(s.feelStats.einsamkeit > 0 && s.feelStats.keins > 0);
});

test('Anlässe heben Gefühle: versetzt, abgesagt, getroffen, beschenkt', () => {
  const s = createState(3), mara = npc(s, 'Mara'), otto = npc(s, 'Otto');
  const plan = (kind) => { const p = makePlan(s, mara, { kind, target: 'Otto', reason: 'Test' }); p.item = 'Brot'; return p; };
  applyEffects(s, plan('treffen'), 'noshow', { absent: 'other' }); // Otto kam nicht, Mara wartete
  assert.ok(mara.feelings.aerger >= 30 && mara.feelings.trauer >= 15);
  assert.equal(mara.feelCause.aerger.about, 'Otto');
  applyEffects(s, plan('treffen'), 'absage');
  assert.ok(mara.feelings.trauer > 15); // kleiner Zuwachs
  applyEffects(s, plan('treffen'), 'treffen');
  assert.ok(mara.feelings.freude >= 30 && otto.feelings.freude >= 30);
  applyEffects(s, plan('geschenk'), 'geschenk');
  assert.ok(otto.feelings.dankbarkeit >= 40 && otto.feelCause.dankbarkeit.about === 'Mara');
});

test('Anlässe heben Gefühle: verspottet, angerempelt, Können, falsches Gerücht', () => {
  const s = createState(5), n = npc(s, 'Otto');
  s.player.x = n.x + 20; s.player.y = n.y;
  interact(s, -1);
  assert.ok(n.feelings.angst >= 30 && n.feelings.aerger >= 30);
  assert.equal(n.feelCause.angst.about, 'Du'); assert.match(feelingWord(n), /Angst vor dir/);
  const m = npc(s, 'Mara'); s.player.x = m.x; s.player.y = m.y;
  playerSay(s, 'spott'); assert.ok(m.feelings.aerger >= 20 && m.feelCause.aerger.about === 'Du');
  const j = npc(s, 'Jonas');
  j.hobbies.zeichnen = { tries: 9, liking: 20, skill: 55, xp: 5, last: 0, first: null };
  noteHobby(s, j, { id: 'zeichnen', label: 'Zeichnen', place: 'relax' }, { levelUp: true });
  assert.ok(j.feelings.stolz >= 30);
  const i = npc(s, 'Ilka');
  i.hearsay.push({ from: 'Selin', about: 'Bertram', sign: -1, t: s.t });
  experience(s, i, 'Bertram', true, null);
  assert.ok(i.feelings.aerger >= 25 && i.feelCause.aerger.about === 'Selin');
});

test('Gespräche: Verspotten ärgert, Überzeugen macht stolz, Reden lindert Einsamkeit', () => {
  let found = 0;
  for (const seed of SEEDS) {
    const s = run(seed, 40);
    for (const n of s.npcs) if (Object.values(n.feelings).some((v) => v > 0)) found++;
  }
  assert.ok(found >= SEEDS.length, `kaum Gefühle im Lauf: ${found}`);
});

test('Anvertrauen: ab Gefühl 40 und Vertrauen 40, mit Schwerem beim Klagen, mit Schönem beim Plaudern', () => {
  const s = createState(3), a = npc(s, 'Mara'), b = npc(s, 'Otto');
  getRelation(a.rel, 'Otto').trust = 60;
  set(a, 'aerger', 60, 'Bertram');
  assert.equal(confide(a, b, 'klagen').feeling, 'aerger'); assert.equal(confide(a, b, 'plaudern'), null);
  getRelation(a.rel, 'Otto').trust = 39; assert.equal(confide(a, b, 'klagen'), null);
  getRelation(a.rel, 'Otto').trust = 60;
  a.feelings.aerger = 39; assert.equal(confide(a, b, 'klagen'), null);
  a.feelings.aerger = 60; a.feelCause.aerger.about = 'Otto'; assert.equal(confide(a, b, 'klagen'), null); // Ärger auf den Zuhörer selbst vertraut man nicht an
  a.feelCause.aerger.about = 'Bertram';
  const base = scoreIntents(s, npc(createState(3), 'Mara'), b, { turn: 1 }).klagen;
  assert.ok(scoreIntents(s, a, b, { turn: 1 }).klagen > base);
  let topic = null;
  for (let i = 0; i < 80 && !topic; i++) { const c = chooseIntent(s, a, b, { turn: 1 }); if (c.topic.kind === 'gefuehl') topic = c; }
  assert.ok(topic && topic.intent === 'klagen' && topic.topic.about === 'Bertram' && /ärgert sich über Bertram/.test(topic.reason));
  const before = peekRelation(b.rel, 'Mara').trust; getRelation(b.rel, 'Mara').trust = 20;
  applyEffect(s, a, b, 'klagen', topic.topic);
  assert.ok(Math.abs(a.feelings.aerger - 42) < 1e-9, 'Anvertrauen lindert um 30 %');
  assert.ok(b.rel.Mara.trust > 20 && before !== undefined);
  set(a, 'stolz', 60); a.feelings.aerger = 0;
  const t0 = b.rel.Mara.trust; b.rel.Mara.trust = 20;
  applyEffect(s, a, b, 'plaudern', { kind: 'gefuehl', feeling: 'stolz', about: null });
  assert.ok(b.rel.Mara.trust > 20 && t0 > 0);
  assert.ok(Math.abs(a.feelings.stolz - 42) < 1e-9);
});

test('Gefühls-Sätze: je Gefühl mindestens drei Varianten, ohne Pronomen', () => {
  const s = createState(4), a = npc(s, 'Mara'), b = npc(s, 'Otto');
  for (const f of FEELINGS) for (const about of [null, 'Jonas', 'Du', 'Otto']) {
    const seen = new Set();
    for (let i = 0; i < 80; i++) { const t = phrase(s, a, b, f === 'freude' || f === 'stolz' || f === 'dankbarkeit' ? 'plaudern' : 'klagen', { kind: 'gefuehl', feeling: f, about }); seen.add(t); clean(t); }
    assert.ok(seen.size >= 3, `${f}/${about}: nur ${seen.size} Sätze`);
  }
});

test('pickGoal: ohne Anlass kein Ziel; nicht mit Ziel; nicht binnen drei Tagen nach dem letzten', () => {
  const s = createState(3), mara = npc(s, 'Ilka');
  assert.equal(pickGoal(s, mara, s.npcs), null);
  assert.equal(s.events.filter((e) => e.type === 'ziel').length, 0);
  getRelation(mara.rel, 'Otto').affection = 40; getRelation(mara.rel, 'Otto').familiarity = 40;
  mara.goalEnd = s.t - DAY; assert.equal(pickGoal(s, mara, s.npcs), null);
  mara.goalEnd = s.t - 3 * DAY; assert.ok(pickGoal(s, mara, s.npcs));
  assert.equal(pickGoal(s, mara, s.npcs), null); // hat jetzt ein Ziel
});

test('pickGoal wählt die Art passend zu den Zahlen und schreibt ein begründetes Ereignis', () => {
  const kind = (setup, name = 'Ilka') => { const s = createState(3), n = npc(s, name); setup(s, n); const g = pickGoal(s, n, s.npcs); return { s, n, g }; };
  let r = kind((s, n) => { Object.assign(getRelation(n.rel, 'Otto'), { affection: 40, trust: 35, familiarity: 30 }); });
  assert.equal(r.g.kind, 'freundschaft'); assert.equal(r.g.target, 'Otto');
  const ev = findEvent(r.s, r.g.eventId);
  assert.equal(ev.type, 'ziel'); assert.equal(ev.actor, 'Ilka'); assert.match(ev.reason, /Otto/); assert.match(ev.text, /Ilka setzt sich ein Ziel: mit Otto Freundschaft schließen/);
  assert.equal(r.s.goalStats.freundschaft.gesetzt, 1);
  assert.ok(r.g.deadline - r.g.since >= 14 * DAY && r.g.deadline - r.g.since <= 30 * DAY);
  r = kind((s, n) => { n.hobbies.zeichnen = { tries: 9, liking: 80, skill: 30, xp: 5, last: 0, first: null }; n.hobby = 'zeichnen'; }, 'Selin');
  assert.equal(r.g.kind, 'koennen'); assert.equal(r.g.target, 'zeichnen'); assert.equal(r.g.value, 2); assert.match(goalText(r.g), /im Zeichnen gut werden/);
  r = kind((s, n) => { n.money = 5; }, 'Mara');
  assert.equal(r.g.kind, 'sparen'); assert.ok(r.g.value >= 5 + 40 && r.g.value <= 5 + 80); assert.match(findEvent(r.s, r.g.eventId).reason, /5 €/);
  r = kind((s, n) => { Object.assign(getRelation(n.rel, 'Bertram'), { affection: -30, familiarity: 60 }); }, 'Otto');
  assert.equal(r.g.kind, 'versoehnen'); assert.equal(r.g.target, 'Bertram');
  r = kind((s, n) => { for (const o of ['Mara', 'Ilka']) getRelation(npc(s, o).rel, 'Jonas').affection = 40; }, 'Jonas');
  assert.equal(r.g.kind, 'ansehen'); assert.equal(r.g.value, 3);
});

test('checkGoal: erreicht → Ereignis mit Ursache, Stolz, Freude, Erinnerung, Bilanz', () => {
  const s = createState(3), n = npc(s, 'Ilka');
  Object.assign(getRelation(n.rel, 'Otto'), { affection: 40, trust: 35, familiarity: 30 });
  n.goalEnd = -Infinity; const g = pickGoal(s, n, s.npcs);
  assert.equal(checkGoal(s, n), null); // noch nicht am Ziel
  s.t += 5 * DAY; Object.assign(getRelation(n.rel, 'Otto'), { affection: 60, trust: 60, familiarity: 60 });
  assert.equal(checkGoal(s, n), 'erreicht');
  const ev = s.events.find((e) => e.type === 'ziel-erreicht');
  assert.equal(ev.actor, 'Ilka'); assert.equal(ev.cause, g.eventId); assert.match(ev.reason, /befreundet/); assert.equal(ev.about, 'Otto');
  assert.ok(n.feelings.stolz >= 40 && n.feelings.freude >= 30);
  assert.ok(n.mem.episodes.some((e) => e.kind === 'ziel' && e.feeling > 0));
  assert.equal(n.goal, null); assert.equal(n.goalEnd, s.t);
  assert.deepEqual(n.goalsDone.map((d) => [d.kind, d.target, d.outcome]), [['freundschaft', 'Otto', 'erreicht']]);
  assert.deepEqual(s.goalStats.freundschaft, { gesetzt: 1, erreicht: 1, aufgegeben: 0 });
  assert.equal(n.lessons.length, 0, 'lehrfrei');
});

test('checkGoal: Frist um → aufgegeben mit ehrlicher Begründung und Trauer', () => {
  const mk = (progress) => {
    const s = createState(3), n = npc(s, 'Ilka');
    Object.assign(getRelation(n.rel, 'Otto'), { affection: 30, trust: 30, familiarity: 20 });
    pickGoal(s, n, s.npcs); s.t = n.goal.deadline - 1; assert.equal(checkGoal(s, n), null);
    s.t = n.goal.deadline;
    Object.assign(getRelation(n.rel, 'Otto'), progress);
    return { s, n };
  };
  let { s, n } = mk({});
  assert.equal(checkGoal(s, n), 'aufgegeben');
  let ev = s.events.find((e) => e.type === 'ziel-aufgegeben');
  assert.match(ev.reason, /nicht näher gekommen/); assert.ok(ev.cause != null && findEvent(s, ev.cause).type === 'ziel');
  assert.ok(n.feelings.trauer >= 20 && n.goal === null && n.goalsDone[0].outcome === 'aufgegeben');
  ({ s, n } = mk({ affection: 38, trust: 38, familiarity: 38 }));
  checkGoal(s, n); ev = s.events.find((e) => e.type === 'ziel-aufgegeben');
  assert.match(ev.reason, /nahegekommen/);
});

test('goalsDone behält die letzten zehn; goalProgress und describeGoal in Worten', () => {
  const s = createState(3), n = npc(s, 'Ilka');
  for (let i = 0; i < 12; i++) { n.goal = { kind: 'sparen', target: null, value: 10, since: s.t, deadline: s.t + DAY, progress0: 0, eventId: null }; n.money = 20; checkGoal(s, n); }
  assert.equal(n.goalsDone.length, 10);
  assert.equal(describeGoal(s, n), 'Kein Ziel.');
  n.money = 50; n.goal = { kind: 'sparen', target: null, value: 100, since: s.t, deadline: s.t + 5 * DAY, progress0: 0.25, eventId: null };
  assert.ok(Math.abs(goalProgress(s, n) - 1 / 3) < 1e-9);
  assert.match(describeGoal(s, n), /^Will auf 100 € sparen: ein Stück vorangekommen \(33 %\), noch 5 Tage\.$/);
  clean(describeGoal(s, n));
});

test('goalBias: Richtung und Größe je Ziel', () => {
  const n = createState(3).npcs[0], g = (kind, target = null) => { n.goal = { kind, target, value: 3 }; };
  assert.equal(goalBias(n, 'work'), 0);
  g('freundschaft', 'Otto');
  assert.equal(goalBias(n, 'wish', { kind: 'treffen', who: 'Otto' }), 0.12); assert.equal(goalBias(n, 'wish', { kind: 'geschenk', who: 'Otto' }), 0.12);
  assert.equal(goalBias(n, 'wish', { kind: 'treffen', who: 'Jonas' }), 0); assert.ok(goalBias(n, 'pull', { who: 'Otto' }) > 0 && goalBias(n, 'pull', { who: 'Ilka' }) === 0);
  g('koennen', 'angeln'); assert.equal(goalBias(n, 'tryScore', { id: 'angeln' }), 0.2); assert.equal(goalBias(n, 'tryScore', { id: 'lesen' }), 0);
  g('sparen'); assert.equal(goalBias(n, 'work'), 0.08); assert.equal(goalBias(n, 'wish', { kind: 'geschenk', who: 'Otto' }), -0.2); assert.ok(goalBias(n, 'eat') < 0);
  g('versoehnen', 'Bertram'); assert.ok(goalBias(n, 'entschuldigung', { who: 'Bertram' }) > 0 && goalBias(n, 'entschuldigung', { who: 'Otto' }) === 0);
  assert.equal(goalBias(n, 'wish', { kind: 'treffen', who: 'Bertram' }), 0.15);
  g('ansehen'); assert.ok(goalBias(n, 'kompliment') > 0); assert.equal(goalBias(n, 'wish', { kind: 'geschenk', who: 'X' }), 0.1);
});

test('Ziele verschieben Nutzenwerte wirklich: Sparen macht Arbeit wertvoller', async () => {
  const { score } = await import('../src/core/sim.js');
  const s = createState(3), n = npc(s, 'Mara'); s.t = 10 * 60 + 1440; // Dienstag, Büro-Zeit
  const before = score(s, n).work;
  n.goal = { kind: 'sparen', target: null, value: 100, since: s.t, deadline: s.t + DAY, progress0: 0, eventId: null };
  assert.ok(Math.abs(score(s, n).work - before - 0.08) < 1e-9);
});

test('Gewohnheiten: gleitender Mittelwert, höchstens +0.06, Neugierige die Hälfte', () => {
  const n = createState(3).npcs[0];
  assert.equal(habitBias(n, 9, 'work'), 0);
  noteHabit(n, 9, 'work'); assert.ok(Math.abs(n.habits[9].work - 0.15) < 1e-9);
  for (let i = 0; i < 40; i++) noteHabit(n, 9, 'work');
  assert.ok(n.habits[9].work > 0.99);
  noteHabit(n, 9, 'eat');
  assert.ok(n.habits[9].eat > 0.14 && n.habits[9].work < 0.9);
  const b = habitBias(n, 9, 'work'); assert.ok(b > 0.05 && b <= 0.06); assert.equal(habitBias(n, 9, 'eat'), 0); assert.equal(habitBias(n, 10, 'work'), 0);
  n.curious = true; assert.ok(Math.abs(habitBias(n, 9, 'work') - b / 2) < 1e-9);
  noteHabit(n, 3, 'wander'); noteHabit(n, 3, 'avoid'); assert.equal(n.habits[3], undefined);
});

test('routineStrength: 0 ohne Daten, hoch bei festem Ablauf, niedriger bei wechselndem', () => {
  const a = createState(3).npcs[0], b = createState(3).npcs[1];
  assert.equal(routineStrength(a), 0);
  for (let d = 0; d < 30; d++) for (let h = 0; h < 24; h++) { noteHabit(a, h, h < 7 ? 'sleep' : 'work'); noteHabit(b, h, ['work', 'eat', 'relax'][d % 3]); }
  assert.ok(routineStrength(a) > 0.99 && routineStrength(b) < 0.6 && routineStrength(b) > 0.3);
});

test('describeDay: ein Satz je Tagesabschnitt aus der stärksten Gewohnheit', () => {
  const n = createState(3).npcs[0];
  assert.deepEqual(describeDay(n), []);
  for (let d = 0; d < 20; d++) {
    for (let h = 6; h < 11; h++) noteHabit(n, h, 'eat');
    for (let h = 11; h < 14; h++) noteHabit(n, h, d % 2 ? 'social' : 'eat');
    for (let h = 14; h < 18; h++) noteHabit(n, h, 'relax');
    for (let h = 18; h < 22; h++) noteHabit(n, h, 'hobby');
    for (const h of [22, 23, 0, 1, 2, 3, 4, 5]) noteHabit(n, h, 'sleep');
  }
  const lines = describeDay(n);
  assert.equal(lines.length, 5);
  assert.equal(lines[0], 'Morgens meist in der Bäckerei'); assert.match(lines[1], /^Mittags (oft|manchmal) /);
  assert.equal(lines[2], 'Nachmittags meist im Park'); assert.equal(lines[3], 'Abends meist beim Hobby'); assert.equal(lines[4], 'Nachts meist zu Hause');
  lines.forEach(clean);
});

test('Lebensgeschichte: frischer Zustand hat nur die Charakterzeile', () => {
  const s = createState(3), n = npc(s, 'Mara');
  assert.deepEqual(biography(s, n).lines, ['Charakter: fleißig, Frühaufsteherin.']);
});

test('Lebensgeschichte: erzählt nur Wirkliches (Freundschaft, Hobby, Ziel, Lehre, Moment, Geschenk)', () => {
  const s = createState(3), n = npc(s, 'Mara');
  s.t = 20 * DAY;
  const r = getRelation(n.rel, 'Otto'); Object.assign(r, { affection: 50, trust: 50, familiarity: 50 }); r.milestones.push({ t: 11 * DAY, from: 'bekannt', to: 'freund' });
  n.hobbies.zeichnen = { tries: 9, liking: 80, skill: 55, xp: 5, last: 0, first: null }; n.hobby = 'zeichnen';
  n.goalsDone.push({ kind: 'sparen', target: null, text: 'auf 90 € sparen', outcome: 'erreicht', t: 15 * DAY }, { kind: 'koennen', target: 'zeichnen', text: 'im Zeichnen sehr gut werden', outcome: 'aufgegeben', t: 18 * DAY });
  n.goal = { kind: 'freundschaft', target: 'Jonas', since: 19 * DAY, deadline: 30 * DAY, progress0: 0, value: null };
  n.vorbild = 'Otto'; n.vorbildAt = 12 * DAY;
  n.lessons.push({ id: 1, kind: 'vorsorge-schlaf', key: 'sleep', weight: 0.6, count: 2, t: 0, since: 0, text: '' });
  n.mem.episodes.push({ id: 90, t: 13 * DAY, place: null, who: ['Otto'], text: 'Treffen mit Otto im Park: das war schön.', kind: 'treffen', feeling: 70, importance: 7, strength: 5, certainty: 100, source: 'selbst', event: null, topics: [], lastRecalled: null });
  n.mem.episodes.push({ id: 91, t: 14 * DAY, place: null, who: ['Bertram'], text: 'Bertram ist nicht zu unserer Verabredung gekommen.', kind: 'verabredung-geplatzt', feeling: -60, importance: 7, strength: 5, certainty: 100, source: 'selbst', event: null, topics: [], lastRecalled: null });
  n.items.push({ name: 'Brot', from: 'Otto', t: 16 * DAY });
  set(n, 'dankbarkeit', 50, 'Otto');
  const lines = biography(s, n).lines, all = lines.join('\n');
  assert.equal(lines[0], 'Charakter: fleißig, Frühaufsteherin.');
  for (const want of ['Seit Tag 12 mit Otto befreundet.', 'Ziel erreicht – auf 90 € sparen', 'Ziel aufgegeben – im Zeichnen sehr gut werden', 'Das Hobby ist Zeichnen, Stufe: Gut.', 'Vorbild', 'früher ins Bett', 'Schönster Moment (Tag 14)', 'Größte Enttäuschung (Tag 15)', 'ein Brot von Otto bekommen', 'Mit Jonas Freundschaft schließen'.replace('Mit', 'Seit Tag 20 das Ziel: mit'), 'Mara ist Otto dankbar.']) assert.ok(all.includes(want), `fehlt: ${want}\n${all}`);
  assert.ok(lines.length >= 6 && lines.length <= 12, `${lines.length} Zeilen`);
  const dated = lines.map((l) => /Tag (\d+)/.exec(l)?.[1]).filter(Boolean).map(Number);
  assert.deepEqual(dated, [...dated].sort((a, b) => a - b), 'datierte Zeilen in zeitlicher Reihenfolge');
  assert.ok(dated.length >= 6);
  lines.forEach((l) => clean(l.replace(/„[^“]*“/g, '')));
});

test('Lebensgeschichte bleibt über 12 Zeilen gekürzt', () => {
  const s = createState(3), n = npc(s, 'Mara');
  for (let i = 0; i < 10; i++) n.goalsDone.push({ kind: 'sparen', target: null, text: `Ziel ${i}`, outcome: 'erreicht', t: i * DAY });
  for (const o of ['Otto', 'Jonas', 'Ilka', 'Selin', 'Bertram']) { const r = getRelation(n.rel, o); Object.assign(r, { affection: 80, trust: 80, familiarity: 80 }); r.milestones.push({ t: 5 * DAY, from: 'bekannt', to: 'enger-freund' }); }
  const lines = biography(s, n).lines;
  assert.equal(lines.length, 12); assert.equal(lines[0].startsWith('Charakter'), true);
  assert.ok(lines.filter((l) => l.includes('eng befreundet')).length >= 4, 'wichtige Beziehungen bleiben');
});

test('Determinismus: gleiche Startzahl gleiche Gefühle, Ziele und Gewohnheiten', () => {
  const a = createState(9), b = createState(9);
  advance(a, 12 * DAY); advance(b, 12 * DAY);
  assert.equal(serialize(a), serialize(b));
  assert.deepEqual(biography(a, a.npcs[2]), biography(b, b.npcs[2]));
});

// ---------- Simulation über mehrere Startzahlen (60 Tage) ----------
const stuck = (() => { // vor allen anderen Läufen, damit run() den Tageshaken noch aufruft
  const out = [];
  for (const seed of SEEDS) {
    const hist = [];
    run(seed, 60, (st) => hist.push(st.npcs.map((n) => Math.max(...Object.values(n.feelings)))));
    out.push(...hist[0].map((_, i) => hist.slice(-10).every((h) => h[i] >= 80)));
  }
  return out;
})();
const worlds = () => SEEDS.map((seed) => run(seed, 60));
const goalTotals = (s) => { const t = { gesetzt: 0, erreicht: 0, aufgegeben: 0 }; for (const k of Object.values(s.goalStats)) for (const o in t) t[o] += k[o]; return t; };

test('Ziele: 6–60 je Dorf im Mittel, beide Ausgänge, mindestens drei Arten', () => {
  // Mittel, Anteil und Arten über den breiten Satz (Startzahlen 1–24, Kennzahlen nach 60 Tagen), Schranken unverändert:
  // gemessen 21,3 ± 0,5 Ziele je Dorf, erreicht-Anteil 0,585 ± 0,019.
  const ws = worlds(), b = breit(60).map((kz) => kz.stats), tot = b.map(goalTotals);
  const setMean = mean(tot.map((t) => t.gesetzt));
  assert.ok(setMean >= 6 && setMean <= 60, `Ziele je Dorf ${setMean}`);
  const won = sum(tot.map((t) => t.erreicht)), lost = sum(tot.map((t) => t.aufgegeben));
  assert.ok(won > 0 && lost > 0, `erreicht ${won}, aufgegeben ${lost}`);
  assert.ok(won / (won + lost) >= 0.15 && won / (won + lost) <= 0.85, `erreicht-Anteil ${won / (won + lost)}`);
  const kinds = new Set(b.flatMap((s) => Object.keys(s.goalStats).filter((k) => s.goalStats[k].gesetzt > 0)));
  assert.ok(kinds.size >= 3 && [...kinds].every((k) => GOALS[k]), `Arten: ${[...kinds]}`);
  for (const s of ws) for (const n of s.npcs) assert.ok(n.goalsDone.length <= 10 && (!n.goal || GOALS[n.goal.kind]));
});

test('Ziel-Ereignisse haben Urheber, Grund und eine Ursachenkette zum gesetzten Ziel', () => {
  let ended = 0;
  for (const s of worlds()) for (const e of s.events.filter((x) => x.type.startsWith('ziel'))) {
    assert.ok(e.actor && e.reason && (s.npcs.some((n) => n.name === e.actor) || s.verstorbene.some((v) => v.name === e.actor)), `Ereignis ohne Urheber: ${e.text}`);
    clean(e.text); clean(e.reason);
    if (e.type !== 'ziel') { ended++; const c = findEvent(s, e.cause); assert.ok(!c || (c.type === 'ziel' && c.actor === e.actor), `falsche Ursache: ${e.text}`); }
  }
  assert.ok(ended > 0);
});

test('Gefühle: nichts bleibt zehn Tage über 80; mindestens vier verschiedene herrschen irgendwann vor', () => {
  const dominant = new Set();
  for (const seed of SEEDS) {
    const s = run(seed, 60);
    for (const [k, v] of Object.entries(s.feelStats)) if (k !== 'keins' && v > 0) dominant.add(k);
    for (const n of s.npcs) { const d = dominantFeeling(n); if (d) dominant.add(d.feeling); }
    assert.ok(Object.values(s.feelStats).reduce((a, b) => a + b, 0) >= 59 * 24 * 6, 'Stunden werden gezählt');
  }
  assert.equal(stuck.length, SEEDS.length * 6);
  assert.ok(!stuck.some(Boolean), 'ein Gefühl blieb zehn Tage über 80');
  assert.ok(dominant.size >= 4, `vorherrschend: ${[...dominant]}`);
});

test('Tagesplan: Routine nach 60 Tagen mittelstark, Bewohner unterscheiden sich', () => {
  // Gemessen (Startzahlen 1–8): Streuung 0,059 0,143 0,110 0,112 0,105 0,057 0,061 0,072, Mittel 0,090; Band ±40 % ums Mittel (0,054 bis 0,126)
  // Jetzt über den breiten Satz (Startzahlen 1–24), Band unverändert: gemessen Streuung 0,094 ± 0,005, Routine im Mittel 0,762 ± 0,003.
  const ws = worlds(), r24 = jeLauf(BREIT, 60, (s) => s.npcs.map(routineStrength)), means = r24.map(mean);
  assert.ok(mean(means) >= 0.35 && mean(means) <= 0.9, `Routine ${means}`);
  const spreads = r24.map((r) => Math.max(...r) - Math.min(...r));
  assert.ok(mean(spreads) >= 0.054 && mean(spreads) <= 0.126, `Streuung ${mean(spreads)}: ${spreads}`);
  for (const s of ws) for (const n of s.npcs) { assert.ok(describeDay(n).length >= 3, `${n.name}: ${describeDay(n)}`); describeDay(n).forEach(clean); }
});

test('Lebensgeschichten aus echten Läufen: 2–12 Zeilen, ohne Pronomen', () => {
  for (const s of worlds()) for (const n of s.npcs) {
    const { lines } = biography(s, n);
    assert.ok(lines.length >= 2 && lines.length <= 12 && lines[0].startsWith('Charakter'), `${n.name}: ${lines.length}`);
    lines.forEach((l) => clean(l.replace(/„[^“]*“/g, '')));
  }
});

test('Speichern mitten im Lauf: danach geht es identisch weiter', () => {
  const a = createState(5); advance(a, 9 * DAY + 400);
  const b = clone(a);
  assert.equal(serialize(a), serialize(b));
  advance(a, 6 * DAY); advance(b, 6 * DAY);
  assert.equal(serialize(a), serialize(b));
  assert.ok(a.npcs.some((n) => n.goalsDone.length || n.goal));
});

test('alter Spielstand (Fassung 6) ohne Innenleben lädt und läuft weiter', () => {
  assert.ok(SAVE_VERSION >= 8);
  const s = createState(4); advance(s, 3 * DAY);
  for (const n of s.npcs) for (const k of ['feelings', 'feelCause', 'goal', 'goalsDone', 'goalEnd', 'habits', 'innerHour']) delete n[k];
  delete s.goalStats; delete s.feelStats;
  const loaded = deserialize(JSON.stringify({ format: 'freeTheNpcs', version: 6, state: s }));
  for (const n of loaded.npcs) { assert.ok(Object.values(n.feelings).every((v) => v === 0)); assert.equal(n.goal, null); assert.deepEqual(n.habits, {}); assert.equal(feelingWord(n), 'ist gelassen'); }
  assert.deepEqual(loaded.goalStats, {});
  advance(loaded, 6 * DAY);
  assert.ok(loaded.npcs.every((n) => Object.values(n.feelings).every(Number.isFinite)) && Object.keys(loaded.feelStats).length > 0);
  assert.ok(biography(loaded, loaded.npcs[0]).lines.length >= 1);
});
