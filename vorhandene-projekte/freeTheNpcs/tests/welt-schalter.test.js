// Selbst lebende Welt (Etappe 16): Schalter 'aus' ist bitgleich zum Ausgangsstand (Etappe 14d, alle früheren Pakete an); mit 'an' bleiben die ersten 76 Tage unberührt;
// Spielstand Fassung 32 (und früher) lädt direkt nach 34; Speichern und Laden in der Mitte ändert nichts; Texte ändern keine Zahlen ('reich' und 'einfach' ergeben dieselben
// Zahlen); der Haupt-Strom bleibt unberührt.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createState, advance } from '../src/core/sim.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { weltAn, weltFach, weltZustand } from '../src/core/welt-grund.js';
import { weltDaily } from '../src/core/welt-lauf.js';
import { setzeModus, ursachenkette, kameraZiel, haltepunkte, erzaehlzeile } from '../src/core/welt-modus.js';
import { jeLauf, BREIT, DAY, andereAus } from './helpers.js';

// Fingerabdrücke vom Ausgangsstand (Zweig etappe-14d, Spielstand 32), ganzer Zustand, mit dem Quellstand ohne dieses Paket gemessen
const BASIS76 = { 1: '00b1c54b499a005d5b56a8905e0f69216934cf46', 2: '9193a568e285567ea1dd5c99d6710fdda82a075c', 3: '25c8f13b8f794f04ee483cb238b7a13f5641cebe' };
const BASIS90 = { 1: '2eabee28302c26b3c14e04a1bd269f9631de3504', 2: '2672109f19528124e06bc4989c1b32a2607c70f4', 3: '1fe2fd424bc8ef6f700d10ed7dcfc2e0377030ca' };
const hash = (s) => crypto.createHash('sha1').update(JSON.stringify(s)).digest('hex');
const NEU = /^(jahr-benannt|jahr-uneinig|ort-benannt|trost-scheitern|spott-scheitern|neuer-anlauf|rueckzug-scheitern|neid-geschenk|neid-vorwurf)$/;

test("'aus' ist bitgleich zum Ausgangsstand (Startzahlen 1 bis 3, 90 Tage): kein Zustand, kein Ereignis, kein Zufall", () => {
  for (const seed of [1, 2, 3]) {
    const s = createState(seed); s.settings.welt = 'aus'; const zurueck = andereAus(s, 'welt');
    advance(s, 90 * DAY);
    assert.equal(s.welt, undefined); assert.ok(s.npcs.every((n) => n.wl === undefined));
    assert.ok(!s.events.some((e) => NEU.test(e.type)));
    assert.equal(weltAn(s), false);
    delete s.settings.welt; zurueck();
    assert.equal(hash(s), BASIS90[seed], `Startzahl ${seed}`);
  }
});

test("'an' (Standard ohne Schlüssel): die ersten 76 Tage sind bitgleich zum Ausgangsstand, danach entsteht der eigene Zustand mit eigenem Strom", () => {
  for (const seed of [1, 2, 3]) {
    const s = createState(seed); assert.equal(s.settings.welt, undefined); assert.equal(weltAn(s), true); const zurueck = andereAus(s, 'welt');
    advance(s, 76 * DAY);
    assert.equal(s.welt, undefined); zurueck(); assert.equal(hash(s), BASIS76[seed], `Startzahl ${seed}`);
  }
  const a = createState(5), b = createState(5); b.settings.welt = 'aus';
  assert.equal(a.rng, b.rng);
  advance(a, 78 * DAY); assert.ok(a.welt && typeof a.welt.rng === 'number' && a.welt.rng !== a.rng);
  assert.equal(a.settings.welt, undefined, 'der Standard wird nie in die Einstellungen geschrieben');
});

test("'aus': jeder Einstieg kehrt sofort zurück und ändert nichts (auch die Abfragen und der Modus)", () => {
  const s = createState(2); s.settings.welt = 'aus'; advance(s, 80 * DAY); const vor = JSON.stringify(s);
  weltDaily(s);
  assert.equal(weltFach(s), null); assert.equal(weltZustand(s), null);
  assert.ok(setzeModus(s, 'beobachten').fehler); assert.ok(ursachenkette(s, 1).fehler);
  assert.equal(kameraZiel(s), null); assert.deepEqual(haltepunkte(s), []); assert.equal(erzaehlzeile(s), null);
  assert.equal(JSON.stringify(s), vor);
});

test('Spielstand Fassung 28 bis 32 lädt (Schritt 34: Schalter gilt als an); Speichern in der Mitte ändert nichts', () => {
  assert.ok(SAVE_VERSION >= 34);
  const s = createState(4); advance(s, 3 * DAY);
  for (const v of [28, 30, 32]) {
    const alt = JSON.parse(serialize(s)); alt.version = v; delete alt.state.settings.welt;
    const g = deserialize(JSON.stringify(alt)); assert.equal(weltAn(g), true); assert.equal(g.settings.welt, undefined); assert.equal(g.welt, undefined);
    const aus = JSON.parse(JSON.stringify(alt)); aus.state.settings.welt = 'aus'; assert.equal(deserialize(JSON.stringify(aus)).settings.welt, 'aus', 'ein vorhandener Schalter bleibt');
  }
  const ganz = createState(6); advance(ganz, 120 * DAY);
  const halb = createState(6); advance(halb, 82 * DAY);
  const geladen = deserialize(serialize(halb)); assert.ok(geladen.welt);
  advance(geladen, 38 * DAY);
  assert.equal(JSON.stringify(geladen.welt), JSON.stringify(ganz.welt));
  assert.equal(JSON.stringify(geladen.npcs.map((n) => n.wl)), JSON.stringify(ganz.npcs.map((n) => n.wl)));
  assert.equal(geladen.events.length, ganz.events.length); assert.equal(geladen.rng, ganz.rng, 'der Haupt-Strom läuft gleich');
});

test("Texte ändern keine Zahlen: 'reich' und 'einfach' ergeben dieselbe Welt (6 Startzahlen, 125 Tage)", () => {
  const seeds = [1, 2, 3, 4, 5, 6], f = (s) => JSON.stringify([s.welt, s.npcs.map((n) => n.wl)]);
  const reich = jeLauf(seeds, 125, f), einfach = jeLauf(seeds, 125, f, { sprache: 'einfach' });
  seeds.forEach((sd, i) => assert.equal(einfach[i], reich[i], `Startzahl ${sd}`));
  assert.ok(reich.every((x) => x.length > 100));
});

test('BREIT 76 Tage: nichts vom Paket vor der Eingewöhnung (kein Zustand, keine Ereignisse)', () => {
  jeLauf(BREIT, 76, (s) => { assert.equal(s.welt, undefined); assert.ok(!s.events.some((e) => NEU.test(e.type))); });
});
