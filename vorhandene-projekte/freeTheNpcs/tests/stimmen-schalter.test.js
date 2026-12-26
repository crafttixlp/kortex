// Etappe 13a: Schalter 'aus' ist bitgleich zu main; Spielstand Fassung 26 lädt (Migration 27); Speichern und Laden ergibt denselben Verlauf; Brücke.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createState, advance } from '../src/core/sim.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { stimmenAn, stimmenAktiv, STM_START } from '../src/core/stimmen-basis.js';
import { stimmenNachGespraech, stimmenDaily, stimmenStep } from '../src/core/stimmen.js';
import { erzeugeWelt, anwenden } from '../src/bruecke/protokoll.js';
import { DAY, andereAus } from './helpers.js';

// Fingerabdrücke von origin/main (be523ae), gesamter Zustand, gemessen mit dem Quellstand ohne Etappe 13a
const MAIN = { '1:60': '801ca21a213e59955d871b884c2b9139afa6dfba', '2:60': '133dfef372496c3634e3bc610b098fe10372f25c', '3:60': '47a78fdb52f27ba68849d0acb541d1cbe674e5d8', '1:100': 'feab42afbba0d51061b7cdd16739f90667c09314', '2:100': 'f7b710373de2bc17931ca9fac777382090e14253', '3:100': '597dc3e26e84925be8b3b2c46f8e1f00643c4ea6' };
const sha = (s) => crypto.createHash('sha1').update(JSON.stringify(s)).digest('hex');

test("'aus' ist bitgleich zu main (Startzahlen 1 bis 3, 60 und 100 Tage): kein Zustand, kein Ereignis, kein Zufall", () => {
  for (const seed of [1, 2, 3]) for (const tage of [60, 100]) {
    const s = createState(seed); s.settings.stimmen = 'aus'; const zurueck = andereAus(s, 'stimmen'); /* Fingerabdruck vom Stand vor Etappe 13b und vor Vertiefungen 2 */ advance(s, tage * DAY);
    assert.equal(s.stimmen, undefined); assert.ok(s.npcs.every((n) => n.stm === undefined)); assert.ok(!s.events.some((e) => /^(gruppe|partei|mithoeren|zettel|lauschen|belauscht)/.test(e.type)));
    delete s.settings.stimmen; zurueck();
    assert.equal(sha(s), MAIN[`${seed}:${tage}`], `Startzahl ${seed}, ${tage} Tage`);
  }
});

test("'an' (Standard) lässt die ersten 60 Tage unberührt, danach entsteht der Zustand aus dem eigenen Strom", () => {
  for (const seed of [1, 2, 3]) { const s = createState(seed); advance(s, 60 * DAY); assert.equal(sha(s), MAIN[`${seed}:60`]); assert.equal(s.stimmen, undefined); assert.equal(s.settings.stimmen, undefined); }
  const a = createState(5), b = createState(5); b.settings.stimmen = 'aus';
  assert.equal(a.rng, b.rng); assert.equal(stimmenAn(a), true); assert.equal(a.settings.stimmen, undefined);
  advance(a, 63 * DAY); assert.ok(a.stimmen && typeof a.stimmen.rng === 'number' && a.stimmen.rng !== a.rng); assert.ok(a.t > STM_START && stimmenAktiv(a));
});

test("'aus': jeder Einstieg kehrt sofort zurück", () => {
  const s = createState(2); s.settings.stimmen = 'aus'; s.t = 70 * DAY; const vor = JSON.stringify(s);
  const [a, b] = s.npcs; stimmenNachGespraech(s, { event: 1, turns: [], mood: -50, place: 'social' }, a, b, () => { throw new Error('kein Gespräch'); }); stimmenDaily(s); stimmenStep(s);
  assert.equal(JSON.stringify(s), vor); assert.equal(stimmenAn(s), false);
});

test('Spielstand Fassung 26 lädt (Schalter gilt als an), ein vorhandener Schalter bleibt; Speichern in der Mitte ändert nichts', () => {
  assert.ok(SAVE_VERSION >= 27);
  const s = createState(4); advance(s, 3 * DAY);
  const alt = JSON.parse(serialize(s)); alt.version = 26; delete alt.state.settings.stimmen;
  const g = deserialize(JSON.stringify(alt)); assert.equal(stimmenAn(g), true); assert.equal(g.stimmen, undefined); assert.equal(g.settings.stimmen, undefined);
  const aus = JSON.parse(JSON.stringify(alt)); aus.state.settings.stimmen = 'aus'; assert.equal(deserialize(JSON.stringify(aus)).settings.stimmen, 'aus');
  const ganz = createState(6); advance(ganz, 80 * DAY);
  const halb = createState(6); advance(halb, 65 * DAY);
  const geladen = deserialize(serialize(halb)); assert.ok(geladen.stimmen);
  advance(geladen, 15 * DAY);
  assert.equal(JSON.stringify(geladen.stimmen), JSON.stringify(ganz.stimmen)); assert.equal(JSON.stringify(geladen.npcs.map((n) => n.stm)), JSON.stringify(ganz.npcs.map((n) => n.stm)));
  assert.equal(sha(geladen), sha(ganz), 'der ganze Zustand ist derselbe');
});

test('Brücke: einstellung stimmen, post und zettel prüfen streng', () => {
  const w = erzeugeWelt({ seed: 3 });
  assert.equal(anwenden(w, { typ: 'einstellung', stimmen: 'aus' }).stimmen, 'aus'); assert.equal(anwenden(w, { typ: 'post' }).typ, 'fehler');
  assert.equal(anwenden(w, { typ: 'einstellung', stimmen: 'an' }).stimmen, 'an');
  assert.deepEqual(anwenden(w, { typ: 'post' }), { typ: 'post', zettel: [] });
  for (const m of [{ typ: 'zettel' }, { typ: 'zettel', id: 'x', aktion: 'lesen' }, { typ: 'zettel', id: 1, aktion: 'lesen', x: 1 }, { typ: 'zettel', id: 1, aktion: 'singen' }, { typ: 'zettel', id: 1, aktion: 'antworten', antwort: 'schreien' }, { typ: 'zettel', id: 99, aktion: 'lesen' }]) assert.equal(anwenden(w, m).typ, 'fehler');
  assert.equal(anwenden(w, { typ: 'lauschen' }).typ, 'lauschen');
});
