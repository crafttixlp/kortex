// Das Gedächtnis (n.mem) darf über lange Zeit nicht ewig wachsen (Deckel in memory.js). Kernerinnerungen bleiben.
import test from 'node:test';
import assert from 'node:assert/strict';
import { jeLauf, mean } from './helpers.js';

const SEEDS2 = [1, 2];
const kb = (x) => JSON.stringify(x ?? null).length / 1024;
const mittel = (tag) => mean(jeLauf(SEEDS2, tag, (s) => mean(s.npcs.map((n) => kb(n.mem)))));

test('Gedächtnisgröße je Bewohner wächst von Tag 240 auf Tag 480 um höchstens 15 Prozent', () => {
  const a = mittel(240), b = mittel(480);
  console.log(`Gedächtnis je Bewohner: Tag 240 ${a.toFixed(1)} KB, Tag 480 ${b.toFixed(1)} KB`);
  assert.ok(b <= a * 1.15, `Tag 480 ${b.toFixed(1)} KB gegen Tag 240 ${a.toFixed(1)} KB`);
});

test('Kernerinnerungen von Tag 240 sind an Tag 480 noch da', () => {
  const kerne = jeLauf(SEEDS2, 240, (s) => Object.fromEntries(s.npcs.map((n) => [n.name, n.mem.episodes.filter((e) => e.kern).map((e) => e.id)])));
  const spaet = jeLauf(SEEDS2, 480, (s) => Object.fromEntries(s.npcs.map((n) => [n.name, new Set(n.mem.episodes.filter((e) => e.kern).map((e) => e.id))])));
  let geprueft = 0;
  SEEDS2.forEach((_, i) => {
    for (const [name, ids] of Object.entries(kerne[i])) {
      if (!(name in spaet[i])) continue; // inzwischen gestorben
      for (const id of ids) { geprueft++; assert.ok(spaet[i][name].has(id), `${name}: Kernerinnerung ${id} fehlt an Tag 480`); }
    }
  });
  assert.ok(geprueft > 0, 'es gab Kernerinnerungen zu prüfen');
});
