import test from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../src/core/sim.js';
import { INTENTS, scoreIntents, chooseIntent, phrase, applyEffect, converse } from '../src/core/talk.js';
import { getRelation, peekRelation } from '../src/core/relations.js';
import { learnFact, addEpisode } from '../src/core/memory.js';

const setup = (seed = 7) => {
  const state = createState(seed);
  const [a, b, c] = state.npcs;
  return { state, a, b, c };
};
const ctx = { turn: 3, used: [] };

test('INTENTS enthält alle zwölf Absichten mit Beschriftung', () => {
  assert.deepEqual(Object.keys(INTENTS), ['gruss', 'plaudern', 'kompliment', 'klagen', 'geruecht', 'erinnerung', 'frage', 'spott', 'entschuldigung', 'ueberzeugen', 'werben', 'abschied']);
  for (const i of Object.values(INTENTS)) assert.ok(i.label && typeof i.base === 'number' && i.effect);
  assert.equal(INTENTS.erinnerung.label, 'Gemeinsame Erinnerung');
});

test('converse ist deterministisch', () => {
  const run = () => { const { state, a, b } = setup(3); return JSON.stringify([converse(state, a, b), state.rng]); };
  assert.equal(run(), run());
});

test('erste Zeile ist ein Gruß, letzte ein Abschied von b (der nicht zuletzt gesprochen hat)', () => {
  const { state, a, b } = setup();
  const r = converse(state, a, b);
  assert.equal(r.turns[0].intent, 'gruss');
  assert.equal(r.turns[0].speaker, a.name);
  const last = r.turns.at(-1);
  assert.equal(last.intent, 'abschied');
  assert.equal(last.speaker, b.name);
  assert.equal(r.turns.length, 4);
});

test('Sprecher wechseln sich ab, maxTurns wird respektiert', () => {
  const { state, a, b } = setup();
  const r = converse(state, a, b, { maxTurns: 6 });
  assert.equal(r.turns.length, 6);
  assert.equal(r.turns[1].speaker, b.name);
  assert.equal(r.turns[2].speaker, a.name);
});

test('alle Texte sind sauber', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const { state, a, b } = setup(seed);
    a.mem.episodes.length = 0;
    for (const t of converse(state, a, b, { maxTurns: 8, where: 'am Marktplatz' }).turns) {
      assert.equal(typeof t.text, 'string');
      assert.ok(t.text.length > 0 && t.text.length <= 110);
      assert.doesNotMatch(t.text, /undefined|\{|\$|NaN/);
      assert.ok(t.reason.length > 0);
    }
  }
});

test('Werte von scoreIntents liegen in 0..1, abschied ist 0', () => {
  const { state, a, b } = setup();
  const s = scoreIntents(state, a, b, ctx);
  for (const v of Object.values(s)) assert.ok(v >= 0 && v <= 1);
  assert.equal(s.abschied, 0);
});

test('gruss nur in den ersten zwei Zügen', () => {
  const { state, a, b } = setup();
  assert.ok(scoreIntents(state, a, b, { turn: 0, used: [] }).gruss > 0.5);
  assert.ok(scoreIntents(state, a, b, { turn: 1, used: [] }).gruss > 0);
  assert.equal(scoreIntents(state, a, b, { turn: 2, used: [] }).gruss, 0);
});

test('geruecht ist 0 ohne Wissen und >0 mit Wissen und Vertrauen', () => {
  const { state, a, b, c } = setup();
  getRelation(a.rel, b.name).trust = 60;
  assert.equal(scoreIntents(state, a, b, ctx).geruecht, 0);
  learnFact(a.mem, { about: c.name, fact: 'hat Brot gestohlen', t: 0 });
  assert.ok(scoreIntents(state, a, b, ctx).geruecht > 0);
  getRelation(a.rel, b.name).trust = 20;
  assert.equal(scoreIntents(state, a, b, ctx).geruecht, 0);
});

test('geruecht über starkes Gefühl und über den Spieler', () => {
  const { state, a, b } = setup();
  getRelation(a.rel, b.name).trust = 60;
  addEpisode(a.mem, { t: 1, who: ['Du'], kind: 'hilfe', feeling: 50, text: 'Du hast geholfen.' });
  assert.ok(scoreIntents(state, a, b, ctx).geruecht > 0);
  const ch = chooseIntent(state, a, b, { turn: 3, used: ['plaudern', 'frage', 'klagen', 'kompliment'] });
  if (ch.intent === 'geruecht') assert.equal(ch.topic.about, 'Du');
});

test('erinnerung braucht gemeinsame Episode und Vertrautheit', () => {
  const { state, a, b } = setup();
  assert.equal(scoreIntents(state, a, b, ctx).erinnerung, 0);
  addEpisode(a.mem, { t: 1, who: [b.name], kind: 'hilfe', feeling: 30, text: 'Gemeinsam geholfen.' });
  assert.equal(scoreIntents(state, a, b, ctx).erinnerung, 0);
  getRelation(a.rel, b.name).familiarity = 50;
  assert.ok(scoreIntents(state, a, b, ctx).erinnerung > 0);
});

test('spott nur bei Abneigung oder grantigem Charakter', () => {
  const { state, a, b } = setup();
  a.trait = 'nett';
  assert.equal(scoreIntents(state, a, b, ctx).spott, 0);
  getRelation(a.rel, b.name).affection = -30;
  assert.ok(scoreIntents(state, a, b, ctx).spott > 0);
  a.rel = {}; a.trait = 'grantig, Einzelgänger';
  assert.ok(scoreIntents(state, a, b, ctx).spott > 0);
});

test('kompliment ist 0 bei negativer Zuneigung und wächst sonst', () => {
  const { state, a, b } = setup();
  getRelation(a.rel, b.name).affection = -5;
  assert.equal(scoreIntents(state, a, b, ctx).kompliment, 0);
  getRelation(a.rel, b.name).affection = 60;
  assert.ok(scoreIntents(state, a, b, ctx).kompliment > 0.3);
});

test('klagen wächst bei niedrigem Bedürfnis, Thema nennt es', () => {
  const { state, a, b } = setup();
  a.needs = { hunger: 80, energy: 80, social: 80, fun: 80 };
  const low = scoreIntents(state, a, b, ctx).klagen;
  a.needs.hunger = 10;
  assert.ok(scoreIntents(state, a, b, ctx).klagen > low + 0.2);
  getRelation(a.rel, b.name).trust = 90;
  const ch = chooseIntent(state, a, b, { turn: 3, used: [] });
  if (ch.intent === 'klagen') {
    assert.deepEqual(ch.topic, { kind: 'beduerfnis', need: 'hunger' });
    assert.match(ch.reason, /Hunger.*Sattheit 10/);
  }
});

test('entschuldigung nur bei Verstimmung des anderen', () => {
  const { state, a, b } = setup();
  assert.equal(scoreIntents(state, a, b, ctx).entschuldigung, 0);
  getRelation(b.rel, a.name).affection = -20;
  getRelation(a.rel, b.name).affection = 30;
  assert.ok(scoreIntents(state, a, b, ctx).entschuldigung > 0);
});

test('bereits benutzte Absichten werden abgewertet', () => {
  const { state: s1, a, b } = setup(5);
  getRelation(a.rel, b.name).affection = 60;
  const x = scoreIntents(s1, a, b, { turn: 3, used: [] }).kompliment;
  const { state: s2, a: a2, b: b2 } = setup(5);
  getRelation(a2.rel, b2.name).affection = 60;
  const y = scoreIntents(s2, a2, b2, { turn: 3, used: ['kompliment'] }).kompliment;
  assert.ok(y < x * 0.5);
});

test('phrase: Spieler wird in dritter Person genannt', () => {
  const { state, a, b } = setup();
  for (let i = 0; i < 12; i++) {
    const t = phrase(state, a, b, 'geruecht', { kind: 'person', about: 'Du', feeling: 20 });
    assert.match(t, /(der|den|dem) Neuen? im Dorf/);
    assert.doesNotMatch(t, /\bDu\b/);
  }
});

test('phrase: mindestens drei Varianten je Absicht', () => {
  const { state, a, b } = setup();
  for (const id of Object.keys(INTENTS)) {
    const seen = new Set();
    for (let i = 0; i < 80; i++) seen.add(phrase(state, a, b, id, { kind: 'person', about: 'Otto', feeling: 20 }));
    assert.ok(seen.size >= 3, id);
  }
});

test('Gerücht: Zuhörer lernt Fakt, Zuneigung folgt dem Vertrauen', () => {
  const run = (trust) => {
    const { state, a, b, c } = setup();
    getRelation(b.rel, a.name).trust = trust;
    const topic = { kind: 'person', about: c.name, feeling: -40, fact: 'ist faul' };
    const { changes } = applyEffect(state, a, b, 'geruecht', topic);
    assert.ok(changes.length >= 2);
    assert.deepEqual(b.mem.knowledge.map((k) => [k.about, k.fact, k.source]), [[c.name, 'ist faul', a.name]]);
    return peekRelation(b.rel, c.name).affection;
  };
  const hi = run(80), lo = run(40);
  assert.ok(Math.abs(hi - -2.4) < 0.05);
  assert.ok(Math.abs(lo - -1.2) < 0.05);
});

test('Gerücht über den Zuhörer selbst ändert dessen Zuneigung zu sich nicht', () => {
  const { state, a, b } = setup();
  applyEffect(state, a, b, 'geruecht', { kind: 'person', about: b.name, feeling: 40 });
  assert.equal(Object.hasOwn(b.rel, b.name), false);
});

test('Spott senkt, Kompliment erhöht die Zuneigung', () => {
  const { state, a, b } = setup();
  applyEffect(state, a, b, 'spott', { kind: 'allgemein' });
  assert.equal(peekRelation(b.rel, a.name).affection, -6);
  assert.equal(peekRelation(b.rel, a.name).trust, 27);
  applyEffect(state, a, b, 'kompliment', { kind: 'allgemein' });
  assert.equal(peekRelation(b.rel, a.name).affection, -2);
});

test('Entschuldigung hebt Zuneigung höchstens auf +5', () => {
  const { state, a, b } = setup();
  getRelation(b.rel, a.name).affection = 3;
  applyEffect(state, a, b, 'entschuldigung', { kind: 'allgemein' });
  const after = peekRelation(b.rel, a.name).affection;
  assert.ok(after > 3 && after <= 5, `Zuneigung ${after}`);
  assert.deepEqual(applyEffect(state, a, b, 'abschied', { kind: 'allgemein' }).changes, []);
});

test('jeder bekommt genau eine Gesprächs-Episode', () => {
  const { state, a, b } = setup();
  const r = converse(state, a, b, { where: 'im Park' });
  for (const [x, o] of [[a, b], [b, a]]) {
    const eps = x.mem.episodes.filter((e) => e.kind === 'gespraech');
    assert.equal(eps.length, 1);
    assert.deepEqual(eps[0].who, [o.name]);
    assert.equal(eps[0].text, r.summary);
    assert.ok(Math.abs(eps[0].feeling) <= 40);
  }
  assert.match(r.summary, /im Park/);
  assert.ok(r.mood >= -100 && r.mood <= 100);
});

test('converse erzeugt keine Ereignisse und ändert nur mem/rel/rng', () => {
  const { state, a, b, c } = setup();
  const n = state.events.length;
  const cBefore = JSON.stringify(c), aRest = { ...a, mem: 0, rel: 0 };
  converse(state, a, b);
  assert.equal(state.events.length, n);
  assert.equal(JSON.stringify(c), cBefore);
  assert.deepEqual({ ...a, mem: 0, rel: 0 }, aRest);
});

test('Gesprächsprotokoll übersteht JSON-Rundlauf', () => {
  const { state, a, b } = setup();
  const r = converse(state, a, b);
  assert.deepEqual(JSON.parse(JSON.stringify(r)), r);
  assert.ok(r.changes.every((c) => c.who && c.other && c.change));
});

test('converse: der Abschied kommt von dem, der nicht zuletzt gesprochen hat (auch bei geradem maxTurns)', () => {
  for (const mt of [2, 3, 4, 6]) {
    const s = createState(2), r = converse(s, s.npcs[0], s.npcs[1], { maxTurns: mt }), t = r.turns;
    assert.equal(t.at(-1).intent, 'abschied');
    for (let i = 1; i < t.length; i++) assert.notEqual(t[i].speaker, t[i - 1].speaker, `maxTurns ${mt}, Zug ${i}`);
  }
});
