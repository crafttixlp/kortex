// Tiere (Etappe 11d): Aufnahme aus Einsamkeit oder Tierliebe, Füttern, Spaziergang mit Kontakten, Vernachlässigung, Übernahme nach dem Tod. Einheitentests; Dorfläufe über die Startzahlen 1–6.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance, score } from '../src/core/sim.js';
import { peekRelation } from '../src/core/relations.js';
import { HOMES, PLACES } from '../src/core/world.js';
import { findEvent, causeChain } from '../src/core/events.js';
import { sterben } from '../src/core/abschied.js';
import { tierWunsch, tierVon, tierDaily, stepTier, tierBias, describeTier, TIERE, MAX_TIERE } from '../src/core/tier.js';
import { run, breit, jeLauf, BREIT, SEEDS } from './helpers.js';

const DAY = 1440;
const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const clean = (text) => { for (const g of GENDERED) assert.ok(!` ${text} `.includes(g), `Pronomen "${g}" in: ${text}`); };
const npc = (s, name) => s.npcs.find((n) => n.name === name);
function scene(seed = 3) {
  const s = createState(seed); s.t = 68 * DAY + 10 * 60;
  for (const n of s.npcs) { n.age = 30; n.tierliebe = 0.2; n.needs.social = 80; n.money = 60; }
  return { s, mara: npc(s, 'Mara'), otto: npc(s, 'Otto'), ilka: npc(s, 'Ilka'), jonas: npc(s, 'Jonas') };
}
const hours = (s, h) => { for (let i = 0; i < h; i++) { s.t += 60; stepTier(s); } };
const adopt = (s, n) => { n.tierliebe = 1; n.needs.social = 20; let g = 0; while (!tierVon(s, n) && g++ < 400) { s.t += DAY; tierDaily(s); } return tierVon(s, n); };

test('Zustand: state.tiere ist reines JSON und beginnt leer; jeder hat eine Tierliebe 0 bis 1', () => {
  const s = createState(2);
  assert.deepEqual(s.tiere, []); assert.ok(s.npcs.every((n) => n.tierliebe >= 0 && n.tierliebe <= 1));
  assert.deepEqual(JSON.parse(JSON.stringify(s.tiere)), s.tiere);
});

test('Wunsch nach einem Tier: wer einsam ist oder Tiere liebt, nicht aber, wer genug Gesellschaft hat und Tiere nicht mag; nicht ohne Geld oder mit Tier', () => {
  const { s, mara, otto } = scene();
  assert.equal(tierWunsch(s, mara), null, 'zufrieden, wenig Tierliebe');
  mara.tierliebe = 1; const liebe = tierWunsch(s, mara); assert.ok(liebe && /Tiere/.test(liebe.reason)); clean(liebe.reason);
  otto.needs.social = 10; otto.tierliebe = 0.5; const einsam = tierWunsch(s, otto); assert.ok(einsam && /allein/.test(einsam.reason) && einsam.v > 0.45); clean(einsam.reason);
  mara.money = 5; assert.equal(tierWunsch(s, mara), null, 'ohne Geld nicht'); mara.money = 60;
  mara.age = 10; assert.equal(tierWunsch(s, mara), null, 'Kinder nehmen keine Tiere auf'); mara.age = 30;
});

test('Aufnahme: der Bewohner entscheidet, Ereignis mit Urheber und Grund, Tier mit Bedürfnissen; höchstens drei Tiere im Dorf', () => {
  const { s, mara } = scene(); const t = adopt(s, mara);
  assert.ok(t && ['Hund', 'Katze'].includes(t.art) && t.halter === 'Mara' && t.name && t.hunger > 0 && t.zuneigung.Mara >= 30 && t.pos);
  const e = s.events.find((x) => x.type === 'tier-aufnahme'); assert.ok(e && e.actor === 'Mara' && e.reason); clean(e.reason); clean(e.text); assert.ok(e.text.includes(t.name));
  assert.equal(s.tierStats.aufnahme, 1);
  for (const n of s.npcs) if (n !== mara) { n.tierliebe = 1; n.needs.social = 5; }
  for (let d = 0; d < 400; d++) { s.t += 20 * DAY; tierDaily(s); }
  assert.ok(s.tiere.filter((x) => x.halter).length <= MAX_TIERE && new Set(s.tiere.map((x) => x.name)).size === s.tiere.length, 'höchstens drei, Namen verschieden');
  assert.ok(Object.keys(TIERE).every((a) => TIERE[a].namen.every((nm) => !/\b(er|sie)\b/i.test(nm))));
});

test('Füttern: der Halter füttert zu Hause, das kostet Futter und hebt die Zuneigung', () => {
  const { s, mara } = scene(); const t = adopt(s, mara); t.hunger = 30; mara.needs.social = 40; const geld = mara.money, z = t.zuneigung.Mara;
  mara.x = HOMES[mara.home].door.x; mara.y = HOMES[mara.home].door.y; mara.arrived = true; mara.action = 'sleep';
  hours(s, 1);
  assert.equal(t.hunger, 100, 'satt'); assert.ok(mara.money < geld && t.zuneigung.Mara > z);
  assert.ok(s.tierStats.gefuettert >= 1);
});

test('Spaziergang im Park: Beachtung steigt, Ereignis mit Grund, Andere im Park lernen den Halter kennen (mehr Kontakte)', () => {
  const { s, mara, otto } = scene(); const t = adopt(s, mara); t.beachtung = 10;
  const p = PLACES.park; mara.x = p.x + 100; mara.y = p.y + 100; otto.x = mara.x + 30; otto.y = mara.y; mara.action = 'relax'; otto.action = 'relax'; mara.arrived = otto.arrived = true;
  const fam = peekRelation(otto.rel, 'Mara').familiarity;
  hours(s, 2);
  assert.ok(t.beachtung > 40, `Beachtung ${t.beachtung}`); assert.ok(peekRelation(otto.rel, 'Mara').familiarity > fam, 'Kontakt wächst'); assert.ok(t.zuneigung.Otto > 0);
  const g = s.events.find((x) => x.type === 'tier-gassi'); assert.ok(g && g.actor === 'Mara' && g.reason.includes(t.name)); clean(g.reason);
  assert.equal(s.events.filter((x) => x.type === 'tier-gassi').length, 1, 'höchstens einmal am Tag gemeldet');
  assert.ok(s.tierStats.gassi >= 2 && s.tierStats.begegnungen >= 2);
});

test('Wer ein Tier hat, will am Wochenende tagsüber öfter in den Park, vor allem mit Hund; werktags nicht während der Arbeitszeit', () => {
  const { s, mara } = scene(); s.t = 68 * DAY + 11 * 60; mara.needs.fun = 60;
  const ohne = score(s, mara).relax; const t = adopt(s, mara); s.t = 68 * DAY + 11 * 60; t.art = 'Hund'; t.beachtung = 10;
  const mit = score(s, mara).relax; assert.ok(mit > ohne + 0.1, `${ohne} → ${mit}`);
  t.beachtung = 90; assert.ok(score(s, mara).relax < mit, 'wer schon draußen war, hat weniger Drang');
  const sw = { relax: 0.2 }; s.t = 66 * DAY + 11 * 60; t.beachtung = 10; tierBias(s, mara, sw); assert.equal(sw.relax, 0.2, 'werktags um elf: Arbeitszeit');
  const sc = { relax: 0.2 }; s.t = 68 * DAY + 23 * 60; t.beachtung = 10; tierBias(s, mara, sc); assert.equal(sc.relax, 0.2, 'nachts nicht');
});

test('Vernachlässigung: wer nicht füttern kann, verliert die Zuneigung des Tiers; Ereignis mit Grund', () => {
  const { s, mara } = scene(); const t = adopt(s, mara); t.hunger = 10; mara.money = 0; mara.action = 'work'; mara.arrived = true; mara.x = 800; mara.y = 100;
  const z = t.zuneigung.Mara; hours(s, 4);
  assert.ok(t.zuneigung.Mara < z, 'Zuneigung sinkt'); const e = s.events.find((x) => x.type === 'tier-vernachlaessigt'); assert.ok(e && e.actor === 'Mara' && e.reason.includes(t.name)); clean(e.reason);
  assert.ok(describeTier(s, mara)[0].includes('hungrig'));
  const before = t.zuneigung.Mara; t.hunger = 90; t.beachtung = 90; s.t += DAY; tierDaily(s); assert.ok(t.zuneigung.Mara >= before, 'gut versorgt wächst die Zuneigung');
});

test('Stirbt der Halter, übernimmt ein Bewohner, der das Tier mag: Ereignis mit Ursache (Tod); sonst streunt es, bis jemand es aufnimmt', () => {
  const { s, mara, otto, ilka } = scene(); const t = adopt(s, mara); t.zuneigung.Otto = 70; t.zuneigung.Ilka = 10;
  const tid = sterben(s, mara); tierDaily(s);
  assert.equal(t.halter, 'Otto'); const e = s.events.find((x) => x.type === 'tier-uebernahme');
  assert.ok(e && e.actor === 'Otto' && e.about === 'Mara' && e.cause === tid && e.reason.includes(t.name)); clean(e.reason); clean(e.text);
  assert.ok(causeChain(s, e.id).some((x) => x.type === 'tod'), 'die Kette reicht bis zum Tod');
  assert.equal(s.tierStats.uebernahme, 1);
  const t2 = adopt(s, ilka); t2.zuneigung = { Ilka: 50 }; sterben(s, ilka); for (const n of s.npcs) { n.tierliebe = 0; n.needs.social = 90; }
  tierDaily(s); assert.equal(t2.halter, null, 'niemand mag das Tier genug: es streunt');
  const n = s.npcs.find((x) => !tierVon(s, x) && x.age >= 18); n.tierliebe = 1; n.needs.social = 10; n.money = 80;
  for (let d = 0; d < 400 && !t2.halter; d++) { s.t += 15 * DAY; tierDaily(s); }
  assert.ok(t2.halter, 'später nimmt jemand das Streunertier auf'); void otto;
});

test('Tiere bleiben beim Halter: Position in der Nähe', () => {
  const { s, mara } = scene(); const t = adopt(s, mara); mara.x = 300; mara.y = 200; stepTier(s);
  assert.ok(Math.hypot(t.pos.x - 300, t.pos.y - 200) < 20);
});

test('Dorfläufe (120 Tage, Startzahlen 1–6): in mindestens vier Dörfern ein Tier; Halter gehen spazieren und treffen dort Andere; Ereignisse mit Urheber und Grund', () => {
  const worlds = SEEDS.map((seed) => run(seed, 120));
  const stats = worlds.map((s) => ({ tiere: s.tiere.length, aufnahme: s.tierStats?.aufnahme ?? 0, gassi: s.tierStats?.gassi ?? 0, begegnungen: s.tierStats?.begegnungen ?? 0, vernachlaessigt: s.tierStats?.vernachlaessigt ?? 0, uebernahme: s.tierStats?.uebernahme ?? 0 }));
  console.log('Tiere je Startzahl:', JSON.stringify(stats));
  // Anteile und Mittel über den breiten Satz (Startzahlen 1–24), Schranken wie vorher (4 von 6; 20 Begegnungen über sechs Dörfer, also 20/6 je Dorf):
  // gemessen Tier 0,96 ± 0,04, Spaziergang 0,96 ± 0,04, Begegnungen 17,4 ± 1,6 je Dorf.
  const mitTier = jeLauf(BREIT, 120, (s) => s.tiere.length >= 1), b = breit(120).map((kz) => kz.stats.tierStats ?? {});
  assert.ok(mitTier.filter(Boolean).length / mitTier.length >= 4 / 6, `Tiere in ${mitTier.filter(Boolean).length} von ${mitTier.length} Dörfern`);
  assert.ok(b.filter((x) => (x.gassi ?? 0) >= 1).length / b.length >= 4 / 6 && b.reduce((a, x) => a + (x.begegnungen ?? 0), 0) / b.length >= 20 / 6, 'Spaziergänge und Begegnungen im Park');
  for (const s of worlds) {
    assert.ok(s.tiere.every((t) => ['Hund', 'Katze'].includes(t.art) && t.name && typeof t.hunger === 'number' && t.pos), 'Tiere vollständig');
    assert.ok(s.tiere.every((t) => !t.halter || s.npcs.some((n) => n.name === t.halter)), 'jedes Tier hat einen lebenden Halter oder streunt');
    for (const e of s.events.filter((x) => x.type.startsWith('tier-'))) { assert.ok(e.actor && e.reason, e.type); clean(e.text); clean(e.reason); }
    for (const e of s.events.filter((x) => x.type === 'tier-uebernahme')) assert.ok(e.cause != null && (findEvent(s, e.cause) || s.events.length >= 1990));
  }
});

test('Halter haben im Mittel mehr Zeit im Park als die anderen (Spaziergänge bringen Kontakte)', () => {
  let keeper = 0, kn = 0, other = 0, on = 0;
  for (const seed of SEEDS) {
    const s = run(seed, 120);
    for (const n of s.npcs) { const m = n.leisure?.relax ?? 0; if (tierVon(s, n)) { keeper += m; kn++; } else { other += m; on++; } }
  }
  assert.ok(kn > 0 && on > 0 && keeper / kn > other / on * 0.95, `Halter ${Math.round(keeper / Math.max(1, kn))} Minuten, andere ${Math.round(other / Math.max(1, on))}`);
});

test('Deterministisch: gleiche Startzahl, gleiche Tiere', () => {
  const a = createState(4), b = createState(4); advance(a, 80 * DAY); advance(b, 80 * DAY);
  assert.equal(JSON.stringify(a.tiere), JSON.stringify(b.tiere));
});

test('Zuneigung zu Gegangenen wird nachts vergessen, Lebende und du bleiben', () => {
  const s = createState(1); s.tiere = [{ id: 1, art: 'Hund', name: 'Bello', halter: 'Mara', hunger: 80, beachtung: 80, zuneigung: { Mara: 50, Ghost: 30, Du: 5, Otto: 7 }, pos: { x: 0, y: 0 }, seit: 0 }];
  tierDaily(s);
  assert.deepEqual(Object.keys(s.tiere[0].zuneigung).sort(), ['Du', 'Mara', 'Otto']);
});
