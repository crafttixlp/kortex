// Zusammenleben 14a: Schalter 'aus' ist bitgleich zum Ausgangsstand (Etappe 13b, origin/etappe-13b); mit 'an' bleiben die ersten 76 Tage unberührt; Spielstand Fassung 27/28 lädt
// (Migration 29); Speichern und Laden in der Mitte ändert nichts; Texte ändern keine Zahlen ('reich' und 'einfach' ergeben dieselben Zahlen); der Haupt-Strom bleibt unberührt.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createState, advance } from '../src/core/sim.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { zusAn } from '../src/core/zus-basis.js';
import { zusammenDaily, zusammenStep } from '../src/core/zus-lauf.js';
import { vereinBeitretenDu, vereinGruendenDu, aushaengenDu } from '../src/core/zus-du.js';
import { jeLauf, BREIT, DAY, andereAus } from './helpers.js';

// Fingerabdrücke vom Ausgangsstand (origin/etappe-13b, 9500d0e), ganzer Zustand, mit dem Quellstand ohne Zusammenleben gemessen
const BASIS76 = { 1: '64a6922fec73a7abe01e9fcfa709fa0cdb0dca18', 2: '56a8f208c780f245664bc47d123829cacf14fc2f', 3: '712df83281d1b081c38adbc1c13b1159b5f210d5' };
const BASIS90 = { 1: '185783da44b1f37c14ddb36333cdc5f997db557b', 2: '4b9b807e927aa6253b9796ceb4f27741fbfc55c4', 3: 'aaca34a438fee0ef7a345694aaf79c89231fce78' };
const hash = (s) => crypto.createHash('sha1').update(JSON.stringify(s)).digest('hex');
const NEU = /^(verein-.*|hilfe-.*|gefallen-eingeloest|dorf-hilfe|not-allein|aushang.*|rivalitaet-.*|kreis-(rollen.*|vorschlag|schlichtet|aufgelockert|zugehoert)|einladung-(heim|angenommen|abgelehnt)|besuch.*|generation-.*|weitergabe|stammtisch|dorfdienst-.*|willkommen.*|abschied-reise)$/;

test("'aus' ist bitgleich zum Ausgangsstand (Startzahlen 1 bis 3, 90 Tage): kein Zustand, kein Ereignis, kein Zufall", () => {
  for (const seed of [1, 2, 3]) {
    const s = createState(seed); s.settings.zusammen = 'aus'; const zurueck = andereAus(s, 'zusammen'); // Fingerabdruck vom Stand vor Etappe 14
    advance(s, 90 * DAY);
    assert.equal(s.zus, undefined); assert.ok(s.npcs.every((n) => n.zus === undefined));
    assert.ok(!s.events.some((e) => NEU.test(e.type)));
    assert.equal(zusAn(s), false);
    delete s.settings.zusammen; zurueck();
    assert.equal(hash(s), BASIS90[seed], `Startzahl ${seed}`);
  }
});

test("'an' (Standard ohne Schlüssel): die ersten 76 Tage sind bitgleich zum Ausgangsstand, danach entsteht der eigene Zustand mit eigenem Strom", () => {
  for (const seed of [1, 2, 3]) {
    const s = createState(seed); assert.equal(s.settings.zusammen, undefined); assert.equal(zusAn(s), true); const zurueck = andereAus(s, 'zusammen');
    advance(s, 76 * DAY);
    assert.equal(s.zus, undefined); zurueck(); assert.equal(hash(s), BASIS76[seed], `Startzahl ${seed}`);
  }
  const a = createState(5), b = createState(5); b.settings.zusammen = 'aus';
  assert.equal(a.rng, b.rng);
  advance(a, 78 * DAY); assert.ok(a.zus && typeof a.zus.rng === 'number' && a.zus.rng !== a.rng);
  assert.equal(a.settings.zusammen, undefined, 'der Standard wird nie in die Einstellungen geschrieben');
});

test("'aus': jeder Einstieg kehrt sofort zurück und ändert nichts (auch die Handlungen des Spielers)", () => {
  const s = createState(2); s.settings.zusammen = 'aus'; advance(s, 80 * DAY); const vor = JSON.stringify(s);
  zusammenDaily(s); zusammenStep(s);
  assert.ok(vereinBeitretenDu(s, 1).fehler); assert.ok(vereinGruendenDu(s, 'angeln').fehler); assert.ok(aushaengenDu(s, 'einladung', 'Kommt zum Fest').fehler);
  assert.equal(JSON.stringify(s), vor);
});

test('Spielstand Fassung 27 und 28 lädt (Schritt 29: Schalter gilt als an); Speichern in der Mitte ändert nichts', () => {
  assert.ok(SAVE_VERSION >= 29);
  const s = createState(4); advance(s, 3 * DAY);
  for (const v of [27, 28]) {
    const alt = JSON.parse(serialize(s)); alt.version = v; delete alt.state.settings.zusammen;
    const g = deserialize(JSON.stringify(alt)); assert.equal(zusAn(g), true); assert.equal(g.settings.zusammen, undefined); assert.equal(g.zus, undefined);
    const aus = JSON.parse(JSON.stringify(alt)); aus.state.settings.zusammen = 'aus'; assert.equal(deserialize(JSON.stringify(aus)).settings.zusammen, 'aus', 'ein vorhandener Schalter bleibt');
  }
  const ganz = createState(6); advance(ganz, 100 * DAY);
  const halb = createState(6); advance(halb, 82 * DAY);
  const geladen = deserialize(serialize(halb)); assert.ok(geladen.zus);
  advance(geladen, 18 * DAY);
  assert.equal(JSON.stringify(geladen.zus), JSON.stringify(ganz.zus));
  assert.equal(JSON.stringify(geladen.npcs.map((n) => n.zus)), JSON.stringify(ganz.npcs.map((n) => n.zus)));
  assert.equal(geladen.events.length, ganz.events.length); assert.equal(geladen.rng, ganz.rng, 'der Haupt-Strom läuft gleich');
});

test("Texte ändern keine Zahlen: 'reich' und 'einfach' ergeben dasselbe Zusammenleben (6 Startzahlen, 120 Tage)", () => {
  const seeds = [1, 2, 3, 4, 5, 6], f = (s) => JSON.stringify([s.zus, s.npcs.map((n) => n.zus)]);
  const reich = jeLauf(seeds, 120, f), einfach = jeLauf(seeds, 120, f, { sprache: 'einfach' });
  seeds.forEach((sd, i) => assert.equal(einfach[i], reich[i], `Startzahl ${sd}`));
  assert.ok(reich.every((x) => x.length > 200));
});

test('BREIT 60 Tage: nichts vom Zusammenleben vor der Eingewöhnung (kein Zustand, keine Ereignisse)', () => {
  jeLauf(BREIT, 60, (s) => { assert.equal(s.zus, undefined); assert.ok(s.npcs.every((n) => n.zus === undefined)); assert.ok(!s.events.some((e) => NEU.test(e.type))); });
});
