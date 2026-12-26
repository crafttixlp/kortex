import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMemory, IMPORTANCE, importanceFor, addEpisode, recall, decay, condense,
  learnFact, factsAbout, feelingAbout, MAX_NOTIZEN,
} from '../src/core/memory.js';

const DAY = 1440;
const ep = (mem, o = {}) => addEpisode(mem, { t: 0, text: 'x', kind: 'plaudern', ...o });

test('createMemory liefert ein leeres Gedächtnis', () => {
  assert.deepEqual(createMemory(), { episodes: [], knowledge: [], nextId: 1 });
});

test('IMPORTANCE enthält die vorgegebenen Werte', () => {
  assert.equal(IMPORTANCE.gruss, 1);
  assert.equal(IMPORTANCE['versprechen-gebrochen'], 8);
  assert.equal(IMPORTANCE['gemeinsame-zeit'], 2);
});

test('importanceFor addiert Gefühlsstufen und begrenzt', () => {
  assert.equal(importanceFor('lob', 0), 4);
  assert.equal(importanceFor('lob', -40), 5);
  assert.equal(importanceFor('lob', 70), 6);
  assert.equal(importanceFor('unbekannt', 0), 3);
  assert.equal(importanceFor('versprechen-gebrochen', 100), 10);
  assert.equal(importanceFor('gruss', 39), 1);
});

test('addEpisode legt Episode mit Standardwerten an', () => {
  const mem = createMemory();
  const e = addEpisode(mem, { t: 10, text: 'Hallo', kind: 'gruss', who: ['Anna'] });
  assert.equal(e.id, 1);
  assert.equal(mem.nextId, 2);
  assert.equal(e.importance, 1);
  assert.equal(e.certainty, 100);
  assert.equal(e.strength, 100);
  assert.equal(e.place, null);
  assert.equal(e.lastRecalled, null);
  assert.equal(mem.episodes[0], e);
  assert.equal(ep(mem, { source: 'Anna' }).certainty, 60);
});

test('addEpisode begrenzt Gefühl und Sicherheit', () => {
  const mem = createMemory();
  const e = ep(mem, { feeling: 500, certainty: 300 });
  assert.equal(e.feeling, 100);
  assert.equal(e.certainty, 100);
  assert.equal(ep(mem, { feeling: -500, certainty: -5 }).feeling, -100);
  assert.equal(mem.episodes[1].certainty, 0);
});

test('addEpisode wirft bei fehlenden Pflichtfeldern', () => {
  const mem = createMemory();
  assert.throws(() => addEpisode(mem, { t: 0, kind: 'gruss' }));
  assert.throws(() => addEpisode(mem, { t: 0, text: 'x' }));
  assert.throws(() => addEpisode(mem, { text: 'x', kind: 'gruss' }));
  assert.throws(() => addEpisode(mem, { t: NaN, text: 'x', kind: 'gruss' }));
  assert.equal(mem.episodes.length, 0);
  assert.equal(mem.nextId, 1);
});

test('recall sortiert nach Punktzahl und frischt auf', () => {
  const mem = createMemory();
  const a = ep(mem, { who: ['Anna'], kind: 'gruss', t: 0 });
  const b = ep(mem, { who: ['Anna', 'Bert'], kind: 'streit', t: 0 });
  ep(mem, { who: ['Bert'], t: 0 });
  a.strength = 50;
  const r = recall(mem, { who: ['Anna', 'Bert'] }, 0);
  assert.deepEqual(r.map((e) => e.id), [b.id, 3, a.id]);
  assert.equal(b.strength, 100);
  assert.equal(a.strength, 55);
  assert.equal(r[0].lastRecalled, 0);
});

test('recall mit Abfrage ignoriert Unpassendes und beachtet limit', () => {
  const mem = createMemory();
  ep(mem, { who: ['Anna'] });
  ep(mem, { who: ['Anna'] });
  ep(mem, { who: ['Bert'] });
  assert.equal(recall(mem, { who: 'Anna' }, 0).length, 2);
  assert.equal(recall(mem, { who: 'Anna' }, 0, 1).length, 1);
  assert.equal(recall(mem, { who: 'Carl' }, 0).length, 0);
  assert.equal(mem.episodes[2].lastRecalled, null);
});

test('recall wertet Ort, Thema und Art', () => {
  const mem = createMemory();
  const a = ep(mem, { place: 'Markt', topics: ['Brot'] });
  const b = ep(mem, { place: 'Markt', topics: ['Brot', 'Preis'], kind: 'lob' });
  const c = ep(mem, { topics: ['Preis'] });
  assert.deepEqual(recall(mem, { place: 'Markt', topics: ['Brot', 'Preis'] }, 0).map((e) => e.id), [b.id, a.id, c.id]);
  assert.deepEqual(recall(mem, { kind: 'lob' }, 0).map((e) => e.id), [b.id]);
});

test('recall bevorzugt bei Gleichstand die neuere Episode und kennt keine negative Frische', () => {
  const mem = createMemory();
  const a = ep(mem, { t: 100 });
  const b = ep(mem, { t: 200 });
  assert.deepEqual(recall(mem, {}, 50).map((e) => e.id), [b.id, a.id]);
});

test('recall mit leerer Abfrage nimmt alle', () => {
  const mem = createMemory();
  for (let i = 0; i < 4; i++) ep(mem, { t: i * DAY });
  assert.equal(recall(mem, {}, 5 * DAY).length, 4);
  assert.equal(recall(mem, {}, 5 * DAY, 2).length, 2);
});

test('recall bevorzugt Frisches', () => {
  const mem = createMemory();
  const alt = ep(mem, { t: 0, who: ['Anna'] });
  const neu = ep(mem, { t: 9 * DAY, who: ['Anna'] });
  assert.deepEqual(recall(mem, { who: 'Anna' }, 10 * DAY).map((e) => e.id), [neu.id, alt.id]);
});

test('decay senkt Stärke nach Wichtigkeit und schont Wichtiges', () => {
  const mem = createMemory();
  const klein = ep(mem, { importance: 2 });
  const gross = ep(mem, { importance: 9 });
  decay(mem, 2);
  assert.equal(klein.strength, 100 - 8 * 1.5 * 2);
  assert.equal(gross.strength, 100);
  decay(mem, 100, 2);
  assert.equal(klein.strength, 0);
});

test('condense entfernt Schwaches und schreibt eine Tagesnotiz', () => {
  const mem = createMemory();
  const a = ep(mem, { who: ['Anna'], feeling: 10 });
  const b = ep(mem, { who: ['Anna', 'Bert'], feeling: 21 });
  const c = ep(mem, { who: ['Bert'] });
  a.strength = 5; b.strength = 14; c.strength = 15;
  assert.equal(condense(mem, 99), 2);
  assert.equal(mem.episodes.length, 2);
  const n = mem.episodes[1];
  assert.equal(n.kind, 'tagesnotiz');
  assert.deepEqual(n.who, ['Anna', 'Bert']);
  assert.equal(n.feeling, 16);
  assert.equal(n.importance, 3);
  assert.equal(n.t, 99);
  assert.equal(n.text, 'Verblasst: 2 Erlebnisse, vor allem mit Anna.');
});

test('condense: Einzahl und Text ohne Personen', () => {
  const mem = createMemory();
  ep(mem).strength = 0;
  assert.equal(condense(mem, 1), 1);
  assert.equal(mem.episodes[0].text, 'Verblasst: 1 Erlebnis.');
});

test('condense ohne Treffer ändert nichts', () => {
  const mem = createMemory();
  ep(mem);
  assert.equal(condense(mem, 1), 0);
  assert.equal(mem.episodes.length, 1);
});

test('condense schützt Wichtiges und Tagesnotizen', () => {
  const mem = createMemory();
  const w = ep(mem, { importance: 9 });
  const n = ep(mem, { kind: 'tagesnotiz' });
  w.strength = 0; n.strength = 0;
  assert.equal(condense(mem, 1), 0);
  assert.equal(condense(mem, 1, { maxEpisodes: 0 }), 0);
  assert.equal(mem.episodes.length, 2);
});

test('condense kappt auf die Obergrenze (die Tagesnotiz zählt mit), schwächste zuerst', () => {
  const mem = createMemory();
  const list = [50, 40, 30, 60].map((s) => { const e = ep(mem); e.strength = s; return e; });
  assert.equal(condense(mem, 5, { maxEpisodes: 2 }), 3);
  const ids = mem.episodes.map((e) => e.id);
  assert.ok(ids.includes(list[3].id) && !ids.includes(list[0].id));
  assert.equal(mem.episodes.at(-1).kind, 'tagesnotiz');
  assert.equal(mem.episodes.length, 2);
});

test('600 Nächte: höchstens 200 Episoden, echte Erlebnisse bleiben, Tagesnotizen gedeckelt', () => {
  const mem = createMemory();
  for (let d = 0; d < 600; d++) {
    for (let i = 0; i < 3; i++) ep(mem, { t: d * DAY + i, kind: 'hilfe', who: ['Anna'] });
    decay(mem, 1); condense(mem, (d + 1) * DAY);
    assert.ok(mem.episodes.length <= 200, `Tag ${d}: ${mem.episodes.length}`);
  }
  const notes = mem.episodes.filter((e) => e.kind === 'tagesnotiz');
  assert.ok(notes.length <= MAX_NOTIZEN && notes.length > 0);
  assert.ok(mem.episodes.length - notes.length >= 3 && mem.episodes.some((e) => e.kind === 'hilfe' && e.t >= 599 * DAY), 'echte Erlebnisse bleiben');
});

test('learnFact deckelt das Wissen, das am längsten nicht bestätigte geht zuerst', () => {
  const mem = createMemory();
  for (let i = 0; i < 70; i++) learnFact(mem, { about: 'Anna', fact: `f${i}`, t: i + 1 });
  assert.equal(mem.knowledge.length, 60);
  assert.ok(!mem.knowledge.some((k) => k.fact === 'f0') && mem.knowledge.some((k) => k.fact === 'f69'));
});

test('learnFact legt Wissen an und prüft Pflichtfelder', () => {
  const mem = createMemory();
  const k = learnFact(mem, { about: 'Anna', fact: 'backt gern', t: 5 });
  assert.equal(k.certainty, 100);
  assert.equal(k.source, 'selbst');
  assert.equal(mem.knowledge.length, 1);
  assert.equal(learnFact(mem, { about: 'Bert', fact: 'x', source: 'Anna', t: 1 }).certainty, 60);
  assert.throws(() => learnFact(mem, { fact: 'x', t: 0 }));
  assert.throws(() => learnFact(mem, { about: 'Anna', t: 0 }));
});

test('learnFact legt keine Dopplung an, sondern verbessert den Eintrag', () => {
  const mem = createMemory();
  const a = learnFact(mem, { about: 'Anna', fact: 'f', source: 'Bert', certainty: 40, t: 1 });
  const b = learnFact(mem, { about: 'Anna', fact: 'f', source: 'Carl', certainty: 30, t: 2 });
  assert.equal(a, b);
  assert.equal(a.source, 'Bert');
  assert.equal(a.t, 1);
  const c = learnFact(mem, { about: 'Anna', fact: 'f', source: 'selbst', certainty: 90, t: 3 });
  assert.equal(c, a);
  assert.deepEqual([a.certainty, a.source, a.t], [90, 'selbst', 3]);
  assert.equal(mem.knowledge.length, 1);
});

test('factsAbout sortiert nach Sicherheit', () => {
  const mem = createMemory();
  learnFact(mem, { about: 'Anna', fact: 'a', certainty: 30, t: 0 });
  learnFact(mem, { about: 'Anna', fact: 'b', certainty: 80, t: 0 });
  learnFact(mem, { about: 'Bert', fact: 'c', t: 0 });
  assert.deepEqual(factsAbout(mem, 'Anna').map((k) => k.fact), ['b', 'a']);
  assert.deepEqual(factsAbout(mem, 'Niemand'), []);
});

test('feelingAbout gewichtet nach Stärke und Wichtigkeit', () => {
  const mem = createMemory();
  assert.equal(feelingAbout(mem, 'Anna'), 0);
  ep(mem, { who: ['Anna'], feeling: 100, importance: 1 });
  ep(mem, { who: ['Anna'], feeling: -50, importance: 3 });
  ep(mem, { who: ['Bert'], feeling: 80 });
  assert.equal(feelingAbout(mem, 'Anna'), -12);
  assert.equal(feelingAbout(mem, 'Bert'), 80);
  assert.equal(feelingAbout(mem, 'Carl'), 0);
});

test('Gedächtnis übersteht JSON-Rundlauf', () => {
  const mem = createMemory();
  ep(mem, { who: ['Du', 'Anna'], place: 'Markt', topics: ['Brot'], feeling: 30 });
  learnFact(mem, { about: 'Anna', fact: 'f', t: 0 });
  recall(mem, { who: 'Anna' }, 100);
  decay(mem, 3);
  condense(mem, 5, { threshold: 99 });
  assert.deepEqual(JSON.parse(JSON.stringify(mem)), mem);
});
