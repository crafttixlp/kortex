// Lebenslauf 12c: Schalter 'aus' ist bitgleich zu main; Spielstand Fassung 24/25 lädt (Migration 26); Speichern und Laden ergibt denselben Verlauf; Regie.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createState, advance } from '../src/core/sim.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { lebenslaufAn, todAn } from '../src/core/leben-basis.js';
import { regieEreignis, regieNeuerBewohner, regieWetter, regieVorspulen } from '../src/core/regie.js';
import { causeChain, URHEBER_SPIELER } from '../src/core/events.js';
import { lebenslinie } from '../src/core/rueckblick.js';
import { DAY } from './helpers.js';

// Fingerabdrücke von origin/main (c90053d), 60 Tage, gesamter Zustand, gemessen mit dem Quellstand ohne Lebenslauf 12c
const MAIN = { 1: '7c99bff1ca3783ab653a7c99018a3a422b275499', 2: 'c09f8218244641f47e589196dcf148eb3d76c0bd', 3: '4f62ce45fe7b83a9f1381b5a037e728c971ebd5c' }; // noch einmal neu gemessen nach dem Einmischen von PR 35 (Ausbesserungen im Gehirn gelten seither nur mit Eigensinn; davor 936e8fe0…, 56269ba9…, 7e9ab759…); neu gemessen nach dem Einmischen der Durchsicht vom November 2026 (deren Fehlerbehebungen ändern Zahlen der Simulation); davor 120f1680…, 72516b96…, 38f46c56…

test("'aus' ist bitgleich zu main (Startzahlen 1 bis 3, 60 Tage): kein Zustand, kein Ereignis, kein Zufall", () => {
  for (const seed of [1, 2, 3]) {
    const s = createState(seed); s.settings.lebenslauf = 'aus'; s.settings.wissen = 'aus'; // der Fingerabdruck stammt vom Stand vor Wissen und Werke (12b)
    advance(s, 60 * DAY);
    assert.equal(s.ll, undefined); assert.ok(s.npcs.every((n) => n.ll === undefined));
    assert.ok(!s.events.some((e) => /^(spitzname|charakterwandel|regie)$/.test(e.type)));
    delete s.settings.lebenslauf; delete s.settings.wissen;
    assert.equal(crypto.createHash('sha1').update(JSON.stringify(s)).digest('hex'), MAIN[seed], `Startzahl ${seed}`);
  }
});

test("'aus' und Regie: jeder Einstieg kehrt sofort zurück", () => {
  const s = createState(2); s.settings.lebenslauf = 'aus'; const vor = JSON.stringify(s);
  for (const r of [regieEreignis(s, { art: 'fest' }), regieNeuerBewohner(s, { name: 'Neu' }), regieWetter(s, 'regen'), regieVorspulen(s, 2)]) assert.ok(r.fehler);
  assert.equal(JSON.stringify(s), vor); assert.equal(lebenslaufAn(s), false);
});

test("Standard ist 'an' ohne Schlüssel, der Haupt-Strom ist derselbe wie mit 'aus'; die ersten 60 Tage bleiben unberührt", () => {
  const a = createState(5), b = createState(5); b.settings.lebenslauf = 'aus';
  assert.equal(a.rng, b.rng); assert.equal(lebenslaufAn(a), true); assert.equal(todAn(a), true); assert.equal(a.settings.lebenslauf, undefined);
  advance(a, 60 * DAY); assert.equal(a.ll, undefined);
  advance(a, 3 * DAY); assert.ok(a.ll && typeof a.ll.rng === 'number' && a.ll.rng !== a.rng);
});

test('Spielstand Fassung 24 lädt (Schritt 25 ist Platzhalter, Schritt 26: Schalter gelten als an); Speichern in der Mitte ändert nichts', () => {
  assert.ok(SAVE_VERSION >= 26);
  const s = createState(4); advance(s, 3 * DAY);
  const alt = JSON.parse(serialize(s)); alt.version = 24; delete alt.state.settings.lebenslauf; delete alt.state.settings.tod;
  const g = deserialize(JSON.stringify(alt)); assert.equal(lebenslaufAn(g), true); assert.equal(todAn(g), true); assert.equal(g.ll, undefined);
  const aus = JSON.parse(JSON.stringify(alt)); aus.state.settings.lebenslauf = 'aus'; assert.equal(deserialize(JSON.stringify(aus)).settings.lebenslauf, 'aus', 'ein vorhandener Schalter bleibt');
  const ganz = createState(6); advance(ganz, 80 * DAY);
  const halb = createState(6); advance(halb, 65 * DAY);
  const geladen = deserialize(serialize(halb)); assert.ok(geladen.ll);
  advance(geladen, 15 * DAY); assert.equal(JSON.stringify(geladen.ll), JSON.stringify(ganz.ll)); assert.equal(JSON.stringify(geladen.npcs.map((n) => n.ll)), JSON.stringify(ganz.npcs.map((n) => n.ll)));
});

test('Regie: ein neuer Bewohner lebt 30 Tage ohne Fehler mit, alles ist als Eingriff des Spielers vermerkt, der Haupt-Strom bleibt unberührt', () => {
  const s = createState(3); advance(s, 5 * DAY); const rng0 = s.rng;
  const r = regieNeuerBewohner(s, { name: 'Reicher-Fremder', wesen: 'reich, selbstbewusst', geld: 500, alter: 52, hobby: 'angeln', haltungen: { geben: -40 }, w: { work: 0.8 } });
  assert.ok(r.ok, r.fehler); assert.equal(s.rng, rng0);
  const n = s.npcs.find((x) => x.name === 'Reicher-Fremder'); assert.ok(n && n.mem && n.rel && n.attitudes.geben === -40 && n.money >= 500 && n.home != null);
  assert.ok(regieEreignis(s, { art: 'geschenk', wer: 'Mara', betrag: 25 }).ok); assert.ok(regieWetter(s, 'sturm').ok); assert.ok(regieEreignis(s, { art: 'fest' }).ok);
  assert.ok(regieVorspulen(s, 30).ok);
  assert.ok(n === s.npcs.find((x) => x.name === 'Reicher-Fremder') && Number.isFinite(n.money) && n.needs.hunger > 0, 'lebt mit');
  assert.ok(s.npcs.every((x) => Number.isFinite(x.x) && Number.isFinite(x.mood ?? 0)));
  const regie = s.events.filter((e) => e.type === 'regie'); assert.equal(regie.length, 5);
  for (const e of regie) assert.ok(e.actor === URHEBER_SPIELER && e.reason);
  const gruss = s.events.find((e) => e.type === 'begruessung'); assert.ok(gruss && causeChain(s, gruss.id).at(-1).actor === URHEBER_SPIELER, 'Ursachenkette endet beim Spieler');
  assert.ok(lebenslinie(s, n.id).length >= 1);
  assert.ok(JSON.parse(JSON.stringify(s)).npcs.length === s.npcs.length, 'reines JSON');
});

test('Regie prüft Eingaben streng und ändert bei Fehlern nichts', () => {
  const s = createState(1); const vor = JSON.stringify(s);
  for (const r of [regieNeuerBewohner(s, { name: 'Mara' }), regieNeuerBewohner(s, { name: '' }), regieNeuerBewohner(s, { name: 'Du' }), regieNeuerBewohner(s, { name: 'Gut', alter: 3 }), regieNeuerBewohner(s, { name: 'Gut', w: { work: 9 } }),
    regieNeuerBewohner(s, { name: 'Gut', hobby: 'nix' }), regieEreignis(s, { art: 'x' }), regieEreignis(s, { art: 'geschenk', wer: 'Nie', betrag: 5 }), regieEreignis(s, { art: 'geschenk', wer: 'Mara', betrag: 9999 }), regieWetter(s, 'hagel'), regieVorspulen(s, 0), regieVorspulen(s, 500)]) assert.ok(r.fehler);
  assert.equal(JSON.stringify(s), vor);
});
