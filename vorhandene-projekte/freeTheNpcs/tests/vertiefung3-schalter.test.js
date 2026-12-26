// Vertiefungen 14d: Schalter 'aus' ist bitgleich zum Ausgangsstand (Etappe 13b, die Pakete 14a bis 14c ebenfalls aus); mit 'an' bleiben die ersten 76 Tage unberührt;
// Spielstand Fassung 28 bis 31 lädt (Migration 32); Speichern und Laden in der Mitte ändert nichts; Texte ändern keine Zahlen ('reich' und 'einfach' ergeben dieselben
// Zahlen); der Haupt-Strom bleibt unberührt.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createState, advance } from '../src/core/sim.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { v3An, v3Fach } from '../src/core/v3-basis.js';
import { vertiefung3Daily, vertiefung3Gespraech } from '../src/core/v3-lauf.js';
import { aufgabenAusNot } from '../src/core/v3-aufgaben.js';
import { jeLauf, BREIT, DAY, andereAus } from './helpers.js';

// Fingerabdrücke vom Ausgangsstand (origin/etappe-13b), ganzer Zustand, mit dem Quellstand ohne Zusammenleben und ohne Vertiefungen gemessen (dieselben Werte wie im Test zum Zusammenleben)
const BASIS76 = { 1: '64a6922fec73a7abe01e9fcfa709fa0cdb0dca18', 2: '56a8f208c780f245664bc47d123829cacf14fc2f', 3: '712df83281d1b081c38adbc1c13b1159b5f210d5' };
const BASIS90 = { 1: '185783da44b1f37c14ddb36333cdc5f997db557b', 2: '4b9b807e927aa6253b9796ceb4f27741fbfc55c4', 3: 'aaca34a438fee0ef7a345694aaf79c89231fce78' };
const hash = (s) => crypto.createHash('sha1').update(JSON.stringify(s)).digest('hex');
const NEU = /^(unglueck.*|raetsel.*|trend-.*|museum-.*|ausflug|nachtrunde|nacht-anvertraut|ort-geschichte|missverstaendnis-.*|ironie-woertlich|schweigt|dorfwort-gelernt|dorfsprache-angekommen|tagebuch-.*)$/;

test("'aus' ist bitgleich zum Ausgangsstand (Startzahlen 1 bis 3, 90 Tage): kein Zustand, kein Ereignis, kein Zufall", () => {
  for (const seed of [1, 2, 3]) {
    const s = createState(seed); s.settings.vertiefung3 = 'aus'; const zurueck = andereAus(s, 'vertiefung3'); // Fingerabdruck vom Stand vor Etappe 14
    advance(s, 90 * DAY);
    assert.equal(s.v3, undefined); assert.ok(s.npcs.every((n) => n.v3 === undefined));
    assert.ok(!s.events.some((e) => NEU.test(e.type)));
    assert.equal(v3An(s), false);
    delete s.settings.vertiefung3; zurueck();
    assert.equal(hash(s), BASIS90[seed], `Startzahl ${seed}`);
  }
});

test("'an' (Standard ohne Schlüssel): die ersten 76 Tage sind bitgleich zum Ausgangsstand, danach entsteht der eigene Zustand mit eigenem Strom", () => {
  for (const seed of [1, 2, 3]) {
    const s = createState(seed); assert.equal(s.settings.vertiefung3, undefined); assert.equal(v3An(s), true); const zurueck = andereAus(s, 'vertiefung3');
    advance(s, 76 * DAY);
    assert.equal(s.v3, undefined); zurueck(); assert.equal(hash(s), BASIS76[seed], `Startzahl ${seed}`);
  }
  const a = createState(5), b = createState(5); b.settings.vertiefung3 = 'aus';
  assert.equal(a.rng, b.rng);
  advance(a, 78 * DAY); assert.ok(a.v3 && typeof a.v3.rng === 'number' && a.v3.rng !== a.rng);
  assert.equal(a.settings.vertiefung3, undefined, 'der Standard wird nie in die Einstellungen geschrieben');
});

test("'aus': jeder Einstieg kehrt sofort zurück und ändert nichts (auch die Werkzeuge)", () => {
  const s = createState(2); s.settings.vertiefung3 = 'aus'; advance(s, 80 * DAY); const vor = JSON.stringify(s);
  vertiefung3Daily(s); vertiefung3Gespraech(s, { turns: [], mood: 0, place: 'social', event: null });
  assert.equal(v3Fach(s), null); assert.deepEqual(aufgabenAusNot(s), []);
  assert.equal(JSON.stringify(s), vor);
});

test('Spielstand Fassung 28 bis 31 lädt (Schritt 32: Schalter gilt als an); Speichern in der Mitte ändert nichts', () => {
  assert.ok(SAVE_VERSION >= 32);
  const s = createState(4); advance(s, 3 * DAY);
  for (const v of [28, 29, 30, 31]) {
    const alt = JSON.parse(serialize(s)); alt.version = v; delete alt.state.settings.vertiefung3;
    const g = deserialize(JSON.stringify(alt)); assert.equal(v3An(g), true); assert.equal(g.settings.vertiefung3, undefined); assert.equal(g.v3, undefined);
    const aus = JSON.parse(JSON.stringify(alt)); aus.state.settings.vertiefung3 = 'aus'; assert.equal(deserialize(JSON.stringify(aus)).settings.vertiefung3, 'aus', 'ein vorhandener Schalter bleibt');
  }
  const ganz = createState(6); advance(ganz, 100 * DAY);
  const halb = createState(6); advance(halb, 82 * DAY);
  const geladen = deserialize(serialize(halb)); assert.ok(geladen.v3);
  advance(geladen, 18 * DAY);
  assert.equal(JSON.stringify(geladen.v3), JSON.stringify(ganz.v3));
  assert.equal(JSON.stringify(geladen.npcs.map((n) => n.v3)), JSON.stringify(ganz.npcs.map((n) => n.v3)));
  assert.equal(geladen.events.length, ganz.events.length); assert.equal(geladen.rng, ganz.rng, 'der Haupt-Strom läuft gleich');
});

test("Texte ändern keine Zahlen: 'reich' und 'einfach' ergeben dieselben Vertiefungen (6 Startzahlen, 110 Tage)", () => {
  const seeds = [1, 2, 3, 4, 5, 6], f = (s) => JSON.stringify([s.v3, s.npcs.map((n) => n.v3)]);
  const reich = jeLauf(seeds, 110, f), einfach = jeLauf(seeds, 110, f, { sprache: 'einfach' });
  seeds.forEach((sd, i) => assert.equal(einfach[i], reich[i], `Startzahl ${sd}`));
  assert.ok(reich.every((x) => x.length > 100));
});

test('BREIT 76 Tage: nichts von den Vertiefungen 14d vor der Eingewöhnung (kein Zustand, keine Ereignisse)', () => {
  jeLauf(BREIT, 76, (s) => { assert.equal(s.v3, undefined); assert.ok(!s.events.some((e) => NEU.test(e.type))); });
});
