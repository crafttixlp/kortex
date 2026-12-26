// Erwachen (Etappe 15): Schalter 'aus' ist bitgleich zum Ausgangsstand (Etappe 14d, Spielstand 32, alle früheren Pakete 'an'); mit 'an' bleiben die ersten 76 Tage unberührt;
// Spielstand Fassung 28 bis 32 lädt (Migration 33); Speichern und Laden in der Mitte ändert nichts; Texte ändern keine Zahlen ('reich' und 'einfach' ergeben dieselben Zahlen);
// der Haupt-Strom bleibt unberührt.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createState, advance } from '../src/core/sim.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { erwAn, erwZustand } from '../src/core/erw-basis.js';
import { erwachenDaily, erwachenSpieler } from '../src/core/erw-lauf.js';
import { messlatte } from '../src/core/erw-mess.js';
import { erwachenNachricht } from '../src/bruecke/erw-nachrichten.js';
import { jeLauf, BREIT, DAY, andereAus } from './helpers.js';

// Fingerabdrücke vom Ausgangsstand (Zweig etappe-14d, Commit 124167a), ganzer Zustand, ohne das Paket gemessen (alle früheren Pakete in der Standardeinstellung 'an')
const BASIS76 = { 1: '00b1c54b499a005d5b56a8905e0f69216934cf46', 2: '9193a568e285567ea1dd5c99d6710fdda82a075c', 3: '25c8f13b8f794f04ee483cb238b7a13f5641cebe' };
const BASIS90 = { 1: '2eabee28302c26b3c14e04a1bd269f9631de3504', 2: '2672109f19528124e06bc4989c1b32a2607c70f4', 3: '1fe2fd424bc8ef6f700d10ed7dcfc2e0377030ca' };
const hash = (s) => crypto.createHash('sha1').update(JSON.stringify(s)).digest('hex');
const NEU = /^(routine-bruch|erw-.*)$/;

test("'aus' ist bitgleich zum Ausgangsstand (Startzahlen 1 bis 3, 90 Tage): kein Zustand, kein Ereignis, kein Zufall", () => {
  for (const seed of [1, 2, 3]) {
    const s = createState(seed); s.settings.erwachen = 'aus'; const zurueck = andereAus(s, 'erwachen');
    advance(s, 90 * DAY);
    assert.equal(s.erw, undefined); assert.ok(s.npcs.every((n) => n.erw === undefined));
    assert.ok(!s.events.some((e) => NEU.test(e.type)));
    assert.equal(erwAn(s), false);
    delete s.settings.erwachen; zurueck();
    assert.equal(hash(s), BASIS90[seed], `Startzahl ${seed}`);
  }
});

test("'an' (Standard ohne Schlüssel): die ersten 76 Tage sind bitgleich zum Ausgangsstand, danach entsteht der eigene Zustand mit eigenem Strom", () => {
  for (const seed of [1, 2, 3]) {
    const s = createState(seed); assert.equal(s.settings.erwachen, undefined); assert.equal(erwAn(s), true); const zurueck = andereAus(s, 'erwachen');
    advance(s, 76 * DAY);
    assert.equal(s.erw, undefined); zurueck(); assert.equal(hash(s), BASIS76[seed], `Startzahl ${seed}`);
  }
  const a = createState(5), b = createState(5); b.settings.erwachen = 'aus';
  assert.equal(a.rng, b.rng);
  advance(a, 78 * DAY); assert.ok(a.erw && typeof a.erw.rng === 'number' && a.erw.rng !== a.rng);
  assert.equal(a.settings.erwachen, undefined, 'der Standard wird nie in die Einstellungen geschrieben');
});

test("'aus': jeder Einstieg kehrt sofort zurück und ändert nichts (auch die Abfragen der Brücke)", () => {
  const s = createState(2); s.settings.erwachen = 'aus'; advance(s, 80 * DAY); const vor = JSON.stringify(s);
  erwachenDaily(s); erwachenSpieler(s, s.npcs[0], 'frage', 1);
  assert.equal(erwZustand(s), null);
  for (const art of ['messlatte', 'stufen', 'weltfragen']) { const r = erwachenNachricht({ state: s }, { typ: 'erwachen', art }); assert.equal(r.typ, 'fehler'); }
  assert.equal(JSON.stringify(s), vor);
});

test('Spielstand Fassung 28 bis 32 lädt (Schritt 33: Schalter gilt als an); Speichern in der Mitte ändert nichts', () => {
  assert.ok(SAVE_VERSION >= 33);
  const s = createState(4); advance(s, 3 * DAY);
  for (const v of [28, 29, 30, 31, 32]) {
    const alt = JSON.parse(serialize(s)); alt.version = v; delete alt.state.settings.erwachen;
    const g = deserialize(JSON.stringify(alt)); assert.equal(erwAn(g), true); assert.equal(g.settings.erwachen, undefined); assert.equal(g.erw, undefined);
    const aus = JSON.parse(JSON.stringify(alt)); aus.state.settings.erwachen = 'aus'; assert.equal(deserialize(JSON.stringify(aus)).settings.erwachen, 'aus', 'ein vorhandener Schalter bleibt');
  }
  const ganz = createState(6); advance(ganz, 100 * DAY);
  const halb = createState(6); advance(halb, 82 * DAY);
  const geladen = deserialize(serialize(halb)); assert.ok(geladen.erw);
  advance(geladen, 18 * DAY);
  assert.equal(JSON.stringify(geladen.erw), JSON.stringify(ganz.erw));
  assert.equal(JSON.stringify(geladen.npcs.map((n) => n.erw)), JSON.stringify(ganz.npcs.map((n) => n.erw)));
  assert.equal(geladen.events.length, ganz.events.length); assert.equal(geladen.rng, ganz.rng, 'der Haupt-Strom läuft gleich');
});

test("Texte ändern keine Zahlen: 'reich' und 'einfach' ergeben dasselbe Erwachen (6 Startzahlen, 110 Tage)", () => {
  const seeds = [1, 2, 3, 4, 5, 6], f = (s) => JSON.stringify([s.erw, s.npcs.map((n) => n.erw), messlatte(s).map((x) => x.anzahl)]);
  const reich = jeLauf(seeds, 110, f), einfach = jeLauf(seeds, 110, f, { sprache: 'einfach' });
  seeds.forEach((sd, i) => assert.equal(einfach[i], reich[i], `Startzahl ${sd}`));
  assert.ok(reich.every((x) => x.length > 100));
});

test('BREIT 76 Tage: nichts vom Erwachen vor der Eingewöhnung (kein Zustand, keine Ereignisse)', () => {
  jeLauf(BREIT, 76, (s) => { assert.equal(s.erw, undefined); assert.ok(s.npcs.every((n) => n.erw === undefined)); assert.ok(!s.events.some((e) => NEU.test(e.type))); });
});
