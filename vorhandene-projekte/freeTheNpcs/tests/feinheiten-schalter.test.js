// Feinheiten 13b: Schalter 'aus' ist bitgleich zu main; mit 'an' bleiben die ersten 60 Tage unberührt; Spielstand Fassung 26/27 lädt (Migration 28);
// Speichern und Laden in der Mitte ändert nichts; Texte ändern keine Zahlen ('reich' und 'einfach' ergeben dieselben Zahlen).
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createState, advance } from '../src/core/sim.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { feinAn } from '../src/core/fein-basis.js';
import { feinheitenDaily, feinheitenStep } from '../src/core/fein-lauf.js';
import { mitspielerBeitritt, mitspielerSagt } from '../src/core/mitspieler.js';
import { jeLauf, BREIT, DAY, andereAus } from './helpers.js';

// Fingerabdrücke von origin/main (be523ae), ganzer Zustand, gemessen mit dem Quellstand ohne Feinheiten 13b
const MAIN60 = { 1: '801ca21a213e59955d871b884c2b9139afa6dfba', 2: '133dfef372496c3634e3bc610b098fe10372f25c', 3: '47a78fdb52f27ba68849d0acb541d1cbe674e5d8' };
const MAIN75 = { 1: 'c3b5b51bb92454fd2f31b69b7bd9c0f34cf79a9a', 2: 'e261358541a24b26d07c0e47034ac2279c1605fe', 3: '487e337460909064a1be642149130a8c080cf000' };
const hash = (s) => crypto.createHash('sha1').update(JSON.stringify(s)).digest('hex');
const NEU = /^(gewohnheit|gewohnheit-bemerkt|gewohnheit-vermisst|gewohnheit-aufgegeben|stammplatz|andenken-.*|erbstueck|schuld|gestaendnis|gestaendnis-gewuerdigt|gewissen-verdraengt|wettbewerb.*|rivalitaet|gast-.*)$/;

test("'aus' ist bitgleich zu main (Startzahlen 1 bis 3, 75 Tage): kein Zustand, kein Ereignis, kein Zufall", () => {
  for (const seed of [1, 2, 3]) {
    const s = createState(seed); s.settings.feinheiten = 'aus'; const zurueck = andereAus(s, 'feinheiten'); // der Fingerabdruck stammt vom Stand vor Etappe 13a und vor Vertiefungen 2
    advance(s, 75 * DAY);
    assert.equal(s.fein, undefined); assert.equal(s.spieler, undefined); assert.ok(s.npcs.every((n) => n.fein === undefined && n.gastGruss === undefined));
    assert.ok(!s.events.some((e) => NEU.test(e.type)));
    assert.equal(feinAn(s), false);
    delete s.settings.feinheiten; zurueck();
    assert.equal(hash(s), MAIN75[seed], `Startzahl ${seed}`);
  }
});

test("'an' (Standard ohne Schlüssel): die ersten 60 Tage sind bitgleich zu main, danach entsteht der eigene Zustand mit eigenem Strom", () => {
  for (const seed of [1, 2, 3]) {
    const s = createState(seed); assert.equal(s.settings.feinheiten, undefined); assert.equal(feinAn(s), true);
    advance(s, 60 * DAY);
    assert.equal(s.fein, undefined); assert.equal(hash(s), MAIN60[seed], `Startzahl ${seed}`);
  }
  const a = createState(5), b = createState(5); b.settings.feinheiten = 'aus';
  assert.equal(a.rng, b.rng);
  advance(a, 63 * DAY); assert.ok(a.fein && typeof a.fein.rng === 'number' && a.fein.rng !== a.rng);
  assert.equal(a.settings.feinheiten, undefined, 'der Standard wird nie in die Einstellungen geschrieben');
});

test("'aus': jeder Einstieg kehrt sofort zurück und ändert nichts", () => {
  const s = createState(2); s.settings.feinheiten = 'aus'; advance(s, 61 * DAY); const vor = JSON.stringify(s);
  feinheitenDaily(s); feinheitenStep(s);
  assert.ok(mitspielerBeitritt(s, 'Gast').fehler); assert.ok(mitspielerSagt(s, 'Gast', 'gruss').fehler);
  assert.equal(JSON.stringify(s), vor);
});

test('Spielstand Fassung 26 und 27 lädt (Schritt 27 ist Platzhalter, Schritt 28: Schalter gilt als an); Speichern in der Mitte ändert nichts', () => {
  assert.ok(SAVE_VERSION >= 28);
  const s = createState(4); advance(s, 3 * DAY);
  for (const v of [26, 27]) {
    const alt = JSON.parse(serialize(s)); alt.version = v; delete alt.state.settings.feinheiten;
    const g = deserialize(JSON.stringify(alt)); assert.equal(feinAn(g), true); assert.equal(g.settings.feinheiten, undefined); assert.equal(g.fein, undefined); assert.equal(g.spieler, undefined);
    const aus = JSON.parse(JSON.stringify(alt)); aus.state.settings.feinheiten = 'aus'; assert.equal(deserialize(JSON.stringify(aus)).settings.feinheiten, 'aus', 'ein vorhandener Schalter bleibt');
  }
  const ganz = createState(6); advance(ganz, 90 * DAY);
  const halb = createState(6); advance(halb, 66 * DAY);
  const geladen = deserialize(serialize(halb)); assert.ok(geladen.fein);
  advance(geladen, 24 * DAY);
  assert.equal(JSON.stringify(geladen.fein), JSON.stringify(ganz.fein));
  assert.equal(JSON.stringify(geladen.npcs.map((n) => n.fein)), JSON.stringify(ganz.npcs.map((n) => n.fein)));
  assert.equal(geladen.events.length, ganz.events.length); assert.equal(geladen.rng, ganz.rng, 'der Haupt-Strom läuft gleich');
});

test("Texte ändern keine Zahlen: 'reich' und 'einfach' ergeben dieselben Feinheiten (6 Startzahlen, 120 Tage)", () => {
  const seeds = [1, 2, 3, 4, 5, 6], f = (s) => JSON.stringify([s.fein, s.npcs.map((n) => n.fein)]);
  const reich = jeLauf(seeds, 120, f), einfach = jeLauf(seeds, 120, f, { sprache: 'einfach' });
  seeds.forEach((sd, i) => assert.equal(einfach[i], reich[i], `Startzahl ${sd}`));
  assert.ok(reich.every((x) => x.length > 100));
});

test('BREIT 60 Tage: keine Feinheiten vor der Eingewöhnung (kein Zustand, keine Ereignisse)', () => {
  jeLauf(BREIT, 60, (s) => { assert.equal(s.fein, undefined); assert.ok(!s.events.some((e) => NEU.test(e.type))); });
});
