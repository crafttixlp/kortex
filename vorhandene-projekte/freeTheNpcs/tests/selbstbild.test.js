import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance, score } from '../src/core/sim.js';
import { ensure, selbstbildAbend, selbstZug, selbstBias, tagTick, describeSelbst, SAETZE, MAX_WANDEL } from '../src/core/selbstbild.js';
import { afterMensch, menschChoice, menschPhrase } from '../src/core/talk-mensch.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { biography } from '../src/core/story.js';
import { emit, causeChain, findEvent } from '../src/core/events.js';
import { isKind } from '../src/core/leben.js';
import { runAll, breit, DAY } from './helpers.js';

const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const clean = (text) => { for (const g of GENDERED) assert.ok(!` ${text} `.includes(g), `Pronomen "${g}" in: ${text}`); };
const npc = (s, name) => s.npcs.find((n) => n.name === name);
const has = (n, key) => n.selbst.saetze.some((x) => x.key === key);
// Ein Abend am Ende eines Werktags (Donnerstag), mit den gegebenen Stunden je Handlung
function abend(s, n, tag, day) { s.t = day * DAY; n.tag = { ...tag }; emit(s, { type: 'handlung', actor: n.name, reason: 'x', text: `${n.name} → Test` }); selbstbildAbend(s, n); }

test('Jeder hat 3 bis 5 Sätze über sich, abgeleitet aus dem Charakter, mit Stärke', () => {
  const s = createState(1);
  for (const n of s.npcs) {
    const S = n.selbst; assert.ok(S.saetze.length >= 3 && S.saetze.length <= 5, `${n.name}: ${S.saetze.length}`);
    for (const x of S.saetze) { assert.ok(x.key in SAETZE && x.text === SAETZE[x.key].text && x.staerke >= 40 && x.staerke <= 100); clean(x.text); }
    assert.equal(new Set(S.saetze.map((x) => x.key)).size, S.saetze.length, 'keine doppelten Sätze'); assert.ok(S.saetze.every((x) => !SAETZE[x.key].nur));
  }
  assert.ok(has(npc(s, 'Mara'), 'fleissig')); assert.ok(has(npc(s, 'Jonas'), 'gesellig')); assert.ok(has(npc(s, 'Bertram'), 'einzelgaenger') && !has(npc(s, 'Bertram'), 'gesellig'));
  assert.ok(has(npc(s, 'Otto'), 'gutmuetig')); assert.ok(has(npc(s, 'Bertram'), 'standhaft'));
  assert.ok(describeSelbst(npc(s, 'Mara')).some((l) => l.startsWith('„Ich packe an')));
});

test('Stunden je Handlung werden gezählt, nur wenn der Bewohner angekommen ist', () => {
  const n = { arrived: false, tag: {} }; tagTick(n, 'work', 30); assert.deepEqual(n.tag, {}); n.arrived = true; tagTick(n, 'work', 30); tagTick(n, 'work', 30); tagTick(n, 'social', 60); assert.deepEqual(n.tag, { work: 1, social: 1 });
});

test('Abends wird der Tag mit dem Selbstbild verglichen: Bestätigung stärkt, Widerspruch schwächt und erzeugt Spannung; dazu ein Abendgedanke', () => {
  const s = createState(2), n = npc(s, 'Mara'), f = () => n.selbst.saetze.find((x) => x.key === 'fleissig');
  const v0 = f().staerke; abend(s, n, { work: 7 }, 3);
  assert.ok(f().staerke > v0); assert.ok(n.abend.text.includes('so, wie ich mich sehe') && n.abend.t === s.t && Array.isArray(n.abend.told)); clean(n.abend.text);
  const v1 = f().staerke; abend(s, n, { work: 0 }, 4);
  assert.ok(f().staerke < v1); assert.ok(n.selbst.sp.fleissig > 0); assert.ok(n.selbst.belege.fleissig.length >= 1); assert.ok(n.abend.text.includes('anders, als ich mich sehe') && n.abend.text.includes('Ich packe an')); clean(n.abend.text);
  assert.deepEqual(n.tag, {}, 'der Tag beginnt neu'); assert.equal(s.selbstStats.abende, 2); assert.ok(s.selbstStats.bestaetigt >= 1 && s.selbstStats.widerspruch >= 1);
  abend(s, n, { work: 0 }, 5); // Freitag, 0 Stunden Arbeit: weiter Widerspruch. Am Wochenende gibt es keinen Beweis
  const sp = n.selbst.sp.fleissig; abend(s, n, { work: 0 }, 7); assert.equal(n.selbst.sp.fleissig, sp, 'Samstagabend: nichts bewiesen');
});

test('Gehörtes zählt: Lob stärkt "Die anderen mögen mich", Spott schwächt es', () => {
  const s = createState(3), n = npc(s, 'Jonas'), g = () => n.selbst.saetze.find((x) => x.key === 'gemocht'); n.selbst.saetze.push({ key: 'gemocht', text: SAETZE.gemocht.text, staerke: 60 });
  afterMensch(s, { event: null, turns: [{ speaker: 'Mara', listener: 'Jonas', intent: 'kompliment', topic: { kind: 'allgemein' } }] }); abend(s, n, {}, 3); assert.ok(g().staerke > 60);
  const v = g().staerke; afterMensch(s, { event: null, turns: [{ speaker: 'Bertram', listener: 'Jonas', intent: 'spott', topic: { kind: 'allgemein' } }] }); abend(s, n, {}, 4); assert.ok(g().staerke < v);
});

test('Anhaltender Widerspruch: erst Spannung, dann ändert sich das Verhalten oder (selten) das Selbstbild; höchstens zwei Wandel, jeder mit Ursachenkette und Eintrag in der Lebensgeschichte', () => {
  let wandel = 0, verhalten = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const s = createState(seed), n = npc(s, 'Mara'); n.grudge = 1; let day = 3;
    for (let i = 0; i < 80; i++) { day++; abend(s, n, { work: 0, social: 0.2 }, day); }
    assert.ok(n.selbst.wandel.length <= MAX_WANDEL, `${n.selbst.wandel.length} Wandel`); assert.ok(n.selbst.saetze.length >= 3 && n.selbst.saetze.length <= 5);
    wandel += n.selbst.wandel.length; verhalten += s.selbstStats.verhalten;
    for (const w of n.selbst.wandel) {
      assert.ok(!has(n, w.key) && has(n, SAETZE[w.key].wandel)); assert.equal(w.zu, SAETZE[SAETZE[w.key].wandel].text);
      const ev = s.events.find((e) => e.type === 'selbstbild-wandel' && e.text.includes(w.zu)); assert.ok(ev && ev.actor === 'Mara' && ev.reason.includes(w.von)); clean(ev.text); clean(ev.reason);
      assert.ok(ev.cause != null && causeChain(s, ev.id).length >= 2, 'Ursachenkette zu den Tagen'); assert.ok(findEvent(s, ev.cause).actor === 'Mara');
      assert.ok(biography(s, n).lines.some((l) => l.includes('Selbstbild gewandelt') && l.includes(w.zu)), 'steht in der Lebensgeschichte');
    }
  }
  assert.ok(wandel >= 2, `Wandel ${wandel}`); assert.ok(verhalten >= 2, `Verhaltensänderungen ${verhalten}`);
});

test('Nach einer Spannung zieht das Selbstbild die Nutzenwerte leicht in seine Richtung', () => {
  const s = createState(1), n = npc(s, 'Mara'); n.needs.hunger = 90; n.needs.energy = 90; s.t = 3 * DAY + 10 * 60; n.action = 'wander';
  const ohne = score(s, n).work; n.selbst.druck = [{ key: 'fleissig', bis: s.t + DAY }];
  assert.ok(selbstBias(n, 'work', s.t) > 0 && selbstBias(n, 'relax', s.t) === 0 && selbstBias(n, 'work', s.t + 2 * DAY) === 0);
  assert.ok(score(s, n).work - ohne > 0.04, 'Arbeit gewinnt etwas');
});

test('Das Selbstbild färbt die Erinnerung: was dazu passt, wird größer, was widerspricht, verblasst', () => {
  const s = createState(1), n = npc(s, 'Mara'); n.selbst.saetze = [{ key: 'verlass', text: SAETZE.verlass.text, staerke: 80 }];
  assert.equal(selbstZug(n, { kind: 'versprechen-gehalten' }), 1); assert.equal(selbstZug(n, { kind: 'versprechen-gebrochen' }), -1); assert.equal(selbstZug(n, { kind: 'fest' }), 0);
  n.selbst.saetze[0].staerke = 30; assert.equal(selbstZug(n, { kind: 'versprechen-gehalten' }), 0, 'schwache Sätze färben nicht');
});

test('Der Abendgedanke kann am nächsten Tag erzählt werden (höchstens einmal je Zuhörer, nicht mehr nach 18 Stunden)', () => {
  const s = createState(1), a = npc(s, 'Mara'), b = npc(s, 'Jonas'); abend(s, a, { work: 7 }, 3);
  let topic = null; for (let i = 0; i < 30 && !topic; i++) topic = menschChoice(s, a, b, 'plaudern')?.topic;
  // der Sprachkern formuliert den Abendgedanken neu; der Satz des Selbstbilds steht wörtlich darin
  assert.equal(topic.kind, 'abend'); const text = menschPhrase(s, a, b, topic), kern = /„[^“]+“/.exec(a.abend.text)?.[0]; assert.ok(kern ? text.includes(kern) : /ruhig|nichts/.test(text), text); clean(text);
  afterMensch(s, { event: null, turns: [{ speaker: 'Mara', listener: 'Jonas', intent: 'plaudern', topic }] }); assert.deepEqual(a.abend.told, ['Jonas']);
  for (let i = 0; i < 20; i++) assert.notEqual(menschChoice(s, a, b, 'plaudern')?.topic?.kind, 'abend');
  s.t += 19 * 60; for (let i = 0; i < 20; i++) assert.notEqual(menschChoice(s, a, npc(s, 'Ilka'), 'plaudern')?.topic?.kind, 'abend');
});

test('Speichern und Laden: danach läuft alles identisch weiter; ein alter Stand (Fassung 14) lädt mit Standardwerten', () => {
  assert.ok(SAVE_VERSION >= 16); // Fassung 17 brachte den Sprachkern
  const s = createState(3); advance(s, 6 * DAY); const text = serialize(s), back = deserialize(text);
  assert.equal(JSON.stringify(back), JSON.stringify(s), 'Zustand ist reines JSON'); advance(s, 3 * DAY); advance(back, 3 * DAY);
  const proj = (x) => JSON.stringify([x.npcs.map((n) => [n.gedaechtnis, n.selbst, n.abend, n.zwiespalt, n.zwBias, n.mem.episodes.map((e) => [e.fassung, e.wahr])]), x.erinnernStats, x.zwiespaltStats, x.selbstStats, x.events.length]);
  assert.equal(proj(back), proj(s));
  const old = JSON.parse(serialize(createState(2))); old.version = 14;
  for (const k of ['erinnernStats', 'zwiespaltStats', 'selbstStats']) delete old.state[k];
  for (const n of old.state.npcs) for (const k of ['gedaechtnis', 'selbst', 'abend', 'tag', 'zwiespalt', 'zwBias']) delete n[k];
  const l = deserialize(JSON.stringify(old));
  assert.ok(l.npcs.every((n) => n.gedaechtnis >= 0 && n.gedaechtnis <= 1 && n.selbst.saetze.length >= 3 && n.abend === null && n.zwiespalt === undefined));
  assert.deepEqual(l.zwiespaltStats, { schwach: 0, mittel: 0, stark: 0, reue: 0, schoen: 0, rat: 0 }); assert.equal(l.erinnernStats.drift, 0);
  advance(l, 4 * DAY); assert.ok(l.selbstStats.abende > 0 && l.npcs.some((n) => n.abend));
});

test('Gleiche Startzahl, gleiches Selbstbild', () => {
  const x = createState(5), y = createState(5); advance(x, 12 * DAY); advance(y, 12 * DAY);
  assert.deepEqual(x.npcs.map((n) => [n.selbst, n.abend]), y.npcs.map((n) => [n.selbst, n.abend])); assert.deepEqual(x.selbstStats, y.selbstStats);
});

test('Bilanz über sechs Startzahlen und 90 Tage: Selbstbild wandelt sich selten, nie mehr als zwei Sätze, mit Ursachenkette', () => {
  const states = runAll(90);
  console.log('Selbstbild je Startzahl (Wandel-Ereignisse / Verhalten angepasst / Widersprüche):', states.map((s) => `${s.events.filter((e) => e.type === 'selbstbild-wandel').length}/${s.selbstStats.verhalten}/${s.selbstStats.widerspruch}`).join('  '));
  let mitUrsache = 0;
  for (const s of states) {
    const ev = s.events.filter((e) => e.type === 'selbstbild-wandel');
    for (const n of s.npcs.filter((x) => x.selbst)) { assert.ok(n.selbst.wandel.length <= MAX_WANDEL, `${n.name}: ${n.selbst.wandel.length}`); assert.ok(n.selbst.saetze.length >= 3 && n.selbst.saetze.length <= 5); } // (Neuankömmlinge haben es ab der ersten Nacht)
    assert.ok(s.npcs.filter((x) => !isKind(x) && x.abend?.text).length >= s.npcs.filter((x) => !isKind(x)).length - 2, 'fast alle Erwachsenen haben einen Abendgedanken');
    assert.ok(ev.length <= s.npcs.length * MAX_WANDEL);
    for (const e of ev) { assert.ok(e.actor && e.reason); clean(e.text); clean(e.reason); if (e.cause != null && findEvent(s, e.cause)) mitUrsache++; }
    assert.ok(s.selbstStats.wandel >= s.npcs.filter((x) => x.selbst).reduce((a, n) => a + n.selbst.wandel.length, 0)); // wer eben erst zugezogen ist, hat bis zur ersten Nacht noch kein Selbstbild (wie oben)
    assert.ok(s.selbstStats.bestaetigt > s.selbstStats.widerspruch, 'meist bestätigt der Tag das Selbstbild');
  }
  assert.ok(mitUrsache >= 3, 'Ursachenkette vorhanden');
  // Wie oft ein Selbstbild sich wandelt, über den ganzen Lauf gezählt (Kennzahlen) und über den breiten Satz: vorher „in mindestens 3 von 6“, jetzt derselbe Anteil (die Hälfte).
  // Gemessen (BREIT, 90 Tage): Wandel in 24 von 24 Dörfern, 2 bis 4 je Dorf, Mittel 2,96 ± 0,17 (Jahreslauf aus ebenso in 24 von 24).
  const wandel = breit(90).map((k) => k.ev['selbstbild-wandel'] ?? 0);
  assert.ok(wandel.filter((x) => x >= 1).length >= wandel.length / 2, `Wandel je Dorf: ${wandel}`);
});
