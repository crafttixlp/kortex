// Menschlicher, Teil 3, gezielte Lagen im echten Ablauf: Tod eines Nahestehenden und schwere Krankheit lösen je eine Krise aus; die Simulation läuft
// Stunde für Stunde weiter, niemand wird von Hand durch die Phasen geschoben. Phasen laufen durch, die Krise endet, Grundbedürfnisse bleiben.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { emit } from '../src/core/events.js';
import { sterben } from '../src/core/abschied.js';
import { adjust } from '../src/core/relations.js';
import { MAX_TAGE, PHASEN } from '../src/core/m3-krise.js';
import { DAY } from './helpers.js';

const npc = (s, name) => s.npcs.find((n) => n.name === name);
const welt = (seed) => { const s = createState(seed); advance(s, DAY); return s; };
function phasenImLauf(s, n, maxTage = 24) {
  const phasen = []; let h = 0, essen = 0, schlaf = 0;
  for (; h < maxTage * 24; h++) {
    advance(s, 60);
    const k = n.m3.krise; if (k && phasen.at(-1) !== k.phase) phasen.push(k.phase);
    if (n.action === 'eat') essen++; if (n.action === 'sleep') schlaf++;
    if (!k && phasen.length) break;
  }
  return { phasen, tage: h / 24, essen, schlaf };
}

test('Tod im echten Ablauf: wer dem Verstorbenen nahestand, durchläuft Schock, Rückzug und Rückkehr und kommt binnen 20 Tagen heraus; Grundbedürfnisse bleiben', () => {
  const s = welt(2); const jonas = npc(s, 'Jonas'), selin = npc(s, 'Selin');
  adjust(jonas.rel, 'Selin', { affection: 85, familiarity: 80, trust: 80 }, s.t);
  const tod = sterben(s, selin);
  const r = phasenImLauf(s, jonas);
  assert.deepEqual(r.phasen, PHASEN); assert.ok(r.tage <= MAX_TAGE + 1, `${r.tage} Tage`); assert.ok(r.essen >= r.tage * 1 && r.schlaf >= r.tage * 5, `Essen ${r.essen} h, Schlaf ${r.schlaf} h in ${r.tage.toFixed(1)} Tagen`);
  const start = s.events.find((e) => e.type === 'krise' && e.actor === 'Jonas'); assert.ok(start && start.cause === tod, 'die Krise verweist auf den Tod');
  assert.ok(s.events.some((e) => e.type === 'krise-vorbei' && e.actor === 'Jonas' && e.cause === start.id));
  assert.equal(jonas.m3.krise, null); assert.equal(jonas.m3.krisen.at(-1).art, 'tod');
});

test('Schwere Krankheit im echten Ablauf: Krise beginnt mit der Krankheit (Ursache: das Krankheitsereignis), läuft durch alle Phasen und endet; Erkältung löst nichts aus; dieselbe Krankheit zählt nur einmal', () => {
  const s = welt(3); const ilka = npc(s, 'Ilka'), mara = npc(s, 'Mara');
  const ev = emit(s, { type: 'krank', actor: 'Ilka', reason: 'hat sich bei der Ernte verkühlt', text: 'Ilka ist krank: Fieber' });
  ilka.gesund.krank = { seit: s.t, art: 'Fieber', schwere: 3, rest: 6, pflege: 0, pfleger: null, event: ev };
  mara.gesund.krank = { seit: s.t, art: 'Erkältung', schwere: 1, rest: 2, pflege: 0, pfleger: null, event: null };
  const r = phasenImLauf(s, ilka);
  assert.deepEqual(r.phasen, PHASEN); assert.ok(r.tage <= MAX_TAGE + 1, `${r.tage} Tage`); assert.ok(r.essen >= r.tage * 1 && r.schlaf >= r.tage * 5, `Essen ${r.essen} h, Schlaf ${r.schlaf} h in ${r.tage.toFixed(1)} Tagen`);
  const start = s.events.find((e) => e.type === 'krise' && e.actor === 'Ilka'); assert.ok(start && start.cause === ev, 'die Krise verweist auf die Krankheit');
  assert.equal((mara.m3.krisen ?? []).length, 0, 'eine Erkältung ist keine Krise');
  assert.equal(ilka.m3.krisen.filter((k) => k.art === 'krankheit').length, 1, 'eine Krise je Krankheit');
  assert.equal(ilka.m3.krise, null);
});
