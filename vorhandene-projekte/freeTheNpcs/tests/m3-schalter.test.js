// Menschlicher, Teil 3, Schalter, Spielstand und Wortlaut: 'aus' ist bitgleich zum Stand vor Teil 3 (Fingerabdruck über 30 Tage), der Haupt-Zufallsstrom bleibt
// unberührt, ein Spielstand der Fassung 20 lädt, 'reich' und 'einfach' ergeben dieselben Zahlen, und jedes neue Gesprächsthema trägt Belege.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createState, advance, playerSay } from '../src/core/sim.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { addEpisode } from '../src/core/memory.js';
import { mx3 } from '../src/core/m3-basis.js';
import { kraenke } from '../src/core/m3-groll.js';
import { beginne } from '../src/core/m3-krise.js';
import { sprich, neuesGespraech, aufloesen } from '../src/core/sprache/index.js';
import { DAY } from './helpers.js';

const npc = (s, name) => s.npcs.find((n) => n.name === name);
// Fingerabdrücke des Standes VOR Menschlicher Teil 3 (Startzahl 1 bis 3, 30 Tage, ohne Einstellungen), vor dem Umbau gemessen
const VOR = { 1: 'b96a33b0b85277b4f57ca86260f027f3c09cb18a', 2: '0ab2a790624ddc4b229f74fa022bc4d18438ace1', 3: '80329f216b6ad16f05b75e55fbab3f72e0ab1d14' }; // neu gemessen nach der Durchsicht vom November 2026 (Fehlerbehebungen ändern Zahlen der Simulation: Zufallsstrom von Menschlich 2, Sucht und Gesundheit, Recht und Amt, Gedächtnis-Deckel); 'aus' bleibt weiter frei von Teil 3. Davor: 95cd2b0b…, 84538675…, 9e35b18f…
const hash = (s) => crypto.createHash('sha1').update(JSON.stringify(s)).digest('hex');

test("'aus' ist bitgleich zum Stand vor Teil 3 (Startzahlen 1 bis 3, 30 Tage): kein Ereignis, kein Zähler, kein Zufall, keine Felder", () => {
  for (const seed of [1, 2, 3]) {
    // ein Spielstand der Fassung 20 mit der Einstellung 'aus' (so entsteht nichts von Teil 3)
    const s = createState(seed); delete s.m3; for (const n of s.npcs) delete n.m3; s.settings.menschlich3 = 'aus'; s.settings.gehirn = 'aus'; s.settings.dinge = 'aus'; s.settings.koerper = 'aus'; s.settings.jahr = 'aus';
    const t = deserialize(JSON.stringify({ format: 'freeTheNpcs', version: 20, state: s }));
    assert.equal(t.settings.menschlich3, 'aus'); assert.equal(t.m3, undefined);
    advance(t, 30 * DAY);
    assert.equal(t.m3, undefined); assert.ok(t.npcs.every((n) => n.m3 === undefined));
    delete t.settings.menschlich3; delete t.settings.gehirn; delete t.settings.dinge; delete t.settings.koerper; delete t.settings.jahr;
    assert.equal(hash(t), VOR[seed], `Startzahl ${seed}`);
  }
});

test("'aus' nach dem Start: Teil 3 ruht (keine neuen Ereignisse, Zähler oder Erinnerungen von dort), Haupt-Zufallsstrom wie ohne Teil 3 beim Start", () => {
  const a = createState(2), b = createState(2); b.settings.menschlich3 = 'aus';
  assert.equal(a.rng, b.rng, 'der Start zieht keine Zufallszahl');
  advance(b, 20 * DAY);
  for (const t of ['groll', 'vermissen', 'wiedersehen', 'krise', 'beistand', 'praegung']) assert.ok(!b.events.some((e) => e.type === t), t);
  assert.deepEqual(b.m3.stats ?? {}, {}); assert.equal(b.m3.cursor, a.m3.cursor);
  const x = a.rng; mx3(a, () => a.m3.rng); assert.equal(a.rng, x, 'mx3 stellt den Strom wieder her');
});

test('Spielstand: Fassung 20 lädt und bekommt Teil 3 (an, Prägung, keine Altlasten); speichern und weiterlaufen ergibt denselben Verlauf', () => {
  assert.ok(SAVE_VERSION >= 21);
  const s = createState(4); advance(s, 5 * DAY);
  const alt = structuredClone(s); delete alt.m3; for (const n of alt.npcs) delete n.m3; delete alt.settings.menschlich3;
  const g = deserialize(JSON.stringify({ format: 'freeTheNpcs', version: 20, state: alt }));
  assert.equal(g.settings.menschlich3, 'an'); assert.ok(g.m3 && g.npcs.every((n) => n.m3 && n.m3.praegung && n.m3.praegung.art));
  assert.equal(g.m3.cursor, g.events.at(-1).id, 'alte Ereignisse lösen keine Krise aus'); assert.ok(g.npcs.every((n) => !n.m3.krise && !Object.keys(n.m3.groll).length));
  advance(g, 5 * DAY); assert.ok(g.t > s.t);
  const ganz = createState(5); advance(ganz, 12 * DAY); const halb = createState(5); advance(halb, 6 * DAY);
  const geladen = deserialize(serialize(halb)); assert.deepEqual(geladen.m3, halb.m3); advance(geladen, 6 * DAY);
  assert.equal(serialize(geladen), serialize(ganz));
  // eine vorhandene Einstellung bleibt beim Laden
  const aus = structuredClone(s); delete aus.m3; for (const n of aus.npcs) delete n.m3; aus.settings.menschlich3 = 'aus';
  assert.equal(deserialize(JSON.stringify({ format: 'freeTheNpcs', version: 20, state: aus })).m3, undefined);
  const mb = serialize(s).length; assert.ok(mb < 3_000_000, `Spielstand ${(mb / 1e6).toFixed(2)} MB`);
});

// Projektion ohne Text wie in sprache-zahlen.test.js
function ohneText(s0) {
  const s = structuredClone(s0); delete s.sprache; delete s.spracheStats; if (s.settings) delete s.settings.sprache;
  for (const r of s.talks ?? []) { r.turns = r.turns.filter((t) => !t.antwort); for (const t of r.turns) { delete t.text; delete t.inhalt; } }
  for (const n of s.npcs) delete n.bubble;
  return s;
}
test('Wortlaut: reich und einfach ergeben mit Teil 3 dieselben Zahlen, auch bei langer Abwesenheit und Wiedersehen (Startzahlen 1 und 2, 40 Tage)', () => {
  for (const seed of [1, 2]) {
    const lauf = (sprache) => {
      const s = createState(seed); s.settings.sprache = sprache;
      for (let d = 0; d < 40; d++) {
        advance(s, DAY);
        if ([0, 1, 2, 15, 16, 30].includes(d)) { const n = npc(s, 'Mara'); s.player.x = n.x + 1; s.player.y = n.y; playerSay(s, d === 16 ? 'frage' : 'gruss', d === 15 ? 'Hallo, da bin ich wieder!' : null); }
      }
      return s;
    };
    const r = lauf('reich'), e = lauf('einfach');
    assert.ok((r.m3.stats.wiedersehen ?? 0) >= 2, `${seed}: Wiedersehen ${r.m3.stats.wiedersehen}`);
    assert.equal(r.rng, e.rng); assert.deepEqual(ohneText(r), ohneText(e), `${seed}: Zahlen gleich`);
    assert.deepEqual(r.m3.stats, e.m3.stats);
  }
});

test('Sprachkern: jedes Thema von Teil 3 wird im reichen Modus formuliert, sauber (keine Pronomen für Bewohner) und mit Belegen, die auf echten Zustand zeigen', () => {
  const s = createState(1); advance(s, DAY); const a = npc(s, 'Mara'), b = npc(s, 'Jonas'), c = npc(s, 'Ilka');
  addEpisode(a.mem, { t: s.t - DAY, who: [], kind: 'krank', feeling: -25, importance: 6, text: 'Ich war krank: Grippe.' });
  kraenke(s, a, 'Jonas', { kind: 'verabredung-geplatzt', gefuehl: -40 });
  a.m3.wieder = { Jonas: { t: s.t, ab: s.t - 6 * DAY, tage: 6, vermisst: true, erzaehlt: false } };
  beginne(s, b, 'tod', 0.9, { who: 'Selin' }); c.m3.praegung = { art: 'armut', staerke: 0.7, quelle: 'lebenslauf', t: null };
  const faelle = [
    [a, b, 'klagen', { kind: 'groll' }], [a, b, 'plaudern', { kind: 'vermisst' }], [c, a, 'plaudern', { kind: 'praegung' }], [b, a, 'klagen', { kind: 'krise' }], [a, b, 'frage', { kind: 'beistand' }],
    [a, b, 'plaudern', { kind: 'rolle', rolle: 'freund' }], [a, b, 'frage', { kind: 'rolle', rolle: 'fremder' }], [a, b, 'spott', { kind: 'rolle', rolle: 'rivale' }],
  ];
  const vor = s.spracheStats.fallback;
  for (const [sp, li, intent, topic] of faelle) {
    const r = sprich(s, sp, li, intent, { topic, alt: 'x', gespraech: neuesGespraech(sp, li), turn: 1, where: 'im Dorf' });
    assert.ok(r?.text, `${topic.kind}/${topic.rolle ?? ''}: kein Text`); assert.ok(r.text.length >= 8 && r.text.length <= 220 && /[.!?…]$/.test(r.text), r.text);
    for (const p of [' er ', ' sie ', ' ihn ', ' ihr ']) assert.ok(!` ${r.text} `.includes(p), `${p}: ${r.text}`);
    const refs = r.inhalt.fakten.map((f) => f.ref).filter(Boolean); assert.ok(refs.length >= 1, `${topic.kind}: Beleg`); for (const ref of refs) assert.ok(aufloesen(s, ref), `${topic.kind}: ${JSON.stringify(ref)} zeigt auf nichts`);
  }
  assert.equal(s.spracheStats.fallback, vor, 'kein Rückfall auf alte Bausteine');
});
