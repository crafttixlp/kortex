import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance, score, interact, playerSay } from '../src/core/sim.js';
import { learn, lessonWeight, fadeLessons, lessonText, scoreBias, wishBias, acceptBias, avoidDistance, gossipTrust, hear, wrongTellers, strongest, strengthDots, LESSONS } from '../src/core/learning.js';
import { findWish, makePlan, answerInvite } from '../src/core/plans.js';
import { getRelation } from '../src/core/relations.js';
import { serialize, deserialize } from '../src/core/save.js';
import { findEvent } from '../src/core/events.js';
import { run, breit, SEEDS, mean, median } from './helpers.js';
import { PLACES } from '../src/core/world.js';
import { attitudeBias } from '../src/core/influence.js';
import { feelBias } from '../src/core/inner.js';

const DAY = 1440;
const npc = (s, name) => s.npcs.find((n) => n.name === name);
const fresh = () => ({ name: 'Mara', lessons: [] });
const L = (kind, key, good = true, t = 0) => ({ kind, key, good, t });
const clone = (s) => deserialize(serialize(s));

// Mara wartet im Park auf Otto, der schläft: Das Treffen platzt in der nächsten Minute.
function noShow(seed = 3) {
  const s = createState(seed), mara = npc(s, 'Mara'), otto = npc(s, 'Otto');
  s.t = 2 * DAY + 14 * 60; s.acc = 0;
  const p = makePlan(s, mara, { kind: 'treffen', target: 'Otto', reason: 'x', strength: 1 });
  Object.assign(p, { place: 'relax', status: 'zugesagt', at: s.t - 60, until: s.t });
  mara.plan = p; otto.invites.push(p.id);
  Object.assign(mara, { action: 'relax', arrived: true, target: { x: PLACES.park.x + 40, y: PLACES.park.y + 40 }, lock: 30, x: PLACES.park.x + 40, y: PLACES.park.y + 40 });
  Object.assign(otto, { action: 'sleep', arrived: true, lock: 30 });
  return { s, mara, otto, p };
}

test('learn legt eine Lehre an: Gewicht 0.25, Zähler 1, Quelle und Zeit', () => {
  const n = fresh(), r = learn(n, { kind: 'verlass', key: 'Otto', good: false, t: 100, source: 7 });
  assert.equal(r.isNew, true); assert.equal(r.flipped, false);
  assert.deepEqual([r.lesson.weight, r.lesson.count, r.lesson.t, r.lesson.since, r.lesson.source], [-0.25, 1, 100, 100, 7]);
  assert.equal(n.lessons.length, 1); assert.equal(lessonWeight(n, 'verlass', 'Otto'), -0.25); assert.equal(lessonWeight(n, 'verlass', 'Jonas'), 0);
});

test('wiederholte Erfahrung verstärkt mit kleiner werdenden Schritten statt zu duplizieren', () => {
  const n = fresh(), w = [];
  for (let i = 0; i < 4; i++) w.push(learn(n, L('korb', 'Otto', false, i)).lesson.weight);
  assert.equal(n.lessons.length, 1);
  const steps = w.slice(1).map((x, i) => Math.abs(x) - Math.abs(w[i]));
  assert.ok(steps.every((d, i) => d > 0 && (i === 0 || d < steps[i - 1])), JSON.stringify(steps));
  assert.equal(n.lessons[0].count, 4);
  assert.equal(learn(n, L('korb', 'Otto', false, 9)).isNew, false);
});

test('Gegenteiliges schwächt zuerst und kehrt die Lehre nach genug Erfahrung um', () => {
  const n = fresh();
  for (let i = 0; i < 3; i++) learn(n, L('verlass', 'Jonas', false));
  const w0 = lessonWeight(n, 'verlass', 'Jonas');
  const r1 = learn(n, L('verlass', 'Jonas', true));
  assert.ok(Math.abs(r1.lesson.weight - (w0 + 0.3)) < 1e-9 && r1.flipped === false && r1.lesson.weight < 0);
  let flipped = null;
  for (let i = 0; i < 5 && !flipped; i++) { const r = learn(n, L('verlass', 'Jonas', true, 50)); if (r.flipped) flipped = r; }
  assert.ok(flipped && flipped.lesson.weight > 0 && flipped.lesson.count === 1 && flipped.lesson.since === 50);
});

test('das Gewicht bleibt zwischen -1 und 1', () => {
  const n = fresh();
  for (let i = 0; i < 200; i++) learn(n, L('vorsorge-essen', 'eat', true));
  for (let i = 0; i < 200; i++) learn(n, L('ort', 'park', i % 3 !== 0));
  assert.ok(n.lessons.every((l) => Math.abs(l.weight) <= 1));
  assert.ok(lessonWeight(n, 'vorsorge-essen', 'eat') > 0.99);
});

test('nächtliches Verblassen: 1,5 % pro Nacht, Nachtragende langsamer, Schwaches fällt weg', () => {
  const a = fresh(), b = { ...fresh(), grudge: 1.6 };
  for (const n of [a, b]) { learn(n, L('verlass', 'Otto', false)); n.lessons[0].weight = -0.5; }
  fadeLessons(a, 1); fadeLessons(b, 1);
  assert.ok(Math.abs(a.lessons[0].weight + 0.5 * 0.985) < 1e-9);
  assert.ok(Math.abs(b.lessons[0].weight) > Math.abs(a.lessons[0].weight)); // Nachtragende behalten länger
  a.lessons[0].weight = -0.0505; fadeLessons(a, 1);
  assert.equal(a.lessons.length, 0);
});

test('höchstens 24 Lehren, die schwächste geht zuerst', () => {
  const n = fresh();
  for (let i = 0; i < 30; i++) { const r = learn(n, L('verlass', `P${i}`, true, i)); r.lesson.weight = 0.1 + i * 0.02; }
  assert.equal(n.lessons.length, 24);
  assert.ok(n.lessons.some((l) => l.key === 'P29') && !n.lessons.some((l) => l.key === 'P0'));
  // die neue Lehre bleibt, auch wenn sie die schwächste ist
  assert.ok(learn(n, L('korb', 'Neu', false, 99)).lesson && n.lessons.some((l) => l.key === 'Neu'));
  assert.equal(n.lessons.length, 24);
});

test('lessonText je Vorzeichen, mit Namen und für den Spieler', () => {
  const n = fresh();
  const neg = learn(n, L('verlass', 'Otto', false)).lesson, pos = learn(n, L('verlass', 'Jonas', true)).lesson;
  assert.equal(lessonText(neg), 'Auf Otto ist bei Verabredungen kein Verlass.');
  assert.equal(lessonText(pos), 'Auf Jonas ist bei Verabredungen Verlass.');
  assert.match(lessonText(learn(n, L('fremder', 'Du', false)).lesson), /^Der Neue im Dorf ist rüde/);
  assert.match(lessonText(learn(fresh(), L('fremder', 'Du', true)).lesson), /^Der Neue im Dorf ist freundlich/);
  for (const k of Object.keys(LESSONS)) assert.ok(LESSONS[k].text('relax', true).length > 10 && LESSONS[k].text('relax', false).length > 10, k);
  assert.equal(n.lessons[0].text, neg.text);
});

test('Hilfen: Stärkepunkte und stärkste Lehren', () => {
  const n = fresh();
  for (let i = 0; i < 6; i++) learn(n, L('vorsorge-essen', 'eat', true));
  learn(n, L('korb', 'Otto', false));
  assert.equal(strengthDots(n.lessons[0]), '●●●'); assert.equal(strengthDots(n.lessons[1]), '●○○');
  assert.equal(strongest(n, 1)[0].kind, 'vorsorge-essen');
});

test('scoreBias wirkt nur unter den vorgesehenen Bedingungen', () => {
  const n = fresh();
  for (const [kind, key] of [['vorsorge-essen', 'eat'], ['vorsorge-schlaf', 'sleep'], ['vorsorge-geld', 'work']]) n.lessons.push({ id: 1, kind, key, weight: 1, count: 3, t: 0, since: 0, source: null, text: '' });
  assert.ok(Math.abs(scoreBias(n, 'eat', { hunger: 50 }).v - 0.12) < 1e-9);
  assert.equal(scoreBias(n, 'eat', { hunger: 70 }).v, 0);
  assert.ok(Math.abs(scoreBias(n, 'sleep', { hour: 22 }).v - 0.12) < 1e-9); assert.equal(scoreBias(n, 'sleep', { hour: 15 }).v, 0);
  assert.ok(Math.abs(scoreBias(n, 'work', { working: true }).v - 0.1) < 1e-9); assert.equal(scoreBias(n, 'work', { working: false }).v, 0);
  assert.equal(scoreBias(n, 'wander', {}).lesson, null);
});

test('wer versetzt wurde, hält die Lehre fest: negative verlass-Lehre mit Ereignis und auffindbarer Ursache', () => {
  const { s, mara, otto } = noShow();
  advance(s, 1);
  assert.ok(lessonWeight(mara, 'verlass', 'Otto') < 0, 'keine verlass-Lehre');
  assert.ok(lessonWeight(mara, 'ort', 'relax') < 0);
  assert.ok(lessonWeight(otto, 'vorsorge-schlaf', 'sleep') > 0, 'der Schlafende lernt Vorsorge');
  const ev = s.events.find((e) => e.type === 'lektion' && e.actor === 'Mara' && e.about === 'Otto');
  assert.ok(ev && ev.reason.length > 5 && /^Mara lernt: Auf Otto ist bei Verabredungen kein Verlass\.$/.test(ev.text));
  assert.equal(findEvent(s, ev.cause)?.type, 'vorhaben-gescheitert');
  assert.equal(mara.lessons.find((l) => l.kind === 'verlass').source, ev.cause);
});

test('die Lehre senkt den Wunsch, Otto einzuladen, und die Bereitschaft, Ottos Einladung anzunehmen', () => {
  const s = createState(3), mara = npc(s, 'Mara');
  getRelation(mara.rel, 'Otto').affection = 50; mara.needs.social = 20; mara.needs.fun = 30; mara.money = 10;
  const twin = clone(s), mara2 = npc(twin, 'Mara');
  const before = findWish(s, mara, s.npcs).strength;
  learn(mara2, L('verlass', 'Otto', false)); learn(mara2, L('korb', 'Otto', false));
  const after = findWish(twin, mara2, twin.npcs);
  assert.ok(wishBias(mara2, 'Otto') < -0.08);
  assert.ok(!after || after.strength < before - 0.08, `${before} → ${after?.strength}`);
  // Annahme: ohne Lehre sagt Otto sicher zu, mit starker Lehre ab
  const a = clone(s), b = clone(s), otto = npc(a, 'Otto'), otto2 = npc(b, 'Otto');
  for (const o of [otto, otto2]) { const r = getRelation(o.rel, 'Mara'); r.affection = 40; r.trust = 30; o.needs.social = 50; o.needs.energy = 80; o.needs.hunger = 80; }
  otto2.lessons.push({ id: 1, kind: 'verlass', key: 'Mara', weight: -1, count: 4, t: 0, since: 0, source: null, text: '' });
  assert.equal(acceptBias(otto2, 'Mara'), -0.25);
  const p = makePlan(a, npc(a, 'Mara'), { kind: 'treffen', target: 'Otto', reason: 'x', strength: 1 });
  assert.equal(answerInvite(a, p, otto, npc(a, 'Mara')).accepted, true);
  assert.equal(answerInvite(b, p, otto2, npc(b, 'Mara')).accepted, false);
});

test('Hunger erzeugt vorsorge-essen; danach isst die Person früher (höherer Essenswert bei Sattheit 50)', () => {
  const s = createState(4), n = npc(s, 'Ilka');
  n.needs.hunger = 5; n.money = 30; s.acc = 0;
  advance(s, 1);
  assert.ok(lessonWeight(n, 'vorsorge-essen', 'eat') > 0);
  assert.ok(s.events.some((e) => e.type === 'lektion' && e.actor === 'Ilka' && /Früher essen|früher essen/.test(e.text)));
  const twin = clone(s), m = npc(twin, 'Ilka');
  for (const x of [n, m]) { x.needs.hunger = 50; x.money = 30; }
  m.lessons = [];
  assert.ok(score(s, n).eat > score(twin, m).eat + 0.02);
  n.needs.hunger = 70; m.needs.hunger = 70;
  assert.equal(score(s, n).eat, score(twin, m).eat);
});

test('eine schlechte Phase zählt nur einmal pro Tag, am nächsten Tag wieder; Verstärkung meldet nichts', () => {
  const s = createState(4), n = npc(s, 'Ilka'), pick = () => n.lessons.find((l) => l.kind === 'vorsorge-essen');
  for (let i = 0; i < 30; i++) { n.needs.hunger = 3; s.acc = 0; advance(s, 1); }
  assert.equal(pick().count, 1);
  for (let d = 0; d < 3; d++) { n.needs.hunger = 3; advance(s, DAY); }
  assert.ok(pick().count >= 2 && pick().weight > 0.25);
  assert.equal(s.events.filter((e) => e.type === 'lektion' && e.actor === 'Ilka' && /früher essen/.test(e.text)).length, 1);
});

test('Rempeln erzeugt fremder, vergrößert den Ausweichabstand und lässt ausweichen', () => {
  const s = createState(5), n = npc(s, 'Otto');
  s.player.x = n.x + 20; s.player.y = n.y;
  assert.equal(interact(s, -1), n);
  assert.ok(lessonWeight(n, 'fremder', 'Du') < 0);
  assert.equal(avoidDistance(n), 110 + 60 * 0.25);
  const ev = s.events.find((e) => e.type === 'lektion' && e.actor === 'Otto');
  assert.match(ev.text, /Otto lernt: Der Neue im Dorf/); assert.equal(findEvent(s, ev.cause)?.type, 'rempler');
  const reach = (x) => avoidDistance(x) + feelBias(x, 'avoid') - 200 * attitudeBias(x, 'fremde'); // so nah muss man kommen, damit er ausweicht
  const twin = clone(s), m = npc(twin, 'Otto'); m.lessons = [];
  s.player.x = twin.player.x = n.x + (reach(m) + reach(n)) / 2; s.player.y = twin.player.y = n.y; // zwischen den beiden Schwellen
  n.action = m.action = 'wander'; // sonst zählt die Trägheit der laufenden Handlung mit
  assert.ok(score(s, n).avoid > 0 && score(twin, m).avoid === 0);
});

test('dreimal freundlich gegrüßt: positive fremder-Lehre und Begrüßungsbonus', () => {
  const s = createState(5), n = npc(s, 'Mara');
  s.player.x = n.x; s.player.y = n.y;
  for (let i = 0; i < 3; i++) { playerSay(s, 'kompliment'); n.x = s.player.x; n.y = s.player.y; }
  assert.ok(lessonWeight(n, 'fremder', 'Du') > 0);
  assert.ok(scoreBias(n, 'greet', {}).v > 0);
  assert.equal(avoidDistance(n), 110);
});

test('Gerüchte: wer Falsches erzählte, wird weniger geglaubt', () => {
  const n = fresh();
  hear(n, { from: 'Mara', about: 'Bertram', sign: -1, t: 0 });
  assert.deepEqual(wrongTellers(n, 'Bertram', false, 10), []); // Erlebnis passt zum Gerücht
  hear(n, { from: 'Mara', about: 'Bertram', sign: -1, t: 0 });
  assert.deepEqual(wrongTellers(n, 'Bertram', true, 10), ['Mara']);
  assert.deepEqual(wrongTellers(n, 'Bertram', true, 10), []); // erledigt
  assert.equal(gossipTrust(n, 'Mara'), 1);
  learn(n, L('tratsch', 'Mara', false)); learn(n, L('tratsch', 'Mara', false));
  assert.ok(gossipTrust(n, 'Mara') < 0.9 && gossipTrust(n, 'Jonas') === 1);
});

test('Lehre ändert eine Entscheidung sichtbar: Begründung nennt sie, höchstens einmal pro Tag und Person (Startzahlen 1–6)', () => {
  const counts = [];
  for (const s of SEEDS.map((seed) => run(seed, 40))) {
    const hints = s.events.filter((e) => e.type === 'handlung' && e.reason.includes(' und hat gelernt: '));
    counts.push(hints.length);
    const seen = new Set();
    for (const e of hints) { const k = `${e.actor}|${Math.floor(e.t / DAY)}`; assert.ok(!seen.has(k), k); seen.add(k); }
    assert.ok(hints.every((e) => npc(s, e.actor).lessons.length > 0));
  }
  // Wie oft: über den ganzen Lauf gezählt (Kennzahlen, Zusatzzähler handlung:gelernt; handlung-Ereignisse werden im Protokoll als erste beschnitten)
  // und über den breiten Satz; vorher über sechs Läufe „zusammen ≥ 30 und Median ≥ 3“, also je Dorf im Mittel ≥ 5 und Median ≥ 3.
  // Gemessen (BREIT, 40 Tage): Median 51,5, Mittel 51,5 ± 2,3, 23 bis 74 (im Protokoll behalten, Startzahlen 1–6: Median 29,5).
  const ganz = breit(40).map((k) => k.ev['handlung:gelernt'] ?? 0);
  assert.ok(mean(ganz) >= 5 && median(ganz) >= 3, `Hinweise je Lauf: ${ganz}`);
  assert.ok(counts.every((c, i) => c <= ganz[i]), 'behalten ist höchstens, was entstand');
});

test('nach 60 Tagen hat jeder einige Lehren, mindestens vier Arten im Dorf, alles begründet (Startzahlen 1–6)', () => {
  const runs = SEEDS.map((seed) => run(seed, 60)), counts = runs.flatMap((s) => s.npcs.map((n) => n.lessons.length));
  assert.ok(median(counts) >= 3 && median(counts) <= 12, `Lehren je Bewohner: ${counts}`);
  assert.ok(counts.filter((c) => c >= 2).length / counts.length >= 0.8, `Lehren je Bewohner: ${counts}`);
  assert.ok(Math.max(...counts) <= 18, `Lehren je Bewohner: ${counts}`);
  const kinds = runs.map((s) => new Set(s.npcs.flatMap((n) => n.lessons.map((l) => l.kind))).size);
  assert.ok(median(kinds) >= 4, `Arten je Lauf: ${kinds}`);
  for (const s of runs) {
    const lekt = s.events.filter((e) => e.type === 'lektion');
    assert.ok(lekt.length > 0 && lekt.every((e) => e.actor && e.reason && /lernt: /.test(e.text)));
  }
});

test('Spielstand mit Lehren: Rundlauf und gleicher Weiterlauf', () => {
  const s = createState(2); advance(s, 15 * DAY);
  assert.ok(s.npcs.some((n) => n.lessons.length > 0));
  const c = deserialize(serialize(s));
  assert.equal(serialize(c), serialize(s));
  assert.deepEqual(c.npcs.map((n) => n.lessons), s.npcs.map((n) => n.lessons));
  advance(s, 3 * DAY); advance(c, 3 * DAY);
  assert.equal(JSON.stringify(c), JSON.stringify(s));
});

test('ein älterer Spielstand ohne Lehren lädt und lernt weiter', () => {
  const s = createState(4); advance(s, DAY);
  const old = JSON.parse(serialize(s)); old.version = 3;
  for (const n of old.state.npcs) for (const k of ['lessons', 'lessonSeq', 'lessonCool', 'hearsay', 'kindCount']) delete n[k];
  const loaded = deserialize(JSON.stringify(old));
  assert.ok(loaded.npcs.every((n) => Array.isArray(n.lessons) && n.lessons.length === 0));
  loaded.npcs[0].needs.hunger = 2; loaded.acc = 0; advance(loaded, 1);
  assert.ok(loaded.npcs[0].lessons.length >= 1);
  advance(loaded, 5 * DAY);
});

test('gleiche Startzahl ergibt gleiche Lehren', () => {
  const a = createState(8), b = createState(8);
  advance(a, 20 * DAY); advance(b, 20 * DAY);
  assert.deepEqual(a.npcs.map((n) => n.lessons), b.npcs.map((n) => n.lessons));
});
