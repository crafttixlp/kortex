import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance, score } from '../src/core/sim.js';
import { TOPICS, attitudeBias, persuade, persuadeTopic, standing, feel, moodTick, moodWord, contagion, chooseModel, nightlyInfluence, baseline, influenceText } from '../src/core/influence.js';
import { scoreIntents, phrase, INTENTS } from '../src/core/talk.js';
import { tryScore } from '../src/core/hobbies.js';
import { getRelation, peekRelation } from '../src/core/relations.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { findEvent } from '../src/core/events.js';
import { run, jeLauf, BREIT, sum, mean, median } from './helpers.js';

const DAY = 1440, IDS = TOPICS.map((t) => t.id);
const npc = (s, name) => s.npcs.find((n) => n.name === name);
const clone = (s) => deserialize(serialize(s));
// Zwei Bewohner mit festen Haltungen (Sprecher 80, Zuhörer -20) und Beziehung des Zuhörers zum Sprecher
const duel = (rel = {}, listener = {}) => {
  const s = createState(3), a = npc(s, 'Mara'), b = npc(s, 'Otto');
  a.attitudes.arbeit = 80; b.attitudes.arbeit = -20;
  Object.assign(b, { grudge: undefined, curious: false, trait: 'gutmütig', ...listener });
  Object.assign(getRelation(b.rel, 'Mara'), { affection: 30, trust: 50, familiarity: 50, ...rel });
  return { s, a, b };
};
const shiftOf = (rel, listener) => { const { s, a, b } = duel(rel, listener); return persuade(s, a, b, 'arbeit'); };

// 60 Tage (150 für Startzahl 2); nach jedem Tag werden neue Einfluss-, Vorbild- und Stimmungsereignisse geprüft.
const spread = (s, k, o = 'attitudes') => { const v = s.npcs.map((n) => n[o][k]); return Math.max(...v) - Math.min(...v); };
const snapOf = (s) => ({ stats: { ...s.influenceStats }, spread: Object.fromEntries(IDS.map((k) => [k, spread(s, k)])), mood: s.npcs.reduce((m, n) => m + n.mood, 0) / s.npcs.length,
  delta: s.npcs.flatMap((n) => IDS.map((k) => Math.abs(n.attitudes[k] - n.attitudes0[k]))), models: s.npcs.filter((n) => n.vorbild).length });
const long = (() => {
  const problems = [], snap = {};
  let seen = 0;
  const hook = (st, d) => {
    for (const e of st.events.filter((x) => x.id > seen && ['einfluss', 'vorbild', 'stimmung'].includes(x.type))) {
      if (!e.actor || !e.reason) problems.push(`ohne Urheber oder Grund: ${e.text}`);
      if (e.type === 'einfluss' && findEvent(st, e.cause)?.type !== 'gespraech') problems.push(`einfluss ohne Gespräch: ${e.text}`);
      if (e.type === 'vorbild' && !(e.about && e.reason.startsWith('schätzt'))) problems.push(`vorbild unvollständig: ${e.text}`);
    }
    seen = st.nextEventId - 1;
    if (d === 60 || d === 150) snap[d] = snapOf(st);
  };
  run(2, 60, hook);
  return { s: run(2, 150, hook), problems, snap };
})();

test('TOPICS: fünf Themen mit Beschriftung, Aussagen und Gewicht', () => {
  assert.deepEqual(IDS, ['arbeit', 'geselligkeit', 'fremde', 'geben', 'tratsch']);
  for (const t of TOPICS) assert.ok(t.label && t.pro.endsWith('.') && t.contra.endsWith('.') && t.bias > 0 && t.bias <= 0.15);
  assert.equal(TOPICS[0].label, 'Fleiß');
});

test('Startwerte: im Bereich, je Thema verschieden, deterministisch, in attitudes0 gemerkt', () => {
  for (const seed of [1, 2, 3]) {
    const s = createState(seed);
    for (const n of s.npcs) { assert.deepEqual(n.attitudes0, n.attitudes); for (const k of IDS) assert.ok(n.attitudes[k] >= -100 && n.attitudes[k] <= 100); }
    for (const k of IDS) assert.ok(spread(s, k) >= 40, `${k} ${spread(s, k)}`);
  }
  assert.deepEqual(createState(4).npcs.map((n) => n.attitudes), createState(4).npcs.map((n) => n.attitudes));
  const s = createState(1);
  assert.ok(npc(s, 'Mara').attitudes.arbeit > npc(s, 'Ilka').attitudes.arbeit);
  assert.ok(npc(s, 'Jonas').attitudes.geselligkeit > npc(s, 'Bertram').attitudes.geselligkeit);
});

test('attitudeBias: Vorzeichen und Größe; Haltung verschiebt den Arbeitswert in die erwartete Richtung', () => {
  const n = { attitudes: { arbeit: 100, tratsch: -50 } };
  assert.equal(attitudeBias(n, 'arbeit'), 0.06);
  assert.equal(attitudeBias(n, 'tratsch'), -0.075);
  assert.equal(attitudeBias({}, 'geben'), 0);
  const s = createState(2); s.t = 3 * DAY * 0 + 9 * 60; // Montag, 9 Uhr
  const [x, y] = [clone(s), clone(s)];
  npc(x, 'Bertram').attitudes.arbeit = 100; npc(y, 'Bertram').attitudes.arbeit = -100;
  const [wx, wy] = [score(x, npc(x, 'Bertram')).work, score(y, npc(y, 'Bertram')).work];
  assert.ok(wx > wy && wx - wy <= 0.12 + 1e-9 && wx - wy > 0.1, `${wx} ${wy}`);
});

test('persuade: mehr Vertrauen und Zuneigung ergeben eine größere Verschiebung', () => {
  const lo = shiftOf({ trust: 20, affection: 5 }), hi = shiftOf({ trust: 90, affection: 60 });
  assert.ok(hi.shift > lo.shift + 1, `${lo.shift} ${hi.shift}`);
  assert.ok(hi.shift > 0 && lo.shift >= 0); // Richtung des Sprechers
});

test('persuade: ein sturer Zuhörer lässt sich weniger bewegen als ein neugieriger', () => {
  const stur = shiftOf({}, { grudge: 1.6, trait: 'grantig' }), offen = shiftOf({}, { curious: true });
  assert.ok(offen.shift > stur.shift + 1, `${stur.shift} ${offen.shift}`);
  const fest = (() => { const { s, a, b } = duel(); b.attitudes.arbeit = -90; return persuade(s, a, b, 'arbeit').shift; })();
  assert.ok(fest < shiftOf().shift);
});

test('persuade: wer den Sprecher nicht leiden kann, rückt ab (Trotz) und mag ihn noch weniger', () => {
  const { s, a, b } = duel({ affection: -40 }), before = b.attitudes.arbeit;
  const r = persuade(s, a, b, 'arbeit');
  assert.equal(r.outcome, 'trotz');
  assert.ok(r.shift < 0 && b.attitudes.arbeit < before);
  assert.equal(peekRelation(b.rel, 'Mara').affection, -42);
  assert.match(r.reason, /^kann Mara nicht leiden und hält erst recht dagegen$/);
  assert.equal(r.emit, 'trotz');
  assert.equal(persuade(s, a, b, 'arbeit').emit, null); // höchstens einmal je Paar in sieben Tagen
  s.t += 8 * DAY;
  assert.equal(persuade(s, a, b, 'arbeit').emit, 'trotz');
});

test('persuade: wiederholtes Drängen verliert an Wirkung', () => {
  const first = shiftOf().shift;
  const { s, a, b } = duel();
  b.influences = [0, 1, 2, 3].map((i) => ({ from: 'Mara', topic: 'arbeit', shift: 0, t: -i, outcome: 'abgeprallt' }));
  assert.ok(persuade(s, a, b, 'arbeit').shift < first - 1);
  // vor mehr als sieben Tagen zählt nicht mehr
  const c = duel(); c.s.t = 20 * DAY; c.b.influences = b.influences;
  assert.ok(Math.abs(persuade(c.s, c.a, c.b, 'arbeit').shift - first) < 0.5);
});

test('persuade: Verschiebung höchstens 12, Haltungen bleiben in -100..100, Verlauf auf 20 begrenzt', () => {
  const { s, a, b } = duel({ affection: 100, trust: 100 });
  a.attitudes.arbeit = 100;
  for (let i = 0; i < 60; i++) {
    s.t += 8 * DAY; b.attitudes.arbeit = -100;
    const r = persuade(s, a, b, 'arbeit');
    assert.ok(Math.abs(r.shift) <= 12 && b.attitudes.arbeit >= -100 && b.attitudes.arbeit <= 100);
  }
  assert.equal(b.influences.length, 20);
  b.attitudes.arbeit = 100; a.attitudes.arbeit = -100; getRelation(b.rel, 'Mara').affection = -100;
  assert.ok(persuade(s, a, b, 'arbeit').shift <= 12 && b.attitudes.arbeit <= 100);
});

test('persuade: Beziehungsfolgen und deterministisches Ergebnis', () => {
  const { s, a, b } = duel({ trust: 80, affection: 60 }), t0 = 80, a0 = peekRelation(a.rel, 'Otto').affection;
  const r = persuade(s, a, b, 'arbeit');
  assert.ok(['überzeugt', 'bewegt'].includes(r.outcome));
  assert.equal(peekRelation(b.rel, 'Mara').trust, t0 + 1);
  assert.equal(peekRelation(a.rel, 'Otto').affection, a0 + 1);
  const run = () => { const d = duel(); return JSON.stringify([persuade(d.s, d.a, d.b, 'arbeit'), d.s.rng, d.b.influences]); };
  assert.equal(run(), run());
  assert.equal(b.influences.at(-1).from, 'Mara');
  assert.match(influenceText(b.influences.at(-1)), /^Von Mara bei Fleiß (überzeugt|bewegt)$/);
});

test('persuade: Nulldurchgang oder 15 Punkte in sieben Tagen lösen ein Ereignis aus, sonst nicht', () => {
  const x = duel({ trust: 90, affection: 70 }); x.b.attitudes.arbeit = -4;
  const r = persuade(x.s, x.a, x.b, 'arbeit');
  assert.ok(r.shift > 0 && r.emit === 'einfluss');
  assert.match(r.reason, /^ist überzeugt: „Ohne Fleiß geht nichts\.“$/);
  const y = duel(); y.b.attitudes.arbeit = 30; y.a.attitudes.arbeit = 50; // Abstand 20, kleine Schritte
  assert.equal(persuade(y.s, y.a, y.b, 'arbeit').emit, null);
  const z = duel({ trust: 90, affection: 70 }); z.b.influences = [{ from: 'Mara', topic: 'arbeit', shift: 13, t: 0, outcome: 'überzeugt' }];
  assert.equal(persuade(z.s, z.a, z.b, 'arbeit').emit, 'einfluss');
});

test('Stimmung: feel schiebt und begrenzt, Rückkehr zum Grundwert aus den Bedürfnissen', () => {
  const s = createState(1), n = npc(s, 'Mara');
  const all = (v) => { n.needs = { hunger: v, energy: v, social: v, fun: v }; };
  all(50); assert.equal(baseline(n), 0);
  all(75); assert.equal(baseline(n), 30);
  all(100); assert.equal(baseline(n), 60); all(0); assert.equal(baseline(n), -60); // begrenzt auf ±60
  feel(n, 500, 'x'); assert.equal(n.mood, 100);
  feel(n, -500); assert.equal(n.mood, -100);
  n.mood = 80; all(20);
  assert.equal(baseline(n), -36);
  moodTick(n, 1, 0); assert.ok(n.mood < 80 && n.mood > 60);
  moodTick(n, 24, 60); assert.ok(Math.abs(n.mood + 36) < 3);
  n.mood = -70; all(50); moodTick(n, 24, 2000); assert.ok(Math.abs(n.mood) < 3);
  assert.deepEqual([-80, -30, 0, 30, 70].map(moodWord), ['bedrückt', 'missmutig', 'ausgeglichen', 'gut gelaunt', 'bestens gelaunt']);
});

test('Stimmung: nur ein ganzer Tag im Extrem meldet sich, danach fünf Tage Pause, Grund aus dem stärksten Erlebnis', () => {
  const s = createState(1), n = npc(s, 'Mara');
  n.mood = -80; n.moodLog = [];
  assert.equal(moodTick(n, 0, 1000), null);
  assert.equal(moodTick(n, 0, 1000 + DAY - 1), null);
  assert.deepEqual(moodTick(n, 0, 1000 + DAY), { dir: -1, why: null }); // kein Erlebnis als Grund bekannt
  n.mood = -80; n.stimmungAt = null; n.moodSpan = null;
  feel(n, -12, 'wurde von Otto versetzt', 3000); n.mood = -80;
  moodTick(n, 0, 3000); assert.equal(moodTick(n, 0, 3000 + DAY)?.why, 'wurde von Otto versetzt');
  assert.equal(moodTick(n, 0, 3000 + DAY + 60), null);
  n.mood = 70; n.moodSpan = null; moodTick(n, 0, 3000 + 6 * DAY); assert.equal(moodTick(n, 0, 3000 + 7 * DAY)?.dir, 1);
});

test('Ansteckung: nur gemochte Personen färben ab, höchstens 2 pro Stunde', () => {
  const s = createState(1), a = npc(s, 'Mara'), b = npc(s, 'Otto');
  b.mood = 90; a.mood = 0;
  getRelation(a.rel, 'Otto').affection = 60; contagion(a, b, 1);
  assert.ok(a.mood > 1 && a.mood <= 2, `${a.mood}`);
  a.mood = 0; getRelation(a.rel, 'Otto').affection = -30; contagion(a, b, 1);
  assert.equal(a.mood, 0);
  a.mood = 0; getRelation(a.rel, 'Otto').affection = 5; contagion(a, b, 1);
  assert.equal(a.mood, 0);
  getRelation(a.rel, 'Otto').affection = 100; b.mood = -90; a.mood = 50; contagion(a, b, 0.5); assert.ok(a.mood < 50 && a.mood >= 49);
});

test('standing: Anteil der Bewohner, die jemanden mit Zuneigung ab 25 mögen', () => {
  const s = createState(1), mara = npc(s, 'Mara');
  assert.equal(standing(s, mara), 0);
  for (const o of s.npcs.slice(1, 4)) getRelation(o.rel, 'Mara').affection = 25;
  getRelation(s.npcs[4].rel, 'Mara').affection = 24;
  assert.equal(standing(s, mara), 3 / 5);
});

test('Vorbild: Zuneigung ≥ 35 und Vertrauen ≥ 40, der höchste Wert gewinnt, der bisherige bleibt bei knappem Abstand', () => {
  const s = createState(1), n = npc(s, 'Mara'), names = s.npcs.map((o) => o.name);
  const set = (who, affection, trust) => Object.assign(getRelation(n.rel, who), { affection, trust });
  assert.equal(chooseModel(n, names), null);
  set('Otto', 34, 90); set('Jonas', 90, 39); assert.equal(chooseModel(n, names), null);
  set('Otto', 35, 40); assert.equal(chooseModel(n, names), 'Otto');
  set('Jonas', 50, 50); assert.equal(chooseModel(n, names), 'Jonas');
  n.vorbild = 'Otto'; set('Otto', 40, 55); assert.equal(chooseModel(n, names), 'Otto'); // 95 gegen 100: bleibt
  set('Jonas', 70, 60); assert.equal(chooseModel(n, names), 'Jonas');
  set('Du', 100, 100); assert.equal(chooseModel(n, names), 'Jonas'); // nur Dorfbewohner
});

test('nächtliche Angleichung: Haltungen wandern 3 % zum Vorbild und 3 % zum eigenen Charakter; neues Vorbild wird höchstens alle 10 Tage gemeldet', () => {
  const s = createState(1), n = npc(s, 'Mara'), o = npc(s, 'Otto');
  Object.assign(getRelation(n.rel, 'Otto'), { affection: 60, trust: 60 });
  n.attitudes.geben = 0; n.attitudes0.geben = 0; o.attitudes.geben = 100;
  const note = nightlyInfluence(s, n);
  assert.equal(n.vorbild, 'Otto');
  assert.ok(Math.abs(n.attitudes.geben - 2.91) < 1e-9);
  assert.deepEqual(note, { about: 'Otto', reason: 'schätzt Otto und vertraut auf Ottos Urteil' });
  n.attitudes.arbeit = 50; n.attitudes0.arbeit = 0; o.attitudes.arbeit = 50;
  nightlyInfluence(s, n); assert.ok(n.attitudes.arbeit < 50);
  n.vorbild = null; s.t += DAY;
  assert.equal(nightlyInfluence(s, n), null); // zu früh nach der letzten Meldung
  assert.equal(n.vorbild, 'Otto');
});

test('Vorbild: sein Hobby reizt mit +0.1', () => {
  const s = createState(2), n = npc(s, 'Mara'), o = npc(s, 'Otto');
  o.hobby = 'backen';
  const plain = tryScore(s, n, 'backen'); n.vorbild = 'Otto';
  assert.ok(Math.abs(tryScore(s, n, 'backen') - plain - 0.1) < 1e-9 || tryScore(s, n, 'backen') === 1);
  assert.equal(tryScore(s, n, 'lesen'), tryScore({ ...s }, { ...n, vorbild: null }, 'lesen'));
});

test('Überzeugen: Wert nur bei starker Haltung, Unterschied ≥ 30 und Vertrautheit ≥ 25; bereits Benutztes zählt weniger', () => {
  const s = createState(3), a = npc(s, 'Mara'), b = npc(s, 'Otto');
  a.attitudes.arbeit = 80; b.attitudes.arbeit = 10;
  for (const k of IDS) if (k !== 'arbeit') a.attitudes[k] = b.attitudes[k] = 0;
  const at = (fam, ctx = {}) => { const c = clone(s); getRelation(npc(c, 'Mara').rel, 'Otto').familiarity = fam; return scoreIntents(c, npc(c, 'Mara'), npc(c, 'Otto'), { turn: 2, used: [], ...ctx }).ueberzeugen; };
  assert.ok(at(25) > 0.3 && at(25) <= 1);
  assert.equal(at(24), 0);
  assert.ok(at(60, { used: ['ueberzeugen'] }) < at(60) * 0.5);
  b.attitudes.arbeit = 51; assert.equal(persuadeTopic(a, b), null); // Unterschied 29
  b.attitudes.arbeit = 50; assert.equal(persuadeTopic(a, b)?.id, 'arbeit');
  a.attitudes.arbeit = 39; b.attitudes.arbeit = -60; assert.equal(persuadeTopic(a, b), null);
  assert.equal(INTENTS.ueberzeugen.label, 'Überzeugungsversuch');
});

test('Überzeugen: mindestens drei Formulierungen je Seite, mit der Aussage des Sprechers', () => {
  const s = createState(3), a = npc(s, 'Mara'), b = npc(s, 'Otto');
  for (const side of ['pro', 'contra']) {
    const seen = new Set();
    for (let i = 0; i < 100; i++) seen.add(phrase(s, a, b, 'ueberzeugen', { kind: 'haltung', id: 'geselligkeit', side }));
    assert.ok(seen.size >= 3, side);
    const sentence = TOPICS[1][side].slice(1);
    for (const t of seen) assert.ok(t.includes(sentence), t);
  }
});

test('Stimmung färbt Gespräche: schlechte Laune klagt und stichelt, gute lobt', () => {
  const s = createState(3), a = npc(s, 'Mara'), b = npc(s, 'Otto');
  Object.assign(getRelation(a.rel, 'Otto'), { affection: 10, trust: 50, familiarity: 50 });
  const at = (mood) => { const c = clone(s); npc(c, 'Mara').mood = mood; return scoreIntents(c, npc(c, 'Mara'), npc(c, 'Otto'), { turn: 2, used: [] }); };
  const [bad, ok, good] = [at(-90), at(0), at(90)];
  assert.ok(bad.klagen > ok.klagen && bad.spott > ok.spott && bad.kompliment < ok.kompliment);
  assert.ok(good.kompliment > ok.kompliment && good.plaudern > ok.plaudern);
});

test('60 Tage (breiter Satz, Startzahlen 1–24): Einfluss bleibt im Rahmen', () => {
  // Früher über die Startzahlen 1–6, jetzt über den breiten Satz mit denselben Schranken (die Summe ≥ 6 über sechs Dörfer wird zum Mittel ≥ 1 je Dorf).
  // Gemessen über 24: Versuche Median 61 (45 bis 92), größter Ausgang 0,55, einfluss 4,8 ± 0,6 je Dorf, Vorbilder Median 5, Stimmung im Mittel 23,9 (8 bis 38),
  // Änderung der Haltungen im Mittel 14,0.
  const snaps = jeLauf(BREIT, 60, snapOf);
  const attempts = snaps.map((x) => x.stats.attempts || 0);
  assert.ok(median(attempts) >= 5 && Math.max(...attempts) <= 120, `Versuche: ${attempts}`);
  const total = { überzeugt: 0, bewegt: 0, abgeprallt: 0, trotz: 0 };
  for (const [i, { stats: st }] of snaps.entries()) {
    const outs = Object.keys(total).map((k) => st[k] || 0);
    assert.equal(sum(outs), st.attempts, `Startzahl ${BREIT[i]}`);
    outs.forEach((v, j) => { total[Object.keys(total)[j]] += v; });
  }
  assert.ok(Math.max(...Object.values(total)) / sum(attempts) <= 0.8, `Ergebnisse: ${JSON.stringify(total)}`);
  assert.ok(sum(snaps.map((x) => x.stats.einfluss || 0)) / snaps.length >= 1, 'kaum einfluss-Ereignisse');
  assert.ok(median(snaps.map((x) => x.models)) >= 1, 'kaum Vorbilder');
  const moods = snaps.map((x) => x.mood);
  assert.ok(mean(moods) > -40 && mean(moods) < 50 && moods.every((m) => m > -60 && m < 60), `Stimmung ${moods}`);
  const avg = mean(snaps.flatMap((x) => x.delta));
  assert.ok(avg >= 2 && avg <= 35, `Änderung ${avg}`);
});

test('Haltungen verschmelzen nicht: Streuung bleibt nach 60 Tagen (breiter Satz, Startzahlen 1–24) und nach 150 Tagen (Startzahl 2) über 40 % des Anfangs', () => {
  // Gemessen über 24 (Median des Verhältnisses): arbeit 0,80, geselligkeit 0,67, fremde 0,68, geben 0,99, tratsch 0,70.
  for (const k of IDS) {
    const ratios = jeLauf(BREIT, 60, (s, seed) => spread(s, k) / spread(createState(seed), k, 'attitudes0'));
    assert.ok(median(ratios) >= 0.4, `${k} nach 60 Tagen: ${ratios.map((r) => r.toFixed(2))}`);
  }
  const s0 = createState(2), start = IDS.map((k) => spread(s0, k, 'attitudes0'));
  assert.ok(mean(IDS.map((k, i) => long.snap[150].spread[k] / start[i])) >= 0.4, 'nach 150 Tagen verschmolzen');
  for (const n of long.s.npcs) assert.ok(n.mood > -100 && n.mood < 100);
});

test('jedes einfluss-, vorbild- und stimmung-Ereignis hat Urheber und Grund; einfluss hat ein Gespräch als Ursache', () => {
  assert.deepEqual(long.problems, []);
  assert.ok(long.s.influenceStats.vorbild >= 1);
  for (const e of long.s.events.filter((x) => x.type === 'einfluss')) assert.match(e.text, /überzeugt$|stellt sich gegen/);
});

test('einfluss-Ereignis direkt nach einem erzwungenen Gespräch: Ursache lässt sich per findEvent auflösen', () => {
  // Sprecher überzeugt mit Sicherheit: eigene Haltung 90, Zuhörer 5 (Nulldurchgang bei kleinem Schritt), enge Beziehung
  for (let seed = 1; seed <= 30; seed++) {
    const s = createState(seed), mara = npc(s, 'Mara'), otto = npc(s, 'Otto');
    for (const k of IDS) { mara.attitudes[k] = 90; otto.attitudes[k] = -3; }
    for (const [x, y] of [[mara, otto], [otto, mara]]) Object.assign(getRelation(x.rel, y.name), { affection: 60, trust: 80, familiarity: 80 });
    for (const x of [mara, otto]) { x.action = 'social'; x.arrived = true; x.x = 400; x.y = 300; }
    otto.x = 410;
    for (let i = 0; i < 400 && !s.events.some((e) => e.type === 'einfluss'); i++) advance(s, 5);
    const ev = s.events.find((e) => e.type === 'einfluss');
    if (!ev) continue;
    const c = findEvent(s, ev.cause);
    assert.equal(c?.type, 'gespraech');
    assert.ok(ev.actor && ev.reason && ev.about);
    return;
  }
  assert.fail('kein einfluss-Ereignis entstanden');
});

test('Speichern und Laden mitten im Lauf ergibt denselben Verlauf', () => {
  const s = createState(6); advance(s, 12 * DAY);
  const a = clone(s), b = clone(s);
  advance(a, 10 * DAY); advance(b, 10 * DAY);
  assert.equal(serialize(a), serialize(b));
  assert.equal(serialize(a), (advance(s, 10 * DAY), serialize(s)));
  assert.ok(Object.keys(a.npcs[0].attitudes).length === 5 && typeof a.npcs[0].mood === 'number');
});

test('alter Spielstand ohne Haltungen und Stimmung lädt und läuft weiter', () => {
  assert.ok(SAVE_VERSION >= 8);
  const s = createState(4); advance(s, 2 * DAY);
  for (const n of s.npcs) for (const k of ['attitudes', 'attitudes0', 'mood', 'moodLog', 'influences', 'vorbild', 'vorbildAt', 'trotzAt']) delete n[k];
  delete s.influenceStats;
  const loaded = deserialize(JSON.stringify({ format: 'freeTheNpcs', version: 5, state: s }));
  for (const n of loaded.npcs) { assert.equal(Object.keys(n.attitudes).length, 5); assert.deepEqual(n.attitudes0, n.attitudes); assert.equal(n.vorbild, null); assert.deepEqual(n.influences, []); }
  advance(loaded, 3 * DAY);
  assert.ok(loaded.npcs.every((n) => Number.isFinite(n.mood) && IDS.every((k) => Number.isFinite(n.attitudes[k]))));
});
