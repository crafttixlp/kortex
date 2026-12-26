import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import {
  basePrice, askPrice, bidPrice, greed, negotiate, learnLikes, mentionLikes, knownLike, loanDecision, wealthWord, describeMoney, cashGiftWish, econStat, gewerbeBonus,
  FRIEND_DISCOUNT, REPAY_BUFFER, LOAN_TERM, FORGIVE_AFTER, MAX_DEBTS,
} from '../src/core/economy.js';
import { verkaufWish, runVerkauf, handelDaily } from '../src/core/handel.js';
import { leiheWish, runLeihe, stepDebts, settleDebts, debtPull } from '../src/core/leihe.js';
import { makePlan, PLAN_KINDS, findWish } from '../src/core/plans.js';
import { plog, runGeschenk, applyEffects } from '../src/core/planning.js';
import { tryScore } from '../src/core/hobbies.js';
import { scoreIntents, chooseIntent, phrase, converse } from '../src/core/talk.js';
import { learn, lessonText, findLesson } from '../src/core/learning.js';
import { likes, rufWord } from '../src/core/village.js';
import { getRelation, peekRelation } from '../src/core/relations.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { findEvent } from '../src/core/events.js';
import { run, breit, SEEDS, mean, sum } from './helpers.js';

const DAY = 1440;
const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const clean = (text) => { for (const g of GENDERED) assert.ok(!` ${text} `.includes(g), `Pronomen "${g}" in: ${text}`); };
const npc = (s, name) => s.npcs.find((n) => n.name === name);
const rel = (a, b, d) => Object.assign(getRelation(a.rel, b.name), d);
const ECON = ['verkauf', 'bitte', 'leihe', 'rueckzahlung', 'erlass', 'schuldenstreit', 'gewerbe'];

// Eine Szene: alle stehen beieinander und sind wach; Jonas (mag Fisch kaum) verkauft Fisch an Mara, Bertram und Selin (mögen Fisch).
function scene(seed = 1) {
  const s = createState(seed);
  s.npcs.forEach((n, i) => { n.x = 470 + i * 5; n.y = 300; n.action = 'social'; n.arrived = true; n.lock = 0; n.money = 120; n.needs.hunger = 80; n.items = []; });
  return s;
}
const fish = (owner, t, quality = 60) => ({ name: 'Fisch', from: owner.name, made: true, quality, t });
function startPlan(s, n, o, wish, kind) {
  const p = makePlan(s, n, { kind, target: o.name, ...wish }); n.plan = p;
  plog(s, p, 'vorhaben', n.name, wish.reason, `${n.name} nimmt sich etwas vor`, null, o.name);
  return p;
}
function sell(s, seller, buyer, item) { // Verkauf wie im Spiel: Gespräch, Wissen über Vorlieben, Wunsch, Vorhaben, Ausführung
  seller.items.push(item); (seller.lastTalk ??= {})[buyer.name] = s.t; learnLikes(seller, buyer, item.name, likes(buyer, item.name));
  const wish = verkaufWish(s, seller, buyer);
  assert.ok(wish, `kein Verkaufswunsch ${seller.name} → ${buyer.name}`);
  const p = startPlan(s, seller, buyer, wish, 'verkauf');
  runVerkauf(s, seller, buyer, p);
  return p;
}
function lend(s, L, B, amount = 20) { // Leihe wie im Spiel: Bitte → Entscheidung → Schuld
  rel(B, L, { trust: 60, affection: 40 }); rel(L, B, { trust: 60, affection: 30 }); L.attitudes.geben = 0;
  B.money = 5; B.needs.hunger = 20; B.lastPlanEnd = null;
  const wish = leiheWish(s, B, L);
  assert.ok(wish, 'kein Leihwunsch');
  const p = startPlan(s, B, L, wish, 'leihe');
  runLeihe(s, B, L, p);
  return { p, wish };
}
const evs = (s, type) => s.events.filter((e) => e.type === type);

// ---------- Preise und Feilschen ----------
test('Grundpreis steigt mit der Qualität; der Preis, den der Verkäufer verlangt, steigt mit der Gier (arm, nicht großzügig)', () => {
  const s = scene(), j = npc(s, 'Jonas'), m = npc(s, 'Mara');
  assert.ok(basePrice({ name: 'Fisch', quality: 30 }) < basePrice({ name: 'Fisch', quality: 60 }) && basePrice({ name: 'Fisch', quality: 60 }) < basePrice({ name: 'Fisch', quality: 95 }));
  const it = fish(j, 0), ask = (money, geben) => { j.money = money; j.attitudes.geben = geben; return askPrice(j, m, it); };
  assert.ok(ask(10, 0) > ask(200, 0), 'arm verlangt mehr');
  assert.ok(ask(100, -80) > ask(100, 0) && ask(100, 0) > ask(100, 80), 'großzügig verlangt weniger');
  j.money = 10; j.attitudes.geben = -100; assert.ok(greed(j) <= 1 && greed(j) > 0.9);
});

test('Freundespreis: ab Zuneigung 40 gibt es 20 % Rabatt', () => {
  const s = scene(), j = npc(s, 'Jonas'), m = npc(s, 'Mara'), it = fish(j, 0);
  rel(j, m, { affection: 39 }); const full = askPrice(j, m, it);
  rel(j, m, { affection: 40 }); assert.ok(Math.abs(askPrice(j, m, it) - full * FRIEND_DISCOUNT) < 1e-9);
});

test('Gebot: wächst mit dem Wert für den Käufer, ist nach oben durch sein Geld begrenzt, ist 0 bei zu viel vom Gleichen', () => {
  const s = scene(), j = npc(s, 'Jonas'), m = npc(s, 'Mara'), it = fish(j, 0);
  m.money = 200; const rich = bidPrice(m, j, it); m.money = 60; const poorer = bidPrice(m, j, it);
  assert.ok(rich > poorer && poorer > 0);
  m.money = 14; assert.ok(bidPrice(m, j, it) <= 2 + 1e-9, 'Reserve bleibt'); m.money = 200;
  m.items = [fish(j, 1), fish(j, 2)]; assert.equal(bidPrice(m, j, it), 0);
  m.items = []; learn(m, { kind: 'handel', key: 'Jonas', good: false, t: 0 }); const wary = bidPrice(m, j, it);
  learn(m, { kind: 'handel', key: 'Jonas', good: true, t: 0 }); learn(m, { kind: 'handel', key: 'Jonas', good: true, t: 0 }); learn(m, { kind: 'handel', key: 'Jonas', good: true, t: 0 });
  assert.ok(bidPrice(m, j, it) > wary, 'die Lehre über den Verkäufer verschiebt das Gebot');
});

test('Feilschen: Gebot ≥ Forderung → Mitte; knapp darunter eine Runde, Ausgang nach Sturheit und Zuneigung; weit auseinander → Absage; gleiche Eingabe, gleiches Ergebnis', () => {
  const s = scene(), j = npc(s, 'Jonas'), b = npc(s, 'Bertram'), o = npc(s, 'Otto');
  assert.deepEqual(negotiate(j, o, 10, 14), { deal: true, haggled: false, price: 12, ask: 10, bid: 14 });
  assert.deepEqual(negotiate(j, o, 10, 6), { deal: false, haggled: false, price: null, ask: 10, bid: 6 }, 'mehr als 25 % Abstand');
  rel(o, j, { affection: 60 }); rel(j, o, { affection: 60 }); // zwei Milde, die einander mögen
  const soft = negotiate(o, j, 10, 8.5);
  assert.ok(soft.deal && soft.haggled && soft.price >= 8.5 && soft.price <= 10, JSON.stringify(soft));
  rel(b, j, { affection: -20 }); rel(j, b, { affection: -20 }); // Bertram ist nachtragend und grantig, mag den anderen nicht
  const hard = negotiate(b, j, 10, 8);
  assert.ok(hard.haggled && !hard.deal, JSON.stringify(hard));
  assert.deepEqual(negotiate(o, j, 10, 8.5), negotiate(o, j, 10, 8.5));
  assert.ok(negotiate(o, j, 10, 9.5, 0.3).deal, 'ein großzügiger Zufallswurf hilft dem Abschluss');
});

// ---------- Verkaufen ----------
test('Wissen über Vorlieben: Gespräch, Angebot und Tausch füllen knownLikes; ohne Wissen oder Gespräch kein Verkaufswunsch', () => {
  const s = scene(), j = npc(s, 'Jonas'), m = npc(s, 'Mara');
  assert.equal(knownLike(j, 'Mara', 'Fisch'), null);
  j.items.push(fish(j, 5)); (j.lastTalk ??= {})[m.name] = s.t;
  assert.equal(verkaufWish(s, j, m), null, 'weiß nichts über Maras Geschmack');
  mentionLikes(j, m);
  assert.equal(knownLike(j, 'Mara', 'Fisch'), likes(m, 'Fisch'));
  assert.ok(verkaufWish(s, j, m));
  s.t += 6 * DAY; assert.equal(verkaufWish(s, j, m), null, 'letztes Gespräch länger als fünf Tage her');
  s.t -= 6 * DAY; m.items = [fish(npc(s, 'Selin'), 1)]; assert.equal(verkaufWish(s, j, m), null, 'Mara hat schon einen Fisch');
  const a = createState(2), b = createState(2); converse(a, npc(a, 'Mara'), npc(a, 'Otto')); mentionLikes(npc(b, 'Mara'), npc(b, 'Otto'));
  assert.ok(Object.keys(npc(b, 'Mara').knownLikes.Otto ?? {}).length > 0);
});

test('Verkauf: Ware und Geld wechseln genau, Ereignis mit Grund und Ursache (Vorhaben), Text nennt den Preis', () => {
  const s = scene(), j = npc(s, 'Jonas'), m = npc(s, 'Mara'); j.money = 30;
  const total = sum(s.npcs.map((n) => n.money)), p = sell(s, j, m, fish(j, 5)), e = evs(s, 'verkauf')[0];
  assert.ok(e, 'kein Verkauf'); assert.equal(p.status, 'erfüllt');
  assert.equal(e.actor, 'Jonas'); assert.equal(e.about, 'Mara'); assert.equal(e.cause, p.events[0].id); assert.equal(findEvent(s, e.cause).type, 'vorhaben');
  const price = Number(e.text.match(/für (\d+) €/)[1]);
  assert.match(e.text, /^Jonas verkauft Mara einen Fisch für \d+ €/); assert.ok(price >= 1);
  assert.equal(j.money, 30 + price); assert.equal(m.money, 120 - price); assert.equal(sum(s.npcs.map((n) => n.money)), total);
  assert.equal(j.items.length, 0); assert.equal(m.items.length, 1); assert.equal(s.econStats.verkaeufe, 1); assert.equal(s.econStats.umsatz, price);
  assert.equal(findWish(s, j, s.npcs)?.kind === 'verkauf', false); clean(e.reason); clean(e.text);
});

test('Absage beim Verkauf: kein Geld bewegt, Ereignis absage mit wahrem Grund und Ursache, Lehre "ist mir zu teuer"', () => {
  const s = scene(), j = npc(s, 'Jonas'), m = npc(s, 'Mara'); j.money = 5; j.attitudes.geben = -100; // gierig: verlangt viel
  j.items.push(fish(j, 5)); (j.lastTalk ??= {}).Mara = s.t; learnLikes(j, m, 'Fisch', 0.8);
  const p = startPlan(s, j, m, { reason: 'braucht Geld und hat Fisch übrig', plan: { goods: { name: 'Fisch', t: 5 } } }, 'verkauf');
  m.money = 20; runVerkauf(s, j, m, p);
  const e = evs(s, 'absage').at(-1);
  assert.equal(p.status, 'abgesagt'); assert.equal(e.actor, 'Mara'); assert.equal(e.about, 'Jonas'); assert.equal(e.text, 'Mara lehnt ab, Jonas einen Fisch abzukaufen');
  assert.match(e.reason, /^findet den Preis von \d+ € zu hoch$/); assert.equal(e.cause, p.events[0].id);
  assert.equal(j.money, 5); assert.equal(m.money, 20); assert.equal(j.items.length, 1); clean(e.reason);
  assert.equal(findLesson(m, 'handel', 'Jonas').text, 'Jonas ist mir zu teuer.'); assert.equal(s.econStats.verkaufAbsagen, 1);
});

test('Ruf und Lehre: gute Ware gibt Stoff für "tüchtig", ein hoher Preis unter Freunden für "knauserig"; glatter Handel bringt "gute Geschäfte"', () => {
  const s = scene(), j = npc(s, 'Jonas'), m = npc(s, 'Mara'), b = npc(s, 'Bertram');
  sell(s, j, m, fish(j, 5, 80));
  assert.ok(m.mem.episodes.some((e) => e.dim === 'tuechtig' && e.feeling > 0 && e.who.includes('Jonas')), 'Stoff für tüchtig');
  assert.match(lessonText(findLesson(j, 'handel', 'Mara') ?? { kind: 'handel', key: 'Mara', weight: 1 }), /Mit Mara macht man gute Geschäfte\./);
  rel(j, b, { affection: 60 }); rel(b, j, { affection: 60 }); b.money = 400; // Freund, der eifrig kauft: Mitte liegt über dem fairen Preis
  sell(s, j, b, fish(j, 6, 60));
  assert.ok(b.mem.episodes.some((e) => e.dim === 'grosszuegig' && e.feeling < 0 && e.who.includes('Jonas')), 'Stoff für knauserig');
  assert.match(lessonText({ kind: 'handel', key: 'Jonas', weight: -0.3 }), /^Jonas ist mir zu teuer\.$/);
});

test('Nebenverdienst: drei Verkäufe in 14 Tagen machen den Artikel zum Gewerbe (Ereignis, mehr Lust auf das Hobby bei wenig Geld), ohne Verkäufe verblasst es', () => {
  const s = scene(), j = npc(s, 'Jonas');
  for (const [i, name] of ['Mara', 'Bertram', 'Selin'].entries()) { s.t += DAY; sell(s, j, npc(s, name), fish(j, 10 + i)); }
  assert.equal(j.gewerbe, 'Fisch'); const e = evs(s, 'gewerbe')[0];
  assert.equal(e.text, 'Jonas verkauft jetzt regelmäßig Fisch'); assert.ok(e.reason.includes('3 Mal') && e.cause != null && findEvent(s, e.cause).type === 'verkauf'); clean(e.reason);
  j.money = 50; assert.equal(gewerbeBonus(j, 'angeln'), 0.06); j.money = 150; assert.equal(gewerbeBonus(j, 'angeln'), 0); assert.equal(gewerbeBonus(j, 'backen'), 0);
  j.money = 50; const with0 = tryScore(s, j, 'angeln'); j.gewerbe = null; assert.ok(with0 > tryScore(s, j, 'angeln')); j.gewerbe = 'Fisch';
  s.t += 31 * DAY; handelDaily(s); assert.equal(j.gewerbe, null);
});

// ---------- Leihen ----------
test('Leihe: Bitte (Schuldner, wahrer Grund) → Leihe (Verleiher, Ursache = Bitte); Geld wechselt genau, Schuld mit Frist von 7 Tagen', () => {
  const s = scene(), o = npc(s, 'Otto'), i = npc(s, 'Ilka'); i.money = 5;
  const total = sum(s.npcs.map((n) => n.money)), { p } = lend(s, o, i);
  const bitte = evs(s, 'bitte')[0], leihe = evs(s, 'leihe')[0];
  assert.equal(bitte.actor, 'Ilka'); assert.match(bitte.reason, /^hat nur 5 € und kann sich nichts zu essen kaufen$/); assert.equal(bitte.text, 'Ilka bittet Otto um 20 €');
  assert.equal(leihe.actor, 'Otto'); assert.equal(leihe.text, 'Otto leiht Ilka 20 €'); assert.equal(leihe.reason, 'vertraut Ilka und hat genug'); assert.equal(leihe.cause, bitte.id);
  assert.equal(p.status, 'erfüllt'); assert.equal(i.money, 25); assert.equal(o.money, 100); assert.equal(sum(s.npcs.map((n) => n.money)), total);
  assert.deepEqual(s.debts, [{ id: 1, from: 'Otto', to: 'Ilka', amount: 20, t: s.t, due: s.t + LOAN_TERM, eventId: leihe.id }]);
  assert.ok(i.mem.episodes.some((e) => e.dim === 'grosszuegig' && e.feeling > 0)); [bitte, leihe].forEach((e) => { clean(e.text); clean(e.reason); });
});

test('Wunsch zu leihen: nur mit Vertrauen ≥ 45, Zuneigung ≥ 20, höchstens zwei Schulden, nicht beim Gläubiger; Gründe: Essen, Fest, Geschenk', () => {
  const s = scene(), o = npc(s, 'Otto'), i = npc(s, 'Ilka'); i.money = 5; i.needs.hunger = 20; rel(i, o, { trust: 60, affection: 40 });
  assert.equal(leiheWish(s, i, o).plan.amount, 20); assert.equal(PLAN_KINDS.leihe.label, 'Leihe');
  rel(i, o, { trust: 44 }); assert.equal(leiheWish(s, i, o), null); rel(i, o, { trust: 60, affection: 19 }); assert.equal(leiheWish(s, i, o), null); rel(i, o, { affection: 40 });
  i.needs.hunger = 80; i.money = 15; assert.equal(leiheWish(s, i, o), null, 'ohne Not keine Bitte'); i.needs.hunger = 20; i.money = 5;
  s.debts.push({ id: 1, from: 'Otto', to: 'Ilka', amount: 10, t: 0, due: 9e9, eventId: 1 }); assert.equal(leiheWish(s, i, o), null, 'beim Gläubiger nicht noch einmal');
  s.debts = ['Mara', 'Selin'].map((f, k) => ({ id: k + 1, from: f, to: 'Ilka', amount: 10, t: 0, due: 9e9, eventId: 1 })); assert.equal(leiheWish(s, i, o), null, 'schon zwei Schulden');
  s.debts = []; i.leiheAt = { '*': s.t - DAY }; assert.equal(leiheWish(s, i, o), null, 'Pause'); i.leiheAt = {};
  const j = npc(s, 'Jonas'); j.money = 5; j.needs.hunger = 90; j.mood = 50; j.attitudes.geselligkeit = 60; rel(j, o, { trust: 60, affection: 40 }); for (const x of ['Mara', 'Selin']) rel(j, npc(s, x), { affection: 30 });
  assert.match(leiheWish(s, j, o)?.reason ?? '', /^will ein Fest geben, hat aber nur 5 €$/);
});

test('Entscheidung des Verleihers: Vertrauen, Polster (3× Betrag), Ruf, offene Schuld, Lehre, Großzügigkeit, Schuldengrenze', () => {
  const s = scene(), o = npc(s, 'Otto'), i = npc(s, 'Ilka'); rel(o, i, { trust: 60, affection: 30 }); o.attitudes.geben = 0; o.money = 200;
  const d = () => loanDecision(s, o, i, 20);
  assert.ok(d().grant); rel(o, i, { trust: 35 }); assert.ok(!d().grant); rel(o, i, { trust: 60 });
  o.money = 59; assert.ok(!d().grant && /braucht das eigene Geld/.test(d().reason)); o.money = 200;
  rel(o, i, { trust: 45 }); s.ruf.Ilka.verlaesslich = 80; assert.ok(d().grant); s.ruf.Ilka.verlaesslich = -80; assert.ok(!d().grant); s.ruf.Ilka.verlaesslich = 0; rel(o, i, { trust: 60 });
  o.attitudes.geben = -100; rel(o, i, { trust: 48 }); assert.ok(!d().grant); o.attitudes.geben = 100; assert.ok(d().grant); o.attitudes.geben = 0; rel(o, i, { trust: 60 });
  s.debts = [{ id: 1, from: 'Otto', to: 'Ilka', amount: 10, t: 0, due: 9e9, eventId: 1 }]; assert.ok(!d().grant && /noch auf Geld/.test(d().reason));
  s.debts = [1, 2].map((k) => ({ id: k, from: 'Mara', to: 'Ilka', amount: 10, t: 0, due: 9e9, eventId: 1 })); assert.equal(MAX_DEBTS, 2); assert.ok(!d().grant && /genug Schulden/.test(d().reason)); s.debts = [];
  learn(o, { kind: 'schulden', key: 'Ilka', good: false, t: 0 }); assert.ok(!d().grant && /nicht über den Weg/.test(d().reason));
});

test('Abgelehnte Bitte: Absage des Verleihers mit Grund und Ursache (Bitte), kein Geld bewegt, Schuldner traurig', () => {
  const s = scene(), o = npc(s, 'Otto'), i = npc(s, 'Ilka'); rel(i, o, { trust: 60, affection: 40 }); rel(o, i, { trust: 30, affection: 10 }); o.attitudes.geben = 0;
  i.money = 5; i.needs.hunger = 20; const p = startPlan(s, i, o, leiheWish(s, i, o), 'leihe'); runLeihe(s, i, o, p);
  const e = evs(s, 'absage').at(-1), bitte = evs(s, 'bitte')[0];
  assert.equal(e.actor, 'Otto'); assert.equal(e.about, 'Ilka'); assert.equal(e.cause, bitte.id); assert.equal(e.text, 'Otto lehnt ab, Ilka 20 € zu leihen'); assert.equal(e.reason, 'vertraut Ilka nicht genug für 20 €');
  assert.equal(p.status, 'abgesagt'); assert.equal(i.money, 5); assert.equal(o.money, 120); assert.equal(s.debts.length, 0); assert.ok(i.feelings.trauer > 0); assert.equal(s.econStats.leihenAbgelehnt, 1);
  clean(e.reason); clean(e.text);
});

test('Wissen über Vorlieben aus Geschenken: wer Fisch schenkt, merkt sich, wie der Beschenkte dazu steht', () => {
  const s = scene(), j = npc(s, 'Jonas'), m = npc(s, 'Mara');
  applyEffects(s, { owner: 'Jonas', target: 'Mara', item: 'Fisch', place: null, events: [{ id: 1 }], kind: 'geschenk' }, 'geschenk');
  assert.equal(knownLike(j, 'Mara', 'Fisch'), likes(m, 'Fisch'));
});

test('Rückzahlung: erst am Folgetag und mit Betrag + 15 €, nur im selben Moment mit dem Verleiher; Vertrauen +4, Stoff für "verlässlich"', () => {
  const s = scene(), o = npc(s, 'Otto'), i = npc(s, 'Ilka'); lend(s, o, i);
  const leihe = evs(s, 'leihe')[0], trust = peekRelation(o.rel, 'Ilka').trust;
  i.money = 100; stepDebts(s); assert.equal(s.debts.length, 1, 'am selben Tag noch nicht');
  s.t += DAY + 1; i.money = 20 + REPAY_BUFFER - 1; stepDebts(s); assert.equal(s.debts.length, 1, 'knapp unter Betrag + 15');
  i.money = 35; const total = sum(s.npcs.map((n) => n.money)); i.x += 300; stepDebts(s); assert.equal(s.debts.length, 1, 'nicht am selben Ort'); i.x -= 300;
  stepDebts(s);
  const e = evs(s, 'rueckzahlung')[0];
  assert.equal(s.debts.length, 0); assert.equal(e.actor, 'Ilka'); assert.equal(e.about, 'Otto'); assert.equal(e.cause, leihe.id); assert.equal(e.text, 'Ilka zahlt Otto 20 € zurück'); clean(e.reason);
  assert.equal(i.money, 15); assert.equal(sum(s.npcs.map((n) => n.money)), total, 'Summe unverändert'); assert.equal(o.money, 100 + 20); assert.ok(Math.abs(peekRelation(o.rel, 'Ilka').trust - (trust + 4)) < 1e-9);
  assert.ok(o.mem.episodes.some((x) => x.dim === 'verlaesslich' && x.feeling > 0 && x.who.includes('Ilka'))); assert.equal(o.feelings.dankbarkeit, 0, 'keine Dankbarkeit beim Verleiher');
  assert.ok(findLesson(o, 'schulden', 'Ilka').weight > 0);
});

test('Verzug: Ärger, Lehre "zahlt nicht zurück", Ruf-Stoff "unzuverlässig"; die Mahnung ist im Gespräch möglich (klagen/frage, mindestens drei Sätze)', () => {
  const s = scene(), o = npc(s, 'Otto'), i = npc(s, 'Ilka'); lend(s, o, i);
  s.t = s.debts[0].due + 1; settleDebts(s);
  assert.ok(o.feelings.aerger >= 25 && o.feelCause.aerger.about === 'Ilka'); assert.equal(s.econStats.ueberfaellig, 1);
  assert.equal(findLesson(o, 'schulden', 'Ilka').text, 'Ilka zahlt Geliehenes nicht zurück.'); assert.ok(evs(s, 'lektion').some((e) => e.actor === 'Otto' && /zahlt Geliehenes nicht zurück/.test(e.text)));
  assert.ok(o.mem.episodes.some((x) => x.dim === 'verlaesslich' && x.feeling < 0 && x.who.includes('Ilka')));
  settleDebts(s); assert.equal(s.econStats.ueberfaellig, 1, 'nur einmal');
  const base = scoreIntents(s, o, i, { turn: 1 }).klagen; s.debts = []; assert.ok(base > scoreIntents(s, o, i, { turn: 1 }).klagen + 0.2, 'Mahnung wird wahrscheinlicher');
  s.debts = [{ id: 1, from: 'Otto', to: 'Ilka', amount: 20, t: 0, due: 10, eventId: 1 }];
  const topics = new Set(), lines = { klagen: new Set(), frage: new Set() };
  for (let k = 0; k < 120; k++) {
    const c = chooseIntent(s, o, i, { turn: 1, used: [] });
    if (c.topic.kind === 'schuld') { topics.add(c.intent); assert.ok(c.reason.includes('20 €')); clean(c.reason); }
  }
  assert.ok(topics.has('klagen'), `Mahnung als Klage kam nicht vor: ${[...topics]}`);
  for (const intent of ['klagen', 'frage']) for (let k = 0; k < 60; k++) { const t = phrase(s, o, i, intent, { kind: 'schuld', amount: 20 }); lines[intent].add(t); clean(t); assert.ok(t.includes('20 €') || /Geliehenes/.test(t)); }
  assert.ok(lines.klagen.size >= 3 && lines.frage.size >= 3);
});

test('Erlass nach 21 Tagen Verzug: Gutmütige (forgive) oder wer mag (Zuneigung ≥ 50) erlässt; sonst einmaliger größerer Beziehungsschaden; danach keine offene Schuld', () => {
  const s = scene(), o = npc(s, 'Otto'), i = npc(s, 'Ilka'), b = npc(s, 'Bertram'), m = npc(s, 'Mara');
  lend(s, o, i); const due = s.debts[0].due; s.t = due + FORGIVE_AFTER - DAY; settleDebts(s); assert.equal(s.debts.length, 1, 'noch nicht');
  s.t = due + FORGIVE_AFTER; settleDebts(s);
  const e = evs(s, 'erlass')[0]; assert.equal(e.text, 'Otto erlässt Ilka die Schuld'); assert.equal(e.cause, evs(s, 'leihe')[0].id); clean(e.reason);
  assert.equal(s.debts.length, 0); assert.ok(i.feelings.dankbarkeit >= 40); assert.equal(s.econStats.erlassen, 1);
  const t0 = s.t; s.debts = [{ id: 9, from: 'Bertram', to: 'Ilka', amount: 20, t: t0, due: t0 - FORGIVE_AFTER, eventId: 1 }]; rel(b, i, { affection: 20, trust: 60 });
  settleDebts(s); const f = evs(s, 'schuldenstreit')[0];
  assert.ok(f && f.actor === 'Bertram' && f.reason.includes('20 €')); clean(f.text); clean(f.reason);
  assert.ok(peekRelation(b.rel, 'Ilka').affection < 20 - 10 && peekRelation(b.rel, 'Ilka').trust < 60 - 10); assert.equal(s.debts.length, 0); assert.equal(s.econStats.abgeschrieben, 1);
  s.debts = [{ id: 10, from: 'Mara', to: 'Ilka', amount: 20, t: t0, due: t0 - FORGIVE_AFTER, eventId: 1 }]; rel(m, i, { affection: 55 }); settleDebts(s);
  assert.equal(evs(s, 'erlass').length, 2, 'wer mag, erlässt');
});

// ---------- Wohlstand ----------
test('wealthWord: relativ zum Median des Dorfes (knapp bei Kasse, kommt zurecht, gut gestellt, wohlhabend)', () => {
  const s = scene(), m = npc(s, 'Mara'), j = npc(s, 'Jonas'); s.npcs.forEach((n) => { n.money = 100; });
  assert.equal(wealthWord(s, m), 'kommt zurecht');
  j.money = 30; assert.equal(wealthWord(s, j), 'knapp bei Kasse'); m.money = 150; assert.equal(wealthWord(s, m), 'gut gestellt'); m.money = 300; assert.equal(wealthWord(s, m), 'wohlhabend');
  s.npcs.forEach((n) => { n.money = 300; }); j.money = 160; assert.equal(wealthWord(s, j), 'kommt zurecht', 'relativ: bei hohem Median ist 160 nicht knapp');
  s.npcs.forEach((n) => { n.money = 20; }); assert.equal(wealthWord(s, m), 'kommt zurecht'); m.money = 5; assert.equal(wealthWord(s, m), 'knapp bei Kasse');
});

test('Neid: wer fünf Tage knapp bei Kasse ist, während ein Freund wohlhabend ist, wird etwas traurig (mit Anlass)', () => {
  const s = scene(), j = npc(s, 'Jonas'), m = npc(s, 'Mara'); j.money = 10; m.money = 400; rel(j, m, { affection: 60 });
  for (let d = 0; d < 4; d++) { s.t += DAY; handelDaily(s); } assert.equal(j.feelings.trauer, 0, 'erst nach fünf Tagen');
  s.t += 2 * DAY; handelDaily(s);
  assert.ok(j.feelings.trauer >= 10 && j.feelCause.trauer.about === 'Mara' && /wohlhabend/.test(j.feelCause.trauer.why)); clean(j.feelCause.trauer.why); assert.equal(s.econStats.neid, 1);
});

test('Geldgeschenk: wohlhabender, großzügiger Freund gibt einem knappen Freund 20 €; Geld wechselt genau, Ereignis "Mara schenkt Ilka 20 €"', () => {
  const s = scene(), m = npc(s, 'Mara'), i = npc(s, 'Ilka'); m.money = 500; i.money = 10; m.attitudes.geben = 40; rel(m, i, { affection: 60 }); rel(i, m, { affection: 60 });
  const w = cashGiftWish(s, m, i); assert.ok(w && w.plan.cash === 20); assert.equal(cashGiftWish(s, i, m), null);
  m.attitudes.geben = -10; assert.equal(cashGiftWish(s, m, i), null, 'ohne Großzügigkeit nicht'); m.attitudes.geben = 40;
  assert.equal(PLAN_KINDS.geschenk.wish(s, m, i).plan.item, '20 €');
  const total = sum(s.npcs.map((n) => n.money)), p = startPlan(s, m, i, w, 'geschenk'); runGeschenk(s, m, i, p);
  const e = evs(s, 'geschenk')[0];
  assert.equal(e.text, 'Mara schenkt Ilka 20 €'); assert.equal(m.money, 480); assert.equal(i.money, 30); assert.equal(sum(s.npcs.map((n) => n.money)), total); assert.equal(p.status, 'erfüllt'); clean(e.reason);
});

test('Inspektor-Zeilen und Gesprächstexte der Wirtschaft ohne Pronomen; Schuldner suchen den Verleiher auf', () => {
  const s = scene(), o = npc(s, 'Otto'), i = npc(s, 'Ilka'); lend(s, o, i);
  assert.deepEqual(describeMoney(s, i).slice(1), [`schuldet Otto 20 € bis Tag ${Math.floor((s.t + LOAN_TERM) / DAY) + 1}`]); assert.deepEqual(describeMoney(s, o).slice(1), ['bekommt 20 € von Ilka']);
  i.gewerbe = 'Kuchen'; assert.ok(describeMoney(s, i).at(-1).startsWith('Nebenverdienst: verkauft regelmäßig Kuchen'));
  for (const n of [o, i]) for (const l of describeMoney(s, n)) clean(l);
  i.money = 100; o.action = 'social'; assert.deepEqual(debtPull(s, i), { name: 'Otto', action: 'social' }); i.money = 20; assert.equal(debtPull(s, i), null);
});

// ---------- Läufe über mehrere Startzahlen ----------
let W = null;
function worlds() {
  if (W) return W;
  W = { d30: [], d60: [], d150: [], money: {}, early: [], oldest: 0, start: {}, drift: 0 };
  for (const seed of SEEDS) {
    let checked = 0; W.start[seed] = sum(createState(seed).npcs.map((n) => n.money));
    const onDay = (s, day) => {
      for (const e of s.events) if (e.id > checked && ECON.includes(e.type)) W.early.push({ e, resolves: findEvent(s, e.cause) != null });
      checked = s.nextEventId - 1;
      for (const d of s.debts) W.oldest = Math.max(W.oldest, (s.t - d.t) / DAY);
      W.drift = Math.max(W.drift, Math.abs(sum(s.npcs.map((n) => n.money)) - W.start[seed] - s.econStats.external));
      if (day === 30) W.d30.push(structuredClone(s));
      if (day === 60) W.d60.push(structuredClone(s));
    };
    W.d150.push(run(seed, 150, onDay));
  }
  return W;
}

test('Verkaufen kommt vor: 3–60 Verkäufe je Dorf in 60 Tagen im Mittel (Startzahlen 1–12), mindestens zwei Waren, mittlere Preise 2–25 €, Feilschen manchmal, aber nicht immer', () => {
  const w = worlds(), goods = {};
  // Gemessen (Startzahlen 1–24, 60 Tage): 1 bis 14 Verkäufe je Dorf, Mittel 6 (Mittel aus sechs Dörfern streut um ±1,3). „Mittel ≥ 4 über sechs Dörfer“ lag 1,5 Streuungen unter dem Mittel;
  // geprüft wurde über zwölf Dörfer: Mittel ≥ 3, in mindestens zehn Dörfern ein Verkauf, höchstens 60. Jetzt über den breiten Satz (Startzahlen 1–24)
  // mit denselben Schranken als Mittel und Anteil: gemessen 6,46 ± 0,67 je Dorf, Verkauf in allen 24 Dörfern (1 bis 12).
  const per = breit(60).map((kz) => kz.stats.econStats.verkaeufe || 0);
  assert.ok(mean(per) >= 3 && mean(per) <= 60 && per.filter((x) => x >= 1).length / per.length >= 10 / 12, `Verkäufe nach 60 Tagen: ${per}`);
  for (const s of w.d150) for (const [k, v] of Object.entries(s.econStats.ware ?? {})) { goods[k] ??= { n: 0, sum: 0 }; goods[k].n += v.n; goods[k].sum += v.sum; }
  assert.ok(Object.keys(goods).length >= 2, `Waren: ${Object.keys(goods)}`);
  for (const [k, v] of Object.entries(goods)) assert.ok(v.sum / v.n >= 2 && v.sum / v.n <= 25, `Preis ${k}: ${v.sum / v.n}`);
  const sales = sum(w.d150.map((s) => s.econStats.verkaeufe || 0)), haggled = sum(w.d150.map((s) => s.econStats.gefeilscht || 0));
  assert.ok(haggled >= 1 && haggled < sales, `gefeilscht ${haggled} von ${sales}`);
  assert.ok(w.d150.some((s) => s.chronik.some((e) => e.type === 'verkauf')), 'erster Verkauf steht in der Chronik');
  for (const s of w.d150) for (const e of s.events.filter((x) => x.type === 'verkauf')) assert.match(e.text, /^\S+ verkauft \S+ .+ für \d+ €/);
});

test('Leihen kommen vor: in 150 Tagen in mindestens 3 von 6 Dörfern ein Kredit, höchstens 25 je Dorf, mindestens 60 % der fälligen zurückgezahlt, mindestens ein Nebenverdienst, keine Schuld über 60 Tage', () => {
  // Anteil und Höchstzahl über den breiten Satz (Startzahlen 1–24): gemessen Kredit in allen 24 Dörfern, 1 bis 7 je Dorf, Mittel 3,42 ± 0,37.
  const w = worlds(), granted = breit(150).map((kz) => kz.stats.econStats.leihenGewaehrt || 0);
  assert.ok(granted.filter((g) => g >= 1).length / granted.length >= 3 / 6, `Kredite: ${granted}`); assert.ok(Math.max(...granted) <= 25, `zu viele Kredite: ${granted}`);
  const due = sum(w.d150.map((s) => (s.econStats.leihenGewaehrt || 0) - s.debts.filter((d) => d.due > s.t).length)), repaid = sum(w.d150.map((s) => s.econStats.zurueckgezahlt || 0));
  assert.ok(repaid / due >= 0.6, `zurückgezahlt ${repaid} von ${due}`);
  assert.ok(sum(w.d150.map((s) => s.econStats.gewerbe || 0)) >= 1 && w.d150.some((s) => s.npcs.some((n) => n.gewerbe)), 'kein Nebenverdienst');
  assert.ok(w.oldest <= 60, `älteste Schuld: ${w.oldest} Tage`);
  for (const s of w.d150) assert.ok(s.npcs.every((n) => s.debts.filter((d) => d.to === n.name).length <= MAX_DEBTS));
});

test('Geld bleibt begrenzt: Median 30–300, niemand über 600 (60 und 150 Tage), Dorfwert wird ausgewiesen', () => {
  const w = worlds();
  for (const runs of [w.d60, w.d150]) {
    const money = runs.flatMap((s) => s.npcs.map((n) => n.money)).sort((a, b) => a - b);
    assert.ok(mean([money[money.length >> 1], money[(money.length >> 1) - 1]]) >= 30 && Math.max(...money) <= 600 && Math.min(...money) >= 0, `Geld ${money[0]}…${money.at(-1)}`);
  }
  for (const s of w.d150) for (const n of s.npcs) { for (const l of describeMoney(s, n)) clean(l); clean(rufWord(s, n.name)); }
});

test('Geld bleibt erhalten: Summe = Start + Lohn − Bäckerei − Einkäufe (econStats.external), jeden Tag auf 1e-6 genau; Handel, Leihen und Geldgeschenke gehen nur zwischen Bewohnern', () => {
  const w = worlds();
  assert.ok(w.drift < 1e-6, `Abweichung ${w.drift}`);
  assert.ok(sum(w.d150.map((s) => (s.econStats.verkaeufe || 0) + (s.econStats.leihenGewaehrt || 0))) > 20, 'Handel fand statt');
  for (const s of w.d30) assert.ok(s.econStats.external !== 0);
});

test('jedes Verkaufs-, Bitte-, Leih-, Rückzahlungs-, Erlass- und Gewerbe-Ereignis hat Urheber und Grund und (außer Bitte) eine Ursache, die beim Entstehen auffindbar war', () => {
  const w = worlds(), types = new Set(w.early.map((x) => x.e.type));
  for (const t of ['verkauf', 'bitte', 'leihe', 'rueckzahlung', 'gewerbe']) assert.ok(types.has(t), `Art ${t} fehlt: ${[...types]}`);
  for (const { e, resolves } of w.early) {
    assert.ok(e.actor && e.reason && e.text, e.type); clean(e.text); clean(e.reason);
    if (e.type !== 'bitte') assert.ok(e.cause != null && resolves, `${e.type}: Ursache ${e.cause}`);
  }
  for (const s of w.d150) for (const e of s.chronik.filter((x) => ['leihe', 'gewerbe', 'erlass', 'verkauf'].includes(x.type))) assert.ok(e.actor && e.text);
});

test('Speichern mitten im Lauf: Schulden, Zähler und Wissen laufen identisch weiter; ein alter Stand (Fassung 8) lädt und läuft weiter', () => {
  assert.ok(SAVE_VERSION >= 11);
  const a = createState(3); advance(a, 40 * DAY + 400);
  const etwasDa = () => a.econStats.verkaeufe > 0 && a.npcs.some((n) => Object.keys(n.knownLikes).length > 0);
  for (let i = 0; i < 80 && !etwasDa(); i++) advance(a, DAY); // läuft, bis es etwas zu speichern gibt (wann der erste Stand verkauft, hängt am Verlauf)
  assert.ok(etwasDa());
  const b = deserialize(serialize(a)); assert.equal(serialize(a), serialize(b));
  advance(a, 20 * DAY); advance(b, 20 * DAY); assert.equal(serialize(a), serialize(b));
  const old = createState(2); advance(old, 12 * DAY);
  const data = JSON.parse(serialize(old)); data.version = 8;
  for (const k of ['debts', 'debtSeq', 'econStats']) delete data.state[k];
  for (const n of data.state.npcs) for (const k of ['knownLikes', 'gewerbe', 'saleLog', 'verkaufAt', 'leiheAt', 'knappSince', 'neidAt']) delete n[k];
  const loaded = deserialize(JSON.stringify(data));
  assert.deepEqual(loaded.debts, []); assert.equal(loaded.econStats.external, 0); assert.ok(loaded.npcs.every((n) => n.gewerbe === null && Array.isArray(n.saleLog) && typeof n.knownLikes === 'object'));
  advance(loaded, 6 * DAY); assert.ok(loaded.t > old.t); econStat(loaded, 'x'); assert.ok(Array.isArray(loaded.debts));
});
