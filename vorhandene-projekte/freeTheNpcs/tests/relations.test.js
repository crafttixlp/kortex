import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRelations, getRelation, peekRelation, STAGES, STAGE_LABELS, stageOf, adjust,
  drift, compatibility, friendsOf, foesOf, describe,
} from '../src/core/relations.js';

const DAY = 1440;
const rel = (affection, trust, familiarity) => ({ affection, trust, familiarity, lastContact: null, since: null, milestones: [] });

test('createRelations liefert ein leeres Objekt', () => {
  assert.deepEqual(createRelations(), {});
});

test('getRelation legt Standardwerte an und gibt dasselbe Objekt wieder', () => {
  const rels = createRelations();
  const r = getRelation(rels, 'Anna');
  assert.deepEqual(r, { affection: 0, trust: 30, familiarity: 0, lastContact: null, since: null, milestones: [] });
  assert.equal(getRelation(rels, 'Anna'), r);
  assert.deepEqual(Object.keys(rels), ['Anna']);
});

test('peekRelation legt nichts an', () => {
  const rels = createRelations();
  const r = peekRelation(rels, 'Anna');
  assert.equal(r.trust, 30);
  assert.deepEqual(rels, {});
  getRelation(rels, 'Anna').affection = 5;
  assert.equal(peekRelation(rels, 'Anna').affection, 5);
});

test('STAGES und STAGE_LABELS sind vollständig', () => {
  assert.equal(STAGES.length, 6);
  for (const s of STAGES) assert.equal(typeof STAGE_LABELS[s], 'string');
  assert.equal(STAGE_LABELS['enger-freund'], 'Enge Freunde');
});

test('stageOf: alle sechs Stufen', () => {
  assert.equal(stageOf(rel(-80, 50, 50)), 'feindschaft');
  assert.equal(stageOf(rel(-40, 50, 50)), 'abneigung');
  assert.equal(stageOf(rel(0, 30, 0)), 'fremd');
  assert.equal(stageOf(rel(0, 30, 20)), 'bekannt');
  assert.equal(stageOf(rel(50, 50, 50)), 'freund');
  assert.equal(stageOf(rel(90, 90, 90)), 'enger-freund');
});

test('stageOf: Grenzwerte', () => {
  assert.equal(stageOf(rel(-60, 30, 0)), 'abneigung');
  assert.equal(stageOf(rel(-60.1, 30, 0)), 'feindschaft');
  assert.equal(stageOf(rel(-25, 30, 0)), 'fremd');
  assert.equal(stageOf(rel(-25.1, 30, 0)), 'abneigung');
  assert.equal(stageOf(rel(40, 40, 40)), 'freund');
  assert.equal(stageOf(rel(39, 40, 40)), 'bekannt');
  assert.equal(stageOf(rel(40, 39, 40)), 'bekannt');
  assert.equal(stageOf(rel(40, 40, 39)), 'bekannt');
  assert.equal(stageOf(rel(70, 70, 70)), 'enger-freund');
  assert.equal(stageOf(rel(70, 70, 69)), 'freund');
  assert.equal(stageOf(rel(0, 30, 10)), 'bekannt');
  assert.equal(stageOf(rel(0, 30, 9)), 'fremd');
});

test('adjust ändert Werte, setzt lastContact und since', () => {
  const rels = createRelations();
  const res = adjust(rels, 'Anna', { affection: 5, trust: 10, familiarity: 12 }, 100);
  const r = rels.Anna;
  assert.deepEqual([r.affection, r.trust, r.familiarity], [5, 40, 12]);
  assert.equal(r.lastContact, 100);
  assert.equal(r.since, 100);
  assert.deepEqual(res, { before: 'fremd', after: 'bekannt', changed: true });
  adjust(rels, 'Anna', { affection: 1 }, 200);
  assert.equal(r.since, 100);
  assert.equal(r.lastContact, 200);
});

test('adjust ohne Stufenwechsel meldet changed=false', () => {
  const rels = createRelations();
  const res = adjust(rels, 'Anna', { affection: 1 }, 5);
  assert.deepEqual(res, { before: 'fremd', after: 'fremd', changed: false });
  assert.deepEqual(rels.Anna.milestones, []);
});

test('adjust hält die Wertebereiche ein', () => {
  const rels = createRelations();
  adjust(rels, 'A', { affection: 500, trust: 500, familiarity: 500 }, 1);
  assert.deepEqual([rels.A.affection, rels.A.trust, rels.A.familiarity], [100, 100, 100]);
  adjust(rels, 'A', { affection: -900, trust: -900, familiarity: -900 }, 2);
  assert.deepEqual([rels.A.affection, rels.A.trust, rels.A.familiarity], [-100, 0, 0]);
});

test('adjust begrenzt mit cap jede einzelne Änderung', () => {
  const rels = createRelations();
  adjust(rels, 'A', { affection: 50, trust: -50, familiarity: 3 }, 1, { cap: 10 });
  assert.deepEqual([rels.A.affection, rels.A.trust, rels.A.familiarity], [10, 20, 3]);
  adjust(rels, 'A', { affection: -50 }, 2, { cap: 10 });
  assert.equal(rels.A.affection, 0);
});

test('adjust vermerkt Meilensteine bei Stufenwechsel', () => {
  const rels = createRelations();
  adjust(rels, 'A', { familiarity: 20 }, 10);
  adjust(rels, 'A', { affection: 50, trust: 20, familiarity: 30 }, 20);
  assert.deepEqual(rels.A.milestones, [
    { t: 10, from: 'fremd', to: 'bekannt' },
    { t: 20, from: 'bekannt', to: 'freund' },
  ]);
});

test('Meilensteine behalten höchstens die letzten 20', () => {
  const rels = createRelations();
  for (let i = 0; i < 30; i++) adjust(rels, 'A', { affection: i % 2 ? 200 : -200 }, i);
  assert.equal(rels.A.milestones.length, 20);
  assert.equal(rels.A.milestones.at(-1).t, 29);
  assert.equal(rels.A.milestones[0].t, 10);
});

test('adjust wirft bei ungültigem t oder leerem Namen', () => {
  const rels = createRelations();
  assert.throws(() => adjust(rels, 'A', { affection: 1 }, NaN));
  assert.throws(() => adjust(rels, 'A', { affection: 1 }, Infinity));
  assert.throws(() => adjust(rels, 'A', { affection: 1 }, '5'));
  assert.throws(() => adjust(rels, 'A', { affection: 1 }, undefined));
  assert.throws(() => adjust(rels, '', { affection: 1 }, 1));
  assert.throws(() => adjust(rels, null, { affection: 1 }, 1));
  assert.deepEqual(rels, {});
});

test('drift: positive Zuneigung sinkt, nie unter 0', () => {
  const rels = createRelations();
  Object.assign(getRelation(rels, 'A'), { affection: 10, lastContact: 0 });
  drift(rels, 4, DAY, {});
  assert.equal(rels.A.affection, 8);
  drift(rels, 100, DAY);
  assert.equal(rels.A.affection, 0);
});

test('drift: negative Zuneigung steigt, nie über 0, forgive wirkt', () => {
  const rels = createRelations();
  Object.assign(getRelation(rels, 'A'), { affection: -10, lastContact: 0 });
  Object.assign(getRelation(rels, 'B'), { affection: -10, lastContact: 0 });
  drift({ A: rels.A }, 10, DAY);
  assert.equal(rels.A.affection, -8);
  drift({ B: rels.B }, 10, DAY, { forgive: 2 });
  assert.equal(rels.B.affection, -6);
  drift(rels, 1000, DAY);
  assert.equal(rels.A.affection, 0);
  assert.equal(rels.B.affection, 0);
});

test('drift: familiarity sinkt nur ohne Kontakt in den letzten 7 Tagen', () => {
  const rels = createRelations();
  Object.assign(getRelation(rels, 'frisch'), { familiarity: 50, lastContact: 0 });
  Object.assign(getRelation(rels, 'grenze'), { familiarity: 50, lastContact: 0 });
  Object.assign(getRelation(rels, 'alt'), { familiarity: 50, lastContact: 0 });
  Object.assign(getRelation(rels, 'nie'), { familiarity: 50, lastContact: null });
  drift({ frisch: rels.frisch }, 10, 3 * DAY);
  drift({ grenze: rels.grenze }, 10, 7 * DAY);
  drift({ alt: rels.alt }, 10, 7 * DAY + 1);
  drift({ nie: rels.nie }, 10, 0);
  assert.equal(rels.frisch.familiarity, 50);
  assert.equal(rels.grenze.familiarity, 50);
  assert.equal(rels.alt.familiarity, 49);
  assert.equal(rels.nie.familiarity, 49);
  drift({ alt: rels.alt }, 100000, 100 * DAY);
  assert.equal(rels.alt.familiarity, 0);
});

test('drift: trust und lastContact bleiben, Stufenwechsel werden gemeldet und vermerkt', () => {
  const rels = createRelations();
  Object.assign(getRelation(rels, 'A'), { affection: 41, trust: 77, familiarity: 45, lastContact: 5 });
  Object.assign(getRelation(rels, 'B'), { affection: -26, trust: 30, familiarity: 0, lastContact: 5 });
  const changes = drift(rels, 6, 99);
  assert.deepEqual(changes, [
    { other: 'A', before: 'freund', after: 'bekannt' },
    { other: 'B', before: 'abneigung', after: 'fremd' },
  ]);
  assert.equal(rels.A.trust, 77);
  assert.equal(rels.A.lastContact, 5);
  assert.deepEqual(rels.A.milestones, [{ t: 99, from: 'freund', to: 'bekannt' }]);
  assert.deepEqual(drift(rels, 0, 100), []);
});

test('compatibility: gleiche, sehr verschiedene und fehlende Gewichte', () => {
  const w = { eat: 1, sleep: 0.9, work: 0.9, social: 1.7, relax: 0.9 };
  assert.equal(compatibility({ w }, { w: { ...w } }), 1);
  const lo = { w: { eat: 0, sleep: 0, work: 0, social: 0, relax: 0 } };
  const hi = { w: { eat: 2, sleep: 2, work: 2, social: 2, relax: 2 } };
  assert.equal(compatibility(lo, hi), 0);
  const half = { w: { eat: 0.4, sleep: 0.4, work: 0.4, social: 0.4, relax: 0.4 } };
  assert.ok(Math.abs(compatibility(lo, half) - 0.5) < 1e-9);
  assert.equal(compatibility({ w }, {}), 0.5);
  assert.equal(compatibility({}, { w }), 0.5);
  const c = compatibility({ w }, hi);
  assert.ok(c >= 0 && c <= 1);
});

test('friendsOf sortiert nach Zuneigung absteigend', () => {
  const rels = {
    A: rel(50, 50, 50), B: rel(90, 90, 90), C: rel(60, 60, 60),
    D: rel(-30, 30, 0), E: rel(10, 30, 20),
  };
  assert.deepEqual(friendsOf(rels), ['B', 'C', 'A']);
  assert.deepEqual(friendsOf({}), []);
});

test('foesOf sortiert nach Zuneigung aufsteigend', () => {
  const rels = {
    A: rel(-30, 30, 0), B: rel(-90, 30, 0), C: rel(-61, 30, 0),
    D: rel(50, 50, 50), E: rel(-25, 30, 0),
  };
  assert.deepEqual(foesOf(rels), ['B', 'C', 'A']);
  assert.deepEqual(foesOf({}), []);
});

test('describe nennt Stufe und Vertrauenstendenz', () => {
  assert.equal(describe(rel(0, 30, 20)), 'Bekannte');
  assert.equal(describe(rel(0, 19, 20)), 'Bekannte, misstrauisch');
  assert.equal(describe(rel(0, 20, 20)), 'Bekannte');
  assert.equal(describe(rel(0, 80, 0)), 'Fremde, vertraut blind');
  assert.equal(describe(rel(0, 79, 0)), 'Fremde');
  assert.equal(describe(rel(-80, 10, 0)), 'Feindschaft, misstrauisch');
  assert.equal(describe(rel(90, 90, 90)), 'Enge Freunde, vertraut blind');
});

test('Zustand bleibt reines JSON', () => {
  const rels = createRelations();
  adjust(rels, 'Du', { affection: 60, trust: 30, familiarity: 50 }, 10);
  adjust(rels, 'Bob', { affection: -70 }, 20);
  drift(rels, 3, 30);
  assert.deepEqual(JSON.parse(JSON.stringify(rels)), rels);
});
