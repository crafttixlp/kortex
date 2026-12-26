// Brücke: Nachrichten ding, sicht, koerper und einstellung dinge/koerper wirken; kaputte Eingaben geben fehler ohne Zustandsänderung;
// hallo, stand und die Änderungsnachricht dinge.
import test from 'node:test';
import assert from 'node:assert/strict';
import { erzeugeWelt, anwenden, hallo, schnappschuss, takt, dingeAenderung, PROTOKOLL_VERSION } from '../src/bruecke/protokoll.js';
import { weltteileStep } from '../src/core/weltteile.js';

const neu = () => erzeugeWelt({ seed: 1 });
const kopie = (w) => JSON.stringify(w.state);

test('Protokollversion 2; hallo nennt Schalter und Dinge, der stand blick und nutzt', () => {
  const w = neu(); assert.ok(PROTOKOLL_VERSION >= 2);
  const h = hallo(w.state); assert.deepEqual(h.schalter, { dinge: 'an', koerper: 'an' }); assert.ok(h.dinge.length >= 8 && h.dinge[0].kann.length);
  takt(w, 2); const b = schnappschuss(w.state).bewohner[0]; assert.ok('blick' in b && 'nutzt' in b);
});

test('ding: anlegen, ändern, entfernen mit Antwort; dinge geht nur bei Änderung an alle', () => {
  const w = neu(); hallo(w.state); assert.ok(dingeAenderung(w), 'erste Meldung'); assert.equal(dingeAenderung(w), null, 'danach nichts mehr');
  const a = anwenden(w, { typ: 'ding', aktion: 'anlegen', id: 'mc:12,64,-3', art: 'lagerfeuer', name: 'Lagerfeuer', x: 420.5, y: 310, kann: ['waermen'], zustand: 'brennt' });
  assert.deepEqual(a, { typ: 'ding', aktion: 'anlegen', id: 'mc:12,64,-3', neu: true, anzahl: 11 });
  const d = dingeAenderung(w); assert.equal(d.typ, 'dinge'); assert.ok(d.liste.some((x) => x.id === 'mc:12,64,-3' && x.zustand === 'brennt')); assert.equal(dingeAenderung(w), null);
  assert.equal(anwenden(w, { typ: 'ding', aktion: 'aendern', id: 'mc:12,64,-3', zustand: null }).anzahl, 11); assert.ok(dingeAenderung(w).liste.every((x) => !x.zustand));
  assert.equal(anwenden(w, { typ: 'ding', aktion: 'entfernen', id: 'mc:12,64,-3' }).anzahl, 10); assert.ok(dingeAenderung(w));
});

test('Kaputte Eingaben: fehler und der Zustand bleibt Bit für Bit gleich', () => {
  const w = neu(); hallo(w.state); const vor = kopie(w);
  const ok = { typ: 'ding', aktion: 'anlegen', art: 'bank', x: 10, y: 10, kann: ['sitzen'] };
  for (const m of [{ typ: 'ding' }, { ...ok, aktion: 'zerstoeren' }, { ...ok, x: 'zehn' }, { ...ok, kann: ['fliegen'] }, { ...ok, extra: 1 }, { ...ok, art: 5 }, { typ: 'ding', aktion: 'entfernen' }, { typ: 'ding', aktion: 'entfernen', id: 'gibtsnicht' },
    { typ: 'ding', aktion: 'aendern', id: 'k1', x: 5000 }, { typ: 'sicht', wer: 99, gesehen: [] }, { typ: 'sicht', wer: 0 }, { typ: 'sicht', wer: 0, gesehen: [{ art: 'x', id: 'a', d: 1 }] }, { typ: 'sicht', wer: 0, gesehen: [], extra: 1 },
    { typ: 'koerper', wer: 0 }, { typ: 'koerper', wer: 0, kaelte: 5 }, { typ: 'koerper', wer: 0, hunger: 0.5 }, { typ: 'koerper', wer: 'Niemand', kaelte: 0.5 }, { typ: 'koerper', wer: 0, x_a: 'viel' },
    { typ: 'einstellung', dinge: 'vielleicht' }, { typ: 'einstellung', koerper: 1 }]) {
    const r = anwenden(w, m); assert.equal(r?.typ, 'fehler', JSON.stringify(m)); assert.equal(kopie(w), vor, `unverändert nach ${JSON.stringify(m)}`);
  }
});

test('sicht und koerper wirken auf den Bewohner; Zusatzsignale höchstens 6', () => {
  const w = neu(); const n = w.state.npcs[0];
  assert.equal(anwenden(w, { typ: 'sicht', wer: 0, gesehen: [{ art: 'person', id: 'Jonas', d: 12 }], gehoert: [{ art: 'ereignis', id: 'streit', laut: 0.8 }] }), null);
  assert.deepEqual(n.sinne.gesehen, [{ art: 'person', id: 'Jonas', d: 12 }]); assert.equal(n.sinne.ext, w.state.t);
  assert.equal(anwenden(w, { typ: 'koerper', wer: 'Mara', kaelte: 0.7, licht: 0.1, x_schwindel: 0.4, schmerz: 0.5 }), null);
  weltteileStep(w.state); w.state.t += 5; weltteileStep(w.state);
  assert.ok(n.koerper.kaelte >= 0.7 && n.koerper.licht === 0.1 && n.koerper.x_schwindel === 0.4 && n.koerper.schmerz > 0.3, JSON.stringify(n.koerper));
  for (const z of ['a', 'b', 'c', 'd', 'e']) assert.equal(anwenden(w, { typ: 'koerper', wer: 0, [`x_${z}`]: 0.2 }), null);
  assert.equal(w.state.koerperX.length, 6);
  assert.match(anwenden(w, { typ: 'koerper', wer: 0, x_siebtes: 0.2 }).grund, /Zusatzsignale/);
});

test('einstellung: Schalter dinge und koerper; bei aus antworten die Nachrichten mit fehler', () => {
  const w = neu();
  const e = anwenden(w, { typ: 'einstellung', dinge: 'aus', koerper: 'aus' }); assert.equal(e.dinge, 'aus'); assert.equal(e.koerper, 'aus');
  assert.match(anwenden(w, { typ: 'ding', aktion: 'entfernen', id: 'k1' }).grund, /aus/);
  assert.match(anwenden(w, { typ: 'koerper', wer: 0, kaelte: 0.5 }).grund, /aus/);
  assert.match(anwenden(w, { typ: 'sicht', wer: 0, gesehen: [] }).grund, /aus/);
  assert.equal(hallo(w.state).dinge, undefined); assert.equal(dingeAenderung(w), null);
  assert.equal(anwenden(w, { typ: 'einstellung', dinge: 'an' }).dinge, 'an'); assert.equal(anwenden(w, { typ: 'sicht', wer: 0, gesehen: [] }), null);
});
