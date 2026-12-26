// Lernendes Gehirn: „aus“ rechnet genau wie vorher, deterministisch, Spielstand hin und zurück, alte Stände laden,
// Spielstandgröße je Bewohner und Laufzeit gegen „aus“.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createState, advance } from '../src/core/sim.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { DAY, run, runAll } from './helpers.js';

// Fingerabdrücke vor dem Gehirn (30 Tage, ohne Einstellungen): „aus“ muss sie Bit für Bit treffen
const VORHER = { 1: 'e92977400812a880', 2: 'e52ab70e2ef4cdf5', 3: '2ae00a35de12e5af' }; // Stand ohne Gehirn. Neu gemessen nach der Durchsicht vom November 2026: dort wurden Fehler behoben, die Zahlen der Simulation ändern (Zufallsstrom von Menschlich 2, Sucht und Gesundheit, Recht und Amt, Gedächtnis-Deckel). Davor: c2ed610e…, 5bf7e697…, ac44cb12…
const SKIP = new Set(['settings', 'gehirnStats', 'gehirn']);
const abdruck = (s) => crypto.createHash('sha1').update(JSON.stringify(s, (k, v) => (SKIP.has(k) ? undefined : v))).digest('hex').slice(0, 16);

test('Einstellung „aus“: Startzahlen 1–3, 30 Tage, genau dieselben Zahlen wie ohne Gehirn', () => {
  for (const seed of [1, 2, 3]) {
    const s = createState(seed); s.settings.gehirn = 'aus'; s.settings.menschlich3 = 'aus'; s.settings.dinge = 'aus'; s.settings.koerper = 'aus'; s.settings.jahr = 'aus'; delete s.m3; for (const n of s.npcs) delete n.m3; /* Stand vor Menschlicher, Teil 3 */ advance(s, 30 * DAY);
    assert.ok(s.npcs.every((n) => !n.gehirn), 'kein Gehirn angelegt');
    assert.equal(abdruck(s), VORHER[seed], `Startzahl ${seed}`);
  }
});

test('Standard ist „lernend“; deterministisch: gleiche Startzahl, gleiche Gehirne', () => {
  const a = createState(6), b = createState(6); assert.equal(a.settings.gehirn, 'lernend');
  advance(a, 12 * DAY); advance(b, 12 * DAY);
  assert.ok(a.npcs.every((n) => n.gehirn));
  assert.equal(serialize(a), serialize(b));
});

test('Spielstand: speichern, laden und weiterlaufen ergibt denselben Verlauf, samt Gehirn', () => {
  const ganz = createState(5); advance(ganz, 14 * DAY);
  const halb = createState(5); advance(halb, 7 * DAY);
  const geladen = deserialize(serialize(halb));
  assert.equal(JSON.stringify(geladen.npcs.map((n) => n.gehirn)), JSON.stringify(halb.npcs.map((n) => n.gehirn)));
  assert.ok(!JSON.stringify(halb.npcs.map((n) => n.gehirn), (k, v) => (Object.is(v, -0) ? 'MINUS0' : v)).includes('MINUS0'), 'keine -0 im Gehirn');
  advance(geladen, 7 * DAY);
  assert.equal(serialize(geladen), serialize(ganz));
});

test('Alter Spielstand (Fassung 17, ohne Gehirn) lädt, bekommt „lernend“ und ein frisches Gehirn', () => {
  assert.ok(SAVE_VERSION >= 20);
  const s = createState(2); s.settings.gehirn = 'aus'; advance(s, 3 * DAY);
  const alt = structuredClone(s); delete alt.settings.gehirn; delete alt.gehirnStats;
  const geladen = deserialize(JSON.stringify({ format: 'freeTheNpcs', version: 17, state: alt }));
  assert.equal(geladen.settings.gehirn, 'lernend');
  advance(geladen, 2 * DAY);
  assert.ok(geladen.npcs.every((n) => n.gehirn && n.gehirn.n > 5), 'frische Gehirne lernen');
});

test('Spielstandgröße: das Gehirn braucht je Bewohner nach 120 Tagen im Mittel höchstens 6,5 KB (Startzahlen 1–6)', () => {
  // Früher nur Startzahl 1: 6529 Byte bei einem Lauf, obwohl das Mittel über 24 Startzahlen bei 6225 (mit Dingen und Körpergefühl) bzw. 6285 (ohne)
  // liegt; eine Startzahl streut um rund ±100 Byte. Deshalb über sechs Startzahlen (dieselben Läufe wie in gehirn-dorf.test.js, aus dem Zwischenspeicher).
  const g = runAll(120).flatMap((s) => s.npcs.filter((n) => n.gehirn).map((n) => JSON.stringify(n.gehirn).length));
  const m = g.reduce((a, b) => a + b, 0) / g.length;
  assert.ok(m <= 6500 && Math.max(...g) <= 7500, `im Mittel ${Math.round(m)} Bytes, höchstens ${Math.max(...g)}`);
});

test('Laufzeit: 60 Tage mit Gehirn höchstens 1,5-mal so lang wie ohne', () => {
  // Rechenzeit dieses Prozesses (weniger abhängig davon, was nebenher läuft)
  const zeit = (modus, tage = 60) => { const s = createState(3); s.settings.gehirn = modus; const c0 = process.cpuUsage(); advance(s, tage * DAY); const c = process.cpuUsage(c0); return (c.user + c.system) / 1000; };
  zeit('aus', 30); zeit('lernend', 30); // aufwärmen (der Übersetzer optimiert beide Wege)
  // abwechselnd dreimal, je Seite zählt die schnellste Messung (andere Testdateien laufen gleichzeitig)
  const A = [], L = [];
  for (let i = 0; i < 3; i++) { A.push(zeit('aus')); L.push(zeit('lernend')); }
  const aus = Math.min(...A), an = Math.min(...L);
  assert.ok(an <= 1.5 * aus, `lernend ${Math.round(an)} ms, aus ${Math.round(aus)} ms (${(an / aus).toFixed(2)}×)`);
});
