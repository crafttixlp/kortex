import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { findWish, makePlan, answerInvite, planEffects, PLAN_KINDS } from '../src/core/plans.js';
import { getRelation } from '../src/core/relations.js';
import { serialize, deserialize } from '../src/core/save.js';
import { findEvent } from '../src/core/events.js';
import { hourOf } from '../src/core/world.js';
import { run, breit, SEEDS, sum, median } from './helpers.js';

const DAY = 1440;
const PLAN_TYPES = ['vorhaben', 'einladung', 'zusage', 'absage', 'treffen', 'kauf', 'geschenk', 'vorhaben-gescheitert'];
const npc = (s, name) => s.npcs.find((n) => n.name === name);
// Ein Dorf, in dem Mara Otto mag und sich nach Gesellschaft sehnt.
function setup(seed = 3) {
  const s = createState(seed), mara = npc(s, 'Mara'), otto = npc(s, 'Otto');
  getRelation(mara.rel, 'Otto').affection = 50; mara.needs.social = 20; mara.needs.fun = 30; mara.money = 10;
  return { s, mara, otto };
}
const total = (s) => Object.values(s.planStats).flatMap((k) => Object.values(k)).reduce((a, b) => a + b, 0);

test('ohne Zuneigung entsteht kein Wunsch', () => {
  const s = createState(3);
  for (const n of s.npcs) for (const o of s.npcs) if (o !== n) getRelation(n.rel, o.name).affection = 5;
  s.npcs.forEach((n) => { n.needs.social = 5; n.money = 50; });
  assert.equal(findWish(s, s.npcs[0], s.npcs), null);
});

test('Zuneigung und Einsamkeit wecken den Wunsch nach einem Treffen', () => {
  const { s, mara } = setup();
  const w = findWish(s, mara, s.npcs);
  assert.equal(w.kind, 'treffen'); assert.equal(w.target, 'Otto');
  assert.ok(w.strength >= 0.45 && /Otto/.test(w.reason));
});

test('findWish ist deterministisch und ändert nichts', () => {
  const { s, mara } = setup();
  const before = serialize(s);
  assert.deepEqual(findWish(s, mara, s.npcs), findWish(s, mara, s.npcs));
  assert.equal(serialize(s), before);
});

test('wer schon ein Vorhaben hat oder gerade eines beendet hat, wünscht nichts', () => {
  const { s, mara } = setup();
  mara.lastPlanEnd = s.t - DAY;
  assert.equal(findWish(s, mara, s.npcs), null);
  mara.lastPlanEnd = s.t - 3 * DAY;
  assert.ok(findWish(s, mara, s.npcs));
  mara.plan = makePlan(s, mara, findWish(s, mara, s.npcs));
  assert.equal(findWish(s, mara, s.npcs), null);
});

test('ein Geschenk braucht Geld und höchstens eines pro Paar und Woche', () => {
  const { s, mara } = setup();
  mara.needs.social = 95; mara.needs.fun = 95; // kein Treffenswunsch
  getRelation(mara.rel, 'Otto').affection = 80; s.t += 10 * DAY;
  assert.equal(findWish(s, mara, s.npcs)?.kind === 'geschenk', false);
  mara.money = 40;
  assert.equal(findWish(s, mara, s.npcs).kind, 'geschenk');
  mara.giftAt.Otto = s.t - 3 * DAY;
  assert.equal(findWish(s, mara, s.npcs)?.kind === 'geschenk', false);
});

test('ein Treffen wird zwischen 10 und 19 Uhr, mindestens zwei Stunden voraus und 90 Minuten lang geplant', () => {
  for (const start of [0, 9 * 60 + 30, 12 * 60, 18 * 60 + 45, 23 * 60]) {
    const { s, mara } = setup(); s.t = start + 2 * DAY;
    const p = makePlan(s, mara, { kind: 'treffen', target: 'Otto', reason: 'x', strength: 1 });
    assert.ok(p.at - s.t >= 120 && hourOf(p.at) >= 10 && hourOf(p.at) <= 19, `at ${hourOf(p.at)}`);
    assert.equal(p.until - p.at, 90); assert.equal(p.status, 'gefasst'); assert.deepEqual(p.events, []);
  }
  assert.deepEqual(Object.keys(PLAN_KINDS), ['treffen', 'geschenk', 'tausch', 'verkauf', 'leihe', 'fest', 'kandidatur', 'schlichtung', 'andacht', 'abstimmung', 'trauerfeier']);
});

test('Pläne bekommen fortlaufende Nummern', () => {
  const { s, mara } = setup();
  const w = { kind: 'treffen', target: 'Otto', reason: 'x', strength: 1 };
  assert.equal(makePlan(s, mara, w).id, 1); assert.equal(makePlan(s, mara, w).id, 2);
});

test('wer Mara mag, sagt zu; bei schlechter Beziehung kommt eine Absage mit Grund', () => {
  const { s, mara, otto } = setup();
  const p = makePlan(s, mara, { kind: 'treffen', target: 'Otto', reason: 'x', strength: 1 });
  const r = getRelation(otto.rel, 'Mara'); r.affection = 60; r.trust = 60; otto.needs.social = 30; otto.needs.energy = 80;
  const yes = answerInvite(s, p, otto, mara);
  assert.equal(yes.accepted, true); assert.match(yes.reason, /Mara/);
  r.affection = -40; r.trust = 10;
  const no = answerInvite(s, p, otto, mara);
  assert.equal(no.accepted, false); assert.ok(no.reason.length > 5);
});

test('Einzelgänger und Müde sagen eher ab, wer schon etwas vorhat sowieso', () => {
  const { s, mara } = setup();
  const p = makePlan(s, mara, { kind: 'treffen', target: 'Bertram', reason: 'x', strength: 1 });
  const bert = npc(s, 'Bertram'), r = getRelation(bert.rel, 'Mara');
  r.affection = 15; r.trust = 30; bert.needs.social = 80;
  assert.equal(answerInvite(s, p, bert, mara).accepted, false);
  const otto = npc(s, 'Otto'); getRelation(otto.rel, 'Mara').affection = 60; otto.invites = [99];
  assert.match(answerInvite(s, p, otto, mara).reason, /vor/);
});

test('planEffects: Zusage, Absage, Treffen, Versetzt, Geschenk', () => {
  const p = { owner: 'Mara', target: 'Otto', place: 'relax', item: 'Brot' };
  assert.ok(planEffects('zusage', p).owner.delta.affection > 0);
  assert.ok(planEffects('absage', p).owner.feeling < 0);
  assert.equal(planEffects('treffen', p).other.kind, 'treffen');
  const gift = planEffects('geschenk', p, { rels: { other: { affection: 0 } } });
  const damped = planEffects('geschenk', p, { rels: { other: { affection: 78 } } });
  assert.ok(gift.other.delta.affection > damped.other.delta.affection);
  const ns = planEffects('noshow', p, { absent: 'other' });
  assert.ok(ns.owner.delta.affection < 0 && ns.owner.feeling < 0 && ns.other.delta === null);
});

test('in der Simulation entstehen Vorhaben mit mehreren Ausgängen (Startzahlen 1–6, 40 Tage)', () => {
  // Der Median über den breiten Satz (Startzahlen 1–24, Kennzahlen nach 40 Tagen), Schranke unverändert: gemessen Median 49,5 (42 bis 59).
  const runs = SEEDS.map((seed) => run(seed, 40)), b = breit(40).map((kz) => kz.stats);
  assert.ok(median(b.map(total)) >= 10, `Vorhaben je Lauf: ${b.map(total)}`);
  const statuses = new Set(runs.flatMap((s) => s.plans.map((p) => p.status)));
  assert.ok(statuses.has('erfüllt') && (statuses.has('abgesagt') || statuses.has('gescheitert')));
  for (const s of runs) assert.ok(s.plans.length <= 40);
});

test('jedes Ereignis zu Vorhaben hat Urheber, Grund und eine auffindbare Ursache', () => {
  const s = createState(5);
  advance(s, 30 * DAY);
  const evs = s.events.filter((e) => PLAN_TYPES.includes(e.type));
  assert.ok(evs.length > 20);
  for (const e of evs) {
    assert.ok(e.actor && e.reason, e.type);
    if (e.type !== 'vorhaben') assert.ok(findEvent(s, e.cause) || s.events[0].id > e.cause, `${e.type} ohne Ursache`);
    if (e.type === 'zusage' || e.type === 'absage') assert.ok(['einladung', 'vorhaben', 'bitte'].includes(findEvent(s, e.cause)?.type)); // ein Tausch wird direkt aus dem Vorhaben beantwortet, eine Leihe antwortet auf die Bitte
    if (e.type === 'zusage') assert.equal(findEvent(s, e.cause)?.type, 'einladung');
    if (e.type === 'einladung') assert.equal(findEvent(s, e.cause)?.type, 'vorhaben');
    if (e.type === 'treffen') assert.equal(findEvent(s, e.cause)?.type, 'zusage');
  }
});

// Gemessen (Startzahlen 1–12, 60 Tage): je Dorf 0 bis 6 erfüllte Treffen, elf von zwölf Dörfern mit mindestens einem (rund 25 Verabredungen je Dorf, die
// meisten werden abgesagt). Eine einzelne Startzahl kann leer ausgehen, deshalb sechs Startzahlen: mindestens vier Dörfer mit Treffen, und jedes wird geprüft.
test('ein erfülltes Treffen bleibt in beiden Erinnerungen', () => {
  let mit = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const s = createState(seed);
    while (!s.events.some((e) => e.type === 'treffen') && s.t < 60 * DAY) advance(s, 10);
    const e = s.events.find((x) => x.type === 'treffen');
    if (!e) continue;
    mit++;
    for (const x of [npc(s, e.actor), npc(s, e.about)]) {
      assert.ok(x.mem.episodes.some((ep) => ep.kind === 'treffen' && ep.feeling >= 30 && ep.event === e.id));
    }
  }
  assert.ok(mit >= 4, `Treffen in ${mit} von 6 Dörfern`);
});

test('ein verschenktes Geschenk liegt beim Empfänger und hat den Schenkenden 8 gekostet', () => {
  for (const seed of [2, 5, 9, 11]) {
    const s = createState(seed);
    // Geld soll nicht von Arbeit und Essen verwischt werden: wir lesen es zum Kauf- und Geschenkzeitpunkt nach.
    let gift = null, cost = null;
    for (let i = 0; i < 60 * DAY && !gift; i += 1) {
      const before = Object.fromEntries(s.npcs.map((n) => [n.name, n.money]));
      advance(s, 1);
      const kauf = s.events.slice(-6).find((e) => e.type === 'kauf' && e.t === s.t);
      if (kauf) cost = before[kauf.actor] - npc(s, kauf.actor).money;
      gift = s.events.find((e) => e.type === 'geschenk');
    }
    if (!gift) continue;
    const to = npc(s, gift.about);
    assert.ok(to.items.some((i) => i.from === gift.actor), 'Geschenk fehlt beim Empfänger');
    assert.ok(cost != null && cost >= 8 - 1e-9 && cost <= 8 + 1.5, `Kosten ${cost}`);
    assert.equal(findEvent(s, gift.cause)?.type, 'vorhaben');
    assert.ok(s.events.some((e) => e.type === 'kauf' && e.actor === gift.actor));
    return;
  }
  assert.fail('in keinem Dorf wurde etwas geschenkt');
});

test('ein verschenkter Gegenstand verlässt den Besitz des Schenkenden', () => {
  const s = createState(9);
  advance(s, 40 * DAY);
  const kinds = s.npcs.flatMap((n) => n.items.map((i) => `${i.from}|${i.t}`));
  assert.equal(new Set(kinds).size, kinds.length, 'ein Gegenstand taucht doppelt auf');
});

test('Spielstand mitten im Vorhaben: Rundlauf und gleicher Weiterlauf', () => {
  const s = createState(2);
  advance(s, 12 * DAY);
  while (!s.npcs.some((n) => n.plan)) advance(s, 30);
  const copy = deserialize(serialize(s));
  assert.equal(serialize(copy), serialize(s));
  advance(s, 2 * DAY); advance(copy, 2 * DAY);
  assert.equal(JSON.stringify(copy), JSON.stringify(s));
});

test('ältere Spielstände ohne Vorhaben und Besitz laden und laufen weiter', () => {
  const s = createState(4);
  advance(s, DAY);
  const old = JSON.parse(serialize(s));
  old.version = 2;
  for (const k of ['plans', 'planSeq', 'planStats']) delete old.state[k];
  for (const n of old.state.npcs) for (const k of ['items', 'plan', 'invites', 'giftAt', 'lastPlanEnd', 'wishHour']) delete n[k];
  const loaded = deserialize(JSON.stringify(old));
  assert.deepEqual(loaded.plans, []);
  assert.ok(loaded.npcs.every((n) => Array.isArray(n.items) && n.plan === null && Array.isArray(n.invites)));
  advance(loaded, 5 * DAY);
  assert.ok(loaded.events.length > 0);
});

test('gleiche Startzahl ergibt gleiche Vorhaben', () => {
  const a = createState(8), b = createState(8);
  advance(a, 15 * DAY); advance(b, 15 * DAY);
  assert.deepEqual(a.plans, b.plans);
  assert.deepEqual(a.planStats, b.planStats);
});

test('in 60 Tagen halten sich die Ausgänge die Waage (breiter Satz, Startzahlen 1–24)', () => {
  // Gemessen (Startzahlen 1–12): „erfüllt“ 62 % aller Vorhaben (je sechs Startzahlen 63 bis 66 %, ohne Rauschmittel 66 %), gescheitert 23 %, abgesagt 15 %.
  // Die Schranke von 70 % je Ausgang lag über sechs Startzahlen nur 4 Punkte über dem Wert; über zwölf bleiben 8 Punkte Abstand.
  // Jetzt über den breiten Satz (Kennzahlen nach 60 Tagen), Schranken unverändert; Summen über zwölf Dörfer werden zum Mittel (Geschenke Summe ≥ 12 heißt ≥ 1 je Dorf).
  // Gemessen über 24: Vorhaben je Lauf Median 88,5 (76 bis 105); erfüllt 58 %, abgesagt 26 %, gescheitert 16 %; Geschenke 32,7 je Dorf, Median 33.
  const runs = breit(60).map((kz) => kz.stats), by = {};
  const counts = runs.map(total);
  for (const s of runs) for (const k of Object.values(s.planStats)) for (const [st, v] of Object.entries(k)) by[st] = (by[st] || 0) + v;
  const n = sum(counts);
  assert.ok(median(counts) >= 15 && Math.max(...counts) <= 150, `Vorhaben je Lauf: ${counts}`);
  assert.ok(Math.min(...counts) >= 8, `Vorhaben je Lauf: ${counts}`);
  for (const [st, v] of Object.entries(by)) assert.ok(v / n <= 0.7, `${st} ${v}/${n}`);
  assert.ok(Object.keys(by).length >= 3 && (by['erfüllt'] || 0) / n >= 0.1, JSON.stringify(by));
  const gifts = runs.map((s) => s.planStats.geschenk?.['erfüllt'] || 0);
  assert.ok(sum(gifts) / gifts.length >= 1 && median(gifts) >= 2, `Geschenke je Lauf: ${gifts}`);
});
