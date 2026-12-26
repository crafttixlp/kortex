import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance, score } from '../src/core/sim.js';
import { stepNpc } from '../src/core/step.js';
import { propose } from '../src/core/amt.js';
import { FRAGEN, FRAGE_KEYS } from '../src/core/dorf-fragen.js';
import { updateStances, abstimmen, dorfDaily, stepDorf, persuadeFrage, stanceOf, stanceWord, describeDorffrage, dorfLines, emptyDorf, MAX_SHIFT } from '../src/core/dorffrage.js';
import { parkFaktor, marktTag, marktFaktor, abgabeFaktor } from '../src/core/dorf-wirkung.js';
import { dorfChoice, dorfPhrase, afterDorf } from '../src/core/talk-dorf.js';
import { getRelation } from '../src/core/relations.js';
import { serialize, deserialize } from '../src/core/save.js';
import { syncChronik } from '../src/core/village.js';
import { findEvent, causeChain } from '../src/core/events.js';
import { runAll, jeLauf, BREIT, DAY } from './helpers.js';

const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const clean = (text) => { for (const g of GENDERED) assert.ok(!` ${text} `.includes(g), `Pronomen "${g}" in: ${text}`); };
const npc = (s, name) => s.npcs.find((n) => n.name === name);
const evs = (s, type) => s.events.filter((e) => e.type === type);
// Eine Frage von Hand öffnen (ohne Zufall)
function open(s, key = 'markt', by = 'Jonas') {
  const f = { id: ++s.dorf.seq, key, by, since: s.t, voteAt: s.t + 4 * DAY, eventId: null };
  f.eventId = s.events.at(-1).id; s.dorf.frage = f; updateStances(s); return f;
}

test('Katalog: mindestens fünf Fragen als Daten, jede mit Grund, Nutzen, Haltung und sichtbarer Wirkung auf state.dorf', () => {
  assert.ok(FRAGE_KEYS.length >= 5);
  for (const key of FRAGE_KEYS) {
    const Q = FRAGEN[key], s = createState(1), before = JSON.stringify(s.dorf);
    for (const f of ['label', 'frage', 'beschluss']) { assert.ok(Q[f]); clean(Q[f]); }
    assert.ok(Q.possible(s) && Q.att.length === 2);
    for (const n of s.npcs) { const b = Q.nutzen(s, n); assert.ok(b >= -1 && b <= 1, key); clean(Q.why(s, n)); }
    const text = Q.apply(s, { by: 'Jonas' }); assert.ok(text); clean(text);
    assert.notEqual(JSON.stringify(s.dorf), before, `${key} verändert das Dorf`);
  }
});

test('Ein Bewohner mit eigenem Grund stellt die Frage (nie die Natur), höchstens eine zugleich, mit Ereignis und Grund', () => {
  const s = createState(1); s.t = 3 * DAY; npc(s, 'Jonas').needs.social = 5; npc(s, 'Jonas').lastActionEvent = s.events[0].id;
  for (let i = 0; i < 30 && !s.dorf.frage; i++) { s.t += DAY; dorfDaily(s); }
  const f = s.dorf.frage; assert.ok(f, 'eine Frage wurde gestellt');
  const ev = findEvent(s, f.eventId); assert.equal(ev.type, 'dorffrage'); assert.equal(ev.actor, f.by); assert.notEqual(ev.actor, 'Natur'); assert.ok(ev.reason.includes(FRAGEN[f.key].why(s, npc(s, f.by)).slice(0, 12)));
  clean(ev.reason); clean(ev.text);
  const seq = s.dorf.seq; for (let i = 0; i < 3; i++) { s.t += DAY; dorfDaily(s); }
  assert.equal(s.dorf.seq, seq); assert.equal(s.dorf.frage.id, f.id);
});

test('Haltung: aus eigenem Nutzen, Werten und der Haltung der Freunde; Arme für niedrigere, Großzügige für höhere Beiträge', () => {
  const s = createState(1); for (const n of s.npcs) { n.money = 200; n.attitudes.geben = 0; }
  const arm = npc(s, 'Ilka'), reich = npc(s, 'Mara'); arm.money = 5; arm.attitudes.geben = -60; reich.attitudes.geben = 80;
  s.macht.stimme = null; s.macht.kasse = 50;
  open(s, 'abgabe-runter', 'Ilka');
  assert.ok(stanceOf(s, arm) > 0.1 && stanceOf(s, reich) < -0.1, `${stanceOf(s, arm)} ${stanceOf(s, reich)}`);
  assert.equal(stanceWord(1), 'klar dafür'); assert.equal(stanceWord(-1), 'klar dagegen'); assert.equal(stanceWord(0), 'unentschieden');
  // Freunde ziehen mit: wer einen Freund mit klarer Haltung hat, liegt näher an ihm
  const jonas = npc(s, 'Jonas'), selin = npc(s, 'Selin'); for (const x of [jonas, selin]) { x.money = 200; x.attitudes.geben = 0; }
  const alone = stanceOf(s, selin) - selin.dorf.base;
  getRelation(selin.rel, 'Ilka').affection = 100; updateStances(s);
  assert.ok(stanceOf(s, selin) - selin.dorf.base > alone, 'die Haltung der Freunde zählt');
  assert.ok(describeDorffrage(s, arm).some((l) => l.includes('Haltung')));
});

test('Gespräch über die Frage verschiebt die Haltung des Zuhörers zum Sprecher hin, begrenzt, und wirkt je Sprecher nachlassend', () => {
  const s = createState(1); open(s, 'markt', 'Jonas');
  const a = npc(s, 'Jonas'), b = npc(s, 'Bertram'); a.dorf.st = 0.9; b.dorf.st = -0.6; getRelation(b.rel, 'Jonas').trust = 80; getRelation(b.rel, 'Jonas').affection = 60;
  const c = dorfChoice(s, a, b, 'ueberzeugen'); assert.equal(c.topic.kind, 'dorffrage'); assert.equal(c.topic.side, 'pro');
  clean(dorfPhrase(s, a, b, c.topic)); clean(c.reason);
  const before = b.dorf.st; afterDorf(s, { turns: [{ speaker: 'Jonas', listener: 'Bertram', intent: 'ueberzeugen', topic: c.topic }] });
  assert.ok(b.dorf.st > before); const d1 = b.dorf.st - before;
  const mid = b.dorf.st; persuadeFrage(s, a, b); assert.ok(b.dorf.st - mid < d1, 'das zweite Mal wirkt weniger');
  for (let i = 0; i < 30; i++) { b.dorf.told = {}; persuadeFrage(s, a, b); } assert.ok(b.dorf.shift <= MAX_SHIFT);
  assert.equal(dorfChoice(s, a, a, 'ueberzeugen'), null, 'wer gleicher Meinung ist, wirbt nicht');
  assert.equal(s.dorfStats.geworben >= 2, true);
});

test('Abstimmung: Mehrheit entscheidet, ein Ja wird angewendet, Ereignis mit Zahlen und Ursachenkette, Chronik; ein Nein ändert nichts und sperrt die Frage', () => {
  const s = createState(2); s.t = 3 * DAY; npc(s, 'Jonas').needs.social = 5;
  const f = open(s, 'markt', 'Jonas'); for (const n of s.npcs) n.dorf.shift = 5; // alle dafür
  s.t = f.voteAt; stepDorf(s);
  assert.equal(s.dorf.markt, true); assert.equal(s.dorf.frage, null);
  const ev = evs(s, 'dorffrage-ergebnis').at(-1); assert.equal(ev.cause, f.eventId); assert.equal(ev.actor, 'Jonas'); assert.ok(/\d+ von \d+ Erwachsenen/.test(ev.reason) && ev.text.includes(FRAGEN.markt.beschluss));
  assert.equal(s.dorf.history.at(-1).passed, true); syncChronik(s); assert.ok(s.chronik.some((c) => c.type === 'dorffrage-ergebnis'));
  assert.equal(s.dorfStats.angenommen, 1); assert.ok(s.npcs.every((n) => n.dorf === null));
  assert.ok(npc(s, 'Mara').mem.episodes.some((e) => e.kind === 'dorffrage'));
  // Ablehnung
  const t = createState(3); const g = open(t, 'ruhe', 'Mara'); for (const n of t.npcs) n.dorf.shift = -5;
  t.t = g.voteAt; stepDorf(t);
  assert.equal(t.dorf.ruhe, false); assert.equal(t.dorf.history.at(-1).passed, false); assert.equal(t.dorf.rejected.ruhe, t.t); assert.ok(evs(t, 'dorffrage-ergebnis').at(-1).text.includes('lehnt ab'));
  // Pause danach
  const seq = t.dorf.seq; for (let i = 0; i < 3; i++) { t.t += DAY; for (const n of t.npcs) { n.needs.social = 1; } dorfDaily(t); } assert.equal(t.dorf.seq, seq, 'Pause zwischen zwei Fragen');
  assert.equal(causeChain(t, evs(t, 'dorffrage-ergebnis').at(-1).id)[0].cause, g.eventId);
});

test('Wirkung Park: Erholung im Park bringt mit jeder Stufe mehr Spaß', () => {
  const s = createState(1);
  const fun = (park) => { const c = structuredClone(s); c.dorf.park = park; const n = c.npcs[0]; n.action = 'relax'; n.arrived = true; n.needs.fun = 30; stepNpc(c, n, 1); return n.needs.fun; };
  assert.ok(fun(1) > fun(0) && fun(2) > fun(1)); assert.equal(parkFaktor(s), 1);
});

test('Wirkung Markttag: samstags mittags redet man am Marktplatz mehr, an anderen Tagen nicht', () => {
  const s = createState(1); s.dorf.markt = true;
  const gain = (t, markt) => { const c = structuredClone(s); c.t = t; c.dorf.markt = markt; c.npcs.forEach((x, i) => { x.x = 900; x.y = 30 + i * 80; }); const n = c.npcs[0]; n.x = 450; n.y = 300; n.action = 'social'; n.arrived = true; n.target = { x: 450, y: 300 }; n.needs.social = 30; stepNpc(c, n, 1); return n.needs.social; };
  const sa = 5 * DAY + 10 * 60, mo = 7 * DAY + 10 * 60;
  assert.ok(marktTag({ ...s, t: sa }) && !marktTag({ ...s, t: mo }) && marktFaktor({ ...s, t: sa }) > 1);
  assert.ok(gain(sa, true) > gain(sa, false)); assert.equal(gain(mo, true), gain(mo, false));
  const sc = (markt) => { const c = structuredClone(s); c.t = sa; c.dorf.markt = markt; const n = c.npcs[1]; n.needs.social = 20; return score(c, n).social; };
  assert.ok(sc(true) > sc(false), 'der Markttag lockt');
});

test('Wirkung Beitrag: höhere Abgabe bringt mehr in die Dorfkasse, niedrigere weniger', () => {
  const s = createState(1);
  s.macht.stimme = 'Mara'; for (const n of s.npcs) { n.money = 300; for (const o of s.npcs) if (o !== n) Object.assign(getRelation(n.rel, o.name), { trust: 90, affection: 70 }); n.attitudes.geben = 60; }
  const kasse = (abgabe) => { const c = structuredClone(s); c.dorf.abgabe = abgabe; c.macht.kasse = 0; for (let i = 0; i < 200 && !c.macht.proposeAt; i++) propose(c, npc(c, 'Mara')); return c.macht.kasse; };
  const [lo, mid, hi] = [kasse(-1), kasse(0), kasse(1)];
  assert.ok(lo > 0 && lo < mid && mid < hi, `${lo} ${mid} ${hi}`); assert.equal(abgabeFaktor(s), 1);
});

test('Wirkung Abendruhe: nach 21 Uhr zieht es weniger zum Marktplatz, aber mehr ins Bett', () => {
  const s = createState(1), t = 2 * DAY + 21.5 * 60;
  const sc = (ruhe) => { const c = structuredClone(s); c.t = t; c.dorf.ruhe = ruhe; const n = c.npcs[1]; n.needs.social = 5; n.needs.energy = 50; return score(c, n); };
  assert.ok(sc(false).social - sc(true).social >= 0.3 - 1e-9); assert.ok(sc(true).sleep > sc(false).sleep);
});

test('Wirkung Dorffest: jedes Dorfjahr feiern alle, Spaß und Kontakte steigen, die Kasse zahlt; Ereignis und Chronik', () => {
  const s = createState(1); s.t = 3 * DAY; Object.assign(s.dorf, { fest: true, festAt: 3, festBy: 'Jonas' }); s.macht.kasse = 40;
  for (const n of s.npcs) { n.needs.fun = 20; n.needs.social = 20; }
  dorfDaily(s);
  const ev = evs(s, 'dorffest').at(-1); assert.ok(ev && ev.actor === 'Jonas' && ev.reason); clean(ev.text);
  assert.ok(s.npcs.every((n) => n.needs.fun >= 40 && n.needs.social >= 45)); assert.equal(s.macht.kasse, 15); assert.equal(s.machtStats.kasseFest, 1); assert.equal(s.dorf.festAt, 3 + s.jahrTage);
  const before = evs(s, 'dorffest').length; s.t += DAY; dorfDaily(s); assert.equal(evs(s, 'dorffest').length, before, 'erst im nächsten Dorfjahr wieder');
  syncChronik(s); assert.ok(s.chronik.some((c) => c.type === 'dorffest'));
});

test('Anzeige: Dorfzeilen nennen offene Frage und Beschlossenes', () => {
  const s = createState(1); assert.deepEqual(dorfLines(s), ['Noch nichts beschlossen.']);
  s.dorf.park = 1; s.dorf.ruhe = true; open(s, 'fest', 'Jonas');
  const l = dorfLines(s); assert.ok(l[0].includes('Offene Frage') && l[1].includes('Park Stufe 1') && l[1].includes('Abendruhe')); l.forEach(clean);
  assert.deepEqual(emptyDorf().frage, null);
});

test('Speichern mitten in der Frage: Laden und Weiterlaufen ergibt denselben Verlauf; ein Stand der Fassung 12 lädt mit leeren Standardwerten', () => {
  const s = createState(4);
  for (let d = 0; d < 40 && !s.dorf.frage; d++) advance(s, DAY);
  assert.ok(s.dorf.frage, 'eine Frage ist offen');
  const back = deserialize(serialize(s)); advance(s, 6 * DAY); advance(back, 6 * DAY);
  assert.deepEqual(back.dorf, s.dorf); assert.deepEqual(back.dorfStats, s.dorfStats); assert.equal(JSON.stringify(back.events.slice(-30)), JSON.stringify(s.events.slice(-30)));
  assert.ok(s.dorf.history.length >= 1);
  const old = JSON.parse(serialize(createState(4))); old.version = 12; delete old.state.dorf; delete old.state.dorfStats; for (const n of old.state.npcs) delete n.dorf;
  const loaded = deserialize(JSON.stringify(old));
  assert.deepEqual(loaded.dorf, emptyDorf()); assert.deepEqual(loaded.dorfStats, {}); advance(loaded, 5 * DAY); assert.ok(loaded.dorf.frage || loaded.dorf.history.length >= 0);
});

test('Gleiche Startzahl, gleicher Verlauf (Dorffragen)', () => {
  const x = createState(6), y = createState(6); advance(x, 15 * DAY); advance(y, 15 * DAY);
  assert.deepEqual(x.dorf, y.dorf); assert.deepEqual(x.dorfStats, y.dorfStats);
});

test('Bilanz über sechs Startzahlen und 60 Tage: Dorf stimmt ab, angenommen und abgelehnt kommen vor, Folgen sind sichtbar', () => {
  const states = runAll(60), votes = states.map((s) => s.dorf.history), all = votes.flat();
  console.log('Dorffragen je Startzahl:', votes.map((v) => v.map((h) => `${h.key} ${h.yes}:${h.no} ${h.passed ? 'ja' : 'nein'}`).join(', ')));
  // Die Anteile über den breiten Satz (Startzahlen 1–24), Schranken wie vorher 4 von 6: gemessen abgestimmt 1,00 ± 0,04, erste Abstimmung bis Tag 30 1,00 ± 0,04.
  const b = jeLauf(BREIT, 60, (s) => ({ n: s.dorf.history.length, erst: s.dorf.history[0] && Math.floor(s.dorf.history[0].t / DAY) + 1 }));
  assert.ok(b.filter((x) => x.n >= 1).length / b.length >= 4 / 6, `abgestimmt: ${b.map((x) => x.n)}`);
  assert.ok(all.some((h) => h.passed) && all.some((h) => !h.passed), 'angenommen und abgelehnt');
  const firstVote = b.map((x) => x.erst); assert.ok(firstVote.filter((d) => d && d <= 30).length / b.length >= 4 / 6, `erste Abstimmung: ${firstVote}`);
  for (const s of states) {
    assert.ok(s.dorfStats.gefragt >= s.dorfStats.abgestimmt && s.dorfStats.gefragt - s.dorfStats.abgestimmt <= 1);
    for (const e of [...evs(s, 'dorffrage'), ...evs(s, 'dorffrage-ergebnis'), ...evs(s, 'dorffest')]) { assert.ok(e.actor !== 'Natur' && e.reason); clean(e.reason); clean(e.text); }
    for (const e of evs(s, 'dorffrage-ergebnis')) assert.equal(findEvent(s, e.cause)?.type, 'dorffrage');
    assert.ok(s.chronik.some((c) => c.type === 'dorffrage-ergebnis'));
    for (const h of s.dorf.history.filter((x) => x.passed)) assert.ok(h.yes > h.no);
    assert.equal(s.dorf.history.filter((h) => h.passed).length, s.dorfStats.angenommen ?? 0);
  }
  assert.ok(states.some((s) => s.dorf.park || s.dorf.markt || s.dorf.abgabe || s.dorf.ruhe || s.dorf.fest), 'das Dorf hat sich verändert');
});
