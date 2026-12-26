// Dinge, Sehen und Hören, Körpergefühl: Schalter 'aus' (nichts entsteht), Spielstand Fassung 22, Größe je Bewohner, Sprache ohne Pronomen,
// gleiche Zahlen bei reich und einfach, deterministisch, Haupt-Zufallsstrom unberührt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { DAY, run } from './helpers.js';

const MEINE = /^(dinge-|koerper-|ding-welt)/;
const FELDER = ['koerper', 'sinne', 'blick', 'nutzt', 'warte', 'suche', 'abschau', 'dinge', 'weltT'];

test("Beide Schalter 'aus': keine Felder, keine Ereignisse, kein Zähler; derselbe Haupt-Zufallsstrom beim Start", () => {
  const a = createState(2), b = createState(2); b.settings.dinge = 'aus'; b.settings.koerper = 'aus'; b.settings.jahr = 'aus';
  assert.equal(a.rng, b.rng, 'der Start zieht keine Zufallszahl'); assert.equal(b.dinge, undefined);
  advance(b, 10 * DAY);
  assert.equal(b.dinge, undefined); assert.equal(b.weltZaehler, undefined); assert.equal(b.koerperX, undefined);
  assert.ok(b.npcs.every((n) => FELDER.every((k) => n[k] === undefined)), 'kein Feld an den Bewohnern');
  assert.ok(!b.events.some((e) => MEINE.test(e.type)));
});

test("Nur ein Schalter an: 'dinge' allein arbeitet ohne Körpergefühl und umgekehrt", () => {
  const a = createState(2); a.settings.koerper = 'aus'; a.settings.jahr = 'aus'; advance(a, 6 * DAY);
  assert.ok(a.npcs.every((n) => n.koerper === undefined) && a.npcs.some((n) => n.sinne) && a.weltZaehler?.probiert > 0);
  const b = createState(2); b.settings.dinge = 'aus'; b.settings.jahr = 'aus'; advance(b, 6 * DAY);
  assert.ok(b.dinge === undefined && b.npcs.every((n) => n.nutzt === undefined && n.dinge === undefined) && b.npcs.every((n) => n.koerper));
});

test('Spielstand Fassung 22 lädt: beide Schalter an, Startdinge, weiter geht es; speichern und weiterlaufen ergibt denselben Verlauf', () => {
  assert.ok(SAVE_VERSION >= 23);
  const s = createState(4); advance(s, 3 * DAY);
  const alt = structuredClone(s); delete alt.dinge; delete alt.dingeV; delete alt.dingeSeq; delete alt.weltSlot; delete alt.weltZaehler; delete alt.koerperX; delete alt.settings.dinge; delete alt.settings.koerper;
  for (const n of alt.npcs) for (const k of FELDER) delete n[k];
  const g = deserialize(JSON.stringify({ format: 'freeTheNpcs', version: 22, state: alt }));
  assert.equal(g.settings.dinge, 'an'); assert.equal(g.settings.koerper, 'an');
  advance(g, DAY); assert.ok(g.dinge.length >= 8 && g.npcs.every((n) => n.koerper));
  const ganz = createState(5); advance(ganz, 8 * DAY); const halb = createState(5); advance(halb, 4 * DAY);
  const geladen = deserialize(serialize(halb)); advance(geladen, 4 * DAY);
  assert.equal(serialize(geladen), serialize(ganz));
});

test('Größe: Dinge, Sinne und Körper brauchen im Spielstand je Bewohner nach 60 Tagen höchstens 450 Bytes im Mittel (Startzahlen 1–6)', () => {
  // Früher nur Startzahl 1 mit Grenze 520 (gemessen 459 bis 502). Gekürzt: Erfahrung mit höchstens 4 Dingen, höchstens 3 Orte, eine Sperrzeit
  // je Sprecher (weltT) statt Einträgen in m3.cd. Die Größe streut je Dorf und Zeitpunkt stark (je Startzahl rund ±60 Bytes), deshalb das Mittel
  // über sechs Startzahlen (dieselben Läufe wie in sim.test.js, aus dem Zwischenspeicher).
  let sum = 0, anzahl = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const s = run(seed, 60);
    for (const n of s.npcs) { anzahl++; for (const k of FELDER) if (n[k] !== undefined) sum += k.length + 4 + JSON.stringify(n[k]).length; }
    assert.ok(s.dinge.length <= 60 && s.npcs.every((n) => Object.keys(n.dinge ?? {}).length <= 4 && Object.keys(n.koerper?.orte ?? {}).length <= 3 && (n.sinne?.gesehen.length ?? 0) <= 6 && (n.sinne?.gehoert.length ?? 0) <= 6));
  }
  const mittel = sum / anzahl; assert.ok(mittel <= 450, `${Math.round(mittel)} Bytes je Bewohner`);
});

test('Ereignisse und Erinnerungen dieser Teile nennen Bewohner nie mit geschlechtlichen Pronomen und haben Akteur und Grund', () => {
  const s = run(2, 60), PRON = /\b(er|sie|ihn|ihm|ihr|ihre|ihren|seine|seinen|seinem|sein)\b/i;
  const ev = s.events.filter((e) => MEINE.test(e.type)); assert.ok(ev.length > 10, `${ev.length} Ereignisse`);
  for (const e of ev) { assert.ok(e.actor && e.reason, e.type); assert.ok(!PRON.test(e.text) && !PRON.test(e.reason), `${e.text} | ${e.reason}`); }
  for (const n of s.npcs) for (const e of n.mem.episodes.filter((x) => x.kind === 'koerper' || x.kind === 'ding')) assert.ok(!PRON.test(e.text), e.text);
});

test('Deterministisch, und reich gegen einfach ergibt dieselben Zahlen', () => {
  const a = createState(3), b = createState(3); advance(a, 12 * DAY); advance(b, 12 * DAY); assert.equal(serialize(a), serialize(b));
  const reich = createState(1), einfach = createState(1); einfach.settings.sprache = 'einfach'; advance(reich, 25 * DAY); advance(einfach, 25 * DAY);
  const zahlen = (s) => JSON.stringify([s.npcs.map((n) => [n.needs, n.koerper, n.dinge, n.money]), s.dinge, s.weltZaehler]);
  assert.equal(zahlen(reich), zahlen(einfach));
});
