// Eigene Dorfregeln (src/core/recht-eigen.js): aus wiederholten eigenen Störungen entsteht eine Regel, über die abgestimmt wird
// und gegen die man verstoßen kann. Nur mit Eigensinn; ohne den Schalter geschieht nichts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../src/core/sim.js';
import { RULE_KINDS, ruleKind, proposalWish, makeProposal, stance, activeRule, proposalsDaily } from '../src/core/recht.js';
import { stepRecht } from '../src/core/verstoss.js';
import { hold } from '../src/core/abstimmung.js';
import { getRelation } from '../src/core/relations.js';
import { findEvent } from '../src/core/events.js';
import { eigenKind, eigenEintragen, musterCount, eigenStunde, EIGEN_MAX, MUSTER_MAX, EIGEN_NEED } from '../src/core/recht-eigen.js';

const DAY = 1440;
const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const clean = (text) => { for (const g of GENDERED) assert.ok(!` ${text} `.includes(g), `Pronomen "${g}" in: ${text}`); };
const KIND = eigenKind('social', 'platz', 'abends');

// Abends 19 Uhr: Mara plaudert am Marktplatz, drei andere ruhen müde am Rand des Parks gleich daneben, der Rest ist weit weg
function scene(es = true) {
  const s = createState(1);
  if (es) s.settings.eigensinn = 'an';
  s.t = 40 * DAY + 19 * 60;
  s.npcs.forEach((n, i) => { n.x = 150; n.y = 500 + i * 10; n.action = 'eat'; n.arrived = true; n.lock = 0; n.money = 120; n.needs = { hunger: 80, energy: 50, social: 70, fun: 40 }; });
  const [off, ...rest] = s.npcs, victims = rest.slice(0, 3);
  Object.assign(off, { x: 560, y: 330, action: 'social' });
  victims.forEach((v, i) => Object.assign(v, { x: 650, y: 350 + i * 15, action: 'relax' }));
  for (const v of victims) Object.assign(getRelation(v.rel, off.name), { affection: 0 });
  return { s, off, victims };
}
// Eine Spielstunde an Tag d (abends) prüfen
const hour = (s, d) => { s.t = d * DAY + 19 * 60; s.recht.lastHour = null; stepRecht(s); };

test('Ohne Eigensinn: keine Muster, keine eigene Regel, kein neues Feld, gleiche Zufallszahlen', () => {
  const { s, victims } = scene(false), rng = s.rng;
  for (let d = 40; d < 45; d++) hour(s, d);
  assert.equal(s.rng, rng, 'kein Zufall');
  assert.ok(s.npcs.every((n) => n.recht.muster === undefined && n.recht.tut === undefined && n.recht.eigenTag === undefined));
  assert.equal(s.recht.eigen, undefined);
  assert.notEqual(proposalWish(s, victims[0])?.kind?.startsWith('eigen-'), true);
});

test('Feste Arten bleiben dieselben', () => {
  const { s } = scene();
  for (const k of Object.keys(RULE_KINDS)) assert.equal(ruleKind(s, k), RULE_KINDS[k]);
  assert.equal(ruleKind(s, 'gibt-es-nicht'), undefined);
});

test('Wiederholte Störung wird Muster, dann Vorschlag, Abstimmung und Verstoß', () => {
  const { s, off, victims } = scene(), [v] = victims;
  hour(s, 40);
  assert.equal(musterCount(s, v, 'social', 'platz', 'abends'), 1);
  hour(s, 40); assert.equal(musterCount(s, v, 'social', 'platz', 'abends'), 1, 'je Tag zählt es einmal');
  assert.equal(proposalWish(s, v)?.kind?.startsWith('eigen-') ?? false, false, 'ein Erlebnis reicht nicht');
  for (let d = 41; d < 40 + EIGEN_NEED; d++) hour(s, d);
  assert.ok(!victims.some((x) => (x.recht.muster ?? []).some((m) => m.von.includes(x.name))));
  assert.equal(off.recht.muster?.length ?? 0, 0, 'wer selbst plaudert, wird nicht gestört');
  const w = proposalWish(s, v);
  assert.equal(w.kind, KIND); clean(w.reason); assert.match(w.reason, /abends am Marktplatz durch Plaudern gestört/);
  const p = makeProposal(s, v, w), e = findEvent(s, p.eventId);
  assert.equal(e.actor, v.name); assert.ok(e.reason.length > 10);
  assert.equal(e.text, `${v.name} schlägt vor: Abends ist am Marktplatz kein Plaudern erlaubt`);
  const def = s.recht.eigen[KIND];
  assert.deepEqual(JSON.parse(JSON.stringify(def)), def, 'reines JSON');
  assert.equal(ruleKind(s, KIND).label, 'Kein Plaudern am Marktplatz abends'); clean(ruleKind(s, KIND).beschluss);
  assert.ok(stance(s, v, p) > stance(s, off, p), 'Gestörte sind eher dafür als wer plaudert');
  hold(s, v, victims.slice(1), { proposalId: p.id, events: [], place: 'social' });
  const rule = activeRule(s, KIND);
  assert.ok(rule, 'beschlossen'); assert.equal(findEvent(s, rule.eventId).type, 'regel');
  hour(s, 45);
  const c = s.recht.cases.find((x) => x.kind === KIND);
  assert.ok(c, 'Verstoß erkannt'); assert.equal(c.offender, off.name); assert.ok(victims.some((x) => x.name === c.harmed));
  const ev = findEvent(s, c.eventId);
  assert.equal(ev.actor, off.name); assert.ok(ev.reason.length > 10); clean(ev.reason);
  assert.match(ev.text, /Kein Plaudern am Marktplatz abends/);
  hour(s, 45); assert.equal(s.recht.cases.filter((x) => x.kind === KIND).length, 1, 'je Tag und Regel höchstens ein Verstoß');
  for (const x of s.events.filter((x) => x.t >= 40 * DAY)) { assert.ok(x.actor, `actor fehlt: ${x.type}`); assert.ok(x.reason, `reason fehlt: ${x.type}`); }
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(s.recht)));
});

test('Freunde und Zufriedene fühlen sich nicht gestört', () => {
  const { s, off, victims } = scene(), [a, b] = victims;
  Object.assign(getRelation(a.rel, off.name), { affection: 70 });
  b.needs = { hunger: 80, energy: 95, social: 70, fun: 95 };
  hour(s, 40);
  assert.equal(musterCount(s, a, 'social', 'platz', 'abends'), 0, 'Freunde nehmen es hin');
  assert.equal(musterCount(s, b, 'social', 'platz', 'abends'), 0, 'wer nicht leidet, merkt es nicht');
  assert.equal(musterCount(s, victims[2], 'social', 'platz', 'abends'), 1);
});

test('Feste Obergrenzen: höchstens 6 Muster je Bewohner, 8 eigene Arten; Verfall nach 30 Tagen', () => {
  const { s, off, victims } = scene(), [v] = victims;
  const orte = [['platz', 560, 330], ['park', 700, 420], ['baeckerei', 135, 85], ['buero', 830, 90], ['haeuser', 100, 470]];
  let d = 40;
  for (const [, x, y] of orte) for (const h of [3, 8, 13, 19]) {
    s.t = d * DAY + h * 60; d++;
    Object.assign(off, { x, y }); Object.assign(v, { x: x + 20, y, action: 'relax' });
    eigenStunde(s, () => null);
  }
  assert.ok(v.recht.muster.length <= MUSTER_MAX && v.recht.muster.length > 0);
  for (const m of v.recht.muster) assert.ok(m.ts.length <= 6);
  for (const [o] of orte) for (const z of ['nachts', 'morgens', 'tags', 'abends']) eigenEintragen(s, eigenKind('social', o, z));
  assert.ok(Object.keys(s.recht.eigen).length <= EIGEN_MAX);
  s.t += 31 * DAY; proposalsDaily(s);
  assert.equal(v.recht.muster.length, 0, 'nach 30 Tagen vergessen');
  s.t += 45 * DAY; proposalsDaily(s);
  assert.equal(Object.keys(s.recht.eigen).length, 0, 'ungebrauchte eigene Arten verschwinden nach der Frist');
});
