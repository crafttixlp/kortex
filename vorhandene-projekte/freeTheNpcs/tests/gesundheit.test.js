// Gesundheit (Etappe 11d): Erschöpfung, Krankheit, Ansteckung, Pflege, Lehre aus der Überarbeitung. Einheitentests mit gesetzten Werten; Dorfläufe über die Startzahlen 1–6.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance, score } from '../src/core/sim.js';
import { getRelation, peekRelation } from '../src/core/relations.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { findEvent, causeChain } from '../src/core/events.js';
import { findLesson } from '../src/core/learning.js';
import { HOMES } from '../src/core/world.js';
import { stepGesundheit, gesundheitDaily, gesundheitBias, gesundFaktor, istKrank, kranke, leistung, ERSCHOEPFT_AB } from '../src/core/gesundheit.js';
import { hazard } from '../src/core/abschied.js';
import { run, breit, SEEDS, clone, neuereAus } from './helpers.js';

const DAY = 1440;
const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const clean = (text) => { for (const g of GENDERED) assert.ok(!` ${text} `.includes(g), `Pronomen "${g}" in: ${text}`); };
const npc = (s, name) => s.npcs.find((n) => n.name === name);
function scene(seed = 3) {
  const s = neuereAus(createState(seed)); s.t = 65 * DAY + 10 * 60;
  for (const n of s.npcs) { n.age = 30; n.gesund.wert = 90; n.gesund.erschoepft = 0; }
  return { s, mara: npc(s, 'Mara'), otto: npc(s, 'Otto'), ilka: npc(s, 'Ilka'), jonas: npc(s, 'Jonas') };
}
const bond = (a, b, d) => { for (const [x, y] of [[a, b], [b, a]]) Object.assign(getRelation(x.rel, y.name), { affection: 70, trust: 70, familiarity: 80, lastContact: 0, ...d }); };
const hours = (s, h) => { for (let i = 0; i < h; i++) { s.t += 60; stepGesundheit(s); } };
const typesOf = (s) => s.events.map((e) => e.type);
function makeSick(s, n, rest = 5) { n.gesund.krank = { seit: s.t, art: 'Grippe', schwere: 2, rest, pflege: 0, pfleger: null, event: null }; n.gesund.krank.event = s.nextEventId++; }

test('Jeder Bewohner startet mit Gesundheit 0 bis 100, nicht krank, nicht erschöpft; die erste Zufallsreihe bleibt unberührt', () => {
  for (const seed of SEEDS) {
    const s = createState(seed);
    for (const n of s.npcs) assert.ok(n.gesund.wert >= 0 && n.gesund.wert <= 100 && n.gesund.krank === null && n.gesund.erschoepft === 0, `${n.name}`);
    assert.equal(JSON.stringify(s), JSON.stringify(createState(seed)), 'deterministisch');
  }
});

test('Erschöpfung steigt bei der Arbeit und fällt im Schlaf', () => {
  const { s, mara, otto } = scene();
  mara.action = 'work'; mara.arrived = true; otto.action = 'sleep'; otto.arrived = true; otto.gesund.erschoepft = 40;
  hours(s, 6);
  assert.ok(mara.gesund.erschoepft >= 25, `Mara ${mara.gesund.erschoepft}`); assert.ok(otto.gesund.erschoepft < 25, `Otto ${otto.gesund.erschoepft}`);
  assert.equal(leistung(mara), 1); mara.gesund.erschoepft = ERSCHOEPFT_AB; assert.ok(leistung(mara) < 1);
});

test('Völlige Erschöpfung: Ereignis mit Ursache, daraus Krankheit, daraus die Lehre, sich nicht zu überarbeiten', () => {
  const { s, mara } = scene();
  mara.action = 'work'; mara.arrived = true; mara.lastActionEvent = s.nextEventId; mara.gesund.erschoepft = ERSCHOEPFT_AB - 1;
  for (let i = 0; i < 60 && !istKrank(mara); i++) { mara.action = 'work'; mara.arrived = true; hours(s, 1); }
  const ex = s.events.find((e) => e.type === 'erschoepft' && e.actor === 'Mara'), ill = s.events.find((e) => e.type === 'krank' && e.actor === 'Mara');
  assert.ok(ex && ill && ex.reason, 'erschöpft und krank');
  assert.equal(ill.cause, ex.id, 'die Krankheit folgt aus der Erschöpfung');
  const lesson = findLesson(mara, 'ueberarbeitung', 'arbeit');
  assert.ok(lesson && lesson.weight > 0 && /überarbeiten/.test(lesson.text));
  assert.ok(s.events.some((e) => e.type === 'lektion' && e.actor === 'Mara' && e.cause === ill.id), 'Lektion mit Ursache');
  clean(ex.text); clean(ex.reason); clean(ill.reason);
  // die Lehre dämpft den Arbeitsdrang
  const o = npc(s, 'Otto'); o.gesund.krank = null; s.t = 65 * DAY + 10 * 60; mara.gesund.krank = null; mara.gesund.erschoepft = 0; o.gesund.erschoepft = 0;
  const before = { w: score(s, mara).work, o: score(s, o).work };
  assert.ok(before.w > 0);
  mara.lessons = mara.lessons.filter((l) => l.kind !== 'ueberarbeitung'); const without = score(s, mara).work;
  assert.ok(without > before.w, `mit Lehre weniger Lust: ${before.w} gegen ${without}`);
});

test('Krankheit: wer krank ist, bleibt zu Hause (schlafen steigt, arbeiten und plaudern fallen) und arbeitet weniger', () => {
  const { s, mara } = scene(); s.t = 65 * DAY + 10 * 60; mara.needs.energy = 90;
  const gesund = score(s, mara); makeSick(s, mara);
  const krank = score(s, mara);
  assert.ok(krank.sleep > gesund.sleep + 0.3 && krank.work < gesund.work * 0.5 && krank.social <= gesund.social * 0.6, JSON.stringify({ gesund, krank }));
  assert.equal(leistung(mara), 0.5);
  assert.ok(gesundFaktor(mara) > 1 && gesundFaktor(mara) <= 1.5);
  const t = { ...gesund }; gesundheitBias(s, mara, t); assert.ok(t.sleep > gesund.sleep);
});

test('Genesung nach einigen Tagen mit Ereignis und Ursache', () => {
  const { s, mara } = scene();
  mara.gesund.krank = null; // erst echte Krankheit über die Nacht
  makeSick(s, mara, 2.2);
  const kid = mara.gesund.krank.event;
  s.events.push({ id: kid, t: s.t, type: 'krank', actor: 'Mara', reason: 'x', text: 'x', cause: null, about: null });
  for (let d = 0; d < 3; d++) { s.t += DAY; gesundheitDaily(s); }
  assert.ok(!istKrank(mara), 'nach drei Tagen gesund');
  const g = s.events.find((e) => e.type === 'gesund' && e.actor === 'Mara');
  assert.ok(g && g.cause === kid && g.reason && /Tagen/.test(g.reason)); clean(g.reason);
});

test('Ansteckung im Gespräch: ein Kranker steckt Gesprächspartner an, aber nie mehr als ein Drittel zugleich', () => {
  const { s, mara, otto, jonas, ilka } = scene();
  makeSick(s, mara, 50);
  for (const o of [otto, jonas, ilka]) { o.x = mara.x + 10; o.y = mara.y; o.lastTalk = { Mara: s.t }; }
  let maxSick = 0;
  for (let i = 0; i < 300; i++) { for (const o of [otto, jonas, ilka]) o.lastTalk.Mara = s.t + 30; mara.gesund.krank.rest = 50; hours(s, 1); maxSick = Math.max(maxSick, kranke(s).length); }
  const ev = s.events.find((e) => e.type === 'krank' && e.about === 'Mara');
  assert.ok(ev && /angesteckt/.test(ev.reason) && ev.cause === mara.gesund.krank.event, 'angesteckt, mit Ursache');
  assert.ok(maxSick <= Math.floor(s.npcs.length / 3), `höchstens ein Drittel: ${maxSick} von ${s.npcs.length}`); clean(ev.reason);
});

test('Pflege: ein Freund besucht den Kranken, pflegt ihn, beschleunigt die Genesung, stärkt die Beziehung und bekommt einen guten Ruf', () => {
  const { s, mara, otto } = scene(); s.t = 66 * DAY + 11 * 60;
  bond(mara, otto, { affection: 70 }); for (const n of s.npcs) if (n !== mara && n !== otto) { getRelation(n.rel, 'Mara').affection = 0; getRelation(mara.rel, n.name).affection = 0; }
  makeSick(s, otto, 6); const kid = otto.gesund.krank.event;
  const aff = peekRelation(otto.rel, 'Mara').affection;
  // Der Wunsch zu pflegen kommt nur tagsüber (8–19 Uhr), mit Wahrscheinlichkeit 0,3 je Stunde und bei ausgeruhtem, satten Besuch; sechs Stunden reichten in rund jedem achten Lauf nicht. Gewartet wird daher bis zu drei Tage (Krankheit: sechs Tage).
  for (let i = 0; i < 3 * DAY && !s.events.some((e) => e.type === 'pflege'); i++) { advance(s, 1); otto.gesund.krank && (otto.gesund.krank.event = kid); }
  const p = s.events.find((e) => e.type === 'pflege');
  assert.ok(p, 'es wird gepflegt'); assert.equal(p.actor, 'Mara'); assert.equal(p.about, 'Otto'); assert.equal(p.cause, kid);
  assert.ok(p.reason.includes('Otto')); clean(p.reason); clean(p.text);
  assert.ok(otto.gesund.krank.rest < 6 && otto.gesund.krank.pflege === 1, `Genesung beschleunigt: ${otto.gesund.krank.rest}`);
  assert.ok(peekRelation(otto.rel, 'Mara').affection > aff, 'Zuneigung wächst');
  assert.ok(otto.feelings.dankbarkeit > 20 && otto.feelCause.dankbarkeit.about === 'Mara');
  assert.ok(otto.mem.episodes.some((e) => e.kind === 'pflege' && e.dim === 'grosszuegig' && e.event === p.id), 'Erinnerung mit Ruf-Dimension');
  assert.notEqual(mara.action, 'pflege', 'der Besuch ist zu Ende'); assert.equal(mara.pflegeBei, null);
});

test('Wer sich nicht mag, pflegt nicht; Kinder pflegen nicht; wer selbst krank ist, auch nicht', () => {
  const { s, mara, otto } = scene(); s.t = 66 * DAY + 11 * 60;
  for (const n of s.npcs) { getRelation(n.rel, 'Otto').affection = 5; }
  makeSick(s, otto, 6); hours(s, 8);
  assert.ok(!typesOf(s).includes('pflege') && s.npcs.every((n) => !n.pflegeBei), 'niemand mag Otto genug');
  bond(mara, otto, { affection: 70 }); makeSick(s, mara, 6); mara.gesund.krank.pfleger = null; otto.gesund.krank.pfleger = null;
  hours(s, 10);
  assert.ok(s.npcs.every((n) => n.pflegeBei == null || !n.gesund.krank), 'Kranke pflegen nicht');
});

test('Gesundheit wirkt nur mild auf den Tod im Alter', () => {
  const n = { gesund: { wert: 100, krank: null } }, kr = { gesund: { wert: 30, krank: { schwere: 3 } } };
  assert.ok(gesundFaktor(n) >= 0.85 && gesundFaktor(kr) <= 1.5 && gesundFaktor(kr) > gesundFaktor(n));
  assert.ok(hazard(75) * gesundFaktor(kr) < 1.5 * hazard(75) + 1e-9);
});

test('Speichern: Fassung 14, Rundreise läuft gleich weiter, ein alter Stand (Fassung 12) bekommt Standardwerte', () => {
  assert.ok(SAVE_VERSION >= 14); // die Fassung wächst mit späteren Etappen
  const s = createState(2); advance(s, 12 * DAY);
  const back = deserialize(serialize(s)); advance(s, 6 * DAY); advance(back, 6 * DAY);
  assert.equal(JSON.stringify(back), JSON.stringify(s), 'Rundreise');
  const old = JSON.parse(serialize(createState(4)));
  old.version = 12;
  for (const n of old.state.npcs) { delete n.gesund; delete n.beruf; delete n.tierliebe; delete n.pflegeBei; delete n.pflegeAt; delete n.pflegeMin; }
  delete old.state.tiere; delete old.state.tierStats; delete old.state.gesundStats; delete old.state.berufStats; delete old.state.beruf;
  const loaded = deserialize(JSON.stringify(old));
  for (const n of loaded.npcs) assert.ok(n.gesund && n.gesund.krank === null && n.beruf && n.beruf.stufe >= 0 && n.tierliebe >= 0, n.name);
  assert.deepEqual(loaded.tiere, []); advance(loaded, 5 * DAY);
});

test('Dorfläufe (120 Tage, Startzahlen 1–6): in jedem Dorf Krankheit und Genesung, Pflege in mindestens vier, nie mehr als ein Drittel zugleich krank; Ursachenketten', () => {
  const worlds = SEEDS.map((seed) => { const worst = { v: 0 }; return { s: run(seed, 120, (st) => { worst.v = Math.max(worst.v, kranke(st).length / st.npcs.length); }), worst }; });
  const stats = worlds.map(({ s }) => ({ krank: s.gesundStats?.krank ?? 0, gesund: s.gesundStats?.gesund ?? 0, pflege: s.gesundStats?.pflege ?? 0 }));
  console.log('Gesundheit je Startzahl:', JSON.stringify(stats));
  stats.forEach((x, i) => assert.ok(x.krank >= 1 && x.gesund >= 1, `Startzahl ${SEEDS[i]}: krank ${x.krank}, gesund ${x.gesund}`));
  // Anteil über den breiten Satz (Startzahlen 1–24), Schranke wie vorher 4 von 6: gemessen 1,00 ± 0,04 (Pflege je Dorf 18,5 ± 1,4).
  const pflege = breit(120).map((kz) => kz.stats.gesundStats?.pflege ?? 0);
  assert.ok(pflege.filter((x) => x >= 1).length / pflege.length >= 4 / 6, `Pflege: ${pflege}`);
  worlds.forEach(({ worst }, i) => assert.ok(worst.v <= 1 / 3 + 1e-9, `Startzahl ${SEEDS[i]}: Anteil Kranker ${worst.v}`));
  for (const { s } of worlds) for (const e of s.events.filter((x) => ['krank', 'gesund', 'pflege', 'erschoepft'].includes(x.type))) {
    assert.ok(e.actor && e.reason, e.type); clean(e.text); clean(e.reason);
    if (e.type === 'gesund' || e.type === 'pflege') assert.ok(e.cause != null, `${e.type} hat eine Ursache`);
    if (e.cause != null && e.type !== 'krank') assert.ok(findEvent(s, e.cause) || s.events.length >= 1990, `Ursache von ${e.type} lässt sich auflösen`);
  }
});

test('Deterministisch: gleiche Startzahl, gleicher Verlauf', () => {
  const a = createState(5), b = createState(5); advance(a, 75 * DAY); advance(b, 75 * DAY);
  assert.equal(JSON.stringify(a.gesundStats), JSON.stringify(b.gesundStats)); assert.equal(JSON.stringify(a.npcs.map((n) => n.gesund)), JSON.stringify(b.npcs.map((n) => n.gesund)));
  assert.ok(HOMES.length >= 12 && clone(a).npcs.length === a.npcs.length && causeChain(a, a.events.at(-1).id).length >= 1);
});

test('Mit weniger als drei Bewohnern friert die Erschöpfung nicht ein (Obergrenze mindestens 1)', () => {
  const { s, mara, otto } = scene();
  s.npcs = [mara, otto]; mara.action = 'work'; mara.arrived = true;
  hours(s, 6);
  assert.ok(mara.gesund.erschoepft >= 25, `Mara ${mara.gesund.erschoepft}`);
});
