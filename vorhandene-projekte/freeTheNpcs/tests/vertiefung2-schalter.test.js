// Vertiefungen 14c: Schalter 'aus' ist bitgleich zum Ausgangsstand (Etappe 13b); mit 'an' bleiben die ersten 60 Tage unberührt; Spielstand Fassung 28 bis 30 lädt (Migration 31);
// Speichern und Laden in der Mitte ändert nichts; Texte ändern keine Zahlen ('reich' und 'einfach' ergeben dieselben Zahlen).
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createState, advance } from '../src/core/sim.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { v2An } from '../src/core/v2-basis.js';
import { vertiefung2Daily, vertiefung2Gespraech } from '../src/core/v2-lauf.js';
import { jeLauf, BREIT, DAY, andereAus } from './helpers.js';

// Fingerabdrücke von origin/etappe-13b (9500d0e), ganzer Zustand, gemessen mit dem Quellstand ohne Vertiefungen 14c (alle anderen Schalter im Standard)
const BASIS60 = { 1: '801ca21a213e59955d871b884c2b9139afa6dfba', 2: '133dfef372496c3634e3bc610b098fe10372f25c', 3: '47a78fdb52f27ba68849d0acb541d1cbe674e5d8' };
const BASIS75 = { 1: '8d2ca2059785a8a58b1dca5102ea3c75a94cebc9', 2: '9c2e84ffb67bb62461879ebc50b628a5b50eae58', 3: '8d6bf34ea9477755a9056c3fd2823560efd21a90' };
const hash = (s) => crypto.createHash('sha1').update(JSON.stringify(s)).digest('hex');
const NEU = /^(gruppendruck|durchschaut|taktik|stille-wirkung|nimmt-nur|meinungsfuehrer|vermittlung|vermittlung-gescheitert|aushandeln|zusage-.*|angst|angst-ueberwunden|heimweh|heimweh-vorbei|vorurteil|vorurteil-abgebaut|stress-.*|sorge-bemerkt|lebenstraum|lebenstraum-erfuellt|wert-verletzt|werte-gemeinsam|protzt|verbirgt-wohlstand|sammlung|drueckt-sich|stille-macht|amtsstil|rat-berufen|rat-einig|rat-gespalten|buendnis-gebrochen|skandal|ruecktritt.*|protest|hueter|glaubenstag|ort-missachtet|glaubensstreit|aberglaube|lebensfest|nicht-eingeladen|erziehung-.*|kinderfreundschaft|haus-.*|sitte-.*|zweite-chance|verdacht|entlastet|dorfgericht|freispruch|erzaehler|erzaehlt|markenzeichen|brauch-.*)$/;

test("'aus' ist bitgleich zum Ausgangsstand (Startzahlen 1 bis 3, 75 Tage): kein Zustand, kein Ereignis, kein Zufall", () => {
  for (const seed of [1, 2, 3]) {
    const s = createState(seed); s.settings.vertiefung2 = 'aus'; const zurueck = andereAus(s, 'vertiefung2');
    advance(s, 75 * DAY);
    assert.equal(s.v2, undefined); assert.ok(s.npcs.every((n) => n.v2 === undefined));
    assert.ok(!s.events.some((e) => NEU.test(e.type)));
    assert.equal(v2An(s), false);
    delete s.settings.vertiefung2; zurueck();
    assert.equal(hash(s), BASIS75[seed], `Startzahl ${seed}`);
  }
});

test("'an' (Standard ohne Schlüssel): die ersten 60 Tage sind bitgleich zum Ausgangsstand, danach entsteht der eigene Zustand mit eigenem Strom", () => {
  for (const seed of [1, 2, 3]) {
    const s = createState(seed); assert.equal(s.settings.vertiefung2, undefined); assert.equal(v2An(s), true);
    advance(s, 60 * DAY);
    assert.equal(s.v2, undefined); assert.equal(hash(s), BASIS60[seed], `Startzahl ${seed}`);
  }
  const a = createState(5), b = createState(5); b.settings.vertiefung2 = 'aus';
  assert.equal(a.rng, b.rng);
  advance(a, 63 * DAY); assert.ok(a.v2 && typeof a.v2.rng === 'number' && a.v2.rng !== a.rng);
  assert.equal(a.settings.vertiefung2, undefined, 'der Standard wird nie in die Einstellungen geschrieben');
});

test("'aus': jeder Einstieg kehrt sofort zurück und ändert nichts", () => {
  const s = createState(2); s.settings.vertiefung2 = 'aus'; advance(s, 61 * DAY); const vor = JSON.stringify(s);
  vertiefung2Daily(s); vertiefung2Gespraech(s, { influence: [], event: null });
  assert.equal(JSON.stringify(s), vor);
});

test('Spielstand Fassung 28 bis 30 lädt (Schritt 29 und 30 sind Platzhalter, Schritt 31: Schalter gilt als an); Speichern in der Mitte ändert nichts', () => {
  assert.ok(SAVE_VERSION >= 31);
  const s = createState(4); advance(s, 3 * DAY);
  for (const v of [28, 29, 30]) {
    const alt = JSON.parse(serialize(s)); alt.version = v; delete alt.state.settings.vertiefung2;
    const g = deserialize(JSON.stringify(alt)); assert.equal(v2An(g), true); assert.equal(g.settings.vertiefung2, undefined); assert.equal(g.v2, undefined);
    const aus = JSON.parse(JSON.stringify(alt)); aus.state.settings.vertiefung2 = 'aus'; assert.equal(deserialize(JSON.stringify(aus)).settings.vertiefung2, 'aus', 'ein vorhandener Schalter bleibt');
  }
  const ganz = createState(6); advance(ganz, 90 * DAY);
  const halb = createState(6); advance(halb, 66 * DAY);
  const geladen = deserialize(serialize(halb)); assert.ok(geladen.v2);
  advance(geladen, 24 * DAY);
  assert.equal(JSON.stringify(geladen.v2), JSON.stringify(ganz.v2));
  assert.equal(JSON.stringify(geladen.npcs.map((n) => n.v2)), JSON.stringify(ganz.npcs.map((n) => n.v2)));
  assert.equal(geladen.events.length, ganz.events.length); assert.equal(geladen.rng, ganz.rng, 'der Haupt-Strom läuft gleich');
});

test("Texte ändern keine Zahlen: 'reich' und 'einfach' ergeben dieselben Vertiefungen (6 Startzahlen, 120 Tage)", () => {
  const seeds = [1, 2, 3, 4, 5, 6], f = (s) => JSON.stringify([s.v2, s.npcs.map((n) => n.v2)]);
  const reich = jeLauf(seeds, 120, f), einfach = jeLauf(seeds, 120, f, { sprache: 'einfach' });
  seeds.forEach((sd, i) => assert.equal(einfach[i], reich[i], `Startzahl ${sd}`));
  assert.ok(reich.every((x) => x.length > 100));
});

test('BREIT 60 Tage: keine Vertiefungen vor der Eingewöhnung (kein Zustand, keine Ereignisse)', () => {
  jeLauf(BREIT, 60, (s) => { assert.equal(s.v2, undefined); assert.ok(!s.events.some((e) => NEU.test(e.type))); });
});
