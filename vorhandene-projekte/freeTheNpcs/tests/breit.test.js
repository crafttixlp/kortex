// Das Fundament der Bilanztests (tests/laeufe.js, tests/helpers.js): gemeinsame Läufe verlaufen genau wie advance in einem Stück,
// die Kennzahlen zählen jedes Ereignis über den ganzen Lauf, und auch Varianten der Einstellungen sind eigene, gleiche Läufe.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createState, advance } from '../src/core/sim.js';
import { DAY, run, kennzahlen, lauf, breit, gespraechsZeilen, BREIT } from './helpers.js';

const hash = (s) => crypto.createHash('sha1').update(JSON.stringify(s)).digest('hex');

test('Gemeinsamer Lauf = advance in einem Stück (auch fortgesetzt und als Variante); Kennzahlen zählen wie das Protokoll', () => {
  const a = createState(2); advance(a, 6 * DAY);
  assert.equal(hash(run(2, 6)), hash(a));
  const b = createState(2); advance(b, 8 * DAY);
  assert.equal(hash(run(2, 8)), hash(b), 'vom Haltepunkt fortgesetzt');
  const c = createState(2); c.settings.jahr = 'aus'; advance(c, 6 * DAY);
  assert.equal(hash(lauf(2, 6, { jahr: 'aus' })), hash(c), 'Variante');
  const kz = kennzahlen(2, 6), zahl = {};
  for (const e of a.events) zahl[e.type] = (zahl[e.type] ?? 0) + 1;
  assert.ok(a.nextEventId - 1 === a.events.length, 'nach sechs Tagen ist noch nichts beschnitten');
  for (const [t, k] of Object.entries(zahl)) assert.equal(kz.ev[t], k, t);
  assert.equal(kz.verpasst, 0); assert.equal(kz.npcs, a.npcs.length); assert.deepEqual(kz.stats.goalStats, a.goalStats);
});

test('Gesprächszeilen aus dem gemeinsamen Lauf gleichen dem Einsammeln Tag für Tag', () => {
  const s = createState(1), gesehen = new Set(), alt = [];
  for (let d = 0; d < 5; d++) {
    advance(s, DAY);
    for (const r of s.talks ?? []) {
      const k = `${r.t}|${r.turns.map((t) => t.speaker).join(',')}|${r.turns[0]?.text}`; if (gesehen.has(k)) continue; gesehen.add(k);
      r.turns.forEach((t, i) => alt.push({ t: r.t, wer: t.speaker, an: t.listener, text: t.text, i, intent: t.intent, inhalt: t.inhalt ?? null }));
    }
  }
  assert.deepEqual(gespraechsZeilen(1, 5), alt);
});

test('Breiter Satz: über den ganzen Lauf geht kein Ereignis verloren, bevor es gezählt ist (BREIT, 150 Tage)', () => {
  const kz = breit(150);
  assert.equal(kz.length, BREIT.length);
  for (const [i, k] of kz.entries()) { assert.equal(k.verpasst, 0, `Startzahl ${BREIT[i]}`); assert.equal(k.tag, 150); assert.ok(k.ev.gespraech > 500); }
});
