import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { ACTIVITIES, SKILL_LEVELS, levelOf, activity, tryScore, pickActivity, practice, teach, fadeHobbies, describeHobbies, leisureShare } from '../src/core/hobbies.js';
import { applyEffect } from '../src/core/talk.js';
import { LEHRE_PAUSE } from '../src/core/hobbyplay.js';
import { getRelation, peekRelation } from '../src/core/relations.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { findEvent } from '../src/core/events.js';
import { run as runSeed, runAll, jeLauf, BREIT, median, sum } from './helpers.js';

const DAY = 1440;
const npc = (s, name) => s.npcs.find((n) => n.name === name);
const clone = (s) => deserialize(serialize(s));
const rec = (n, id, o) => (n.hobbies[id] = { tries: 1, liking: 0, skill: 0, xp: 0, last: null, first: null, ...o });


// Ein 60-Tage-Lauf (Startzahl 2), nach jedem Tag auf die Ereignisse geprüft; wird von mehreren Tests genutzt.
const run = (() => {
  const problems = [], types = ['hobby', 'koennen', 'lehre'];
  let seen = 0;
  const s = runSeed(2, 60, (st) => {
    for (const e of st.events.filter((x) => x.id > seen && types.includes(x.type))) {
      if (!e.actor || !e.reason) problems.push(`ohne Urheber oder Grund: ${e.text}`);
      const c = findEvent(st, e.cause);
      if (e.type === 'lehre' && c?.type !== 'gespraech') problems.push(`lehre ohne Gespräch: ${e.text}`);
      if (e.type === 'koennen' && !(c?.type === 'hobby' || (e.cause != null && e.cause < st.events[0].id) || c?.type === 'lehre')) problems.push(`koennen ohne Ursache: ${e.text}`);
    }
    seen = st.nextEventId - 1;
  });
  return { s, problems };
})();

test('Katalog: 8 Tätigkeiten mit allen Feldern und auffindbaren Orten', () => {
  assert.equal(ACTIVITIES.length, 8);
  assert.equal(new Set(ACTIVITIES.map((a) => a.id)).size, 8);
  for (const a of ACTIVITIES) {
    assert.ok(a.label && a.verb && typeof a.solo === 'boolean' && typeof a.fits === 'function');
    assert.ok(['relax', 'social', 'eat', 'sleep'].includes(a.place), a.id);
    assert.ok(a.needs.fun > 0);
  }
  assert.equal(activity('schach').solo, false);
  assert.equal(ACTIVITIES.filter((a) => !a.solo).length, 1);
});

test('fits liegt in 0..1 und unterscheidet die sechs Bewohner', () => {
  const s = createState(1);
  for (const a of ACTIVITIES) {
    const v = s.npcs.map((n) => a.fits(n));
    assert.ok(v.every((x) => x >= 0 && x <= 1), a.id);
  }
  const vectors = new Set(s.npcs.map((n) => ACTIVITIES.map((a) => a.fits(n).toFixed(3)).join()));
  assert.equal(vectors.size, 6);
  assert.ok(ACTIVITIES.filter((a) => new Set(s.npcs.map((n) => a.fits(n).toFixed(3))).size > 1).length >= 6);
});

test('jeder Bewohner hat zwei verborgene Talente zwischen 0.5 und 1', () => {
  for (const seed of [1, 2, 3]) for (const n of createState(seed).npcs) {
    const t = Object.entries(n.talent);
    assert.equal(t.length, 2);
    for (const [id, v] of t) { assert.ok(activity(id)); assert.ok(v >= 0.5 && v <= 1); }
    assert.equal(n.hobby, null);
  }
});

test('Stufen: Schwellen 25, 50, 75, 90', () => {
  assert.deepEqual(SKILL_LEVELS.map((l) => l.min), [0, 25, 50, 75, 90]);
  assert.deepEqual(SKILL_LEVELS.map((l) => l.label), ['Anfänger', 'Geübt', 'Gut', 'Sehr gut', 'Meister']);
  assert.equal(levelOf(0).label, 'Anfänger'); assert.equal(levelOf(24.9).label, 'Anfänger');
  assert.equal(levelOf(25).label, 'Geübt'); assert.equal(levelOf(50).label, 'Gut'); assert.equal(levelOf(89).label, 'Sehr gut'); assert.equal(levelOf(100).label, 'Meister');
});

test('practice: erster Versuch zählt, Übung steigert Fertigkeit mit abnehmendem Ertrag', () => {
  const s = createState(1), n = npc(s, 'Selin');
  n.talent.zeichnen = 0.8;
  const r1 = practice(s, n, 'zeichnen', 1);
  assert.equal(r1.first, true); assert.equal(n.hobbies.zeichnen.tries, 1);
  const low = r1.skill;
  assert.ok(low > 0);
  n.hobbies.zeichnen.skill = 80;
  const before = n.hobbies.zeichnen.skill;
  const high = practice(s, n, 'zeichnen', 1).skill - before;
  assert.ok(high > 0 && high < low, `${high} < ${low}`);
  assert.equal(practice(s, n, 'zeichnen', 1).first, false);
  s.t += 200; practice(s, n, 'zeichnen', 0.1); // neue Sitzung
  assert.equal(n.hobbies.zeichnen.tries, 2);
});

test('Talent beschleunigt das Lernen', () => {
  const s = createState(1), a = npc(s, 'Mara'), b = npc(s, 'Otto');
  a.talent.lesen = 1; b.talent = {};
  assert.ok(practice(s, a, 'lesen', 2).skill > practice(s, b, 'lesen', 2).skill);
});

test('Fertigkeit bleibt in 0..100, Zuneigung in -100..100', () => {
  const s = createState(3), n = npc(s, 'Bertram');
  n.talent.angeln = 1;
  for (let i = 0; i < 3000; i++) { s.t += 30; const r = practice(s, n, 'angeln', 1); assert.ok(r.skill >= 0 && r.skill <= 100 && r.liking >= -100 && r.liking <= 100); }
  assert.ok(n.hobbies.angeln.skill > 99);
  for (const id of ['schach', 'backen']) { rec(n, id, { liking: -100 }); practice(s, n, id, 1); assert.ok(n.hobbies[id].liking >= -100); }
});

test('levelUp meldet das Überschreiten einer Stufe genau einmal', () => {
  const s = createState(1), n = npc(s, 'Selin');
  rec(n, 'lesen', { skill: 24.9, last: s.t });
  n.talent.lesen = 1;
  assert.equal(practice(s, n, 'lesen', 0.5).levelUp, true);
  assert.equal(practice(s, n, 'lesen', 0.01).levelUp, false);
});

test('became: erst ab 4 Versuchen, Zuneigung 40 und als Beste', () => {
  const s = createState(1), n = npc(s, 'Selin');
  n.talent.zeichnen = 1;
  rec(n, 'zeichnen', { tries: 2, liking: 80, last: s.t });
  assert.equal(practice(s, n, 'zeichnen', 0.01).became, false); assert.equal(n.hobby, null);
  rec(n, 'zeichnen', { tries: 4, liking: 80, last: s.t });
  rec(n, 'lesen', { tries: 4, liking: 90, last: s.t });
  assert.equal(practice(s, n, 'zeichnen', 0.01).became, false, 'Lesen ist beliebter');
  n.hobbies.lesen.liking = 30;
  assert.equal(practice(s, n, 'zeichnen', 0.01).became, true); assert.equal(n.hobby, 'zeichnen');
  assert.equal(practice(s, n, 'zeichnen', 0.01).became, false, 'schon das Hobby');
});

test('ein Hobby wird nur bei deutlich besserem ersetzt und bei Zuneigung unter 10 aufgegeben', () => {
  const s = createState(1), n = npc(s, 'Ilka');
  n.talent.backen = n.talent.lesen = 1;
  n.hobby = 'lesen';
  rec(n, 'lesen', { tries: 6, liking: 55, last: s.t });
  rec(n, 'backen', { tries: 6, liking: 65, last: s.t });
  assert.equal(practice(s, n, 'backen', 0.001).became, false); assert.equal(n.hobby, 'lesen');
  n.hobbies.backen.liking = 75;
  assert.equal(practice(s, n, 'backen', 0.001).became, true); assert.equal(n.hobby, 'backen');
  n.hobbies.backen.liking = 3;
  const r = practice(s, n, 'backen', 0.001);
  assert.equal(r.dropped, true); assert.equal(n.hobby, null);
});

test('teach: Zuwachs wächst mit Abstand und Vertrauen, nie ohne Abstand', () => {
  const s = createState(1), t = npc(s, 'Mara'), l = npc(s, 'Jonas');
  const gain = (skillT, trust) => {
    t.hobbies = { backen: { tries: 5, liking: 50, skill: skillT, xp: 0, last: 0, first: null } }; l.hobbies = {};
    getRelation(l.rel, t.name).trust = trust;
    return teach(s, t, l, 'backen').gain;
  };
  assert.ok(gain(80, 60) > gain(60, 60));
  assert.ok(gain(80, 80) > gain(80, 20));
  assert.ok(gain(80, 20) > 0);
  assert.equal(gain(0, 60), 0);
  assert.equal(l.hobbies.backen.taughtBy, 'Mara');
});

test('teach hebt über Stufen und meldet es', () => {
  const s = createState(1), t = npc(s, 'Mara'), l = npc(s, 'Jonas');
  rec(t, 'backen', { skill: 95 }); rec(l, 'backen', { skill: 24, tries: 3 });
  getRelation(l.rel, t.name).trust = 90;
  assert.equal(teach(s, t, l, 'backen').levelUp, true);
});

test('tryScore liegt in 0..1; Neugierige reizt Unbekanntes mehr', () => {
  const s = createState(1);
  for (const n of s.npcs) for (const a of ACTIVITIES) { const v = tryScore(s, n, a.id); assert.ok(v >= 0 && v <= 1); }
  const selin = npc(s, 'Selin'), otto = npc(s, 'Otto');
  assert.ok(selin.curious && !otto.curious);
  selin.needs.fun = otto.needs.fun = 50;
  assert.ok(tryScore(s, selin, 'zeichnen') - activity('zeichnen').fits(selin) * 0.3 > tryScore(s, otto, 'zeichnen') - activity('zeichnen').fits(otto) * 0.3);
});

test('ein Freund bei einer Tätigkeit zieht ein wenig an', () => {
  const s = createState(1), a = s.npcs[0], b = s.npcs[1];
  const base = tryScore(s, a, 'angeln');
  Object.assign(getRelation(a.rel, b.name), { affection: 60, trust: 60, familiarity: 60 });
  Object.assign(b, { action: 'hobby', doing: 'angeln', arrived: true });
  assert.ok(Math.abs(tryScore(s, a, 'angeln') - base - 0.1) < 1e-9);
});

test('Schach wird nur gewählt, wenn jemand auf dem Marktplatz ist', () => {
  const s = createState(1), n = s.npcs[0];
  for (const x of s.npcs) x.action = 'sleep';
  n.hobbies.schach = { tries: 5, liking: 100, skill: 40, xp: 5, last: 0, first: null };
  assert.notEqual(pickActivity(s, n).id, 'schach');
  Object.assign(s.npcs[1], { action: 'social', arrived: true });
  assert.equal(pickActivity(s, n).id, 'schach');
});

test('Schach ohne Partner bricht ab und übt nichts', () => {
  const s = createState(1), a = npc(s, 'Bertram'), b = npc(s, 'Jonas');
  s.t = 15 * 60;
  Object.assign(a, { action: 'hobby', doing: 'schach', arrived: true, x: 450, y: 300, target: { x: 450, y: 300 }, lock: 60 });
  Object.assign(b, { action: 'social', arrived: true, x: 460, y: 300, target: { x: 460, y: 300 }, lock: 60 });
  for (const x of s.npcs) if (x !== a && x !== b) Object.assign(x, { action: 'sleep', arrived: true, lock: 600, x: 100, y: 500 });
  // Wie lange eine Runde dauert, entscheidet die nächste Wahl des Spielers (gemessen: zwischen 19 und über 30 Minuten); geprüft wird daher, sobald beide etwas geübt haben, nicht nach einer festen Zeit.
  for (let i = 0; i < 30 && !(a.hobbies.schach?.xp > 0.1 && b.hobbies.schach?.xp > 0.1); i++) advance(s, 1);
  assert.ok(a.hobbies.schach.xp > 0.1 && b.hobbies.schach.xp > 0.1, 'beide üben');
  assert.equal(a.action, 'hobby'); assert.equal(a.doing, 'schach');
  assert.ok(peekRelation(a.rel, 'Jonas').familiarity > 0);
  const xp = a.hobbies.schach.xp;
  b.action = 'sleep'; b.lock = 600;
  advance(s, 5);
  assert.equal(a.hobbies.schach.xp, xp + 0, 'ohne Partner keine Übung');
  assert.notEqual(a.action, 'hobby');
});

test('fadeHobbies: Ungeübtes verblasst, nie unter die Stufe, vergessenes Hobby fällt weg', () => {
  const s = createState(1), n = npc(s, 'Mara');
  s.t = 40 * DAY;
  rec(n, 'lesen', { tries: 5, liking: 50, skill: 52, last: 0 });
  rec(n, 'backen', { tries: 5, liking: 50, skill: 60, last: s.t - DAY });
  for (let i = 0; i < 400; i++) fadeHobbies(s, n);
  assert.ok(n.hobbies.lesen.liking < 50 && n.hobbies.lesen.liking >= 0);
  assert.equal(n.hobbies.lesen.skill, 50);
  assert.equal(n.hobbies.backen.liking, 50);
  n.hobby = 'lesen'; n.hobbies.lesen.liking = 10.1;
  assert.equal(fadeHobbies(s, n), 'lesen'); assert.equal(n.hobby, null);
});

test('Gespräch über das Hobby: Gleichgesinnte mögen sich etwas mehr', () => {
  const gain = (same) => {
    const s = createState(1), a = npc(s, 'Mara'), b = npc(s, 'Otto');
    a.hobby = 'angeln'; b.hobby = same ? 'angeln' : 'lesen';
    applyEffect(s, a, b, 'plaudern', { kind: 'hobby', id: 'angeln' });
    return peekRelation(b.rel, a.name).affection;
  };
  assert.ok(gain(true) >= gain(false) + 1.4);
});

test('describeHobbies sortiert nach Zuneigung und zählt Unversuchtes nicht', () => {
  const n = { hobby: 'lesen', hobbies: {} };
  rec(n, 'lesen', { liking: 60, skill: 30 }); rec(n, 'angeln', { liking: 80 }); rec(n, 'backen', { tries: 0, liking: 99 });
  const d = describeHobbies(n);
  assert.deepEqual(d.tried.map((t) => t.id), ['angeln', 'lesen']);
  assert.equal(d.hobby.level, 'Geübt');
  assert.equal(describeHobbies({ hobby: null, hobbies: {} }).hobby, null);
});

test('60 Tage (Startzahlen 1–6): Hobbys entstehen, Können wächst, es wird gelehrt', () => {
  // Die Zahlen (Mediane, Kleinst- und Höchstwerte, Anteile) über den breiten Satz (Startzahlen 1–24) mit denselben Schranken; Summen über sechs Dörfer
  // werden zum Mittel je Dorf (Summe ≥ 6 heißt Mittel ≥ 1). Gemessen über 24: mit Hobby Median 6 (4 bis 6), Hobbyarten Median 5, geübt (Können ≥ 25) in 24 von 24,
  // lehre je Lauf 0 bis 26 (Mittel 12,8 ± 1,6), hobby Median 17,5, Hobbyanteil Median 0,33 (0,26 bis 0,42). Die Ereignisprüfungen laufen über die sechs vollen Läufe.
  const runs = runAll(60);
  const b = jeLauf(BREIT, 60, (s) => ({
    mit: s.npcs.filter((n) => n.hobby).length, arten: new Set(s.npcs.map((n) => n.hobby).filter(Boolean)).size,
    geuebt: s.npcs.some((n) => Object.values(n.hobbies).some((h) => h.skill >= 25)), lehre: s.hobbyStats?.lehre || 0, koennen: s.hobbyStats?.koennen || 0,
    hobby: s.hobbyStats?.hobby || 0, anteil: leisureShare(s),
  }));
  const withHobby = b.map((x) => x.mit);
  assert.ok(median(withHobby) >= 4, `Bewohner mit Hobby je Lauf: ${withHobby}`);
  assert.ok(Math.min(...withHobby) >= 2, `Bewohner mit Hobby je Lauf: ${withHobby}`);
  assert.ok(median(b.map((x) => x.arten)) >= 3);
  for (const s of runs) for (const n of s.npcs) assert.ok(describeHobbies(n, 8).count < 8, `${n.name} hat alles probiert`);
  assert.ok(b.filter((x) => x.geuebt).length / b.length >= 5 / 6);
  const lehre = b.map((x) => x.lehre), koennen = b.map((x) => x.koennen);
  // Gemessen (Startzahlen 1–24, 60 Tage): lehre je Lauf 3 bis 54, Mittel 15; eine feste Obergrenze von 30 trifft nur den langen Schwanz einzelner Dörfer.
  // Gegen „Dauerlehren“ schützt die Pause je Paar (LEHRE_PAUSE), die hier an den Ereignissen geprüft wird; die Gesamtzahl hat nur eine weite Obergrenze (90, gut über dem Höchstwert 54).
  assert.ok(sum(lehre) / lehre.length >= 1 && Math.max(...lehre) <= 90, `lehre je Lauf: ${lehre}`);
  for (const s of runs) {
    const last = {};
    for (const e of s.events.filter((e) => e.type === 'lehre')) {
      const k = [e.actor, e.about].sort().join('|');
      assert.ok(e.t - (last[k] ?? -Infinity) >= LEHRE_PAUSE, `${k}: zweimal gelehrt binnen ${LEHRE_PAUSE / DAY} Tagen`);
      last[k] = e.t;
    }
  }
  assert.ok(sum(koennen) / koennen.length >= 1, `koennen je Lauf: ${koennen}`);
  assert.ok(median(b.map((x) => x.hobby)) >= 4);
  const shares = b.map((x) => x.anteil);
  assert.ok(median(shares) >= 0.2 && median(shares) <= 0.5, `Hobbyanteil ${shares}`);
  assert.ok(Math.min(...shares) >= 0.12 && Math.max(...shares) <= 0.6, `Hobbyanteil ${shares}`);
});

test('jedes Hobby-, Könnens- und Lehre-Ereignis hat Urheber, Grund und Ursache', () => {
  assert.deepEqual(run.problems, []);
  const lehre = run.s.events.filter((e) => e.type === 'lehre');
  for (const e of lehre) {
    const learner = npc(run.s, e.about);
    assert.ok(e.reason.startsWith(`wollte ${e.about} zeigen`));
    assert.ok(Object.values(learner.hobbies).some((h) => h.taughtBy === e.actor));
  }
});

test('Schach geschieht nie allein (Übung nur mit Partner am Marktplatz)', () => {
  let ticks = 0;
  for (const seed of [3, 5, 9]) {
    const s = createState(seed);
    for (let i = 0; i < 25 * DAY; i++) {
      const before = s.npcs.map((n) => [n.hobbies.schach?.xp ?? 0, s.npcs.some((o) => o !== n && (o.action === 'social' || (o.action === 'hobby' && o.doing === 'schach')) && Math.hypot(o.x - n.x, o.y - n.y) < 100)]);
      advance(s, 1);
      s.npcs.forEach((n, k) => { if ((n.hobbies.schach?.xp ?? 0) > before[k][0]) { ticks++; assert.ok(before[k][1], `${n.name} übt Schach allein`); } });
    }
  }
  assert.ok(ticks >= 0);
});

test('Speichern mitten im Lauf: danach geht es identisch weiter', () => {
  const s = createState(5);
  advance(s, 12 * DAY);
  const c = clone(s);
  advance(s, 6 * DAY); advance(c, 6 * DAY);
  assert.equal(serialize(c), serialize(s));
  assert.ok(Object.keys(s.npcs[2].hobbies).length > 0);
});

test('gleiche Startzahl, gleiche Hobbys', () => {
  const a = createState(7), b = createState(7);
  advance(a, 10 * DAY); advance(b, 10 * DAY);
  assert.deepEqual(a.npcs.map((n) => n.hobbies), b.npcs.map((n) => n.hobbies));
});

test('alter Spielstand ohne Hobby-Felder lädt und läuft weiter', () => {
  assert.ok(SAVE_VERSION >= 8);
  const s = createState(4);
  advance(s, 2 * DAY);
  for (const n of s.npcs) for (const k of ['hobbies', 'hobby', 'doing', 'talent', 'leisure', 'lastLeisure', 'hobbyPick']) delete n[k];
  delete s.hobbyStats;
  if (s.npcs.some((n) => n.action === 'hobby')) s.npcs.forEach((n) => { n.action = 'wander'; });
  const old = JSON.stringify({ format: 'freeTheNpcs', version: 4, state: s });
  const loaded = deserialize(old);
  for (const n of loaded.npcs) { assert.deepEqual(n.hobbies, {}); assert.equal(n.hobby, null); assert.equal(Object.keys(n.talent).length, 2); }
  advance(loaded, 3 * DAY);
  assert.ok(loaded.npcs.every((n) => Number.isFinite(n.needs.fun)));
});

import { nimmErfindung } from '../src/core/erfinden.js';
test('activity(id, state): Erfindungen kommen aus dem Spielstand (nach dem Laden, zwei Welten mit gleicher Kennung)', () => {
  const idee = (name) => ({ art: 'spiel', name, verb: 'lässt Flöße treiben', ort: 'relax', solo: true, wirkung: { fun: 18 }, ware: null, grund: 'hatte Lust' });
  const a = createState(11), b = createState(12);
  a.settings.erfinden = 'an'; b.settings.erfinden = 'an';
  const ra = nimmErfindung(a, a.npcs[0], idee('Alpha'), { quelle: 'modell' }), rb = nimmErfindung(b, b.npcs[0], idee('Beta'), { quelle: 'modell' });
  assert.equal(ra.erf.id, rb.erf.id, 'gleiche Kennung in beiden Welten');
  assert.equal(activity(ra.erf.id, a).label, 'Alpha'); assert.equal(activity(rb.erf.id, b).label, 'Beta');
  const geladen = clone(a); // ohne advance, ohne Eintragen
  assert.equal(activity(ra.erf.id, geladen).label, 'Alpha', 'nach dem Laden gefunden');
  assert.equal(activity(ra.erf.id, geladen).fits(geladen.npcs[1]) >= 0, true);
  assert.equal(activity(ra.erf.id, createState(13)), undefined, 'andere Welt ohne diese Erfindung');
  geladen.erfindungen[0].verbessert++; assert.equal(activity(ra.erf.id, geladen).stand, 1, 'Verbesserung wird übernommen');
  assert.equal(activity('angeln', a).label, 'Angeln');
});
