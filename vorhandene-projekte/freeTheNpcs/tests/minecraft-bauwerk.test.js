// Minecraft: Abbildung Bauwerk → Blockliste (rein, ohne Server). Deckt alle Bauwerke des Kerns ab.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bauwerkBloecke, bauwerkMaterial, BAUWERK_SCHLUESSEL, EIGENE_ARTEN } from '../minecraft/lib/bauwerk.js';
import { BAU_KEYS } from '../src/core/bau-werk-katalog.js';
import { ART_KEYS } from '../src/core/bau-eigen.js';

test('Jedes Bauwerk des Kerns hat eine Vorlage, und umgekehrt', () => {
  assert.deepEqual([...BAUWERK_SCHLUESSEL].sort(), [...BAU_KEYS].sort());
});

test('Blockliste: nicht leer, klein, ohne doppelte Plätze, gültige Blocknamen, unten zuerst', () => {
  for (const k of BAU_KEYS) {
    const l = bauwerkBloecke(k); assert.ok(l.length >= 3 && l.length <= 80, `${k}: ${l.length}`);
    assert.equal(new Set(l.map((b) => `${b.dx},${b.dy},${b.dz}`)).size, l.length, `${k}: doppelter Platz`);
    for (const b of l) assert.match(b.block, /^[a-z_]+$/); // Mineflayer-Blocknamen
    for (let i = 1; i < l.length; i++) assert.ok(l[i].dy >= l[i - 1].dy, `${k}: Reihenfolge`);
  }
});

test('Fortschritt nimmt den Anfang der Liste; unbekannt und ungültig sind harmlos', () => {
  const g = bauwerkBloecke('schuppen'), h = bauwerkBloecke('schuppen', 0.5);
  assert.equal(h.length, Math.floor(g.length / 2)); assert.deepEqual(h, g.slice(0, h.length));
  assert.equal(bauwerkBloecke('schuppen', 0).length, 0); assert.equal(bauwerkBloecke('schuppen', 7).length, g.length); assert.equal(bauwerkBloecke('schuppen', NaN).length, g.length);
  assert.deepEqual(bauwerkBloecke('gibtsnicht'), []); assert.deepEqual(bauwerkBloecke(undefined), []);
});

test('Material zählt die Blöcke zusammen und ändert die Vorlage nicht', () => {
  const m = bauwerkMaterial('backofen'); assert.equal(Object.values(m).reduce((a, b) => a + b, 0), bauwerkBloecke('backofen').length); assert.equal(m.furnace, 1);
  bauwerkBloecke('bank')[0].block = 'x'; assert.equal(bauwerkBloecke('bank')[0].block, 'oak_stairs');
});

// Eigene Bauwerke der Bewohner: Abbildung aus Grundform (art) und Größe 1..3, über den optionalen dritten Parameter info
test('Jede Grundform des Kerns hat eine eigene Vorlage, und umgekehrt', () => {
  assert.deepEqual([...EIGENE_ARTEN].sort(), [...ART_KEYS].sort());
});

test('Eigene Bauwerke: nicht leer, höchstens 80 Blöcke, ohne doppelte Plätze, gültige Blocknamen, unten zuerst, größer wird mehr', () => {
  for (const art of ART_KEYS) {
    let vorher = 0;
    for (const groesse of [1, 2, 3]) {
      const l = bauwerkBloecke('e-test-1-1', 1, { art, groesse }); assert.ok(l.length >= 3 && l.length <= 80, `${art} ${groesse}: ${l.length}`);
      assert.equal(new Set(l.map((b) => `${b.dx},${b.dy},${b.dz}`)).size, l.length, `${art} ${groesse}: doppelter Platz`);
      for (const b of l) assert.match(b.block, /^[a-z_]+$/);
      for (let i = 1; i < l.length; i++) assert.ok(l[i].dy >= l[i - 1].dy, `${art}: Reihenfolge`);
      assert.ok(l.length >= vorher, `${art}: Größe ${groesse} nicht kleiner`); vorher = l.length;
    }
    assert.ok(bauwerkBloecke('e-test-1-1', 1, { art, groesse: 3 }).length > bauwerkBloecke('e-test-1-1', 1, { art, groesse: 1 }).length, `${art}: Größe 3 größer als 1`);
  }
});

test('Eigene Bauwerke: Fortschritt, Material, Voreinstellung, ungültige Angaben und feste Bauwerke bleiben unberührt', () => {
  const info = { art: 'lager', groesse: 2 }, g = bauwerkBloecke('e-lager-1-1', 1, info), h = bauwerkBloecke('e-lager-1-1', 0.5, info);
  assert.equal(h.length, Math.floor(g.length / 2)); assert.deepEqual(h, g.slice(0, h.length));
  const m = bauwerkMaterial('e-lager-1-1', info); assert.equal(Object.values(m).reduce((a, b) => a + b, 0), g.length); assert.ok(m.chest >= 1 && m.barrel >= 1);
  assert.deepEqual(bauwerkBloecke('e-lager-1-1', 1, { art: 'lager' }), bauwerkBloecke('e-lager-1-1', 1, { art: 'lager', groesse: 1 }));
  assert.deepEqual(bauwerkBloecke('e-lager-1-1', 1, { art: 'lager', groesse: 99 }), bauwerkBloecke('e-lager-1-1', 1, { art: 'lager', groesse: 3 }));
  for (const info of [null, undefined, {}, { art: 'gibtsnicht' }, { art: 'toString' }, { art: 7 }]) assert.deepEqual(bauwerkBloecke('e-lager-1-1', 1, info), []);
  assert.deepEqual(bauwerkBloecke('bank', 1, { art: 'turm', groesse: 3 }), bauwerkBloecke('bank'), 'für feste zählt nur der Schlüssel');
  assert.deepEqual(bauwerkMaterial('bank', { art: 'turm' }), bauwerkMaterial('bank'));
});
