// Brücke Protokoll 4 und Minecraft: Nachricht tod, regie, lebenslinie, einstellung; reine Funktionen in minecraft/lib/tod.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { erzeugeWelt, anwenden, hallo, neueEreignisse, todNachrichten, PROTOKOLL_VERSION } from '../src/bruecke/protokoll.js';
import { deuteTod, abschiedZeile, zuEntfernen } from '../minecraft/lib/tod.js';
import { DAY } from './helpers.js';

test('Protokoll 4: hallo meldet lebenslauf und tod; einstellung schaltet', () => {
  const w = erzeugeWelt({ seed: 2 }); assert.equal(PROTOKOLL_VERSION, 4);
  const h = hallo(w.state); assert.equal(h.lebenslauf, 'an'); assert.equal(h.tod, 'an');
  const a = anwenden(w, { typ: 'einstellung', tod: 'aus' }); assert.equal(a.tod, 'aus'); assert.equal(hallo(w.state).tod, 'aus');
  assert.equal(anwenden(w, { typ: 'einstellung', lebenslauf: 'vielleicht' }).typ, 'fehler');
  assert.equal(anwenden(w, { typ: 'einstellung', lebenslauf: 'aus' }).lebenslauf, 'aus'); assert.equal(anwenden(w, { typ: 'regie', art: 'fest' }).typ, 'fehler');
});

test('regie und lebenslinie über die Brücke; Fehler ändern nichts', () => {
  const w = erzeugeWelt({ seed: 3 });
  const r = anwenden(w, { typ: 'regie', art: 'bewohner', steckbrief: { name: 'Gast-Neu', geld: 100 } }); assert.equal(r.typ, 'regie'); assert.ok(w.state.npcs.some((n) => n.name === 'Gast-Neu'));
  assert.equal(anwenden(w, { typ: 'regie', art: 'wetter', wetter: 'regen' }).wetter, 'regen');
  assert.equal(anwenden(w, { typ: 'regie', art: 'vorspulen', tage: 2 }).tage, 2);
  assert.equal(anwenden(w, { typ: 'regie', art: 'vorspulen', tage: 99 }).typ, 'fehler');
  assert.equal(anwenden(w, { typ: 'regie', art: 'ereignis', was: 'geschenk', wer: 'Mara', betrag: 10, x: 1 }).typ, 'fehler');
  assert.equal(anwenden(w, { typ: 'regie', art: 'ereignis', was: 'geschenk', wer: 'Mara', betrag: 10 }).typ, 'regie');
  const l = anwenden(w, { typ: 'lebenslinie', wer: 'Mara' }); assert.equal(l.typ, 'lebenslinie'); assert.ok(Array.isArray(l.momente));
  assert.equal(anwenden(w, { typ: 'lebenslinie', wer: 'Niemand' }).typ, 'fehler'); assert.equal(anwenden(w, { typ: 'lebenslinie' }).typ, 'fehler');
});

test('Ein Tod wird als Nachricht gemeldet (genau einmal), die Figur fehlt danach im stand', () => {
  const s = createState(1); const a = [...s.npcs].sort((x, y) => y.age - x.age); a[0].age = 85; a[1].age = 85; const w = erzeugeWelt({ state: s });
  const gemeldet = [];
  for (let d = 0; d < 150 && !gemeldet.length; d++) { advance(s, DAY); const e = neueEreignisse(w); if (e) gemeldet.push(...todNachrichten(s, e.liste)); }
  assert.ok(gemeldet.length >= 1); const t = gemeldet[0];
  assert.equal(t.typ, 'tod'); assert.ok(Number.isInteger(t.id) && t.name && t.alter >= 85 && t.ereignis);
  assert.ok(!s.npcs.some((n) => n.id === t.id));
  assert.deepEqual(todNachrichten(s, []), []);
});

test('minecraft/lib/tod.js: deuten, Zeile, entfernen', () => {
  const t = deuteTod({ typ: 'tod', id: 3, name: 'Otto', alter: 80, text: 'Otto ist im Alter von 80 Jahren gestorben', extra: 1 });
  assert.deepEqual([t.id, t.name, t.alter], [3, 'Otto', 80]); assert.match(abschiedZeile(t), /gestorben/);
  assert.equal(deuteTod({ typ: 'stand' }), null); assert.equal(deuteTod({ typ: 'tod', id: 'x', name: 'A' }), null); assert.equal(deuteTod(null), null);
  assert.match(abschiedZeile({ name: 'Ilka', alter: null, text: null }), /Ilka ist gestorben/);
  assert.deepEqual(zuEntfernen(new Map([[1, {}], [3, {}]]), [3, 9]), [3]);
});
