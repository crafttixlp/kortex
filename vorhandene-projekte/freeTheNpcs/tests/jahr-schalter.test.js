// Jahreslauf, Teil 3: Schalter 'aus' ist bitgleich zum Stand davor; Spielstand Fassung 23 lädt; Größen; keine Pronomen; Gesprächsthemen mit Belegen.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createState, advance } from '../src/core/sim.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { sprich, neuesGespraech, aufloesen } from '../src/core/sprache/index.js';
import { jahrChoice, JAHR_PAUSE } from '../src/core/jahr-talk.js';
import { jahrAn } from '../src/core/jahr-basis.js';
import { run, DAY } from './helpers.js';

const PRON = /\b(er|sie|ihn|ihm|ihr|ihre|ihren|seine|seinen|seinem|sein)\b/i;
const MEINE = /^(jahreszeit|erster-schnee|ernte|feuer|vorrat-|feiertag-|bau-)/;
// Fingerabdrücke des Standes davor (origin/dinge-sinne-koerper, 30 Tage, gesamter Zustand ohne Einstellung 'jahr'), gemessen mit dem Quellstand ohne Jahreslauf.
// Neu gemessen nach dem Einmischen der Durchsicht vom November 2026 (deren Fehlerbehebungen ändern Zahlen der Simulation); 'aus' bleibt frei vom Jahreslauf (die Prüfungen darüber).
// Noch einmal neu gemessen nach dem Einmischen von PR 35: die Ausbesserungen im Gehirn gelten seither nur mit Eigensinn (davor 6b02e016…, 4eb18463…, 711a11e2…).
const VOR = { 1: '4bdfdf14698213415331050fde4bc7c1094822e4', 2: '13e3edb0ec5ff62779596f3e59389bc5b4de6069', 3: '1059c5ce9bc6f4f4ac39f36c1945523f7e27d095' };

test("'aus' ist bitgleich zum Stand vor dem Jahreslauf (Startzahlen 1 bis 3, 30 Tage): kein Ereignis, kein Zähler, kein Zufall, keine Felder", () => {
  for (const seed of [1, 2, 3]) {
    const s = createState(seed); s.settings.jahr = 'aus'; const rng0 = s.rng;
    advance(s, 30 * DAY);
    assert.equal(s.jahr, undefined); assert.equal(s.natur, undefined); assert.ok(s.npcs.every((n) => n.vorrat === undefined && n.jahrT === undefined));
    assert.ok(!s.events.some((e) => MEINE.test(e.type)));
    assert.ok(!s.dinge.some((d) => d.bau));
    delete s.settings.jahr;
    assert.equal(crypto.createHash('sha1').update(JSON.stringify(s)).digest('hex'), VOR[seed], `Startzahl ${seed}`);
    assert.notEqual(s.rng, rng0);
  }
});

test("'aus' beim Start zieht keine Zufallszahl: derselbe Haupt-Strom wie mit 'an'", () => {
  const a = createState(5), b = createState(5); b.settings.jahr = 'aus';
  assert.equal(a.rng, b.rng); assert.equal(jahrAn(a), true); assert.equal(jahrAn(b), false);
});

test('Der Jahreslauf zieht nie aus dem Haupt-Strom: Zufallsstrom des Jahres ist ein eigener', () => {
  const s = createState(2); advance(s, 3 * DAY); assert.ok(typeof s.jahr.rng === 'number' && s.jahr.rng !== s.rng);
});

test('Spielstand Fassung 23 lädt: Schalter an, Jahreslauf beginnt beim ersten Schritt, speichern und weiterlaufen ergibt denselben Verlauf', () => {
  assert.ok(SAVE_VERSION >= 24);
  const s = createState(4); s.settings.jahr = 'aus'; advance(s, 3 * DAY); delete s.settings.jahr;
  const alt = JSON.parse(serialize(s)); alt.version = 23;
  const g = deserialize(JSON.stringify(alt)); assert.equal(g.settings.jahr, 'an'); assert.equal(g.jahr, undefined);
  advance(g, 8 * DAY); assert.ok(g.jahr && g.natur && g.npcs.some((n) => n.vorrat));
  const h = deserialize(JSON.stringify(alt)); advance(h, 4 * DAY);
  const h2 = deserialize(serialize(h)); advance(h2, 4 * DAY);
  assert.equal(JSON.stringify(h2), JSON.stringify(g), 'Speichern in der Mitte ändert nichts');
});

test('Größen: je Bewohner höchstens rund 300 Byte mehr, der Dorfteil (Jahr und Natur) höchstens 4 KB, auch nach zwei Spieljahren', () => {
  for (const seed of [1, 2, 3]) {
    const an = run(seed, 48), aus = createState(seed); aus.settings.jahr = 'aus'; advance(aus, 48 * DAY);
    const dorf = Buffer.byteLength(JSON.stringify(an.jahr ?? {})) + Buffer.byteLength(JSON.stringify(an.natur ?? {}));
    let max = 0;
    for (const n of an.npcs) { const o = aus.npcs.find((x) => x.name === n.name); if (!o) continue; const extra = Object.keys(n).filter((k) => !(k in o)).reduce((a, k) => a + Buffer.byteLength(JSON.stringify(n[k])) + k.length + 4, 0); max = Math.max(max, extra); }
    console.log(`Größen Startzahl ${seed}: Dorfteil ${dorf} Byte, größtes Plus je Bewohner ${max} Byte`);
    assert.ok(dorf <= 4096, `Dorfteil ${dorf}`); assert.ok(max <= 300, `je Bewohner ${max}`);
  }
});

test('Keine Pronomen für Bewohner in allen Ereignissen des Jahreslaufs (12 Startzahlen)', () => {
  let n = 0; const typen = new Set();
  for (let seed = 1; seed <= 12; seed++) for (const e of run(seed, 48).events.filter((x) => MEINE.test(x.type))) { n++; typen.add(e.type); assert.ok(!PRON.test(e.text) && !PRON.test(e.reason), `${e.type}: ${e.text} | ${e.reason}`); assert.ok(e.actor && e.reason); }
  console.log(`geprüft: ${n} Ereignisse, Arten: ${[...typen].sort().join(' ')}`);
  assert.ok(typen.size >= 8, `Arten ${typen.size}`);
});

const lage = () => { const s = createState(3); advance(s, 40 * DAY); return s; }; // Herbst, ein Feiertag im Gedächtnis, Baustelle und Bauwerke
test('Gesprächsthemen des Jahreslaufs werden zu Sätzen ohne Pronomen, ihre Belege lösen auf den echten Zustand auf', () => {
  const s = lage(), [a, b] = s.npcs, F = s.jahr.feier[0];
  const themen = [{ kind: 'jahreszeit', sub: 'jetzt' }, { kind: 'vorrat', sub: 'sorge' }, { kind: 'vorrat', sub: 'froh' }, { kind: 'feiertag', sub: 'vor', id: F.key }, { kind: 'feiertag', sub: 'rueck', id: F.key }, { kind: 'baustelle', sub: 'fertig' }];
  for (const topic of themen) {
    const sp = sprich(s, a, b, 'plaudern', { topic, alt: 'x', gespraech: neuesGespraech(a, b), turn: 1, where: 'im Dorf' });
    assert.ok(sp, topic.kind);
    assert.ok(!PRON.test(sp.text), sp.text);
    assert.ok(sp.inhalt.fakten.length >= 1 && sp.inhalt.fakten.every((f) => aufloesen(s, f.ref)), `${topic.kind}/${topic.sub}: Beleg`);
  }
});

test('Wer wenig Vorrat hat, spricht im Spätherbst vom Winter; mit Schalter aus kommt kein Jahresthema', () => {
  const s = lage(), [a, b] = s.npcs; a.vorrat = { e: 0, h: 0, s: 1 }; a.m3 ??= {};
  let c = null; for (let i = 0; i < 200 && !c; i++) { s.t += 31; delete a.jahrT; c = jahrChoice(s, a, b, 'plaudern', 50); }
  assert.ok(c && ['vorrat', 'baustelle', 'feiertag', 'jahreszeit'].includes(c.topic.kind), 'irgendwann kommt ein Jahresthema');
  assert.ok(c.reason && !PRON.test(c.reason), c.reason);
  a.jahrT = Math.round(s.t); assert.equal(jahrChoice(s, a, b, 'plaudern', 50), null, 'Sperrzeit nach einem Jahresthema'); assert.ok(JAHR_PAUSE > 0);
  s.settings.jahr = 'aus'; delete a.jahrT; for (let i = 0; i < 30; i++) { s.t += 40; assert.equal(jahrChoice(s, a, b, 'plaudern', 50), null); }
});
