// Entdecken mit Sprachmodell: nur Wortlaut, streng geprüft, ein Versuch je Entdeckung
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../src/core/sim.js';
import { fakeProvider } from '../src/llm/providers.js';
import { erfahre, registriereBereich, describeEntdecken, entdeckenDaten } from '../src/core/entdecken/index.js';
import { benenneMitModell, naechstesUnbenannt, leseName } from '../src/llm/entdecken.js';

function mitKonzept() {
  const s = createState(1); s.settings.entdecken = 'an';
  registriereBereich({ id: 'probeL', art: 'Probe', namen: ['rot', 'rund'], frag: ['Rot', 'Rund'], merkmale: () => null, minN: 4, takt: 'nie' });
  for (let i = 0; i < 8; i++) { s.t += 300; erfahre(s, s.npcs[0], 'probeL', { x: [1, 1] }); }
  return s;
}
test('Das Modell benennt um: Wort und Deutung, Zahlen bleiben', async () => {
  const s = mitKonzept(), kon = naechstesUnbenannt(s), alt = kon.wort, p = kon.p, w = kon.wert;
  const r = await benenneMitModell({ state: s, kon, provider: fakeProvider(() => 'Gern: {"name":"Kirschrund","geschlecht":"n","deutung":"Ein kleines Glück, das satt macht."}') });
  assert.equal(r.ok, true); assert.equal(kon.wort, 'Kirschrund'); assert.equal(kon.alt, alt); assert.equal(kon.g, 'n'); assert.equal(kon.deutung, 'Ein kleines Glück, das satt macht.');
  assert.equal(kon.p, p); assert.equal(kon.wert, w); assert.equal(naechstesUnbenannt(s), null);
});
test('Unsinn wird abgelehnt, das eigene Wort bleibt; ohne Anbieter passiert nichts', async () => {
  const s = mitKonzept(), kon = naechstesUnbenannt(s), alt = kon.wort;
  assert.equal((await benenneMitModell({ state: s, kon, provider: null })).ok, false);
  for (const antwort of ['kein json', '{"name":"zwei Wörter"}', '{"name":"<b>x</b>"}']) { kon.modell = false; assert.equal((await benenneMitModell({ state: s, kon, provider: fakeProvider(() => antwort) })).ok, false); assert.equal(kon.wort, alt); }
  assert.equal(leseName('x'), null);
});

test('Deutung: wird gespeichert und im Bericht angehängt; Pronomen in jeder Schreibweise verwerfen sie', async () => {
  for (const d of ['Das ist sie.', 'Er, der Stille.', 'Hilft seiner Seele.', 'Gehört ihres Gleichen.', 'Mit ihnen zusammen.', 'SIE kommt.', 'Das ist ein Ding, das ihm fehlt.']) {
    const s = mitKonzept(), kon = naechstesUnbenannt(s);
    assert.equal((await benenneMitModell({ state: s, kon, provider: fakeProvider(() => JSON.stringify({ name: 'Kirschrund', geschlecht: 'n', deutung: d })) })).ok, true);
    assert.equal(kon.deutung, undefined, d);
  }
  const s = mitKonzept(), kon = naechstesUnbenannt(s), n = s.npcs[0];
  await benenneMitModell({ state: s, kon, provider: fakeProvider(() => '{"name":"Kirschrund","geschlecht":"n","deutung":"Ein stilles Glück am Abend."}') });
  assert.equal(kon.deutung, 'Ein stilles Glück am Abend.');
  assert.ok(describeEntdecken(s, n).some((z) => z.includes('Ein stilles Glück am Abend.')), 'Beschreibung für Inspektor und Brücke');
  assert.equal(entdeckenDaten(s, n)[0].deutung, 'Ein stilles Glück am Abend.');
});
test('Ein Versuch je Entdeckung: auch bei Fehler oder Zeitüberschreitung wird nicht neu versucht', async () => {
  const s = mitKonzept(), kon = naechstesUnbenannt(s);
  const r = await benenneMitModell({ state: s, kon, provider: { complete: () => Promise.reject(new Error('kaputt')) } });
  assert.equal(r.ok, false); assert.equal(naechstesUnbenannt(s), null);
  const t = mitKonzept(), k2 = naechstesUnbenannt(t);
  assert.equal((await benenneMitModell({ state: t, kon: k2, provider: { complete: () => new Promise(() => {}) }, timeout: 20 })).grund, 'zeit'); assert.equal(naechstesUnbenannt(t), null);
});
