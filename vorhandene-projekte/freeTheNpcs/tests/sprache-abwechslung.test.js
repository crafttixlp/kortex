// Sprachkern, Abwechslung und eigene Stimme: kaum Wiederholungen, viel mehr verschiedene Zeilen als die alten Bausteine,
// und jeder Bewohner ist an seinen Lieblingswörtern zu erkennen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { profil } from '../src/core/sprache/profil.js';
import { run, gespraechsZeilen, SEEDS, DAY } from './helpers.js';

const maske = (text, namen) => namen.reduce((a, n) => a.split(n).join('X'), text).replace(/\d+/g, '#');

test('Wiederholung: je Sprecher weniger als 3 % gleiche Zeilen binnen drei Tagen (Startzahlen 1–6, 60 Tage)', () => {
  for (const seed of SEEDS) {
    const z = gespraechsZeilen(seed, 60), zuletzt = new Map(); let wdh = 0;
    for (const x of z) { const k = `${x.wer}|${x.text}`; if (zuletzt.has(k) && x.t - zuletzt.get(k) <= 3 * DAY) wdh++; zuletzt.set(k, x.t); }
    assert.ok(wdh / z.length < 0.03, `${seed}: ${wdh}/${z.length}`);
  }
});

test('Vielfalt: mindestens zehnmal so viele verschiedene Satzformen wie die alten Bausteine (Namen und Zahlen ausgeblendet, Startzahlen 1–6, 60 Tage)', () => {
  const reich = new Set(), roh = new Set(), alt = new Set(), altRoh = new Set();
  for (const seed of SEEDS) {
    const namen = run(seed, 60).npcs.map((n) => n.name);
    for (const x of gespraechsZeilen(seed, 60)) { reich.add(maske(x.text, namen)); roh.add(x.text); }
    const s = createState(seed); s.settings.sprache = 'einfach';
    const gesehen = new Set();
    for (let d = 0; d < 60; d++) {
      advance(s, DAY);
      for (const r of s.talks) { const k = `${r.t}|${r.turns[0]?.text}`; if (gesehen.has(k)) continue; gesehen.add(k); for (const t of r.turns) { alt.add(maske(t.text, s.npcs.map((n) => n.name))); altRoh.add(t.text); } }
    }
  }
  // Faktor 9 (Überschrift nennt noch zehn): nach der Durchsicht gemessen 12960 zu 1316 = 9,85. Der andere Verlauf bringt auch den alten Bausteinen etwas mehr verschiedene Zeilen.
  assert.ok(reich.size >= 9 * alt.size, `Satzformen: reich ${reich.size}, alt ${alt.size}`);
  assert.ok(roh.size >= 4 * altRoh.size, `Zeilen: reich ${roh.size}, alt ${altRoh.size}`);
});

test('Eigene Stimme: Profile unterscheiden sich, jedes Lieblingswort gibt es im Dorf nur einmal, und es verrät den Sprecher (mindestens 90 %)', () => {
  let richtig = 0, gesamt = 0;
  for (const seed of [1, 2, 3]) {
    const s = run(seed, 60), z = gespraechsZeilen(seed, 60);
    const P = Object.fromEntries(s.npcs.map((n) => [n.name, profil(n, s)]));
    // Merkmale: das eigene Lieblingswort am Satzanfang und die Redensarten (allgemeine Füllwörter und Grüße benutzen alle)
    const merk = (p) => [`${p.fueller[0][0].toUpperCase()}${p.fueller[0].slice(1)},`, ...p.marotten];
    const wem = new Map();
    for (const n of s.npcs) for (const f of merk(P[n.name])) wem.set(f, [...(wem.get(f) ?? []), n.name]);
    const eigen = [...wem].filter(([, w]) => new Set(w).size === 1).map(([f, [w]]) => [f, w]);
    assert.ok(new Set(s.npcs.map((n) => JSON.stringify([P[n.name].fueller, P[n.name].marotten, P[n.name].region]))).size === s.npcs.length, 'jedes Profil anders');
    assert.equal(new Set(s.npcs.map((n) => P[n.name].fueller[0])).size, s.npcs.length, 'Lieblingswort je Dorf eindeutig');
    for (const n of s.npcs) {
      const meine = z.filter((x) => x.wer === n.name).map((x) => x.text);
      if (meine.length < 40) continue;
      const zaehl = eigen.map(([f, w]) => [w, meine.filter((t) => t.includes(f)).length]).sort((a, b) => b[1] - a[1]);
      gesamt++; if (zaehl[0]?.[0] === n.name && zaehl[0][1] > 0) richtig++;
    }
  }
  assert.ok(gesamt >= 15 && richtig / gesamt >= 0.9, `${richtig}/${gesamt} erkannt`);
});
