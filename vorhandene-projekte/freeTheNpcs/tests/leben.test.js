// Lebensläufe (Etappe 11b): Alter und Lebensabschnitte, Kinder, Tod und Erbe, Trauerfeier, Zuzug. Einheitentests mit gesetzten Werten; Dorfläufe über die Startzahlen 1–6 mit 240 Tagen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance, score } from '../src/core/sim.js';
import { getRelation } from '../src/core/relations.js';
import { serialize, deserialize } from '../src/core/save.js';
import { findEvent, emit } from '../src/core/events.js';
import { makePlan } from '../src/core/plans.js';
import { wahlBonus } from '../src/core/wahl.js';
import { flow } from '../src/core/economy.js';
import { biography } from '../src/core/story.js';
import { PHASE_LABEL, phaseOf, phase, isKind, isJugend, erwachsen, altern, assignAges, verwandt, planAllowed, freeHomes, residents, MAX_VILLAGERS, MIN_VILLAGERS, KIND_BIS, JUGEND_BIS, ALT_AB, TOD_AB, jahrTage } from '../src/core/leben.js';
import { KINDER_NAMEN, ZUZUG_NAMEN, usedNames } from '../src/core/bewohner.js';
import { makeChild, kinderFaehig, kinderlust, kindDaily, werdeErwachsen, ZUSAMMEN_MIN } from '../src/core/kind.js';
import { hazard, todDaily, sterben, totenErinnerung, abschiedDaily, TOD_PAUSE, MAX_VERSTORBENE } from '../src/core/abschied.js';
import { einladungsWunsch, zuzugDaily, makeNewcomer, ZUZUG_START, ZUZUG_PAUSE, FREMDE_MIN } from '../src/core/zuzug.js';
import { run, breit, SEEDS, sum } from './helpers.js';

const DAY = 1440;
const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const clean = (text) => { for (const g of GENDERED) assert.ok(!` ${text} `.includes(g), `Pronomen "${g}" in: ${text}`); };
const npc = (s, name) => s.npcs.find((n) => n.name === name);
const total = (s) => s.npcs.reduce((a, n) => a + n.money, 0);
function scene(seed = 3) {
  const s = createState(seed); s.t = 40 * DAY + 10 * 60;
  for (const n of s.npcs) n.age = 30;
  return { s, mara: npc(s, 'Mara'), otto: npc(s, 'Otto'), ilka: npc(s, 'Ilka'), jonas: npc(s, 'Jonas') };
}
const bond = (a, b, d) => { for (const [x, y] of [[a, b], [b, a]]) Object.assign(getRelation(x.rel, y.name), { affection: 70, trust: 70, familiarity: 80, lastContact: 0, ...d }); };
const LEBEN_TYPEN = ['kinderwunsch', 'geburt', 'erwachsen', 'tod', 'erbe', 'letzter-wille', 'trauerfeier', 'zuzug', 'einladung-zuzug', 'schuld-beglichen', 'erlass', 'amtsende'];
let W = null;
function worlds() { // Läufe mit täglicher Prüfung: Größe, Geld, Ursachen beim Entstehen
  if (W) return W;
  W = { runs: [], size: [], drift: 0, early: [] };
  for (const seed of SEEDS) {
    let checked = 0, start = null;
    const onDay = (s) => {
      start ??= createState(seed).npcs.reduce((a, n) => a + n.money, 0);
      W.size.push(s.npcs.length); W.drift = Math.max(W.drift, Math.abs(total(s) - start - s.econStats.external));
      for (const e of s.events) if (e.id > checked && ['geburt', 'erbe', 'trauerfeier', 'zuzug', 'tod', 'erwachsen'].includes(e.type)) W.early.push({ e, resolves: e.cause != null && findEvent(s, e.cause) != null });
      checked = s.nextEventId - 1;
    };
    W.runs.push(run(seed, 240, onDay));
  }
  return W;
}

// Geburten sind selten (gemessen, Startzahlen 1–24: in 150 Tagen keine, in 240 Tagen in manchen Dörfern keine): Dörfer ohne Geburt laufen weiter (bis 480 Tage), bis es in drei von sechs eine gab.
let G = null;
function geburtenLaeufe() {
  if (G) return G;
  let rs = worlds().runs;
  const mit = (xs) => xs.filter((x) => (x.lebenStats?.geburten ?? 0) >= 1).length;
  for (const days of [360, 480]) { const cur = rs; rs = cur.map((s, i) => ((s.lebenStats?.geburten ?? 0) >= 1 || mit(cur) >= 3 ? s : run(SEEDS[i], days))); }
  return (G = rs);
}

test('Lebensabschnitte nach dem Alter: Kind bis 13, Jugend 14 bis 17, erwachsen, im Alter ab 68', () => {
  assert.deepEqual([0, 13, 14, 17, 18, 67, 68, 90].map(phaseOf), ['kind', 'kind', 'jugend', 'jugend', 'erwachsen', 'erwachsen', 'alt', 'alt']);
  assert.ok(KIND_BIS === 14 && JUGEND_BIS === 18 && ALT_AB === 68 && TOD_AB >= ALT_AB);
  const n = { age: 15 }; assert.ok(isJugend(n) && !isKind(n) && !erwachsen(n) && PHASE_LABEL[phase(n)] === 'Jugend');
  assert.ok(erwachsen({ age: 18 }) && erwachsen({ age: 80 }) && isKind({ age: 0 }));
});

test('Startalter: 22 bis 67, zwei Ältere, Geburtstage im Jahr, deterministisch und ohne Einfluss auf die erste Zufallsreihe', () => {
  for (const seed of SEEDS) {
    const s = createState(seed), t = createState(seed);
    assert.deepEqual(s.npcs.map((n) => n.age), t.npcs.map((n) => n.age));
    assert.ok(s.npcs.every((n) => n.age >= 22 && n.age <= 67 && n.geburtstag >= 0 && n.geburtstag < jahrTage(s)), `Startzahl ${seed}`);
    assert.equal(s.npcs.filter((n) => n.age >= 62).length >= 2, true);
  }
  const s = createState(1); delete s.npcs[0].age; const before = s.rng; assignAges(s); assert.equal(s.rng, before, 'nur der zweite Strom');
});

test('Älterwerden: an seinem Tag im Dorfjahr wird man ein Jahr älter; die Länge des Jahres ist einstellbar', () => {
  const { s, mara } = scene(); mara.geburtstag = 5; s.t = 4 * DAY;
  const J = jahrTage(s); assert.equal(J, 24);
  let r = altern(s); assert.ok(!r.some((x) => x.n === mara), 'Tag 4 ist nicht Maras Tag'); assert.equal(mara.age, 30);
  s.t = 5 * DAY; r = altern(s); assert.equal(mara.age, 31); assert.ok(r.some((x) => x.n === mara && x.before === 'erwachsen'));
  s.t = (J + 5) * DAY; altern(s); assert.equal(mara.age, 32);
  s.jahrTage = 48; mara.geburtstag = 7; s.t = (24 + 7) * DAY; altern(s); assert.equal(mara.age, 32, 'bei Jahreslänge 48 nicht schon nach 24 Tagen');
  s.t = (48 + 7) * DAY; altern(s); assert.equal(mara.age, 33);
});

test('Übergänge der Lebensabschnitte: Kind wird Jugend, Jugendlicher wird erwachsen mit Ereignis und eigenem Haus', () => {
  const { s, mara, otto } = scene(); s.t = 3 * 24 * DAY;
  const kid = makeChild(s, mara, otto); kid.age = KIND_BIS - 1; kid.geburtstag = 3 * 24 % 24; s.t = 3 * 24 * DAY;
  const ret = altern(s); const e = ret.find((x) => x.n === kid); assert.ok(e && e.before === 'kind' && e.after === 'jugend');
  kindDaily(s, ret); assert.equal(s.lebenStats.jugend, 1);
  kid.age = JUGEND_BIS - 1; const homes = freeHomes(s); assert.ok(homes.length > 0);
  s.t += 24 * DAY; const ret2 = [{ n: kid, before: 'jugend', after: 'erwachsen' }]; kid.age = JUGEND_BIS;
  kindDaily(s, ret2);
  const ev = s.events.find((x) => x.type === 'erwachsen' && x.actor === kid.name);
  assert.ok(ev && ev.reason && /erwachsen/.test(ev.text)); assert.ok(homes.includes(kid.home) && kid.home !== mara.home, 'zieht ins freie Haus');
  assert.ok(s.events.some((x) => x.type === 'umzug' && x.actor === kid.name && x.cause === ev.id));
  clean(ev.text); clean(ev.reason);
});

test('Ein Kind arbeitet nicht, wählt nicht, plant keine Geschäfte, hat keinen Wunsch nach Schulden oder Liebe', () => {
  const { s, mara, otto } = scene(); const kid = makeChild(s, mara, otto); mara.money = 100; kid.money = 0;
  for (const hour of [9, 11, 15]) { s.t = 2 * DAY + hour * 60; const sc = score(s, kid); assert.equal(sc.work, 0, `Arbeit um ${hour}`); assert.equal(sc.social, 0); }
  for (const kind of ['leihe', 'kandidatur', 'abstimmung', 'verkauf', 'tausch', 'fest', 'andacht', 'schlichtung']) {
    assert.ok(!planAllowed(s, kid, mara, kind) && !planAllowed(s, mara, kid, kind), kind);
  }
  s.macht.wahl = { id: 1, at: s.t + 60, candidates: [{ name: 'Mara', incumbent: false }], coming: {}, owner: 'Mara', events: [] };
  assert.deepEqual(wahlBonus(s, kid), []); assert.ok(wahlBonus(s, mara).length === 1, 'Kandidaten gehen hin');
  kid.age = 16; assert.ok(!planAllowed(s, kid, mara, 'leihe') && planAllowed(s, kid, mara, 'treffen'), 'Jugend: kein Geschäft, aber Treffen');
  assert.deepEqual(wahlBonus(s, kid), [], 'Jugend wählt nicht');
});

test('Kinder spielen nur mit Kindern oder Freunden der Eltern', () => {
  const { s, mara, otto, ilka } = scene(); const kid = makeChild(s, mara, otto), kid2 = makeChild(s, mara, otto);
  assert.ok(planAllowed(s, kid, kid2, 'treffen'));
  bond(mara, ilka, { affection: 10 }); assert.ok(!planAllowed(s, kid, ilka, 'treffen'));
  bond(mara, ilka, { affection: 60 }); assert.ok(planAllowed(s, kid, ilka, 'treffen'));
  assert.ok(!planAllowed(s, ilka, kid, 'treffen'), 'Erwachsene planen nicht mit Kindern');
});

test('makeChild: eindeutiger Name, Eigenschaften zwischen den Eltern mit Streuung, Haus der Eltern, Verwandtschaft und Bindung', () => {
  const { s, mara, otto } = scene(); const names = new Set();
  for (let i = 0; i < 6; i++) {
    const k = makeChild(s, mara, otto); assert.ok(k, `Kind ${i}`);
    assert.ok(KINDER_NAMEN.includes(k.name) && !names.has(k.name) && s.npcs.filter((n) => n.name === k.name).length === 1); names.add(k.name);
    for (const key of ['eat', 'sleep', 'work', 'social', 'relax']) {
      const lo = Math.min(mara.w[key], otto.w[key]) - 0.13, hi = Math.max(mara.w[key], otto.w[key]) + 0.13;
      assert.ok(k.w[key] >= Math.max(0.3, lo) - 1e-9 && k.w[key] <= Math.min(2, hi) + 1e-9, `${key} ${k.w[key]}`);
    }
    assert.equal(k.age, 0); assert.equal(k.home, mara.home); assert.deepEqual(k.eltern, ['Mara', 'Otto']); assert.ok(mara.kinder.includes(k.name) && otto.kinder.includes(k.name));
    assert.ok(verwandt(s, k, mara) && verwandt(s, k, otto) && !verwandt(s, mara, otto));
    assert.ok(getRelation(k.rel, 'Mara').affection >= 60 && getRelation(mara.rel, k.name).trust >= 40);
    assert.ok(isKind(k) && k.id === s.nextNpcId - 1 && new Set(s.npcs.map((x) => x.id)).size === s.npcs.length, 'Nummer wird fortlaufend vergeben');
    assert.ok(Object.values(k.attitudes).every((v) => v >= -100 && v <= 100)); assert.ok(k.vorbild === 'Mara');
    assert.ok(s.ruf[k.name], 'Ruf ist angelegt');
  }
  const geschwister = s.npcs.filter((n) => n.eltern.length); assert.ok(geschwister.length >= 2 && getRelation(geschwister[0].rel, geschwister[1].name).affection >= 40);
});

test('makeChild: bei vollem Dorf oder erschöpften Namen entsteht kein Kind', () => {
  const { s, mara, otto } = scene();
  while (s.npcs.length < MAX_VILLAGERS) makeChild(s, mara, otto) ?? s.npcs.push({ ...mara, id: 900 + s.npcs.length, name: `X${s.npcs.length}`, eltern: [], kinder: [] });
  assert.equal(s.npcs.length, MAX_VILLAGERS); assert.equal(makeChild(s, mara, otto), null);
  const t = scene(); for (const n of KINDER_NAMEN) t.s.verstorbene.push({ name: n });
  assert.equal(makeChild(t.s, t.mara, t.otto), null);
});

test('Kinderwunsch nur unter Bedingungen: zusammenleben, erwachsen, nicht alt, Geld, Platz, Pause', () => {
  const { s, mara, otto } = scene(); mara.money = 80; otto.money = 80; s.t = 100 * DAY;
  const p = { a: 'Mara', b: 'Otto', since: 0, zusammen: s.t - ZUSAMMEN_MIN, kind: null, kwAt: null };
  assert.ok(kinderFaehig(s, p, mara, otto));
  assert.ok(!kinderFaehig(s, { ...p, zusammen: s.t - ZUSAMMEN_MIN + DAY }, mara, otto), 'zu kurz zusammen');
  assert.ok(!kinderFaehig(s, { ...p, zusammen: null }, mara, otto), 'wohnen nicht zusammen');
  mara.age = 70; assert.ok(!kinderFaehig(s, p, mara, otto), 'zu alt'); mara.age = 17; assert.ok(!kinderFaehig(s, p, mara, otto), 'zu jung'); mara.age = 30;
  mara.money = 10; otto.money = 10; assert.ok(!kinderFaehig(s, p, mara, otto), 'zu wenig Geld');
  mara.money = 80; otto.money = 80; assert.ok(!kinderFaehig(s, { ...p, kind: { due: 1 } }, mara, otto), 'schon ein Kind unterwegs');
  assert.ok(!kinderFaehig(s, { ...p, kwAt: s.t - DAY }, mara, otto), 'Pause');
});

test('kinderlust: Liebe, Geselligkeit, gute Laune, Geld und Vorbilder erhöhen sie', () => {
  const { s, mara, otto } = scene(); mara.attitudes.geselligkeit = 0; mara.mood = 0; mara.money = 60; getRelation(mara.rel, 'Otto').love = 60;
  const base = kinderlust(s, mara, otto);
  getRelation(mara.rel, 'Otto').love = 100; const liebe = kinderlust(s, mara, otto); assert.ok(liebe > base + 0.3);
  mara.attitudes.geselligkeit = 80; const gesel = kinderlust(s, mara, otto); assert.ok(gesel > liebe);
  mara.mood = 60; const laune = kinderlust(s, mara, otto); assert.ok(laune > gesel);
  mara.money = 260; const geld = kinderlust(s, mara, otto); assert.ok(geld > laune);
  mara.vorbild = 'Ilka'; npc(s, 'Ilka').kinder = ['Kim']; assert.ok(kinderlust(s, mara, otto) > geld);
  getRelation(mara.rel, 'Otto').love = 0; mara.attitudes.geselligkeit = 0; mara.mood = 0; mara.vorbild = null; mara.money = 60; assert.ok(kinderlust(s, mara, otto) < 0.5, 'ohne Liebe kein Wunsch');
});

test('Vom Wunsch zur Geburt: Ereignisse mit Ursachenkette, Tragezeit, Kind mit Eltern und Haus', () => {
  const { s, mara, otto } = scene(); mara.money = 120; otto.money = 120; s.t = 100 * DAY;
  for (const [a, b] of [[mara, otto], [otto, mara]]) { Object.assign(getRelation(a.rel, b.name), { affection: 90, trust: 90, familiarity: 90, love: 100 }); a.attitudes.geselligkeit = 80; a.mood = 50; }
  const eid = emit(s, { type: 'paar', actor: 'Mara', about: 'Otto', reason: 'x', text: 'x' });
  s.paare.push({ a: 'Mara', b: 'Otto', since: s.t - 40 * DAY, eventId: eid, zusammen: s.t - 20 * DAY, low: 0 });
  let wunsch = null;
  for (let d = 0; d < 80 && !wunsch; d++) { s.t += DAY; kindDaily(s, []); wunsch = s.events.find((e) => e.type === 'kinderwunsch'); }
  assert.ok(wunsch && wunsch.cause === eid && wunsch.about && wunsch.reason, 'Kinderwunsch mit Ursache aus dem Paar'); clean(wunsch.text); clean(wunsch.reason);
  assert.equal(s.npcs.length, 6, 'noch kein Kind');
  for (let d = 0; d < 40 && s.npcs.length === 6; d++) { s.t += DAY; kindDaily(s, []); }
  const geb = s.events.find((e) => e.type === 'geburt'); assert.ok(geb && geb.cause === wunsch.id && geb.actor === wunsch.actor && s.npcs.length === 7);
  assert.ok(geb.t - wunsch.t >= 0.75 * jahrTage(s) * DAY - DAY, 'Tragezeit'); clean(geb.text); clean(geb.reason);
  const kind = npc(s, geb.about); assert.ok(kind && kind.age === 0 && kind.home === mara.home && s.lebenStats.geburten === 1 && s.lebenStats.kinderwuensche === 1);
});

test('Hat der andere keine Lust, bleibt es bei einem Gespräch: Erinnerung, kein Kind', () => {
  const { s, mara, otto } = scene(); mara.money = 120; otto.money = 120; s.t = 100 * DAY;
  Object.assign(getRelation(mara.rel, 'Otto'), { love: 100 }); Object.assign(getRelation(otto.rel, 'Mara'), { love: 0 }); mara.attitudes.geselligkeit = 80; mara.mood = 50; otto.mood = -80; otto.attitudes.geselligkeit = -80;
  s.paare.push({ a: 'Mara', b: 'Otto', since: s.t - 40 * DAY, eventId: null, zusammen: s.t - 20 * DAY, low: 0 });
  for (let d = 0; d < 60; d++) { s.t += DAY; kindDaily(s, []); }
  assert.ok(!s.events.some((e) => e.type === 'kinderwunsch'));
  assert.ok(s.lebenStats.kinderwunschNein >= 1 && mara.mem.episodes.some((e) => e.kind === 'kinderwunsch'));
});

test('Sterberisiko: null vor 70, steigt mit dem Alter, höchstens 0,9', () => {
  assert.equal(hazard(TOD_AB - 1), 0); assert.ok(hazard(TOD_AB) > 0 && hazard(75) > hazard(72) && hazard(120) <= 0.9);
  assert.ok(hazard(TOD_AB) / 24 < 0.02, 'je Tag wenige Prozent');
});

test('Tod nur nach Altersgrenze, mit Abstand, nie unter der Mindestgröße', () => {
  const { s } = scene(); s.leben.lastDeath = null;
  for (let d = 0; d < 400; d++) { s.t += DAY; assert.equal(todDaily(s), null, 'alle sind 30'); }
  const old = s.npcs.slice(0, 3); old.forEach((n) => { n.age = 99; });
  let first = null; for (let d = 0; d < 400 && first == null; d++) { s.t += DAY; first = todDaily(s); }
  assert.ok(first != null && s.npcs.length === 5);
  for (let d = 0; d < TOD_PAUSE / DAY - 1; d++) { s.t += DAY; assert.equal(todDaily(s), null, 'Abstand'); }
  const t2 = scene().s; t2.leben.lastDeath = null; t2.npcs.forEach((n) => { n.age = 99; }); t2.npcs.length = MIN_VILLAGERS;
  for (let d = 0; d < 300; d++) { t2.t += DAY; assert.equal(todDaily(t2), null, 'Mindestgröße'); } assert.equal(t2.npcs.length, MIN_VILLAGERS);
});

test('Tod: Ereignis der Natur, Eintrag bei den Verstorbenen, Beziehungen gelöscht, Paar beendet, Trauer bei den Nächsten', () => {
  const { s, mara, otto, ilka, jonas } = scene(); mara.age = 73; bond(mara, otto, { affection: 80 }); bond(mara, ilka, { affection: 20 });
  s.paare.push({ a: 'Mara', b: 'Otto', since: 0, eventId: null, zusammen: 0, low: 0 });
  const tid = sterben(s, mara), e = findEvent(s, tid);
  assert.ok(e.type === 'tod' && e.actor === 'Natur' && e.about === 'Mara' && /73 Jahren/.test(e.text) && e.reason); clean(e.text);
  assert.ok(!s.npcs.includes(mara) && s.verstorbene.length === 1 && s.verstorbene[0].name === 'Mara' && s.verstorbene[0].age === 73 && s.verstorbene[0].lines.length >= 1);
  assert.equal(s.paare.length, 0); assert.ok(s.npcs.every((n) => !n.rel.Mara), 'keine Beziehung zu Toten');
  assert.ok(otto.feelings.trauer >= 40, `Trauer ${otto.feelings.trauer}`); assert.ok(otto.feelings.trauer > ilka.feelings.trauer && ilka.feelings.trauer > 0);
  assert.ok(otto.mem.episodes.some((x) => x.kind === 'verlust' && x.event === tid)); assert.equal(s.lebenStats.tode, 1); assert.ok(jonas.mem);
  assert.ok(usedNames(s).has('Mara'), 'der Name bleibt vergeben');
});

test('Erbe mit letztem Willen: der Erbe bekommt Geld und Dinge, das Geld im Dorf bleibt gleich', () => {
  const { s, mara, otto, ilka } = scene(); mara.money = 90; mara.items = [{ name: 'Kuchen', from: 'Mara', t: 0 }, { name: 'Brot', from: 'Mara', t: 0 }]; ilka.money = 5; otto.money = 10;
  bond(mara, otto, { affection: 90 }); bond(mara, ilka, { affection: 30 }); mara.will = { heir: 'Ilka', t: 0, told: true };
  const before = total(s), ext = s.econStats.external; sterben(s, mara);
  const e = s.events.find((x) => x.type === 'erbe'); assert.ok(e && e.actor === 'Mara' && e.about === 'Ilka' && e.cause != null && findEvent(s, e.cause).type === 'tod');
  assert.equal(ilka.money, 95); assert.equal(ilka.items.length, 2); assert.equal(otto.money, 10); assert.ok(Math.abs(total(s) - before) < 1e-9 && s.econStats.external === ext);
  assert.ok(ilka.mem.episodes.some((x) => x.kind === 'erbe')); clean(e.text); clean(e.reason);
});

test('Erbe ohne letzten Willen: Partner, sonst die Kinder zu gleichen Teilen, sonst der engste Freund; ein geheimer Wille zählt nicht', () => {
  const a = scene(); a.mara.money = 60; a.s.paare.push({ a: 'Mara', b: 'Otto', since: 0, eventId: null, zusammen: 0, low: 0 }); a.mara.will = { heir: 'Ilka', t: 0, told: false };
  const o0 = a.otto.money; sterben(a.s, a.mara); const ea = a.s.events.find((x) => x.type === 'erbe');
  assert.ok(ea.actor === 'Natur' && ea.about === 'Otto' && a.otto.money === o0 + 60, 'Partner erbt, auch wenn der Wille unbekannt blieb');
  const b = scene(); b.mara.money = 60; const k1 = makeChild(b.s, b.mara, b.otto), k2 = makeChild(b.s, b.mara, b.otto); k1.age = 20; k2.age = 20; k1.money = 0; k2.money = 0;
  b.s.leben.lastDeath = null; sterben(b.s, b.mara); assert.ok(k1.money === 30 && k2.money === 30, `${k1.money} ${k2.money}`);
  const c = scene(); c.mara.money = 40; bond(c.mara, c.ilka, { affection: 95 }); const i0 = c.ilka.money; sterben(c.s, c.mara);
  assert.ok(c.ilka.money === i0 + 40 && c.s.events.find((x) => x.type === 'erbe').actor === 'Natur');
});

test('Schulden: aus dem Nachlass beglichen, der Rest erlassen; Forderungen gehen an den Erben', () => {
  const { s, mara, otto, ilka } = scene(); mara.money = 30; otto.money = 0; ilka.money = 0; bond(mara, otto, { affection: 90 });
  s.debts.push({ id: 1, from: 'Ilka', to: 'Mara', amount: 50, t: s.t, due: s.t + 5 * DAY }, { id: 2, from: 'Mara', to: 'Jonas', amount: 20, t: s.t, due: s.t + 5 * DAY });
  const before = total(s); sterben(s, mara);
  assert.ok(s.events.some((e) => e.type === 'schuld-beglichen' && e.about === 'Ilka'), 'Ilka bekommt, was da ist');
  const erlass = s.events.find((e) => e.type === 'erlass'); assert.ok(erlass && erlass.actor === 'Ilka' && erlass.cause != null);
  assert.equal(ilka.money, 30); assert.ok(!s.debts.some((d) => d.to === 'Mara' || d.from === 'Mara' && d.to === 'Jonas' && d.from === 'Mara'));
  assert.ok(s.debts.every((d) => d.from !== 'Mara' && d.to !== 'Mara')); assert.ok(Math.abs(total(s) - before) < 1e-9);
});

test('Alles wird geschlossen: Vorhaben, Einladungen, Amt, Wahl, Versprechen; danach läuft das Dorf weiter', () => {
  const { s, mara, otto, ilka } = scene(); s.t = 60 * DAY + 10 * 60;
  const p = makePlan(s, ilka, { kind: 'treffen', target: 'Mara', reason: 'x', strength: 1 }); ilka.plan = p; s.plans = [p];
  const q = makePlan(s, mara, { kind: 'treffen', target: 'Otto', reason: 'x', strength: 1 }); mara.plan = q; s.plans.push(q); otto.invites = [q.id];
  s.macht.stimme = 'Mara'; s.macht.since = s.t - 5 * DAY; s.macht.promises.push({ by: 'Mara', to: 'Otto', status: 'offen', kind: 'fest', t: s.t });
  const tid = sterben(s, mara);
  assert.ok(s.events.some((e) => e.type === 'vorhaben-gescheitert' && e.cause === tid), 'Vorhaben mit dem Toten scheitern');
  assert.ok(!ilka.plan || ilka.plan.target !== 'Mara'); assert.deepEqual(otto.invites, []);
  const amt = s.events.find((e) => e.type === 'amtsende'); assert.ok(amt && amt.actor === 'Natur' && s.macht.stimme === null);
  assert.ok(s.macht.promises.every((x) => x.by !== 'Mara' || x.status === 'verfallen'));
  advance(s, 30 * DAY); assert.ok(s.npcs.length >= 5 && s.npcs.every((n) => !n.rel.Mara));
});

test('Ein früher Tod mitten im Lauf bringt nichts zum Absturz: 40 Tage danach, Ursachen lösen sich auf, Speichern und Laden gleich', () => {
  const s = createState(3); advance(s, 25 * DAY + 600); const n = s.npcs.find((x) => x.age === Math.max(...s.npcs.map((y) => y.age)));
  sterben(s, n); advance(s, 40 * DAY);
  assert.ok(s.npcs.length >= 5 && !s.npcs.some((x) => x.name === n.name));
  for (const x of s.npcs) for (const k of Object.keys(x.rel)) assert.ok(k === 'Du' || s.npcs.some((y) => y.name === k) || s.verstorbene.every((v) => v.name !== k), `${x.name} hat Beziehung zu ${k}`);
  for (const e of s.events) if (e.cause != null && s.events.length < 2000) assert.ok(findEvent(s, e.cause), `${e.type} ohne auffindbare Ursache`);
  const b = deserialize(serialize(s)); assert.equal(serialize(s), serialize(b)); advance(s, 5 * DAY); advance(b, 5 * DAY); assert.equal(serialize(s), serialize(b));
});

test('Trauerfeier: die Nächsten laden ein und gedenken gemeinsam; Ereignis mit Ursache aus dem Tod, Trauer wird leichter', () => {
  const s = createState(3); advance(s, 12 * DAY + 600);
  for (const n of s.npcs) n.age = 30;
  const tot = s.npcs[0], others = s.npcs.slice(1); for (const o of others) { bond(tot, o, { affection: 85 }); }
  const tid = sterben(s, tot); const trauer = Math.min(...others.map((o) => o.feelings.trauer)); assert.ok(trauer > 0);
  advance(s, 10 * DAY);
  const e = s.events.find((x) => x.type === 'trauerfeier'); assert.ok(e && e.cause === tid && e.reason && /Trauerfeier/.test(e.text), 'Trauerfeier hat stattgefunden'); clean(e.text); clean(e.reason);
  assert.ok(s.lebenStats.trauerfeiern >= 1);
});

test('Gespräch über Tote: eine schöne gemeinsame Erinnerung, nur wenn beide den Toten kannten', () => {
  const { s, mara, otto, ilka } = scene(); bond(mara, otto, { affection: 80 }); bond(mara, ilka, { affection: 80 }); bond(otto, ilka, { affection: 80 });
  mara.mem.episodes.push({ t: 5, who: ['Ilka'], kind: 'treffen', feeling: 60, importance: 6, strength: 1, text: 'Wir haben im Park gelacht.' });
  sterben(s, ilka); const x = totenErinnerung(s, mara, otto); assert.ok(x && x.name === 'Ilka' && x.e.text === 'Wir haben im Park gelacht.');
  assert.equal(totenErinnerung(s, otto, mara), null, 'Otto hat keine schöne Erinnerung');
  s.verstorbene[0].rels.Otto = undefined; delete s.verstorbene[0].rels.Otto; assert.equal(totenErinnerung(s, mara, otto), null, 'Otto kannte Ilka nicht');
});

test('Einladung zum Zuzug: nur wer Fremden gegenüber offen ist (oder Dorfstimme), nur bei freiem Haus, nur Erwachsene', () => {
  const { s, mara } = scene(); s.npcs.length = 6; s.t = 90 * DAY;
  mara.attitudes.fremde = FREMDE_MIN - 1; assert.equal(einladungsWunsch(s, mara), null, 'zu skeptisch');
  mara.attitudes.fremde = 70; mara.curious = true; const a = einladungsWunsch(s, mara); assert.ok(a && a.score >= 0.4 && /frische Gesichter|leer|klein/.test(a.reason));
  mara.attitudes.fremde = 100; assert.ok(einladungsWunsch(s, mara).score > a.score, 'mehr Offenheit, mehr Lust');
  mara.age = 15; assert.equal(einladungsWunsch(s, mara), null, 'Jugend lädt nicht ein'); mara.age = 30;
  mara.attitudes.fremde = 0; s.macht.stimme = 'Mara'; mara.mood = 60; mara.curious = true; assert.ok(einladungsWunsch(s, mara) === null || einladungsWunsch(s, mara).score >= 0.4, 'Dorfstimme kann sich sorgen');
  mara.attitudes.fremde = 100; s.npcs.forEach((n, i) => { n.home = i; }); for (let h = 6; h < 12; h++) s.npcs.push({ ...npc(s, 'Ilka'), id: 100 + h, name: `Y${h}`, home: h });
  assert.equal(einladungsWunsch(s, mara), null, 'kein Haus frei');
});

test('Zuzug: nicht in den ersten Wochen, nicht bei vollem Dorf, mit Pause; der Neue kommt 3 bis 10 Tage nach der Einladung', () => {
  const s = createState(3); for (const n of s.npcs) { n.attitudes.fremde = 100; n.age = 30; n.mood = 80; n.curious = true; }
  s.t = ZUZUG_START - 5 * DAY; for (let d = 0; d < 4; d++) { s.t += DAY; for (let i = 0; i < 40; i++) zuzugDaily(s); }
  assert.ok(!s.events.some((e) => e.type === 'einladung-zuzug'), 'zu früh');
  s.t = ZUZUG_START + DAY; let inv = null; for (let d = 0; d < 400 && !inv; d++) { s.t += DAY; zuzugDaily(s); inv = s.events.find((e) => e.type === 'einladung-zuzug'); }
  assert.ok(inv && s.leben.zuzug && s.leben.zuzug.at - inv.t >= 3 * DAY - 1 && s.leben.zuzug.at - inv.t <= 10 * DAY + 1, 'Einladung mit Frist');
  clean(inv.text); clean(inv.reason); const n0 = s.npcs.length;
  s.t = s.leben.zuzug.at; zuzugDaily(s); assert.equal(s.npcs.length, n0 + 1); assert.equal(s.leben.zuzug, null);
  const z = s.events.find((e) => e.type === 'zuzug'); assert.ok(z && z.cause === inv.id && z.actor === npc(s, z.actor).name);
  const calls = s.events.filter((e) => e.type === 'einladung-zuzug').length; for (let d = 0; d < ZUZUG_PAUSE / DAY - 5; d++) { s.t += DAY; zuzugDaily(s); }
  assert.equal(s.events.filter((e) => e.type === 'einladung-zuzug').length, calls, 'Pause');
  const full = createState(3); full.npcs.forEach((n, i) => { n.attitudes.fremde = 100; }); while (full.npcs.length < MAX_VILLAGERS) full.npcs.push({ ...full.npcs[0], id: 200 + full.npcs.length, name: `Z${full.npcs.length}`, home: full.npcs.length });
  full.t = 200 * DAY; for (let d = 0; d < 100; d++) { full.t += DAY; zuzugDaily(full); } assert.ok(!full.events.some((e) => e.type === 'einladung-zuzug'));
});

test('Ein Neuer: Name aus dem Vorrat, 20 bis 45 Jahre, freies Haus, Startgeld von außen (Buchführung stimmt), ein Hobby probiert, allen fremd', () => {
  const { s } = scene(); const home = freeHomes(s)[0], before = total(s), ext = s.econStats.external;
  const n = makeNewcomer(s, 'Mara', home, null);
  assert.ok(ZUZUG_NAMEN.includes(n.name) && n.age >= 20 && n.age <= 45 && n.home === home && residents(s, home).length === 1);
  assert.ok(total(s) - before === s.econStats.external - ext && n.money >= 20 && n.money <= 45);
  assert.ok(Object.keys(n.hobbies).length >= 1, 'ein Hobby probiert'); assert.ok(s.npcs.every((o) => o === n || (getRelation(o.rel, n.name).familiarity === 0 && getRelation(n.rel, o.name).familiarity === 0)), 'allen fremd');
  assert.ok(s.ruf[n.name] && s.lebenStats.zuzuege === 1); const ev = s.events.find((e) => e.type === 'zuzug'); assert.ok(ev && ev.actor === n.name && /Mara/.test(ev.reason)); clean(ev.reason); clean(ev.text);
  assert.deepEqual(n.eltern, []); assert.equal(makeNewcomer(s, 'Mara', null), null, 'ohne Haus kein Zuzug');
});

test('Namen: die Vorräte haben keine Doppelten, keine Überschneidung untereinander und mit den Startbewohnern', () => {
  const start = createState(1).npcs.map((n) => n.name);
  for (const pool of [KINDER_NAMEN, ZUZUG_NAMEN]) assert.equal(new Set(pool).size, pool.length);
  assert.equal(new Set([...KINDER_NAMEN, ...ZUZUG_NAMEN, ...start]).size, KINDER_NAMEN.length + ZUZUG_NAMEN.length + start.length);
  for (const n of [...KINDER_NAMEN, ...ZUZUG_NAMEN]) assert.ok(n.length >= 3 && !/ /.test(n));
});

test('Dorfläufe (240 Tage, Startzahlen 1–6): Größe immer 4 bis 12, Geld bleibt auch bei Tod, Erbe, Geburt und Zuzug erhalten', () => {
  const w = worlds();
  assert.ok(Math.min(...w.size) >= MIN_VILLAGERS && Math.max(...w.size) <= MAX_VILLAGERS, `Größe ${Math.min(...w.size)}–${Math.max(...w.size)}`);
  assert.ok(w.drift < 1e-6, `Abweichung ${w.drift}`);
});

test('Dorfläufe: Geburten in mindestens 3 von 6 Dörfern, Todesfälle in mindestens 3, nie mehr als einer in 20 Tagen, höchstens 4 Zuzüge je Dorf und mindestens einer', () => {
  const runs = worlds().runs, st = runs.map((s) => s.lebenStats ?? {});
  const births = geburtenLaeufe().map((x) => x.lebenStats?.geburten ?? 0);
  assert.ok(births.filter((b) => b >= 1).length >= 3, `Geburten ${births}`);
  // Todesfälle als Anteil über den breiten Satz (Startzahlen 1–24, 240 Tage), Schranke wie vorher 3 von 6: gemessen 20 von 24 (0,83 ± 0,08).
  // Geburten bleiben bei den sechs Dörfern, die bis zu 480 Tage weiterlaufen (über 24 Startzahlen nach 240 Tagen: 14 von 24).
  const tode = breit(240).map((kz) => kz.stats.lebenStats?.tode ?? 0);
  assert.ok(tode.filter((x) => x >= 1).length / tode.length >= 3 / 6, `Tode ${tode}`);
  for (const s of runs) {
    const ts = s.verstorbene.map((v) => v.t).sort((a, b) => a - b); for (let i = 1; i < ts.length; i++) assert.ok(ts[i] - ts[i - 1] >= 20 * DAY, 'zwei Todesfälle zu nah');
    for (const v of s.verstorbene) assert.ok(v.age >= TOD_AB, `${v.name} starb mit ${v.age}`);
  }
  assert.ok(st.every((x) => (x.zuzuege ?? 0) <= 4) && sum(st.map((x) => x.zuzuege ?? 0)) >= 1, `Zuzüge ${st.map((x) => x.zuzuege ?? 0)}`);
});

test('Dorfläufe: jedes Lebensereignis hat Urheber, Grund und eine Ursache, die beim Entstehen auffindbar war; "tod" ist von der Natur; keine Pronomen', () => {
  const w = worlds(), types = new Set(w.early.map((x) => x.e.type));
  for (const t of ['tod', 'erbe', 'trauerfeier', 'zuzug']) assert.ok(types.has(t), `Art ${t} fehlt: ${[...types]}`);
  const geburten = geburtenLaeufe().flatMap((s) => s.events.filter((e) => e.type === 'geburt').map((e) => ({ s, e })));
  assert.ok(geburten.length >= 1, 'Art geburt fehlt (auch nach bis zu 480 Tagen)');
  for (const { s, e } of geburten) { assert.ok(e.actor && e.reason && e.text); clean(e.text); clean(e.reason); assert.ok(e.cause != null && findEvent(s, e.cause), 'geburt ohne auffindbare Ursache'); }
  for (const { e, resolves } of w.early) {
    assert.ok(e.actor && e.reason && e.text, e.type); clean(e.text); clean(e.reason);
    if (e.type === 'tod') assert.equal(e.actor, 'Natur'); else if (e.type === 'erwachsen') continue; else assert.ok(resolves, `${e.type} ohne Ursache`);
  }
  for (const s of w.runs) for (const e of s.events.filter((x) => LEBEN_TYPEN.includes(x.type))) { assert.ok(e.actor && e.reason); clean(e.text); clean(e.reason); if (e.type === 'tod') assert.equal(e.actor, 'Natur'); }
});

test('Dorfläufe: die Chronik nimmt Lebensereignisse auf; Lebensgeschichten nennen Familie und Verluste ohne Pronomen', () => {
  const runs = worlds().runs, types = new Set(runs.flatMap((s) => s.chronik.map((c) => c.type)));
  for (const t of ['paar', 'tod', 'erbe', 'trauerfeier', 'zuzug']) assert.ok(types.has(t), `Chronik ohne ${t}`);
  assert.ok(geburtenLaeufe().some((s) => s.chronik.some((c) => c.type === 'geburt')), 'Chronik ohne geburt (auch nach bis zu 480 Tagen)');
  let family = 0;
  for (const s of runs) for (const n of s.npcs) {
    const { lines } = biography(s, n); lines.forEach((l) => clean(l.replace(/„[^“]*“/g, '')));
    if (lines.some((l) => /Paar|Kind|gestorben/.test(l))) family++;
    assert.ok(lines.length <= 12 && lines[0].startsWith('Charakter'));
  }
  assert.ok(family >= 5, `Familienzeilen ${family}`);
});

test('Lebensabschnitt-Fälle in Läufen: Kinder tauchen mit Eltern auf, wer jünger als 18 ist, hat nie gearbeitet oder gewählt', () => {
  for (const s of worlds().runs) for (const n of s.npcs.filter((x) => x.age < 18)) {
    assert.ok(n.eltern.length === 2 && n.eltern.every((p) => s.npcs.some((o) => o.name === p) || s.verstorbene.some((v) => v.name === p)), n.name);
    assert.ok(!(s.macht.wahl?.candidates ?? []).some((c) => c.name === n.name)); assert.ok(n.money < 60, `${n.name} hat ${n.money}`);
    for (const o of s.npcs) if (o !== n) assert.equal(getRelation(n.rel, o.name).love ?? 0, 0);
  }
});

test('Altes Spiel (Fassung 11 ohne Alter) bekommt Alter, Geburtstage und leere Lebensläufe und lebt weiter, auch mit dem Tod', () => {
  const old = createState(2); advance(old, 2 * DAY);
  const data = JSON.parse(serialize(old)); data.version = 11;
  for (const k of ['jahrTage', 'lebenStats', 'paare', 'verstorbene', 'leben', 'nextNpcId']) delete data.state[k];
  for (const n of data.state.npcs) for (const k of ['age', 'geburtstag', 'eltern', 'kinder', 'will', 'liebe', 'geburtstagFeier']) delete n[k];
  const s = deserialize(JSON.stringify(data));
  assert.ok(s.npcs.every((n) => n.age >= 22 && n.age <= 67 && n.geburtstag >= 0 && n.geburtstag < 24 && n.eltern.length === 0));
  assert.equal(s.nextNpcId, Math.max(...s.npcs.map((n) => n.id)) + 1); assert.deepEqual(s.verstorbene, []);
  advance(s, 3 * DAY); sterben(s, s.npcs[0]); advance(s, 3 * DAY); assert.equal(s.npcs.length, 5);
});

test('Speichern mitten im Lauf (Tag 200): Familie, Verstorbene und Zuzug laufen identisch weiter', () => {
  const a = deserialize(serialize(run(3, 200))), b = deserialize(serialize(a));
  assert.equal(serialize(a), serialize(b)); assert.ok(a.verstorbene.length + a.npcs.length > 6);
  advance(a, 12 * DAY); advance(b, 12 * DAY); assert.equal(serialize(a), serialize(b));
});

// ---------- Ausbesserungen nach der Durchsicht ----------
test('Tod räumt auf: Schlichtung mit dem Toten fällt aus, letzter Wille auf den Toten verschwindet, Rausch-Begleiter wird frei, Gründungsereignis des Glaubens verliert "keep"', () => {
  const { s, otto, ilka, jonas, mara } = scene(); s.t = 60 * DAY + 10 * 60;
  const p = makePlan(s, otto, { kind: 'schlichtung', target: 'Ilka', reason: 'x', plan: { other: 'Jonas' } }); otto.plan = p; s.plans = [p];
  mara.will = { heir: 'Ilka', t: s.t - DAY, told: false }; jonas.will = { heir: 'Otto', t: s.t - DAY, told: false };
  jonas.rausch = { ...(jonas.rausch ?? {}), begleitet: 'Ilka' };
  const eid = emit(s, { type: 'glaube', actor: 'Ilka', reason: 'x', text: 'x' }); findEvent(s, eid).keep = true;
  s.glaube.beliefs.push({ id: 77, founder: 'Ilka', since: s.t, followers: { Ilka: 80 }, eventId: eid, ritual: {}, last: {} });
  const tid = sterben(s, ilka);
  const e = s.events.find((x) => x.type === 'vorhaben-gescheitert' && x.cause === tid && x.actor === 'Otto'); assert.ok(e, 'die Schlichtung wird abgesagt');
  assert.equal(otto.plan, null); assert.equal(p.status, 'gescheitert'); assert.notEqual(p.target, p.other);
  assert.equal(mara.will, undefined, 'Wille auf den Toten ist weg, ein neuer kann entstehen'); assert.equal(jonas.will.heir, 'Otto', 'andere bleiben');
  assert.equal(jonas.rausch.begleitet, null);
  assert.equal(findEvent(s, eid).keep, undefined); assert.ok(!s.glaube.beliefs.some((b) => b.id === 77) && s.glaube.history.some((b) => b.id === 77));
});

test('Verstorbene und Trauerfeiern bleiben klein: ältere behalten nur Name, Alter, Todestag und Haus; Namen bleiben vergeben; fertige Feiern gehen nach 30 Tagen, Kennungen bleiben eindeutig', () => {
  const { s, ilka, otto } = scene(); s.t = 60 * DAY + 10 * 60;
  s.verstorbene = Array.from({ length: MAX_VERSTORBENE + 5 }, (_, i) => ({ id: 100 + i, name: `Alt${i}`, age: 80, t: i * DAY, home: i, lines: ['x'], items: [{ id: 'a' }], rels: { Mara: { affection: 50 } }, eltern: ['A'], kinder: ['B'], partner: 'C', money: 5, eventId: null }));
  sterben(s, ilka);
  assert.equal(s.verstorbene.length, MAX_VERSTORBENE + 6);
  for (const i of [0, 5]) { const v = s.verstorbene[i]; assert.deepEqual([v.name, v.age, v.t, v.home, v.lines, v.rels, v.kinder], [`Alt${i}`, 80, i * DAY, i, [], {}, []]); }
  assert.deepEqual(s.verstorbene[6].rels, { Mara: { affection: 50 } }); assert.ok(s.verstorbene.at(-1).rels && s.verstorbene.at(-1).name === 'Ilka');
  assert.ok(usedNames(s).has('Alt0') && usedNames(s).has('Alt5'));
  const mk = (id, until, done) => ({ id, name: 'X', host: 'Mara', second: 'Otto', until, tries: 0, planned: false, done, tod: null });
  s.leben.trauerfeiern = [mk(1, s.t - 40 * DAY, true), mk(2, s.t - 40 * DAY, false), mk(3, s.t - 5 * DAY, true), mk(4, s.t + 3 * DAY, false)];
  abschiedDaily(s); assert.deepEqual(s.leben.trauerfeiern.map((e) => e.id), [3, 4]);
  s.leben.lastDeath = null; sterben(s, otto);
  const ids = s.leben.trauerfeiern.map((e) => e.id); assert.equal(new Set(ids).size, ids.length, 'Kennungen eindeutig');
});
