// Sprachkern: entscheidet nur über Worte. Gleiche Zahlen in „reich“ und „einfach“, deterministisch, Spielstand hin und zurück.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance, playerSay } from '../src/core/sim.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { DAY } from './helpers.js';

// Projektion ohne Text: Gesprächszeilen, Sprechblasen und das Gedächtnis des Sprachkerns fallen weg, alles andere bleibt
function ohneText(s0) {
  const s = structuredClone(s0);
  delete s.sprache; delete s.spracheStats; if (s.settings) delete s.settings.sprache;
  for (const r of s.talks ?? []) { r.turns = r.turns.filter((t) => !t.antwort); for (const t of r.turns) { delete t.text; delete t.inhalt; } } // nachgeschobene Antworten sind reiner Text: „reich“ hängt sie an die Zeile davor
  for (const n of s.npcs) delete n.bubble;
  return s;
}
// Lauf mit ein paar Worten von dir zwischendurch (freier Text, damit auch deine Antworten über den Sprachkern laufen)
function lauf(seed, days, sprache) {
  const s = createState(seed); s.settings.sprache = sprache;
  const saetze = [['gruss', 'Hallo!'], ['frage', 'Wie geht es dir mit der Arbeit?'], ['kompliment', 'Du bist toll.'], ['plaudern', 'Schönes Wetter heute.'], ['spott', 'Du nervst.'], ['entschuldigung', 'Tut mir leid.']];
  for (let d = 0; d < days; d++) {
    advance(s, DAY);
    const n = s.npcs[d % s.npcs.length]; s.player.x = n.x + 10; s.player.y = n.y;
    const [intent, text] = saetze[d % saetze.length]; playerSay(s, intent, text);
  }
  return s;
}

test('Startzahlen 1–3, 30 Tage: reich und einfach ergeben dieselben Zahlen (Projektion ohne Text)', () => {
  for (const seed of [1, 2, 3]) {
    const r = lauf(seed, 30, 'reich'), e = lauf(seed, 30, 'einfach');
    assert.ok(r.spracheStats.zeilen > 500, `${seed}: Sprachkern hat gesprochen`); assert.equal(e.spracheStats.zeilen, 0, 'einfach: Sprachkern schweigt');
    assert.equal(r.rng, e.rng, `${seed}: Zufallsstrom gleich`);
    assert.deepEqual(ohneText(r), ohneText(e), `${seed}: Zahlen gleich`);
    // die Texte selbst unterscheiden sich
    const tr = r.talks.flatMap((x) => x.turns.map((t) => t.text)), te = e.talks.flatMap((x) => x.turns.map((t) => t.text));
    assert.ok(tr.filter((t, i) => t !== te[i]).length > tr.length / 2, 'reich formuliert anders');
  }
});

test('Deterministisch: gleiche Startzahl, gleiche Worte', () => {
  const a = lauf(4, 8, 'reich'), b = lauf(4, 8, 'reich');
  assert.equal(serialize(a), serialize(b));
});

test('Spielstand: speichern, laden und weiterlaufen ergibt denselben Verlauf, samt Gesprächsgedächtnis', () => {
  const ganz = createState(5); advance(ganz, 10 * DAY);
  const halb = createState(5); advance(halb, 5 * DAY);
  const geladen = deserialize(serialize(halb));
  assert.deepEqual(geladen.sprache, halb.sprache); assert.equal(geladen.settings.sprache, 'reich');
  advance(geladen, 5 * DAY);
  assert.equal(serialize(geladen), serialize(ganz));
});

test('Alter Spielstand (Fassung 16, ohne Sprachkern) lädt, bekommt die Einstellung „reich“ und spricht weiter', () => {
  assert.ok(SAVE_VERSION >= 17);
  const s = createState(2); advance(s, 3 * DAY);
  const alt = structuredClone(s); delete alt.sprache; delete alt.spracheStats; delete alt.settings.sprache;
  const geladen = deserialize(JSON.stringify({ format: 'freeTheNpcs', version: 16, state: alt }));
  assert.equal(geladen.settings.sprache, 'reich'); assert.deepEqual(geladen.sprache.paare, {}); assert.equal(geladen.spracheStats.zeilen, 0);
  advance(geladen, 2 * DAY);
  assert.ok(geladen.spracheStats.zeilen > 20 && geladen.spracheStats.fallback / geladen.spracheStats.zeilen < 0.05);
});

test('Einstellung „einfach“ gibt die alten Satzbausteine zurück', () => {
  const s = createState(1); s.settings.sprache = 'einfach'; advance(s, 3 * DAY);
  assert.ok(s.talks.length > 3 && s.talks.every((r) => r.turns.every((t) => !t.inhalt)));
  assert.equal(s.spracheStats.zeilen, 0);
});
