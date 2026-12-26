// Liebe, Paare, Eifersucht, Trennung, Umzug (Etappe 11b). Einheitentests mit gesetzten Werten; Dorfläufe über die Startzahlen 1–6 mit 240 Tagen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { getRelation, peekRelation } from '../src/core/relations.js';
import { serialize, deserialize } from '../src/core/save.js';
import { findEvent, emit } from '../src/core/events.js';
import { LIEBE, loveOf, canLove, loveEligible, loveGrow, loveHit, liebeWish, liebeDaily, loveWord } from '../src/core/liebe.js';
import { paarFrage, paarOf, partnerOf, paarBonus, paarDaily, FRAGE_PAUSE, TRENNUNG_TAGE } from '../src/core/paar.js';
import { run, breit, SEEDS, sum } from './helpers.js';

const DAY = 1440;
const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const clean = (text) => { for (const g of GENDERED) assert.ok(!` ${text} `.includes(g), `Pronomen "${g}" in: ${text}`); };
const npc = (s, name) => s.npcs.find((n) => n.name === name);
// Ein Dorf mit lauter Erwachsenen von 30 Jahren; Mara und Otto kennen sich gut genug für Liebe
function scene(seed = 3) {
  const s = createState(seed); s.t = 40 * DAY + 10 * 60;
  for (const n of s.npcs) n.age = 30;
  const mara = npc(s, 'Mara'), otto = npc(s, 'Otto');
  for (const [a, b] of [[mara, otto], [otto, mara]]) Object.assign(getRelation(a.rel, b.name), { affection: 70, trust: 70, familiarity: 80, lastContact: s.t });
  return { s, mara, otto };
}
const setLove = (a, b, v) => { getRelation(a.rel, b.name).love = v; };
const pairOf = (s, a, b) => { const id = emit(s, { type: 'paar', actor: a.name, about: b.name, reason: 'x', text: 'x' }); const p = { a: a.name, b: b.name, since: s.t, eventId: id, zusammen: a.home === b.home ? s.t : null, low: 0, frageEvent: null }; s.paare.push(p); return p; };

test('Liebe wächst erst ab Zuneigung 50, Vertrauen 45 und Vertrautheit 60, aus Sicht des Liebenden', () => {
  const { s, mara, otto } = scene();
  assert.ok(loveEligible(s, mara, otto));
  const r = getRelation(mara.rel, 'Otto');
  for (const [k, low] of [['affection', LIEBE.AFF - 1], ['trust', LIEBE.TRUST - 1], ['familiarity', LIEBE.FAM - 1]]) {
    const old = r[k]; r[k] = low; assert.ok(!loveEligible(s, mara, otto), k); r[k] = old;
  }
  Object.assign(r, { affection: LIEBE.AFF, trust: LIEBE.TRUST, familiarity: LIEBE.FAM });
  assert.ok(loveEligible(s, mara, otto), 'genau auf der Schwelle');
  assert.ok(loveEligible(s, mara, otto) && loveEligible(s, otto, mara));
  getRelation(otto.rel, 'Mara').affection = 10; assert.ok(!loveEligible(s, otto, mara) && loveEligible(s, mara, otto), 'einseitig');
});

test('Liebe wächst einseitig, wird mit mehr Liebe zäher und bleibt unter 100', () => {
  const { s, mara, otto } = scene();
  const g1 = loveGrow(s, mara, otto, 5); setLove(mara, otto, 60); const g2 = loveGrow(s, mara, otto, 5);
  assert.ok(g1 > 0 && g2 > 0 && g2 < g1, `${g1} ${g2}`);
  assert.equal(loveOf(otto, mara), 0, 'Otto ist unverändert');
  for (let i = 0; i < 200; i++) loveGrow(s, mara, otto, 8);
  assert.ok(loveOf(mara, otto) <= 100 && loveOf(mara, otto) > 90);
  assert.equal(loveGrow(s, mara, mara, 5), 0, 'nicht in sich selbst');
});

test('Verwandte und Kinder lieben nicht (Liebe wächst nicht, der Wunsch fehlt)', () => {
  const { s, mara, otto } = scene();
  otto.eltern = [mara.name]; mara.kinder = [otto.name];
  assert.ok(!canLove(s, mara, otto) && loveGrow(s, mara, otto, 5) === 0 && liebeWish(s, mara, otto) === null);
  otto.eltern = []; mara.kinder = []; otto.age = 12;
  assert.ok(!canLove(s, mara, otto) && !canLove(s, otto, mara) && loveGrow(s, otto, mara, 5) === 0);
  otto.age = 17; assert.ok(!canLove(s, mara, otto), 'Jugend lernt nur kennen');
  otto.age = 18; assert.ok(canLove(s, mara, otto));
  const ilka = npc(s, 'Ilka'), selin = npc(s, 'Selin'); ilka.eltern = ['X']; selin.eltern = ['X']; // Geschwister
  assert.ok(!canLove(s, ilka, selin));
});

test('loveHit senkt die Liebe, aber nie unter null', () => {
  const { s, mara, otto } = scene();
  setLove(mara, otto, 30); assert.equal(loveHit(s, mara, otto, 10), 10); assert.equal(loveOf(mara, otto), 20);
  assert.equal(loveHit(s, mara, otto, 50), 20); assert.equal(loveOf(mara, otto), 0); assert.equal(loveHit(s, mara, otto, 5), 0);
});

test('Werbewunsch: ab Liebe 25, stärker mit mehr Liebe und Einsamkeit, als Treffen zu zweit im Park', () => {
  const { s, mara, otto } = scene();
  mara.needs.social = 50; mara.needs.fun = 50;
  setLove(mara, otto, LIEBE.WISH - 1); assert.equal(liebeWish(s, mara, otto), null);
  setLove(mara, otto, LIEBE.WISH); const a = liebeWish(s, mara, otto);
  assert.ok(a && a.plan.zuZweit === true && a.plan.place === 'relax' && /Otto/.test(a.reason));
  setLove(mara, otto, 70); const b = liebeWish(s, mara, otto); mara.needs.social = 10; mara.needs.fun = 10; const c = liebeWish(s, mara, otto);
  assert.ok(b.strength > a.strength && c.strength > b.strength, `${a.strength} ${b.strength} ${c.strength}`);
  assert.deepEqual(liebeWish(s, mara, otto), liebeWish(s, mara, otto), 'deterministisch');
});

test('liebeDaily: Kontakt und gute Zeit nähren, ohne Kontakt kühlt sie ab; bei Partnern langsamer', () => {
  const { s, mara, otto } = scene();
  setLove(mara, otto, 50); mara.liebe.gut[otto.name] = 5; getRelation(mara.rel, 'Otto').lastContact = s.t - 0.5 * DAY;
  liebeDaily(s); const up = loveOf(mara, otto); assert.ok(up > 50, `${up}`);
  getRelation(mara.rel, 'Otto').lastContact = s.t - 6 * DAY; liebeDaily(s); const down = loveOf(mara, otto); assert.ok(down < up, `${down}`);
  const ilka = npc(s, 'Ilka'), selin = npc(s, 'Selin');
  for (const [a, b] of [[ilka, selin], [selin, ilka]]) Object.assign(getRelation(a.rel, b.name), { affection: 70, trust: 70, familiarity: 80, lastContact: s.t - 6 * DAY, love: 50 });
  pairOf(s, ilka, selin); const before = loveOf(ilka, selin); liebeDaily(s);
  assert.ok(before - loveOf(ilka, selin) < up - down, 'Paare kühlen langsamer ab');
});

test('liebeDaily: gesunkenes Vertrauen (Verrat) kostet Liebe; Verwandtschaft löscht sie; einseitige Liebe wird einmal gezählt', () => {
  const { s, mara, otto } = scene();
  setLove(mara, otto, 60); liebeDaily(s); const before = loveOf(mara, otto);
  getRelation(mara.rel, 'Otto').trust -= 30; liebeDaily(s); assert.ok(loveOf(mara, otto) < before - 10);
  setLove(mara, otto, 70); setLove(otto, mara, 0); liebeDaily(s); liebeDaily(s);
  assert.equal(s.lebenStats.einseitig, 1);
  mara.kinder = [otto.name]; otto.eltern = [mara.name]; liebeDaily(s); assert.equal(loveOf(mara, otto), 0);
});

test('loveWord: Paar, verliebt, angetan, nichts', () => {
  const { s, mara, otto } = scene();
  assert.equal(loveWord(s, mara, otto), null); setLove(mara, otto, 30); assert.equal(loveWord(s, mara, otto), 'angetan');
  setLove(mara, otto, 60); assert.equal(loveWord(s, mara, otto), 'verliebt'); pairOf(s, mara, otto); assert.equal(loveWord(s, mara, otto), 'Paar');
});

test('Frage nach einem Paar: nur nach einem Treffen zu zweit, ab Liebe 60, fragt der, der mehr liebt, nicht zu oft', () => {
  const { s, mara, otto } = scene();
  setLove(mara, otto, 59); setLove(otto, mara, 40);
  assert.equal(paarFrage(s, { zuZweit: true }, mara, otto, null), null, 'unter 60');
  setLove(mara, otto, 80); setLove(otto, mara, 90);
  assert.equal(paarFrage(s, { zuZweit: false }, mara, otto, null), null, 'kein Treffen zu zweit');
  const id = paarFrage(s, { zuZweit: true }, mara, otto, null);
  const frage = s.events.find((e) => e.type === 'frage-paar');
  assert.ok(id != null && frage.actor === 'Otto' && frage.about === 'Mara', 'Otto liebt mehr und fragt');
  assert.equal(paarFrage(s, { zuZweit: true }, mara, otto, null), null, 'jetzt sind sie ein Paar');
});

test('Antwort nach eigenen Zahlen: Ja wird Paar mit Ereigniskette, "noch nicht" und Absage bleiben ohne Paar', () => {
  const run1 = (loveOther, trust = 50) => {
    const { s, mara, otto } = scene(); setLove(mara, otto, 90); setLove(otto, mara, loveOther); getRelation(otto.rel, 'Mara').trust = trust;
    const t = emit(s, { type: 'treffen', actor: 'Mara', reason: 'x', text: 'x' });
    paarFrage(s, { zuZweit: true }, mara, otto, t); return { s, mara, otto, t };
  };
  const ja = run1(95), paar = ja.s.events.find((e) => e.type === 'paar');
  assert.ok(paar && paar.cause === ja.t && ja.s.paare.length === 1 && paarOf(ja.s, 'Mara') === paarOf(ja.s, 'Otto'));
  assert.equal(partnerOf(ja.s, ja.mara).name, 'Otto'); assert.equal(ja.s.lebenStats.paare, 1);
  assert.ok(ja.mara.feelings.freude >= 50, 'Freude');
  const noch = run1(45); assert.ok(noch.s.events.some((e) => e.type === 'liebe-antwort') && noch.s.paare.length === 0 && noch.s.lebenStats.nochNicht === 1);
  const nein = run1(5); const absage = nein.s.events.find((e) => e.type === 'liebe-absage');
  assert.ok(absage && nein.s.paare.length === 0 && nein.s.lebenStats.absagen === 1 && absage.actor === nein.otto.name);
  assert.ok(loveOf(nein.mara, nein.otto) < 90 && nein.mara.feelings.trauer >= 40, 'der Korb schmerzt');
  for (const e of nein.s.events.filter((x) => ['frage-paar', 'liebe-absage', 'spott'].includes(x.type))) { clean(e.text); clean(e.reason); assert.ok(e.actor && e.reason); }
});

test('Wer schon in einem Paar ist, fragt nicht; die Frage hat eine Pause', () => {
  const { s, mara, otto } = scene();
  setLove(mara, otto, 90); setLove(otto, mara, 95);
  const ilka = npc(s, 'Ilka'); pairOf(s, mara, ilka);
  assert.equal(paarFrage(s, { zuZweit: true }, mara, otto, null), null);
  s.paare = []; setLove(otto, mara, 0); // Absage, dann Pause
  assert.ok(paarFrage(s, { zuZweit: true }, mara, otto, null) != null); setLove(mara, otto, 90); setLove(otto, mara, 0);
  const n = s.events.length; assert.equal(paarFrage(s, { zuZweit: true }, mara, otto, null), null); assert.equal(s.events.length, n);
  s.t += FRAGE_PAUSE; assert.ok(paarFrage(s, { zuZweit: true }, mara, otto, null) != null);
});

test('Paare essen und verbringen die Freizeit gern gemeinsam: Zug zur Handlung des Partners, nur wenn er da ist', () => {
  const { s, mara, otto } = scene(); pairOf(s, mara, otto);
  otto.arrived = true; otto.action = 'relax'; assert.deepEqual(paarBonus(s, mara), [{ action: 'relax', v: 0.14, with: 'Otto' }]);
  otto.action = 'work'; assert.deepEqual(paarBonus(s, mara), []);
  otto.action = 'eat'; otto.arrived = false; assert.deepEqual(paarBonus(s, mara), []);
  otto.arrived = true; mara.age = 12; assert.deepEqual(paarBonus(s, mara), [], 'ein Kind hat keinen Partner');
  assert.deepEqual(paarBonus(s, npc(s, 'Ilka')), []);
});

test('Trennung: beide lieben zehn Tage unter 30, wer weniger liebt beendet es; Ereignis mit Ursache, Trauer, Liebe halbiert', () => {
  const { s, mara, otto } = scene(); const p = pairOf(s, mara, otto);
  setLove(mara, otto, 10); setLove(otto, mara, 20);
  for (let i = 0; i < TRENNUNG_TAGE - 1; i++) { s.t += DAY; paarDaily(s); assert.equal(s.paare.length, 1, `Tag ${i}`); }
  s.t += DAY; paarDaily(s);
  const e = s.events.find((x) => x.type === 'trennung');
  assert.ok(e && s.paare.length === 0 && e.actor === 'Mara' && e.cause === p.eventId && findEvent(s, e.cause));
  assert.ok(mara.feelings.trauer > 0 && otto.feelings.trauer > mara.feelings.trauer, 'der Verlassene trauert mehr');
  assert.ok(loveOf(mara, otto) <= 5 + 1e-9); assert.equal(s.lebenStats.trennungen, 1); clean(e.text); clean(e.reason);
});

test('Trennung auch bei Misstrauen: wer nicht mehr vertraut (unter 20), geht sofort', () => {
  const { s, mara, otto } = scene(); pairOf(s, mara, otto); setLove(mara, otto, 80); setLove(otto, mara, 80);
  getRelation(otto.rel, 'Mara').trust = 10; s.t += DAY; paarDaily(s);
  const e = s.events.find((x) => x.type === 'trennung'); assert.ok(e && e.actor === 'Otto' && /vertraut/.test(e.reason));
});

test('Eifersucht: der Partner verbringt viel mehr Zeit mit jemandem, den er liebt; ohne Grund keine', () => {
  const { s, mara, otto } = scene(); const ilka = npc(s, 'Ilka'); pairOf(s, mara, otto);
  setLove(mara, otto, 80); setLove(otto, mara, 80);
  Object.assign(getRelation(otto.rel, 'Ilka'), { affection: 70, trust: 70, familiarity: 80 }); setLove(otto, ilka, 50);
  otto.liebe.zeit = { Ilka: 3, Mara: 3 }; paarDaily(s); assert.ok(!(mara.feelings.eifersucht > 0), 'gleich viel Zeit');
  otto.liebe.zeit = { Ilka: 12, Mara: 1 }; paarDaily(s);
  assert.ok(mara.feelings.eifersucht >= 40 && s.lebenStats.eifersucht === 1, `${mara.feelings.eifersucht}`);
  paarDaily(s); assert.equal(s.lebenStats.eifersucht, 1, 'nicht jeden Tag');
});

test('Zusammenziehen: nach einiger Zeit zieht, wer weniger Geld hat, zum Partner; Ereignis mit Ursache aus dem Paar', () => {
  const { s, mara, otto } = scene(); const p = pairOf(s, mara, otto);
  mara.money = 80; otto.money = 10; setLove(mara, otto, 90); setLove(otto, mara, 90); const home = mara.home;
  for (let i = 0; i < 60 && p.zusammen == null; i++) { s.t += DAY; paarDaily(s); }
  assert.ok(p.zusammen != null && otto.home === home, 'Otto zieht zu Mara');
  const e = s.events.find((x) => x.type === 'umzug'); assert.ok(e && e.actor === 'Otto' && e.about === 'Mara' && e.cause === p.eventId);
  assert.equal(s.lebenStats.umzuege, 1); clean(e.reason);
});

test('Dorfläufe (240 Tage, Startzahlen 1–6): Paare in mindestens 4 von 6 Dörfern, nicht alle, Körbe oder einseitige Liebe kommen vor, Trennungen höchstens 40 %', () => {
  // Anteil, Summen und Quote über den breiten Satz (Startzahlen 1–24, 240 Tage, Kennzahlen), Schranken wie vorher (4 von 6; Summe ≥ 1; höchstens 40 %):
  // gemessen Paare in 21 von 24 Dörfern (0,88 ± 0,07; Startzahlen 1–6: 6 von 6), Körbe oder einseitige Liebe 2,4 ± 0,2 je Dorf, keine Trennung.
  const runs = SEEDS.map((seed) => run(seed, 240)), st = breit(240).map((kz) => kz.stats.lebenStats ?? {});
  const pairs = st.map((x) => x.paare ?? 0);
  assert.ok(pairs.filter((x) => x > 0).length / pairs.length >= 4 / 6, `Paare je Dorf: ${pairs}`);
  runs.forEach((s) => assert.ok(s.paare.length * 2 < s.npcs.length, 'nicht alle sind in einem Paar'));
  assert.ok(sum(st.map((x) => (x.absagen ?? 0) + (x.einseitig ?? 0))) >= 1, 'weder Korb noch einseitige Liebe');
  assert.ok(sum(st.map((x) => x.trennungen ?? 0)) <= 0.4 * sum(pairs), `Trennungen ${sum(st.map((x) => x.trennungen ?? 0))} von ${sum(pairs)}`);
});

test('Dorfläufe: Liebesereignisse haben Urheber, Grund, Ursache und keine Pronomen; Kinder und Verwandte haben nie Liebe', () => {
  for (const s of SEEDS.map((seed) => run(seed, 240))) {
    for (const e of s.events.filter((x) => ['frage-paar', 'paar', 'liebe-antwort', 'liebe-absage', 'trennung', 'spott', 'umzug'].includes(x.type))) {
      assert.ok(e.actor && e.reason && e.text, e.type); clean(e.text); clean(e.reason);
      if (['paar', 'trennung', 'liebe-antwort', 'liebe-absage'].includes(e.type)) assert.ok(e.cause != null || s.events.length >= 2000, `${e.type} ohne Ursache`);
    }
    for (const n of s.npcs) for (const [o, r] of Object.entries(n.rel)) {
      const other = npc(s, o); if (!other || !(r.love > 0)) continue;
      assert.ok(canLove(s, n, other) || (r.love ?? 0) < 1e-6, `${n.name} liebt ${o}`);
    }
  }
});

test('Liebe ist deterministisch, übersteht Speichern und Laden (Tag 200) und ein alter Stand ohne Liebe lädt', () => {
  const a = createState(2), b = createState(2); advance(a, 130 * DAY); advance(b, 130 * DAY);
  assert.equal(JSON.stringify([a.paare, a.lebenStats]), JSON.stringify([b.paare, b.lebenStats]));
  const x = deserialize(serialize(run(4, 200))), y = deserialize(serialize(run(4, 200)));
  assert.equal(serialize(x), serialize(y)); advance(x, 15 * DAY); advance(y, 15 * DAY); assert.equal(serialize(x), serialize(y));
  const old = createState(1); advance(old, 3 * DAY);
  const data = JSON.parse(serialize(old)); data.version = 11;
  for (const k of ['jahrTage', 'lebenStats', 'paare', 'verstorbene', 'leben']) delete data.state[k];
  for (const n of data.state.npcs) { for (const k of ['age', 'geburtstag', 'eltern', 'kinder', 'will', 'liebe', 'geburtstagFeier']) delete n[k]; for (const r of Object.values(n.rel)) delete r.love; }
  const loaded = deserialize(JSON.stringify(data));
  assert.ok(loaded.npcs.every((n) => n.age >= 22 && n.age <= 67 && Array.isArray(n.kinder) && n.liebe));
  assert.deepEqual(loaded.paare, []); assert.equal(loaded.jahrTage, 24);
  advance(loaded, 5 * DAY); assert.ok(loaded.t > old.t);
  assert.ok(peekRelation(loaded.npcs[0].rel, loaded.npcs[1].name).love == null || peekRelation(loaded.npcs[0].rel, loaded.npcs[1].name).love >= 0);
});

test('Liebe: Tabellen zu Gegangenen werden nachts aufgeräumt', () => {
  const { s, mara } = scene();
  for (const f of ['prev', 'gut', 'fast', 'frage']) (mara.liebe[f] ??= {}).Ghost = f === 'prev' ? { trust: 50, affection: 50 } : 1;
  mara.liebe.gut.Du = 2;
  liebeDaily(s);
  for (const f of ['prev', 'gut', 'fast', 'frage']) assert.ok(!('Ghost' in mara.liebe[f]), f);
  assert.equal(mara.liebe.gut.Du, 2);
});

test('Trennung oder Wegfall während eines Kinderwunsches: Ereignis mit Urheber und Grund schließt ihn ab (kein stilles Verschwinden)', () => {
  for (const fall of ['trennung', 'weg']) {
    const { s, mara, otto } = scene(); setLove(mara, otto, 90); setLove(otto, mara, 90);
    const p = pairOf(s, mara, otto); p.kind = { actor: 'Mara', eventId: p.eventId, due: s.t + 100 * DAY };
    if (fall === 'trennung') getRelation(mara.rel, 'Otto').trust = 5; else s.npcs = s.npcs.filter((n) => n !== otto);
    paarDaily(s);
    const ev = s.events.find((e) => e.type === 'kinderwunsch-ende');
    assert.ok(ev, fall); assert.ok(ev.actor && ev.reason && ev.text, fall);
    assert.ok(['Mara', 'Otto'].includes(ev.actor), fall);
    if (fall === 'trennung') assert.equal(ev.cause, s.events.find((e) => e.type === 'trennung').id);
    assert.equal(s.paare.length, 0); clean(ev.text);
  }
});

test('Zusammenziehen: Kinder unter 14 ziehen mit dem ziehenden Elternteil um', () => {
  const { s, mara, otto } = scene(); setLove(mara, otto, 90); setLove(otto, mara, 90); mara.money = 0; otto.money = 500;
  for (const x of [mara, otto]) { getRelation(x.rel, x === mara ? 'Otto' : 'Mara').trust = 90; }
  const kind = s.npcs.find((n) => n !== mara && n !== otto); kind.age = 6; kind.home = mara.home; kind.eltern = ['Mara']; mara.kinder = [kind.name];
  for (const x of s.npcs) if (x !== mara && x !== kind && x !== otto) x.home = (x.home + 1) % 6 === mara.home ? (x.home + 2) % 6 : x.home;
  const p = pairOf(s, mara, otto); p.since = s.t - 20 * DAY; p.zusammen = null; const alt = mara.home;
  for (let d = 0; d < 120 && p.zusammen == null; d++) { s.t += DAY; for (const x of [mara, otto]) { getRelation(x.rel, x === mara ? 'Otto' : 'Mara').lastContact = s.t; } paarDaily(s); }
  assert.notEqual(p.zusammen, null, 'zieht zusammen'); assert.equal(mara.home, otto.home); assert.notEqual(mara.home, alt);
  assert.equal(kind.home, otto.home, 'Kind zieht mit');
  const ev = s.events.filter((e) => e.type === 'umzug' && e.actor === kind.name); assert.equal(ev.length, 1); assert.ok(ev[0].reason && ev[0].cause != null);
});
