// Menschlicher, Teil 3b, Schalter, Spielstand und Wortlaut: Fassung 21 lädt und läuft weiter, „aus“ legt nichts an, kein Pronomen in neuen Texten, Größe je Bewohner.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { describeM3 } from '../src/core/menschlich3.js';
import { DAY, runAll } from './helpers.js';

const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const sauber = (t) => { for (const g of GENDERED) assert.ok(!` ${t} `.includes(g), `Pronomen "${g}" in: ${t}`); };
const TYPEN = ['aussenseiter', 'brief', 'einbezogen', 'frage', 'freundschaft', 'kreis', 'kreis-ende', 'lied-vorgetragen', 'neugier', 'vorhaben', 'wandel', 'werk'];
const B_FELDER = ['wt', 'moment', 'werke', 'neu', 'kr', 'au', 'cd', 'schlaeft', 'aussenSeit', 'aussenEv', 'rueckAt', 'eingeladenAt', 'duGefragt', 'ps'];

test('Fassung 21 lädt: Teil 3b kommt dazu (Kreise, Momentaufnahme je Bewohner), alte Daten bleiben, der Verlauf geht weiter; Hin und Zurück ist verlustfrei', () => {
  assert.ok(SAVE_VERSION >= 22);
  const s = createState(4); advance(s, 6 * DAY);
  const alt = structuredClone(s);
  for (const k of ['kreise', 'kreisSeq', 'ps', 'festLied', 'werkSeq']) delete alt.m3[k];
  for (const n of alt.npcs) for (const k of B_FELDER) delete n.m3[k];
  const g = deserialize(JSON.stringify({ format: 'freeTheNpcs', version: 21, state: alt }));
  assert.equal(g.settings.menschlich3, 'an'); assert.ok(Array.isArray(g.m3.kreise));
  assert.ok(g.npcs.every((n) => n.m3.praegung && n.m3.groll), 'Teil 3 bleibt');
  advance(g, 40 * DAY); assert.ok(g.npcs.every((n) => n.m3.moment?.length >= 1), 'Momentaufnahme');
  assert.ok(g.npcs.every((n) => Number.isFinite(n.needs.energy)));
  const h = createState(5); advance(h, 10 * DAY); const r = deserialize(serialize(h)); assert.deepEqual(r.m3, h.m3); assert.deepEqual(r.npcs.map((n) => n.m3), h.npcs.map((n) => n.m3));
});

test("'aus': Teil 3b legt nichts an und löst nichts aus", () => {
  const s = createState(3); s.settings.menschlich3 = 'aus'; const vor = JSON.stringify(s.npcs.map((n) => B_FELDER.map((k) => n.m3?.[k]))); advance(s, 40 * DAY);
  for (const e of s.events) assert.ok(!TYPEN.includes(e.type) || e.type === 'vorhaben', e.type); // 'vorhaben' gibt es auch ohne Teil 3b (Pläne)
  assert.equal(JSON.stringify(s.npcs.map((n) => B_FELDER.map((k) => n.m3?.[k]))), vor, 'Felder von 3b unverändert');
  assert.ok(!s.m3?.kreise?.length);
});

test('Wortlaut: in neuen Ereignissen, im Inspektor und in den Sätzen aus 60 Tagen steht kein Pronomen für Bewohner', () => {
  const s = createState(2); advance(s, 60 * DAY);
  let ev = 0; for (const e of s.events) if (TYPEN.includes(e.type)) { ev++; sauber(e.reason ?? ''); sauber(e.text ?? ''); }
  assert.ok(ev > 0, 'es gab neue Ereignisse');
  let zeilen = 0; for (const n of s.npcs) for (const z of describeM3(s, n)) { zeilen++; sauber(z); }
  assert.ok(zeilen > s.npcs.length);
  for (const g of s.log ?? []) if (typeof g?.text === 'string') sauber(g.text);
});

test('Spielstandgröße: Teil 3b wächst je Bewohner nach 120 Tagen um weniger als 500 Byte (Deckel, keine Altlasten; Startzahlen 1–6)', () => {
  // Früher nur Startzahl 1 (eigener Lauf). Über 24 Startzahlen gemessen: im Mittel 431 Byte ohne Dinge und Körpergefühl, 458 mit, weil deren
  // Gesprächsthemen je Gegenüber einen Eintrag in m3.cd anlegten (jetzt eine Sperrzeit je Sprecher außerhalb von Teil 3b). Eine Startzahl
  // streut um rund ±40 Byte; deshalb das Mittel über sechs Startzahlen (dieselben Läufe wie in gehirn-dorf.test.js, aus dem Zwischenspeicher).
  const b = [];
  for (const s of runAll(120)) {
    for (const n of s.npcs.filter((x) => x.m3)) b.push(JSON.stringify(Object.fromEntries(B_FELDER.concat(['probiert', 'fragtAt', 'kreisAt', 'aussenAt', 'liedAt', 'werkAt']).filter((k) => n.m3[k] !== undefined).map((k) => [k, n.m3[k]]))).length);
    assert.ok(s.npcs.every((n) => (n.m3?.werke?.length ?? 0) <= 3 && (n.m3?.moment?.length ?? 0) <= 4));
  }
  const mittel = b.reduce((x, y) => x + y, 0) / b.length;
  assert.ok(mittel < 500, `${mittel.toFixed(0)} Byte je Bewohner`); assert.ok(Math.max(...b) < 800, `größter Eintrag ${Math.max(...b)}`);
});
