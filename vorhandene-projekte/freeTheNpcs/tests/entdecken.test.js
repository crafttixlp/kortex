// Offenes Entdecken: Schalter aus = bitgleich; mit 'an' finden Bewohner eigene Kategorien, benennen sie, geben sie weiter,
// werden durch Übung genauer, lernen offen über Dinge der Welt und durch Vorzeigen und Vormachen.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createState, advance } from '../src/core/sim.js';
import { serialize, deserialize } from '../src/core/save.js';
import { erfahre, registriereBereich, bereiche, entdeckenWahl, describeEntdecken, entdeckenDaten, schaerfe, besterWeg, meldeWelt, spielerZeigt, weltWissen, weltName,
  spielerMachtVor, naechsterVersuch, versuche, koennenDaten, entdeckenTag, erklaere, benenneUm, KOENNEN, GRENZEN } from '../src/core/entdecken/index.js';
import { BREIT, jeLauf } from './helpers.js';

const DAY = 1440;
const hash = (s) => crypto.createHash('sha1').update(JSON.stringify(s)).digest('hex');
const PRONOMEN = /(^| )(er|sie|ihn|ihm|ihr|sein|seine|seinen|seinem|ihre|ihren|ihrem)( |$)/;
const an = (seed) => { const s = createState(seed); s.settings.entdecken = 'an'; return s; };
const NEU = ['entdeckung', 'wiedererkannt', 'geschaerft', 'dorfwissen', 'wortstreit', 'entdeckung-erklaert', 'vorgezeigt', 'vorgemacht', 'gelungen', 'gekonnt', 'misslungen', 'erweitert', 'wort-gelernt'];
const MLG = { name: 'Wassersprung', schritte: [{ tat: 'nehmen', ziel: 'water_bucket' }, { tat: 'springen' }, { tat: 'setzen', ziel: 'water', wann: 'kurz vor dem Boden', genau: true }, { tat: 'aufheben', ziel: 'water' }] };

test("Schalter aus (ohne Angabe oder 'aus') ist bitgleich: kein Feld, kein Ereignis", () => {
  const ohne = createState(1), aus = createState(1); aus.settings.entdecken = 'aus';
  for (const s of [ohne, aus]) advance(s, 12 * DAY);
  delete aus.settings.entdecken;
  assert.equal(hash(aus), hash(ohne));
  assert.equal(ohne.entdeckungen, undefined);
  assert.ok(ohne.npcs.every((n) => n.entd === undefined));
  assert.ok(!ohne.events.some((e) => NEU.includes(e.type)));
  const n = ohne.npcs[0];
  assert.equal(meldeWelt(ohne, n, { schluessel: 'stone', eig: { hart: 1 } }), null);
  assert.equal(spielerZeigt(ohne, n, { schluessel: 'stone', eig: { hart: 1 }, name: 'Stein' }), null);
  assert.equal(spielerMachtVor(ohne, n, MLG), null);
  assert.equal(hash(aus), hash(ohne));
});

test('an: deterministisch, Spielstand hin und zurück, Bewohner entdecken und benennen Eigenes, alles mit Urheber und Grund', () => {
  const a = an(4), b = an(4);
  advance(a, 25 * DAY); advance(b, 25 * DAY);
  assert.equal(hash(a), hash(b));
  const c = deserialize(serialize(a)); advance(a, 2 * DAY); advance(c, 2 * DAY);
  assert.equal(hash(c.npcs), hash(a.npcs));
  const K = Object.values(a.entdeckungen);
  assert.ok(K.length >= 1, 'mindestens eine Entdeckung');
  for (const k of K) { assert.match(k.wort, /^[A-ZÄÖÜ][a-zäöüß]+$/); assert.ok(k.bedeutung && k.erfinder && Object.keys(k.kenner).length); }
  assert.equal(new Set(K.map((k) => k.wort)).size, K.length, 'kein Wort doppelt');
  const ev = a.events.filter((e) => NEU.includes(e.type));
  assert.ok(ev.some((e) => e.type === 'entdeckung'));
  for (const e of ev) { assert.ok(e.actor && e.reason && e.text); assert.doesNotMatch(e.text, PRONOMEN, e.text); }
  const wer = a.npcs.find((n) => describeEntdecken(a, n).length);
  assert.ok(wer && entdeckenDaten(a, wer)[0].wort);
  for (const n of a.npcs) assert.ok(JSON.stringify(n.entd ?? {}).length < 6000, `Speicher je Bewohner klein (${n.name})`);
});

test('Weitergeben: wer es selbst kennt, erkennt es sofort; sonst nur gehört, bis selbst erlebt; ungenutzt vergessen', () => {
  const s = an(2), [a, b, c] = s.npcs;
  registriereBereich({ id: 'probe', art: 'Probe', namen: ['rot', 'rund', 'süß'], frag: ['Rot', 'Rund', 'Süß'], merkmale: () => null, minN: 4, takt: 'nie' });
  for (let i = 0; i < 8; i++) { s.t += 300; erfahre(s, a, 'probe', { x: [1, 1, 0] }); if (i < 3) erfahre(s, b, 'probe', { x: [1, 1, 0] }); }
  const kon = Object.values(s.entdeckungen).find((k) => k.bereich === 'probe');
  assert.ok(kon, 'aus wiederholter Erfahrung wird ein Konzept'); assert.equal(kon.erfinder, a.name); assert.match(kon.bedeutung, /rot/);
  erklaere(s, a, b, kon); erklaere(s, a, c, kon);
  assert.equal(kon.kenner[b.name].eigen, true); assert.equal(kon.kenner[c.name].eigen, false);
  s.t += 60; erfahre(s, c, 'probe', { x: [1, 1, 0] });
  assert.equal(kon.kenner[c.name].eigen, true, 'selbst erlebt');
  assert.ok(s.events.some((e) => e.type === 'wiedererkannt' && e.actor === c.name));
  assert.equal(benenneUm(s, kon, 'Kirschglück', 'n'), true); assert.equal(benenneUm(s, kon, 'x y'), false);
  s.t += 40 * DAY; entdeckenTag(s);
  assert.equal(s.entdeckungen[kon.id], undefined, 'nach langer Zeit vergessen');
});

test('Selbst besser werden: Übung schärft, Anfänger werfen zusammen, Geübte unterscheiden; ein eigener Weg bildet sich', () => {
  const s = an(3), n = s.npcs[0];
  registriereBereich({ id: 'probe2', art: 'Probe', namen: ['a', 'b', 'c', 'd'], frag: ['Aha', 'Bebe', 'Cece', 'Dede'], merkmale: () => null, minN: 4, takt: 'nie' });
  const A = [0.9, 0.6, 0, 0], B = [0.9, 0.35, 0, 0];
  erfahre(s, n, 'probe2', { x: A }); s.t += 60; erfahre(s, n, 'probe2', { x: B });
  assert.equal(n.entd.b.probe2.k.length, 1, 'Anfänger: beides ist dasselbe');
  assert.ok(schaerfe(n, 'probe2') < 0.1);
  for (let i = 0; i < 200; i++) { s.t += 60; erfahre(s, n, 'probe2', { x: i % 2 ? A : [0, 0, 0.9, 0.9] }); }
  assert.ok(schaerfe(n, 'probe2') > 0.6, `geübt (${schaerfe(n, 'probe2')})`);
  assert.ok(besterWeg(n, 'probe2'), 'ein bewährter eigener Weg');
  assert.ok(s.events.some((e) => e.type === 'geschaerft' && e.actor === n.name));
  const m = s.npcs[1]; m.entd = { w: null, b: { probe2: { k: [], nr: 0, u: 400 } } };
  erfahre(s, m, 'probe2', { x: A }); s.t += 60; erfahre(s, m, 'probe2', { x: B });
  assert.equal(m.entd.b.probe2.k.length, 2, 'Geübte unterscheiden fein');
});

test('Welt: Unbekanntes wird zu eigenen Sorten, neue Eigenschaften werden angenommen, Ähnliches wird übertragen, Taten gelernt', () => {
  const s = an(5), n = s.npcs[0];
  for (let i = 0; i < 12; i++) { s.t += 400; meldeWelt(s, n, { schluessel: i % 2 ? 'oak_log' : 'birch_log', art: 'block', eig: { hart: 0.5, brennbar: 0.9, tragbar: 1 }, tat: 'abbauen', folge: 0.5 }); }
  const sorte = Object.values(s.entdeckungen).find((k) => k.bereich === 'welt');
  assert.ok(sorte, 'eine eigene Sorte'); assert.match(sorte.bedeutung, /brennbar/);
  const r = meldeWelt(s, n, { schluessel: 'spruce_log', eig: { hart: 0.5, brennbar: 0.9, tragbar: 1 } });
  assert.equal(r.kon?.id, sorte.id, 'Neues, das ähnelt, gehört zur bekannten Sorte');
  assert.equal(weltName(s, n, 'spruce_log'), sorte.wort);
  meldeWelt(s, n, { schluessel: 'glowsquid', eig: { lebendig: 1, glitschig: 0.8 } });
  assert.deepEqual(s.weltEig, ['glitschig'], 'eine Eigenschaft, die der Kern nie kannte');
  const w = weltWissen(s, n).find((x) => x.schluessel === 'oak_log');
  assert.ok(w.kann.find((k) => k.tat === 'abbauen' && k.ausgang > 0));
  for (let i = 0; i < 200; i++) meldeWelt(s, n, { schluessel: `ding_${i}`, eig: { [`eig${i}`]: 1 } });
  assert.ok(Object.keys(n.entd.welt).length <= 40 && s.weltEig.length <= 12, 'feste Deckel');
});

test('Vorzeigen: der Bewohner merkt sich dein Wort, fest sitzt es nach eigenem Erleben; wer dich nicht mag, bleibt beim eigenen', () => {
  const s = an(6), n = s.npcs[0];
  const r = spielerZeigt(s, n, { schluessel: 'diamond', eig: { hart: 1, selten: 1, tragbar: 1 }, name: 'Diamant', tat: 'abbauen' });
  assert.equal(r.nimmt, true); assert.equal(weltName(s, n, 'diamond'), 'Diamant');
  assert.equal(n.entd.welt.diamond.fest, false);
  meldeWelt(s, n, { schluessel: 'diamond', eig: { hart: 1, selten: 1, tragbar: 1 } });
  assert.equal(n.entd.welt.diamond.fest, true);
  const e = s.events.find((x) => x.type === 'vorgezeigt'); assert.equal(e.actor, 'Du'); assert.equal(e.about, n.name);
  const m = s.npcs[1]; m.rel.Du = { ...(m.rel.Du ?? {}), affection: -60 };
  assert.equal(spielerZeigt(s, m, { schluessel: 'diamond', eig: { hart: 1 }, name: 'Diamant' }).nimmt, false);
});

test('Vormachen: erst nur ein Teil behalten, üben, scheitern, gelingen, können; die Ansicht kann echte Ausgänge melden', () => {
  const s = an(7), n = s.npcs[0];
  const r = spielerMachtVor(s, n, MLG);
  assert.ok(r.stand.weiss >= 1 && r.stand.weiss < 4, 'beim ersten Zusehen nicht alles');
  assert.equal(naechsterVersuch(s, n).vollstaendig, false);
  assert.equal(versuche(s, n, r.ablauf.id).erfolg, false, 'ohne alle Schritte gelingt es nicht');
  spielerMachtVor(s, n, MLG); spielerMachtVor(s, n, MLG);
  const v = naechsterVersuch(s, n); assert.equal(v.vollstaendig, true); assert.equal(v.schritte.length, 4); assert.ok(v.streuung > 200, 'Zeitgefühl am Anfang ungenau');
  let erfolge = 0; for (let i = 0; i < 80; i++) { s.t += 200; if (versuche(s, n, r.ablauf.id).erfolg) erfolge++; }
  const k = koennenDaten(s, n)[0];
  assert.ok(erfolge > 10 && erfolge < 80, `mal gelungen, mal nicht (${erfolge})`);
  assert.ok(k.koennen >= KOENNEN.kannAb && k.zeitgefuehl > 0.8);
  for (const t of ['vorgemacht', 'misslungen', 'gelungen', 'gekonnt']) assert.ok(s.events.some((e) => e.type === t), t);
  const m = s.npcs[1]; spielerMachtVor(s, m, MLG); spielerMachtVor(s, m, MLG); spielerMachtVor(s, m, MLG);
  const vor = m.entd.kann[r.ablauf.id].k; versuche(s, m, r.ablauf.id, { erfolg: true, abweichung: 20 });
  assert.ok(m.entd.kann[r.ablauf.id].k > vor && m.entd.kann[r.ablauf.id].erfolge === 1);
});

test('Jede Kernfunktion hat einen Bereich', () => {
  const ids = bereiche().map((b) => b.id);
  for (const id of ['empfindung', 'gefuehl', 'beduerfnis', 'wert', 'ablauf', 'ort', 'beziehung', 'brauch', 'welt']) assert.ok(ids.includes(id), id);
});

test('Welt wirkt: Üben-Wollen zieht zur Übungshandlung, Gelerntes hält oder drückt die laufende Handlung; Not geht vor', () => {
  const s = an(7), n = s.npcs[0];
  const r = spielerMachtVor(s, n, MLG); assert.equal(n.entd.will, r.ablauf.id);
  n.needs.hunger = 80; n.needs.energy = 80; n.action = 'work'; n.arrived = true;
  const lauf = (sc) => { n.scores = sc; entdeckenWahl(s, n); return n.scores; };
  let sc = lauf({ hobby: 0.3, relax: 0.2, wander: 0.1, eat: 0.3, work: 0.3 });
  assert.ok(sc.hobby > 0.3 && sc.hobby <= 0.35 + 1e-9, `hobby ${sc.hobby}`); assert.equal(sc.relax, 0.2); assert.equal(sc.eat, 0.3);
  n.needs.hunger = 30; assert.equal(lauf({ hobby: 0.3, work: 0.3 }).hobby, 0.3, 'etwas Dringendes: kein Zug');
  n.needs.hunger = 80; n.entd.will = null;
  for (let i = 0; i < 3; i++) { s.t += 10; meldeWelt(s, n, { schluessel: 'beere', eig: { essbar: 1 }, tat: 'sammeln', folge: 0.9 }); }
  sc = lauf({ work: 0.5, hobby: 0.3 }); assert.ok(sc.work > 0.5 && sc.work <= 0.55 + 1e-9, `gut: ${sc.work}`); assert.equal(sc.hobby, 0.3);
  s.t += 200; assert.equal(lauf({ work: 0.5 }).work, 0.5, 'Wahrnehmung zu lange her');
  for (let i = 0; i < 8; i++) { s.t += 10; meldeWelt(s, n, { schluessel: 'beere', eig: { essbar: 1 }, tat: 'sammeln', folge: -1 }); }
  assert.ok(lauf({ work: 0.5 }).work < 0.5, 'schlecht drückt');
  // Not geht vor: bei Hunger < 25 nichts gegen das Essen, bei Energie < 30 nichts gegen das Schlafen
  n.needs.hunger = 20; n.action = 'eat'; assert.equal(lauf({ eat: 0.5, work: 0.4 }).eat, 0.5, 'Essen wird nicht gedrückt');
  n.action = 'work'; n.entd.welt.beere.v = 1; assert.equal(lauf({ eat: 0.5, work: 0.4 }).work, 0.4, 'nichts hebt etwas anderes über das Essen');
  n.needs.hunger = 80; n.needs.energy = 20; n.action = 'sleep'; n.entd.welt.beere.v = -1; assert.equal(lauf({ sleep: 0.5, work: 0.4 }).sleep, 0.5, 'Schlafen wird nicht gedrückt');
});

test('eigen heißt selbst erlebt: der Deckel konzepteJe hält, auch wenn ein Konzept nur erklärt wird', () => {
  const s = an(2), [a, b] = s.npcs;
  registriereBereich({ id: 'probeD', art: 'Probe', namen: ['rot', 'rund', 'süß'], frag: ['Rot', 'Rund', 'Süß'], merkmale: () => null, minN: 4, takt: 'nie', max: 1 });
  for (let i = 0; i < 8; i++) { s.t += 300; erfahre(s, a, 'probeD', { x: [1, 1, 0] }); erfahre(s, b, 'probeD', { x: [0, 0, 1] }); }
  const k1 = Object.values(s.entdeckungen).find((k) => k.erfinder === a.name && k.bereich === 'probeD'), k2 = Object.values(s.entdeckungen).find((k) => k.erfinder === b.name && k.bereich === 'probeD');
  assert.ok(k1 && k2);
  s.t += 60; erfahre(s, b, 'probeD', { x: [1, 1, 0] }); s.t += 60; erfahre(s, b, 'probeD', { x: [1, 1, 0] }); // b hat auch etwas Eigenes, das zu k1 passt, aber schon sein eines Konzept
  erklaere(s, a, b, k1);
  const eigene = (n) => Object.values(s.entdeckungen).filter((k) => k.bereich === 'probeD' && k.kenner[n.name]?.eigen).length;
  assert.equal(eigene(b), 1, 'b bleibt bei einem eigenen Konzept (Deckel)'); assert.equal(k1.kenner[b.name].eigen, false, 'k1 ist für b nur gehört');
});

test('Vergessen löst die eigene Häufung: später kein „nur gehört“, auch nicht für den Erfinder', () => {
  const s = an(2), [a, b] = s.npcs;
  registriereBereich({ id: 'probeV', art: 'Probe', namen: ['rot', 'rund', 'süß'], frag: ['Rot', 'Rund', 'Süß'], merkmale: () => null, minN: 4, takt: 'nie' });
  for (let i = 0; i < 8; i++) { s.t += 300; erfahre(s, a, 'probeV', { x: [1, 1, 0] }); }
  const kon = Object.values(s.entdeckungen).find((k) => k.bereich === 'probeV'); assert.equal(kon.erfinder, a.name);
  erklaere(s, a, b, kon);
  s.t += 40 * DAY; kon.kenner[b.name].t = s.t; entdeckenTag(s);
  assert.equal(kon.kenner[a.name], undefined, 'a hat es vergessen');
  assert.ok(a.entd.b.probeV.k.every((h) => h.kon !== kon.id), 'die Häufung ist gelöst');
  for (let i = 0; i < 3; i++) { s.t += 60; erfahre(s, a, 'probeV', { x: [1, 1, 0] }); }
  assert.ok(!kon.kenner[a.name] || kon.kenner[a.name].eigen, 'kein Erfinder als „nur gehört“');
});

test('Speicher je Bewohner über den breiten Satz (Startzahlen 1–24, 27 Tage, Entdecken an): im Mittel und im Größten unter 6000 Byte', () => {
  // Ohne Deckel gemessen: Startzahl 4 mit Jahreslauf 6062 B (ohne Jahreslauf 5660 bis 5698), also schon knapp; seither deckelt schicht.js (deckeln) n.entd hart unter 5800 B.
  // Gemessen mit Deckel (144 Bewohner aus 24 Dörfern, 27 Tage): im Mittel 5222 B, größter 5791 B.
  const g = jeLauf(BREIT, 27, (s) => s.npcs.map((n) => JSON.stringify(n.entd ?? {}).length), { entdecken: 'an' }).flat();
  const mittel = g.reduce((a, b) => a + b, 0) / g.length, max = Math.max(...g);
  assert.ok(max < GRENZEN.speicher && max < 6000, `größter Speicher ${max}`);
  assert.ok(mittel < 6000, `mittlerer Speicher ${Math.round(mittel)}`);
});
