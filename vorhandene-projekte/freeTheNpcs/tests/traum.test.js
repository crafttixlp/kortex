import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { traumen, traumFresh, describeTraum, DREAM_P } from '../src/core/traum.js';
import { dorfChoice, dorfPhrase, afterDorf } from '../src/core/talk-dorf.js';
import { nightly } from '../src/core/night.js';
import { stir } from '../src/core/inner.js';
import { addEpisode } from '../src/core/memory.js';
import { serialize, deserialize } from '../src/core/save.js';
import { runAll, breit, DAY } from './helpers.js';

const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const clean = (text) => { for (const g of GENDERED) assert.ok(!` ${text} `.includes(g), `Pronomen "${g}" in: ${text}`); };
const npc = (s, name) => s.npcs.find((n) => n.name === name);
// Träumt (mit der Wahrscheinlichkeit DREAM_P), bis ein Traum da ist
const dream = (s, n) => { for (let i = 0; i < 40; i++) { n.traum = null; const d = traumen(s, n); if (d) return d; } return null; };

test('Ein Traum entsteht aus dem stärksten Gefühl: Gefühl, Person und Text passen, er wird als Erinnerung gemerkt und verändert keine Werte', () => {
  const s = createState(1), n = npc(s, 'Mara'), att = JSON.stringify(n.attitudes);
  stir(n, 'aerger', 70, { about: 'Otto', why: 'wurde verspottet', t: s.t }); stir(n, 'freude', 20, { t: s.t });
  const d = dream(s, n);
  assert.equal(d.feeling, 'aerger'); assert.equal(d.about, 'Otto'); assert.ok(d.text.includes('Otto') && d.text.includes('Traum')); assert.deepEqual(d.told, []);
  assert.deepEqual(n.traum, d); assert.ok(n.mem.episodes.some((e) => e.kind === 'traum' && e.text.includes(d.text) && e.feeling === 0 && !e.who.length));
  assert.equal(JSON.stringify(n.attitudes), att, 'keine Wirkung auf Werte'); assert.equal(s.events.filter((e) => e.type === 'traum').length, 0, 'nicht im Ereignisprotokoll');
  assert.ok(s.traumStats.n >= 1 && s.traumStats.gefuehl.aerger >= 1); clean(d.text);
});

test('Ohne starkes Gefühl träumt man vom wichtigsten Erlebnis des Tages, sonst vom Hobby oder von nichts Besonderem', () => {
  const s = createState(2), n = npc(s, 'Jonas'); n.feelings = Object.fromEntries(Object.keys(n.feelings).map((k) => [k, 0]));
  addEpisode(n.mem, { t: s.t - 60, who: ['Selin'], kind: 'fest', feeling: 60, text: 'Ein Fest.' });
  const d = dream(s, n); assert.equal(d.feeling, null); assert.ok(d.text.includes('Fest')); assert.equal(d.about, 'Selin');
  const m = npc(s, 'Ilka'); m.feelings = Object.fromEntries(Object.keys(m.feelings).map((k) => [k, 0])); m.mem.episodes = []; m.hobby = 'angeln';
  assert.ok(dream(s, m).text.includes('im Angeln')); m.hobby = null; const g = dream(s, m); assert.ok(g.text.length > 10); clean(g.text);
  // Alte Erinnerungen (älter als ein Tag) zählen nicht
  const o = npc(s, 'Otto'); o.feelings = Object.fromEntries(Object.keys(o.feelings).map((k) => [k, 0])); o.mem.episodes = []; addEpisode(o.mem, { t: s.t - 3 * DAY, who: [], kind: 'fest', feeling: 60, text: 'Altes Fest.' });
  assert.ok(!dream(s, o).text.includes('Fest'));
});

test('Nachts träumen die meisten: die Nacht (night.js) erzeugt den Traum mit Wahrscheinlichkeit DREAM_P, nur im zweiten Zufallsstrom', () => {
  const s = createState(3); advance(s, DAY);
  let got = 0, total = 0;
  for (let i = 0; i < 40; i++) for (const n of s.npcs) { const before = n.traum?.t; nightly(s, n); total++; if (n.traum && n.traum.t !== before) got++; s.t += 1; }
  assert.ok(got / total > DREAM_P - 0.15 && got / total < DREAM_P + 0.15, `${got}/${total}`);
  const s2 = createState(3); advance(s2, DAY); const r2 = s2.rng; s2.npcs.forEach((n) => traumen(s2, n)); assert.equal(s2.rng, r2);
});

test('Am nächsten Morgen ist der Traum Gesprächsstoff: erzählt wird er jedem höchstens einmal, nicht mehr nach 18 Stunden', () => {
  const s = createState(1), a = npc(s, 'Mara'), b = npc(s, 'Jonas'); s.t = 5 * DAY; dream(s, a);
  assert.ok(traumFresh(s, a, b));
  let c = null; for (let i = 0; i < 20 && !c; i++) c = dorfChoice(s, a, b, 'plaudern'); // oft der Traum, sonst ein Stück Kultur (gibt es hier nicht)
  assert.equal(c.topic.kind, 'traum'); assert.ok(c.reason.includes('geträumt')); const text = dorfPhrase(s, a, b, c.topic); assert.ok(text.includes(a.traum.text)); clean(text);
  afterDorf(s, { turns: [{ speaker: 'Mara', listener: 'Jonas', intent: 'plaudern', topic: c.topic }] });
  assert.deepEqual(a.traum.told, ['Jonas']); assert.equal(s.traumStats.erzaehlt, 1); assert.ok(!traumFresh(s, a, b));
  assert.ok(b.mem.episodes.some((e) => e.text.includes('Traum erzählt')));
  assert.ok(traumFresh(s, a, npc(s, 'Ilka'))); s.t += 19 * 60; assert.ok(!traumFresh(s, a, npc(s, 'Ilka')));
  assert.ok(describeTraum(a)[0].startsWith('Letzter Traum')); assert.ok(describeTraum(npc(s, 'Otto'))[0].includes('noch nichts'));
});

test('Speichern und Laden: Träume bleiben; ein alter Stand lädt ohne Träume', () => {
  const s = createState(2); advance(s, 3 * DAY); assert.ok(s.npcs.some((n) => n.traum));
  const back = deserialize(serialize(s)); assert.deepEqual(back.npcs.map((n) => n.traum), s.npcs.map((n) => n.traum)); assert.deepEqual(back.traumStats, s.traumStats);
  const old = JSON.parse(serialize(s)); old.version = 12; delete old.state.traumStats; for (const n of old.state.npcs) delete n.traum;
  const l = deserialize(JSON.stringify(old)); assert.ok(l.npcs.every((n) => n.traum === null)); assert.deepEqual(l.traumStats, { n: 0, erzaehlt: 0 });
  advance(l, 2 * DAY); assert.ok(l.traumStats.n > 0);
});

test('Gleiche Startzahl, gleiche Träume', () => {
  const x = createState(5), y = createState(5); advance(x, 8 * DAY); advance(y, 8 * DAY);
  assert.deepEqual(x.npcs.map((n) => n.traum), y.npcs.map((n) => n.traum)); assert.deepEqual(x.traumStats, y.traumStats);
});

test('Bilanz über sechs Startzahlen und 60 Tage: fast alle träumen oft, Träume werden erzählt, nichts im Ereignisprotokoll, keine Pronomen', () => {
  const states = runAll(60);
  console.log('Träume je Startzahl:', states.map((s) => s.traumStats.n), 'erzählt', states.map((s) => s.traumStats.erzaehlt));
  for (const s of states) {
    const nights = 60 * s.npcs.length;
    assert.ok(s.traumStats.n > nights * 0.5, `Träume ${s.traumStats.n} von ${nights} Nächten`);
    assert.ok(s.npcs.filter((n) => n.traum).length >= s.npcs.length - 1, 'fast alle haben geträumt');
    assert.equal(s.events.filter((e) => e.type === 'traum').length, 0);
    for (const n of s.npcs) if (n.traum) clean(n.traum.text);
  }
  // Anteil über den breiten Satz (Startzahlen 1–24), Schranke wie vorher 4 von 6: gemessen 1,00 ± 0,04.
  const erz = breit(60).map((kz) => kz.stats.traumStats?.erzaehlt ?? 0);
  assert.ok(erz.filter((x) => x >= 10).length / erz.length >= 4 / 6, `Träume sind Gesprächsstoff: ${erz}`);
});
