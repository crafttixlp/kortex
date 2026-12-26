// Vertiefungen 14b: Schalter 'aus' ist bitgleich zum Ausgangsstand; mit 'an' bleiben die ersten 60 Tage unberührt; Spielstand Fassung 28/29 lädt (Migration 30);
// Speichern und Laden in der Mitte ändert nichts; Texte ändern keine Zahlen ('reich' und 'einfach' ergeben dieselben Zahlen).
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createState, advance } from '../src/core/sim.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { v1An, v1Aktiv } from '../src/core/v1-basis.js';
import { v1Daily, v1Step, v1NachGespraech } from '../src/core/v1-lauf.js';
import { hilfenNachricht } from '../src/bruecke/hilfen-nachrichten.js';
import { jeLauf, BREIT, DAY, andereAus } from './helpers.js';

// Fingerabdrücke des Ausgangsstands (Stand vor Etappe 14b, Standard-Einstellungen), ganzer Zustand
const BASIS60 = { 1: '801ca21a213e59955d871b884c2b9139afa6dfba', 2: '133dfef372496c3634e3bc610b098fe10372f25c', 3: '47a78fdb52f27ba68849d0acb541d1cbe674e5d8' };
const BASIS75 = { 1: '8d2ca2059785a8a58b1dca5102ea3c75a94cebc9', 2: '9c2e84ffb67bb62461879ebc50b628a5b50eae58', 3: '8d6bf34ea9477755a9056c3fd2823560efd21a90' };
const hash = (s) => crypto.createHash('sha1').update(JSON.stringify(s)).digest('hex');
const ohneSchalter = (s) => { const j = JSON.parse(JSON.stringify(s)); delete j.settings.vertiefung1; return j; };
const NEU = /^(gespraech-enttaeuscht|selbstgespraech|erinnerung-ausgeloest|kernerinnerung|erinnerung-falsch|vorsatz.*|faustregel.*|lehre-gehoert|selbsterkenntnis|lernphase|rueckmeldung|erster-eindruck|vernachlaessigt|ritual-fest|ritual-ausgefallen|versoehnung-stufe|freunde-eifersucht|ungleiche-beziehung|loyalitaetskonflikt|bester-freund.*|durststrecke-aufgegeben|ausruestung-.*|kombination|durchbruch|vorhaben-gegruendet|gemeinschaft-gescheitert|vorhaben-vollendet|erfindung-entdeckt|legende-entstanden)$/;

test("'aus' ist bitgleich zum Ausgangsstand (Startzahlen 1 bis 3, 75 Tage): kein Zustand, kein Ereignis, kein Zufall", () => {
  for (const seed of [1, 2, 3]) {
    const s = createState(seed); s.settings.vertiefung1 = 'aus'; const zurueck = andereAus(s, 'vertiefung1');
    advance(s, 75 * DAY);
    assert.equal(s.v1, undefined); assert.ok(s.npcs.every((n) => n.v1 === undefined));
    assert.ok(!s.events.some((e) => NEU.test(e.type)));
    assert.equal(v1An(s), false); assert.equal(v1Aktiv(s), false);
    zurueck();
    assert.equal(hash(ohneSchalter(s)), BASIS75[seed], `Startzahl ${seed}`);
  }
});

test("'an' (Standard ohne Schlüssel): die ersten 60 Tage sind bitgleich zum Ausgangsstand, danach entsteht der eigene Zustand mit eigenem Strom", () => {
  for (const seed of [1, 2, 3]) {
    const s = createState(seed); assert.equal(s.settings.vertiefung1, undefined); assert.equal(v1An(s), true);
    advance(s, 60 * DAY);
    assert.equal(s.v1, undefined); assert.equal(hash(s), BASIS60[seed], `Startzahl ${seed}`);
  }
  const a = createState(5); advance(a, 63 * DAY);
  assert.ok(a.v1 && typeof a.v1.rng === 'number' && a.v1.rng !== a.rng);
  assert.equal(a.settings.vertiefung1, undefined, 'der Standard wird nie in die Einstellungen geschrieben');
});

test("'aus': jeder Einstieg kehrt sofort zurück und ändert nichts; die Hilfen der Brücke melden einen Fehler", () => {
  const s = createState(2); s.settings.vertiefung1 = 'aus'; advance(s, 61 * DAY); const vor = JSON.stringify(s);
  v1Daily(s); v1Step(s); v1NachGespraech(s, { turns: [], summary: '' }, s.npcs[0], s.npcs[1]);
  for (const art of ['vorschlaege', 'protokoll', 'merkzeichen', 'rueckmeldung']) assert.equal(hilfenNachricht({ state: s }, { typ: 'hilfen', art, wer: 1, urteil: 'gut' }).typ, 'fehler');
  assert.equal(JSON.stringify(s), vor);
});

test('Spielstand Fassung 28 und 29 lädt (Schritt 29 ist Platzhalter, Schritt 30: Schalter gilt als an); Speichern in der Mitte ändert nichts', () => {
  assert.ok(SAVE_VERSION >= 30);
  const s = createState(4); advance(s, 3 * DAY);
  for (const v of [28, 29]) {
    const alt = JSON.parse(serialize(s)); alt.version = v; delete alt.state.settings.vertiefung1;
    const g = deserialize(JSON.stringify(alt)); assert.equal(v1An(g), true); assert.equal(g.settings.vertiefung1, undefined); assert.equal(g.v1, undefined);
    const aus = JSON.parse(JSON.stringify(alt)); aus.state.settings.vertiefung1 = 'aus'; assert.equal(deserialize(JSON.stringify(aus)).settings.vertiefung1, 'aus', 'ein vorhandener Schalter bleibt');
  }
  const ganz = createState(6); advance(ganz, 90 * DAY);
  const halb = createState(6); advance(halb, 66 * DAY);
  const geladen = deserialize(serialize(halb)); assert.ok(geladen.v1);
  advance(geladen, 24 * DAY);
  assert.equal(JSON.stringify(geladen.v1), JSON.stringify(ganz.v1));
  assert.equal(JSON.stringify(geladen.npcs.map((n) => n.v1)), JSON.stringify(ganz.npcs.map((n) => n.v1)));
  assert.equal(geladen.events.length, ganz.events.length); assert.equal(geladen.rng, ganz.rng, 'der Haupt-Strom läuft gleich');
});

test("Texte ändern keine Zahlen: 'reich' und 'einfach' ergeben dieselben Zahlen (6 Startzahlen, 120 Tage)", () => {
  const seeds = [1, 2, 3, 4, 5, 6], f = (s) => JSON.stringify([{ ...s.v1, protokoll: s.v1.protokoll.map((p) => [p.t, p.mit]) }, s.npcs.map((n) => n.v1)], (k, v) => (k === 'worum' ? undefined : v)); // Wortlaut (Protokoll, worum) ist Text: er darf sich je Fassung unterscheiden, Zeit und Beteiligte nicht
  const reich = jeLauf(seeds, 120, f), einfach = jeLauf(seeds, 120, f, { sprache: 'einfach' });
  seeds.forEach((sd, i) => assert.equal(einfach[i], reich[i], `Startzahl ${sd}`));
  assert.ok(reich.every((x) => x.length > 100));
});

test('BREIT 60 Tage: keine Vertiefungen vor der Eingewöhnung (kein Zustand, keine Ereignisse)', () => {
  jeLauf(BREIT, 60, (s) => { assert.equal(s.v1, undefined); assert.ok(!s.events.some((e) => NEU.test(e.type))); });
});
