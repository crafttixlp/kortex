// Tiefe des Erlebens (Etappe 16): Schalter 'aus' ist bitgleich zum Ausgangsstand (Etappe 16, Spielstand 34, Erwachen und selbst lebende Welt in der Standardeinstellung 'an');
// mit 'an' bleiben die ersten 76 Tage unberührt; Spielstand Fassung 28 bis 34 lädt (Migration 35); Speichern und Laden in der Mitte ändert nichts;
// Texte ändern keine Zahlen ('reich' und 'einfach' ergeben dieselben Zahlen); der Haupt-Strom bleibt unberührt.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createState, advance } from '../src/core/sim.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { tiefAn, tiefZustand } from '../src/core/tief-basis.js';
import { tiefeDaily } from '../src/core/tief-lauf.js';
import { tiefeNachricht } from '../src/bruecke/tief-nachrichten.js';
import { jeLauf, BREIT, DAY, andereAus } from './helpers.js';

// Fingerabdrücke vom Ausgangsstand (Zweig etappe-16, Spielstand 34, Commit a0b2e8d), ganzer Zustand, ohne das Paket gemessen (alle früheren Pakete in der Standardeinstellung 'an')
const BASIS76 = { 1: '00b1c54b499a005d5b56a8905e0f69216934cf46', 2: '9193a568e285567ea1dd5c99d6710fdda82a075c', 3: '25c8f13b8f794f04ee483cb238b7a13f5641cebe' };
const BASIS90 = { 1: '48e2d4fb03ca926218a901ef789dd4ece1765510', 2: 'e7605633d64a023cb73fee64a4d36fff84747fed', 3: '0d16cd6aaebac4194129c0ec5aeb1a0f4569c898' };
const hash = (s) => crypto.createHash('sha1').update(JSON.stringify(s)).digest('hex');
const NEU = /^tief-/;

test("'aus' ist bitgleich zum Ausgangsstand (Startzahlen 1 bis 3, 90 Tage): kein Zustand, kein Ereignis, kein Zufall", () => {
  for (const seed of [1, 2, 3]) {
    const s = createState(seed); s.settings.tiefe = 'aus'; const zurueck = andereAus(s, 'tiefe');
    advance(s, 90 * DAY);
    assert.equal(s.tief, undefined); assert.ok(s.npcs.every((n) => n.tief === undefined));
    assert.ok(!s.events.some((e) => NEU.test(e.type)));
    assert.equal(tiefAn(s), false);
    delete s.settings.tiefe; zurueck();
    assert.equal(hash(s), BASIS90[seed], `Startzahl ${seed}`);
  }
});

test("'an' (Standard ohne Schlüssel): die ersten 76 Tage sind bitgleich zum Ausgangsstand, danach entsteht der eigene Zustand mit eigenem Strom", () => {
  for (const seed of [1, 2, 3]) {
    const s = createState(seed); assert.equal(s.settings.tiefe, undefined); assert.equal(tiefAn(s), true); const zurueck = andereAus(s, 'tiefe');
    advance(s, 76 * DAY);
    assert.equal(s.tief, undefined); zurueck(); assert.equal(hash(s), BASIS76[seed], `Startzahl ${seed}`);
  }
  const a = createState(5), b = createState(5); b.settings.tiefe = 'aus';
  assert.equal(a.rng, b.rng);
  advance(a, 78 * DAY); assert.ok(a.tief && typeof a.tief.rng === 'number' && a.tief.rng !== a.rng);
  assert.equal(a.settings.tiefe, undefined, 'der Standard wird nie in die Einstellungen geschrieben');
});

test("'aus': jeder Einstieg kehrt sofort zurück und ändert nichts (auch die Abfragen der Brücke)", () => {
  const s = createState(2); s.settings.tiefe = 'aus'; advance(s, 80 * DAY); const vor = JSON.stringify(s);
  tiefeDaily(s);
  assert.equal(tiefZustand(s), null);
  for (const art of ['rhythmus', 'haltungen', 'tabus', 'einsamkeit', 'kunst', 'woerterbuch', 'koerper', 'abschied']) { const r = tiefeNachricht({ state: s }, { typ: 'tiefe', art }); assert.equal(r.typ, 'fehler'); }
  assert.equal(JSON.stringify(s), vor);
});

test('Spielstand Fassung 28 bis 34 lädt (Schritt 35: Schalter gilt als an); Speichern in der Mitte ändert nichts', () => {
  assert.ok(SAVE_VERSION >= 35);
  const s = createState(4); advance(s, 3 * DAY);
  for (const v of [28, 29, 30, 31, 32, 33, 34]) {
    const alt = JSON.parse(serialize(s)); alt.version = v; delete alt.state.settings.tiefe;
    const g = deserialize(JSON.stringify(alt)); assert.equal(tiefAn(g), true); assert.equal(g.settings.tiefe, undefined); assert.equal(g.tief, undefined);
    const aus = JSON.parse(JSON.stringify(alt)); aus.state.settings.tiefe = 'aus'; assert.equal(deserialize(JSON.stringify(aus)).settings.tiefe, 'aus', 'ein vorhandener Schalter bleibt');
  }
  const ganz = createState(6); advance(ganz, 100 * DAY);
  const halb = createState(6); advance(halb, 82 * DAY);
  const geladen = deserialize(serialize(halb)); assert.ok(geladen.tief);
  advance(geladen, 18 * DAY);
  assert.equal(JSON.stringify(geladen.tief), JSON.stringify(ganz.tief));
  assert.equal(JSON.stringify(geladen.npcs.map((n) => n.tief)), JSON.stringify(ganz.npcs.map((n) => n.tief)));
  assert.equal(geladen.events.length, ganz.events.length); assert.equal(geladen.rng, ganz.rng, 'der Haupt-Strom läuft gleich');
});

test("Texte ändern keine Zahlen: 'reich' und 'einfach' ergeben dasselbe Paket (6 Startzahlen, 110 Tage)", () => {
  const seeds = [1, 2, 3, 4, 5, 6], f = (s) => JSON.stringify([s.tief, s.npcs.map((n) => n.tief)]);
  const reich = jeLauf(seeds, 110, f), einfach = jeLauf(seeds, 110, f, { sprache: 'einfach' });
  seeds.forEach((sd, i) => assert.equal(einfach[i], reich[i], `Startzahl ${sd}`));
  assert.ok(reich.every((x) => x.length > 100));
});

test('BREIT 76 Tage: nichts von der Tiefe vor der Eingewöhnung (kein Zustand, keine Ereignisse)', () => {
  jeLauf(BREIT, 76, (s) => { assert.equal(s.tief, undefined); assert.ok(s.npcs.every((n) => n.tief === undefined)); assert.ok(!s.events.some((e) => NEU.test(e.type))); });
});
