// Menschlicher, Teil 3b, Gruppen und Außenseiter: Aus Nähe und Zusammensein entsteht ein Freundeskreis mit Wir-Gefühl; wer kaum Anschluss hat, spürt es
// und wird von Warmherzigen einbezogen; niemand bleibt durch die Mechanik für immer draußen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { adjust } from '../src/core/relations.js';
import { menschlich3Daily } from '../src/core/menschlich3.js';
import { kreisOf, istAussen, aussenTon, kreisScores } from '../src/core/m3-kreis.js';
import { m3bChoice } from '../src/core/m3-talk2.js';
import { mx3 } from '../src/core/m3-basis.js';
import { sprich, neuesGespraech, aufloesen } from '../src/core/sprache/index.js';
import { DAY } from './helpers.js';

const npc = (s, name) => s.npcs.find((n) => n.name === name);
const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const sauber = (t) => { for (const g of GENDERED) assert.ok(!` ${t} `.includes(g), `Pronomen "${g}" in: ${t}`); };
// Mara, Bertram und Otto werden enge Freunde (gegenseitig), Ilka kennt niemanden näher
function welt(seed = 1) {
  const s = createState(seed); s.settings.dinge = 'aus'; s.settings.koerper = 'aus'; advance(s, DAY);
  const [a, b, c] = ['Mara', 'Bertram', 'Otto'].map((x) => npc(s, x));
  for (const [x, y] of [[a, b], [a, c], [b, c]]) for (const [p, q] of [[x, y], [y, x]]) adjust(p.rel, q.name, { affection: 50, familiarity: 70, trust: 40 }, s.t);
  return { s, a, b, c, ilka: npc(s, 'Ilka') };
}
const tag = (s, n = 1) => { for (let i = 0; i < n; i++) { s.t += DAY; menschlich3Daily(s); } };

test('Kreis: drei, die einander nahe sind, werden ein Freundeskreis (Ereignis mit Urheber, Grund), das Wir-Gefühl wächst, wenn man sich sieht', () => {
  const { s, a, b, c } = welt();
  menschlich3Daily(s);
  const k = kreisOf(s, a); assert.ok(k, 'Kreis'); assert.deepEqual([...k.m].sort(), ['Bertram', 'Mara', 'Otto']);
  assert.ok([a, b, c].every((n) => n.m3.kr === k.id));
  const ev = s.events.find((e) => e.id === k.event); assert.equal(ev.type, 'kreis'); assert.ok(k.m.includes(ev.actor)); assert.ok(ev.reason.includes('Zeit'), ev.reason);
  assert.ok(a.mem.episodes.some((e) => e.kind === 'kreis' && e.event === k.event));
  const wir0 = k.wir;
  for (let i = 0; i < 6; i++) { for (const [x, y] of [[a, b], [a, c], [b, c]]) { x.m3.gesehen[y.name] = s.t; y.m3.gesehen[x.name] = s.t; } tag(s); }
  assert.ok(kreisOf(s, a).wir > wir0 + 8, `Wir-Gefühl ${wir0} -> ${kreisOf(s, a).wir}`);
});

test('Mitglieder bevorzugen einander (Gesprächsabsichten) und reden über „die anderen“; der Kreis löst sich auf, wenn die Nähe weg ist', () => {
  const { s, a, b, ilka } = welt();
  menschlich3Daily(s);
  const mit = { plaudern: 0.3, kompliment: 0.3, spott: 0.3, klagen: 0.3 }, ohne = { ...mit };
  kreisScores(s, a, b, mit); kreisScores(s, a, ilka, ohne);
  assert.ok(mit.plaudern > ohne.plaudern && mit.kompliment > ohne.kompliment && mit.spott < ohne.spott, JSON.stringify([mit, ohne]));
  // ein Außenseiter ist in der Welt; Mitglieder sprechen über ihn
  ilka.m3.au = 60; ilka.m3.aussenSeit = s.t - 5 * DAY;
  let t = null;
  for (let i = 0; i < 400 && !t; i++) { s.t += 5 * DAY; t = mx3(s, () => m3bChoice(s, a, b, 'plaudern', 40)); if (t && t.topic.kind !== 'kreis') t = null; }
  assert.ok(t, 'Thema Kreis'); assert.ok(t.reason.includes('Freundeskreis'), t.reason);
  const sp = sprich(s, a, b, 'plaudern', { topic: { kind: 'kreis', sub: 'andere', x: 'Ilka' }, alt: 'x', gespraech: neuesGespraech(a, b), turn: 1, where: 'im Dorf' });
  assert.ok(sp?.text.includes('Ilka'), sp?.text); sauber(sp.text); assert.ok(sp.inhalt.fakten.every((f) => aufloesen(s, f.ref)));
  // Nähe weg: der Kreis zerfällt
  for (const x of [a, b, npc(s, 'Otto')]) for (const y of [a, b, npc(s, 'Otto')]) if (x !== y) { x.rel[y.name].affection = -10; x.rel[y.name].familiarity = 20; }
  menschlich3Daily(s); assert.equal(kreisOf(s, a), null); assert.ok(s.events.some((e) => e.type === 'kreis-ende'));
});

test('Außenseiter: wer kaum Anschluss hat, spürt es (Einsamkeit, Ton vorsichtig oder trotzig, Gespräch darüber mit Beleg)', () => {
  const { s, ilka } = welt();
  tag(s, 16);
  assert.ok(istAussen(ilka), `Anschluss ${ilka.m3.au}`);
  const ev = s.events.find((e) => e.type === 'aussenseiter' && e.actor === 'Ilka'); assert.ok(ev && ev.reason.includes('Anschluss'), ev?.reason);
  assert.ok(ilka.feelings.einsamkeit > 0, 'Einsamkeit');
  assert.ok(['vorsichtig', 'trotzig'].includes(aussenTon(ilka)));
  assert.ok(ilka.mem.episodes.some((e) => e.kind === 'aussen'));
  // der Ton wirkt auf die Gesprächsabsichten
  const s1 = { plaudern: 0.4, kompliment: 0.4, spott: 0.1, klagen: 0.2 }; kreisScores(s, ilka, npc(s, 'Jonas'), s1);
  assert.notDeepEqual(s1, { plaudern: 0.4, kompliment: 0.4, spott: 0.1, klagen: 0.2 });
  for (const ton of ['vorsichtig', 'trotzig']) {
    ilka.grudge = ton === 'trotzig' ? 1.5 : 1; ilka.w.social = 0.7; assert.equal(aussenTon(ilka), ton);
    const sp = sprich(s, ilka, npc(s, 'Jonas'), 'klagen', { topic: { kind: 'aussen' }, alt: 'x', gespraech: neuesGespraech(ilka, npc(s, 'Jonas')), turn: 1, where: 'im Dorf' });
    assert.ok(sp?.text, ton); sauber(sp.text); assert.ok(sp.inhalt.fakten.every((f) => aufloesen(s, f.ref)), ton);
  }
});

test('Einbeziehen: Warmherzige holen den Außenseiter dazu (Ereignis, Vorhaben, Zuneigung); niemand bleibt für immer draußen', () => {
  const { s, a, ilka } = welt();
  a.curious = true; a.forgive = 2;
  tag(s, 16); for (const n of s.npcs) n.plan = null; // nur die Nacht läuft hier: Vorhaben werden nicht abgearbeitet assert.ok(istAussen(ilka));
  const vor = ilka.rel[a.name]?.affection ?? 0;
  for (let i = 0; i < 40 && !s.events.some((e) => e.type === 'einbezogen'); i++) { for (const n of s.npcs) n.plan = null; tag(s); } // Vorhaben werden hier nie abgearbeitet: ohne das Leeren bleiben die Helfer durch ein Kreis-Treffen für immer vergeben (hing sonst am Zufallsverlauf)
  const ev = s.events.find((e) => e.type === 'einbezogen'); assert.ok(ev, 'Einbeziehen');
  const helfer = npc(s, ev.actor); assert.equal(ev.about, 'Ilka'); assert.ok(ev.reason.includes('Anschluss'));
  assert.ok(s.events.some((e) => e.type === 'vorhaben' && e.cause === ev.id), 'Vorhaben mit Ursache');
  assert.ok(ilka.mem.episodes.some((e) => e.kind === 'einbezogen' && e.who.includes(helfer.name)));
  assert.ok(ilka.m3.au < 60); assert.ok(ilka.rel[helfer.name].affection >= (helfer === a ? vor : 0) - 1);
  // je länger jemand draußen ist, desto wahrscheinlicher: über einen langen Lauf wird jeder Außenseiter einbezogen
  const lang = createState(1); advance(lang, 100 * DAY);
  assert.ok((lang.m3.stats.einbezogen ?? 0) >= 1 || !lang.npcs.some((n) => istAussen(n)), JSON.stringify(lang.m3.stats));
  const dauer = lang.npcs.filter((n) => n.m3.aussenSeit != null).map((n) => (lang.t - n.m3.aussenSeit) / DAY);
  assert.ok(dauer.every((d) => d < 60), `Außenseiter seit ${dauer.join(', ')} Tagen`);
});
