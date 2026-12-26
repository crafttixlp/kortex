// Minecraft: Zuordnung Block und Gegenstand → Ding, Signal-Ableitung für das Körpergefühl, Sichtmeldung. Nur reine Funktionen
// (kein Server); die erzeugten Nachrichten werden gegen die Brücke des Kerns geprüft.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dingVonBlock, dingVonItem, dingId, erzeugeDingMeldung } from '../minecraft/lib/dinge.js';
import { signaleVon, erzeugeKoerper } from '../minecraft/lib/koerper.js';
import { baueSicht, imSichtkegel } from '../minecraft/lib/welt.js';
import { erzeugeWelt, anwenden } from '../src/bruecke/protokoll.js';
import { KANN } from '../src/core/dinge-basis.js';

test('Block → Ding: Lagerfeuer wärmt, Bett ruht, Werkbank und Ofen arbeiten, Notenblock musiziert, Kuchen isst man, Kessel trinkt man, Treppe sitzt man, Blumen schaut man an', () => {
  const erwartet = { campfire: 'waermen', soul_campfire: 'waermen', red_bed: 'ruhen', crafting_table: 'arbeiten', furnace: 'arbeiten', note_block: 'musizieren', jukebox: 'musizieren', cake: 'essen',
    water_cauldron: 'trinken', oak_stairs: 'sitzen', poppy: 'anschauen', red_tulip: 'anschauen', painting: 'anschauen', water: 'trinken', chest: 'nehmen' };
  for (const [block, kann] of Object.entries(erwartet)) { const d = dingVonBlock(block); assert.ok(d?.kann.includes(kann), `${block} → ${kann}`); assert.ok(d.kann.every((k) => KANN.includes(k))); }
  for (const b of ['stone', 'dirt', 'air', 'oak_log', '', undefined]) assert.equal(dingVonBlock(b), null, String(b));
  assert.ok(dingVonItem('bread').kann.includes('essen')); assert.ok(dingVonItem('snowball').kann.includes('spielen')); assert.equal(dingVonItem('dirt'), null);
});

test('Ding-ids passen in den Kern (höchstens 24 Zeichen, erlaubte Zeichen), auch an den Weltgrenzen', () => {
  for (const p of [{ x: 0, y: 0, z: 0 }, { x: -30000000, y: -64, z: 29999999 }, { x: 12.7, y: 64, z: -3.2 }]) assert.match(dingId(p), /^[A-Za-z0-9_.:,-]{1,24}$/, dingId(p));
  assert.notEqual(dingId({ x: 1, y: 2, z: 3 }), dingId({ x: 1, y: 2, z: 4 }));
});

test('Dingmeldung: neue Dinge zuerst, gedrosselt, dasselbe Ding nicht von jedem Bot; die Nachrichten nimmt der Kern an', () => {
  const m = erzeugeDingMeldung({ abstandMs: 1000, maxJe: 2, wiederMs: 10000 }), w = erzeugeWelt({ seed: 1 });
  const liste = ['campfire', 'cake', 'red_bed'].map((b, i) => ({ id: dingId({ x: i, y: 64, z: 0 }), ...dingVonBlock(b), x: 100 + i * 10, y: 200 }));
  const a = m.auswahl(0, liste, 0); assert.equal(a.length, 2);
  for (const n of a) { assert.equal(n.typ, 'ding'); const r = anwenden(w, n); assert.equal(r.typ, 'ding', JSON.stringify(r)); assert.ok(r.neu); }
  assert.deepEqual(m.auswahl(0, liste, 500), [], 'zu früh'); assert.equal(m.auswahl(1, liste, 1500).length, 1, 'ein anderer Bot meldet nur das noch Unbekannte');
  assert.equal(m.auswahl(0, liste, 2600).length, 0); assert.equal(m.auswahl(0, liste, 20000).length, 2, 'nach einer Weile wieder (Auffrischen)');
  assert.deepEqual(m.entfernt(liste[0].id), { typ: 'ding', aktion: 'entfernen', id: liste[0].id }); assert.equal(anwenden(w, { typ: 'ding', aktion: 'entfernen', id: liste[0].id }).typ, 'ding');
});

test('Signale: Licht, Regen (steigt schnell, trocknet langsam), Biomkälte, Schaden, Gedränge, Geräusche und unbekannte Reize als Zusatzsignal', () => {
  const s = signaleVon({ licht: 3, regnet: true, himmel: 15, temperatur: 0.05, schaden: 4, nahe: 4, geraeusche: 6, luft: 60, uebelkeit: true });
  assert.equal(s.licht, 0.2); assert.ok(s.naesse >= 0.45 && s.kaelte >= 0.8 && s.schmerz === 0.5 && s.enge === 0.75 && s.laerm === 1);
  assert.equal(s.x_atemnot, 0.8); assert.equal(s.x_uebelkeit, 0.8);
  const trocken = signaleVon({ regnet: false, imWasser: false }, { naesse: 0.8 }); assert.ok(trocken.naesse > 0.6, 'trocknet langsam');
  assert.equal(signaleVon({ regnet: true, himmel: 2 }).naesse, 0, 'unter einem Dach regnet es nicht');
  assert.equal(signaleVon({ imWasser: true }).naesse > 0.5, true); assert.ok(signaleVon({ brennt: true }).schmerz >= 0.6); assert.deepEqual(signaleVon({}), {});
});

test('Körpermeldung: nur Änderungen und Auffrischen, geprüft vom Kern, Zusatzsignal kommt an', () => {
  const k = erzeugeKoerper({ abstandMs: 1000, auffrischMs: 5000 }), w = erzeugeWelt({ seed: 1 });
  const m1 = k.auswahl(0, 0, { licht: 15, temperatur: 0.8 }, 0); assert.equal(m1.typ, 'koerper'); assert.equal(anwenden(w, m1), null, 'der Kern nimmt es an');
  assert.equal(k.auswahl(0, 0, { licht: 15, temperatur: 0.8 }, 1500), null, 'nichts geändert');
  const m2 = k.auswahl(0, 0, { licht: 2, temperatur: 0.8, luft: 100 }, 3000); assert.ok(m2.licht < 0.2 && m2.x_atemnot > 0.5 && !('kaelte' in m2));
  assert.equal(anwenden(w, m2), null); assert.equal(w.state.koerperX[0], 'x_atemnot');
  assert.ok(k.auswahl(0, 0, { licht: 2, temperatur: 0.8, luft: 100 }, 9000)?.kaelte !== undefined, 'nach 5 s wird aufgefrischt');
  assert.equal(k.auswahl(0, 0, { licht: 1 }, 9100), null, 'zu früh');
});

test('Sichtmeldung: nur im Kegel und bei freier Sichtlinie, nächste zuerst, höchstens 6; der Kern nimmt sie an', () => {
  const von = { x: 500, y: 300 }, w = erzeugeWelt({ seed: 1 });
  const personen = [{ name: 'Jonas', x: 560, y: 300 }, { name: 'Ilka', x: 440, y: 300 }, { name: 'Otto', x: 700, y: 300 }];
  const m = baueSicht({ wer: 0, von, blick: 0, personen, dinge: [{ id: 'k1', x: 530, y: 310 }], sichtfrei: (p) => p.name !== 'Otto' });
  assert.deepEqual(m.gesehen.map((x) => x.id), ['k1', 'Jonas'], 'Ilka steht hinten, Otto ist verdeckt');
  assert.equal(anwenden(w, m), null); assert.equal(w.state.npcs[0].sinne.gesehen.length, 2);
  assert.equal(imSichtkegel(von, 0, { x: 600, y: 300 }), true); assert.equal(imSichtkegel(von, 180, { x: 600, y: 300 }), false);
});
