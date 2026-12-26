import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance, interact, movePlayer, ACTIONS, opinionOf } from '../src/core/sim.js';
import { stageOf, friendsOf } from '../src/core/relations.js';
import { serialize, deserialize } from '../src/core/save.js';
import { causeChain, emit, findEvent } from '../src/core/events.js';
import { run, jeLauf, BREIT, SEEDS, sum, mean, median } from './helpers.js';

const DAY = 1440;

test('gleiche Startzahl ergibt denselben Verlauf', () => {
  const a = createState(42), b = createState(42);
  advance(a, 2 * DAY); advance(b, 2 * DAY);
  assert.equal(serialize(a), serialize(b));
});

test('andere Startzahl ergibt einen anderen Verlauf', () => {
  const a = createState(1), b = createState(2);
  advance(a, DAY); advance(b, DAY);
  assert.notEqual(serialize(a), serialize(b));
});

test('eine Woche läuft ohne kaputte Werte durch', () => {
  const s = createState(7);
  advance(s, 7 * DAY);
  for (const n of s.npcs) {
    for (const [k, v] of Object.entries(n.needs)) {
      assert.ok(Number.isFinite(v) && v >= 0 && v <= 100, `${n.name}.${k} = ${v}`);
    }
    assert.ok(Number.isFinite(n.x) && Number.isFinite(n.y) && Number.isFinite(n.money));
    assert.ok(opinionOf(n) >= -100 && opinionOf(n) <= 100);
    assert.ok(ACTIONS[n.action], `unbekannte Handlung ${n.action}`);
  }
});

test('niemand verhungert oder bleibt wach: Bedürfnisse werden gestillt', () => {
  const s = createState(3);
  const seen = new Set();
  for (let i = 0; i < 3 * DAY; i += 10) { advance(s, 10); for (const n of s.npcs) seen.add(`${n.name}:${n.action}`); }
  for (const n of s.npcs) {
    for (const a of ['eat', 'sleep']) assert.ok(seen.has(`${n.name}:${a}`), `${n.name} hat nie "${a}" gewählt`);
  }
});

test('jedes Ereignis hat einen Urheber und einen Grund', () => {
  const s = createState(5);
  advance(s, 3 * DAY);
  assert.ok(s.events.length > 20);
  for (const e of s.events) {
    assert.ok(e.actor, `Ereignis ${e.id} ohne Urheber`);
    assert.ok(e.reason, `Ereignis ${e.id} ohne Grund`);
  }
  assert.throws(() => emit(s, { type: 'x', reason: 'ohne Urheber' }));
  assert.throws(() => emit(s, { type: 'x', actor: 'Mara' }));
});

test('Spielstand übersteht Speichern und Laden und läuft identisch weiter', () => {
  const a = createState(11);
  advance(a, DAY + 300);
  const b = deserialize(serialize(a));
  assert.deepEqual(b, JSON.parse(JSON.stringify(a)));
  advance(a, DAY); advance(b, DAY);
  assert.equal(serialize(a), serialize(b));
});

test('kaputte oder fremde Spielstände werden abgelehnt', () => {
  assert.throws(() => deserialize('kein json'));
  assert.throws(() => deserialize('{"format":"anderes","version":1,"state":{}}'));
  assert.throws(() => deserialize('{"format":"freeTheNpcs","version":999,"state":{}}'));
  assert.throws(() => deserialize('{"format":"freeTheNpcs","version":1,"state":{}}'));
});

function standNextTo(s, n) { s.player.x = n.x + 10; s.player.y = n.y; }

test('Rempeln senkt die Meinung, der Bewohner weicht aus und merkt es sich', () => {
  const s = createState(9);
  const n = s.npcs[0];
  standNextTo(s, n);
  const hit = interact(s, -1);
  assert.equal(hit, n);
  assert.ok(opinionOf(n) < -25);
  assert.equal(n.action, 'avoid');
  assert.match(n.mem.episodes.at(-1).text, /angerempelt/);
  const chain = causeChain(s, n.lastActionEvent);
  assert.equal(chain.length, 2);
  assert.equal(chain[0].actor, n.name);
  assert.equal(chain[1].actor, 'Du');
});

test('Grüßen hebt die Meinung, Bertram verzeiht langsamer als Otto', () => {
  const s = createState(9);
  const bertram = s.npcs.find((n) => n.name === 'Bertram'), otto = s.npcs.find((n) => n.name === 'Otto');
  for (const n of [bertram, otto]) { standNextTo(s, n); interact(s, -1); standNextTo(s, n); interact(s, 1); }
  assert.ok(opinionOf(bertram) < opinionOf(otto));
});

test('ohne Bewohner in Reichweite passiert nichts', () => {
  const s = createState(9);
  s.player.x = 5; s.player.y = 5;
  const before = s.events.length;
  assert.equal(interact(s, 1), null);
  assert.equal(s.events.length, before);
});

test('ein Gerücht lässt sich bis zu deiner Tat zurückverfolgen', () => {
  let found = null;
  for (let seed = 1; seed <= 40 && !found; seed++) {
    const s = createState(seed);
    for (let i = 0; i < 3; i++) for (const n of s.npcs.slice(0, 3)) { standNextTo(s, n); interact(s, -1); }
    s.player.x = 5; s.player.y = 5;
    advance(s, 4 * DAY);
    const g = s.events.find((e) => e.type === 'geruecht');
    if (g) found = { s, g };
  }
  assert.ok(found, 'in 40 Dörfern entstand kein einziges Gerücht');
  const chain = causeChain(found.s, found.g.id);
  assert.ok(chain.length >= 2);
  assert.equal(chain.at(-1).actor, 'Du');
});

test('die Spielfigur bleibt auf der Karte und erreicht ihr Ziel', () => {
  const s = createState(1);
  for (let i = 0; i < 200; i++) movePlayer(s, -1, -1, 0.05);
  assert.ok(s.player.x >= 10 && s.player.y >= 10);
  s.player.tx = 300; s.player.ty = 300;
  for (let i = 0; i < 200; i++) movePlayer(s, 0, 0, 0.05);
  assert.ok(Math.hypot(s.player.x - 300, s.player.y - 300) < 4);
  assert.equal(s.player.tx, null);
});

test('wer Zeit miteinander verbringt, lernt sich kennen und erinnert sich daran', () => {
  const s = createState(21);
  advance(s, 5 * DAY);
  const known = s.npcs.flatMap((n) => Object.values(n.rel).map(stageOf)).filter((st) => st !== 'fremd');
  assert.ok(known.length >= 6, `nur ${known.length} Bekanntschaften nach fünf Tagen`);
  assert.ok(s.npcs.some((n) => n.mem.episodes.some((e) => e.kind === 'gemeinsame-zeit')));
});

test('gemeinsame Zeit und Gespräche machen langsam Freunde, aber nicht jeden mit jedem (breiter Satz, Startzahlen 1–24, nach 30 und 120 Tagen)', () => {
  // Früher über die Startzahlen 1–12 (30 Tage) und 1–8 (120 Tage), jetzt über den breiten Satz mit denselben Schranken.
  // Gemessen über 24: nach 30 Tagen 1,71 ± 0,24 (0 bis 4), nach 120 Tagen 14,2 ± 0,7 (5 bis 19, Median 14,5).
  const friendships = (s) => s.npcs.reduce((sum, n) => sum + friendsOf(n.rel).length, 0);
  const month = jeLauf(BREIT, 30, friendships);
  // Gemessen (Startzahlen 1–12, 30 Tage): 0 bis 4 Freundschaften je Dorf, Mittel 1,8 (ohne Rauschmittel 0 bis 5, Mittel 2,3); nach 120 Tagen Mittel 11. Die frühere Schranke „Mittel ≤ 2“ über vier Startzahlen lag auf dem Messwert.
  // Gleiche Absicht (Freundschaft braucht Zeit): nach einem Monat höchstens ein Drittel des Viertelsjahres-Werts, Mittel ≤ 3,5 und kein Dorf über 7.
  assert.ok(mean(month) <= 3.5 && Math.max(...month) <= 7, `zu viele Freundschaften nach einem Monat: ${month}`);
  const all = [...SEEDS, 7, 8];
  const four = jeLauf(BREIT, 120, friendships);
  // Gemessen (Startzahlen 1–8): 9 12 11 13 15 12 11 14, Mittel 12,1. Der Einzelwert springt mit jedem Zufallsstrom; das Mittel nicht, daher Band ±40 % ums Mittel.
  assert.ok(median(four) >= 2, `nach vier Monaten kaum Freundschaften: ${four}`);
  assert.ok(Math.min(...four) >= 1, `nach vier Monaten keine einzige Freundschaft: ${four}`);
  assert.ok(mean(four) >= 7.3 && mean(four) <= 17, `Freundschaften nach 120 Tagen im Mittel ${mean(four)}: ${four}`);
  assert.ok(mean(month) <= mean(four) / 3, `Freundschaften brauchen Zeit: ${mean(month)} nach einem Monat, ${mean(four)} nach vier`);
  for (const seed of all) for (const e of run(seed, 120).events.filter((e) => e.type === 'beziehung')) assert.ok(e.actor && e.reason && e.about);
});

test('Freunde ziehen einander an: wo ein Freund ist, geht man lieber hin', async () => {
  const { score } = await import('../src/core/sim.js');
  const { getRelation } = await import('../src/core/relations.js');
  const s = createState(6);
  const [a, b] = s.npcs;
  s.t = 15 * 60; // Nachmittag
  b.action = 'relax'; b.arrived = true;
  const before = score(s, a).relax;
  Object.assign(getRelation(a.rel, b.name), { affection: 60, trust: 60, familiarity: 60 });
  const after = score(s, a).relax;
  assert.ok(after > before, `${before} → ${after}`);
  assert.equal(a.pull.relax, b.name);
  Object.assign(getRelation(a.rel, b.name), { affection: -70 });
  assert.ok(score(s, a).relax < before);
});

test('das Gedächtnis wächst nicht endlos', () => {
  const s = createState(4);
  advance(s, 60 * DAY);
  for (const n of s.npcs) assert.ok(n.mem.episodes.length <= 201, `${n.name}: ${n.mem.episodes.length} Erinnerungen`);
});

test('ein Spielstand der Fassung 1 wird in die heutige Form umgebaut', () => {
  const old = JSON.parse(serialize(createState(8)));
  old.version = 1;
  for (const n of old.state.npcs) { delete n.mem; delete n.rel; delete n.lastMet; delete n.stageNoted; delete n.pull; n.opinion = 0; n.memory = []; }
  old.state.npcs[0].opinion = -40;
  old.state.npcs[0].memory = [{ t: 500, txt: 'Du hast mich angerempelt!', event: 3 }, { t: 450, txt: 'Du hast mich freundlich gegrüßt.', event: 2 }];
  const s = deserialize(JSON.stringify(old));
  assert.equal(opinionOf(s.npcs[0]), -40);
  assert.equal(s.npcs[0].mem.episodes.length, 2);
  assert.match(s.npcs[0].mem.episodes.at(-1).text, /angerempelt/);
  assert.equal(s.npcs[0].opinion, undefined);
  advance(s, DAY);
});

test('Bewohner führen Gespräche, jedes mit Urheber und Grund', () => {
  const s = createState(2);
  advance(s, 5 * DAY);
  const talks = s.events.filter((e) => e.type === 'gespraech');
  assert.ok(talks.length >= 5, `nur ${talks.length} Gespräche in fünf Tagen`);
  assert.ok(talks.length <= 80, `${talks.length} Gespräche in fünf Tagen sind zu viele`);
  for (const e of talks) assert.ok(e.actor && e.reason && e.about && e.text);
  const rec = s.talks.at(-1);
  assert.equal(rec.turns.at(-1).intent, 'abschied');
  assert.ok(s.npcs.find((n) => n.name === rec.who[0]).mem.episodes.some((m) => m.kind === 'gespraech'));
  assert.ok(s.talks.length <= 40);
});

test('Bedürfnisse: nur selten echter Hunger oder Erschöpfung, im Mittel ordentlich gestillt (Startzahlen 1–18, 60 Tage)', () => {
  // Erschöpfung ist selten (rund 50 Phasen in sechs Dörfern, Poisson-Streuung ±7): sechs Startzahlen lagen mit 0,084 bis 0,093 knapp unter der Untergrenze, obwohl der Mittelwert über Startzahlen 1–36 bei 0,14 (3b) bzw. 0,12 (vor 3b) liegt.
  // Deshalb 18 Startzahlen bei gleichen Grenzen.
  const runs = Array.from({ length: 18 }, (_, k) => run(k + 1, 60)), weeks = sum(runs.map((s) => s.npcs.length)) * 60 / 7;
  const hungry = sum(runs.map((s) => s.needStats.hunger)) / weeks, tired = sum(runs.map((s) => s.needStats.energy)) / weeks;
  assert.ok(hungry >= 0.1 && hungry <= 1, `Hungerphasen je Bewohner und Woche: ${hungry}`);
  // Untergrenze der Erschöpfung von 0,1 auf 0,05 gesenkt (Entscheid von Le, 25.11.): mit Bänken und Betten (Dinge) ruhen Bewohner öfter aus. Gemessen mit Dingen: 0,086 bis 0,090 (Startzahlen 1–18), 0,085 über 36 Startzahlen, gegen 0,140 ohne Dinge.
  assert.ok(tired >= 0.05 && tired <= 1, `Erschöpfungsphasen je Bewohner und Woche: ${tired}`);
  const avg = sum(runs.map((s) => s.needStats.sum)) / sum(runs.map((s) => s.needStats.count));
  assert.ok(avg >= 35 && avg <= 70, `mittleres Bedürfnis ${avg}`);
});

test('Vorsorge ist ein persönlicher Zug: nach 60 Tagen sind nicht alle sechs beim Essen vorsichtig (Startzahlen 1–6)', () => {
  const weight = (n, kind) => n.lessons.find((l) => l.kind === kind)?.weight ?? 0;
  for (const seed of SEEDS) {
    const s = run(seed, 60), w = s.npcs.map((n) => weight(n, 'vorsorge-essen'));
    assert.ok(!w.every((x) => x > 0.8), `Startzahl ${seed}: alle über 0,8: ${w}`);
    assert.ok(Math.max(...w) - Math.min(...w) >= 0.2, `Startzahl ${seed}: kaum Unterschiede: ${w}`);
  }
  const all = SEEDS.flatMap((seed) => run(seed, 60).npcs.map((n) => weight(n, 'vorsorge-schlaf')));
  assert.ok(median(all) < 0.8, 'alle schlafen aus Not vor');
});

test('Protokoll nach 120 Tagen (Startzahlen 1–4): höchstens 2000 Ereignisse, Seltenes bleibt lange, jede Ursache eines behaltenen Ereignisses lässt sich auflösen', () => {
  for (const seed of [1, 2, 3, 4]) {
    const s = run(seed, 120);
    assert.ok(s.events.length <= 2000, `${s.events.length} Ereignisse`);
    assert.ok(s.events.some((e) => s.t - e.t > 60 * DAY), `Startzahl ${seed}: nichts Älteres als 60 Tage`);
    // Garantie (siehe events.js): keine Ursache zeigt ins Leere.
    for (const e of s.events) if (e.cause != null) assert.ok(findEvent(s, e.cause), `Startzahl ${seed}: Ursache ${e.cause} von ${e.type} ${e.id} fehlt`);
  }
});

test('Beschneiden: eine schon entfernte Ursache wird als null gespeichert; wird alles gebraucht, löst sich der Verweis auf das älteste', () => {
  const s = { t: 0, nextEventId: 1, events: [] };
  const ev = (type, cause = null) => emit(s, { type, actor: 'A', reason: 'x', text: type, cause });
  const gone = ev('handlung');
  for (let i = 0; i < 2000; i++) ev('handlung'); // gone wird beschnitten, niemand zeigte darauf
  assert.equal(findEvent(s, gone), null);
  const late = ev('lektion', gone);
  assert.equal(findEvent(s, late).cause, null);
  // Kette, in der jedes Ereignis gebraucht wird
  const t = { t: 0, nextEventId: 1, events: [] };
  let prev = null;
  for (let i = 0; i < 2100; i++) prev = emit(t, { type: 'x', actor: 'A', reason: 'x', text: 'x', cause: prev });
  assert.equal(t.events.length, 2000);
  for (const e of t.events) if (e.cause != null) assert.ok(findEvent(t, e.cause));
});

test('Beschneiden: erst handlung, dann gespraech, dann der Rest; Ursachen behaltener Ereignisse bleiben', () => {
  const s = { t: 0, nextEventId: 1, events: [] };
  const ev = (type, cause = null) => emit(s, { type, actor: 'A', reason: 'x', text: type, cause });
  const keep = ev('handlung'), root = ev('lektion', keep); // keep wird von root gebraucht
  for (let i = 0; i < 1998; i++) ev('handlung');
  assert.equal(s.events.length, 2000);
  for (let i = 0; i < 3; i++) ev('gespraech');
  assert.equal(s.events.length, 2000);
  assert.ok(findEvent(s, keep) && findEvent(s, root), 'Ursache wurde entfernt');
  assert.ok(s.events.filter((e) => e.type === 'handlung').length === 1996);
  assert.equal(s.events.filter((e) => e.type === 'gespraech').length, 3);
  for (let i = 0; i < 2100; i++) ev('gespraech');
  assert.ok(s.events.filter((e) => e.type === 'gespraech').length > 1990, 'gespraech vor handlung verloren');
  assert.ok(findEvent(s, keep) && findEvent(s, root));
  assert.throws(() => emit(s, { type: 'x', reason: 'y', text: 'z' }), /Urheber/);
});

test('Spielstände ohne gültige Versionsnummer werden mit klarer Meldung abgelehnt', () => {
  const s = createState(2);
  for (const v of ['', '"7"', 'null', '1.5', '0', '-1']) assert.throws(() => deserialize(`{"format":"freeTheNpcs"${v === '' ? '' : `,"version":${v}`},"state":${JSON.stringify(s)}}`), /Versionsnummer/, `version ${v || '(fehlt)'}`);
  assert.ok(deserialize(serialize(s)));
});
