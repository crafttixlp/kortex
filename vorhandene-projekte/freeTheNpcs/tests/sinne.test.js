// Sehen und Hören: Sichtkegel mit Blickrichtung (hinter dem Rücken wird nichts gesehen), Hören rundum je nach Lautstärke,
// Schlafende sehen nichts und hören nur Lautes, gemeldete Wahrnehmung hat Vorrang, nimmtWahr und das Gehirn (g.bem).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { weltteileStep } from '../src/core/weltteile.js';
import { nimmtWahr, sinneMelden, pruefeSicht, sichtweite, imKegel } from '../src/core/sinne.js';
import { gehirnSehen } from '../src/core/gehirn/index.js';
import { emit } from '../src/core/events.js';
import { DAY } from './helpers.js';

const npc = (s, name) => s.npcs.find((n) => n.name === name);
const runden = (s, n) => { for (let i = 0; i < n; i++) { s.t += 5; weltteileStep(s); } };
const setze = (n, x, y, aktion = 'relax') => { n.x = x; n.y = y; n.action = aktion; n.arrived = true; n.lock = 999; n.target = null; n.bubble = null; };
// Mara schaut nach Osten; Jonas steht 60 Einheiten davor, Ilka 60 dahinter; alle anderen weit weg und schlafend
function bild(seed = 3) {
  const s = createState(seed); s.wetter = { art: 'sonnig', seit: s.t }; s.t = Math.floor(s.t / DAY) * DAY + 12 * 60;
  for (const o of s.npcs) setze(o, 20, 20, 'sleep');
  const m = npc(s, 'Mara'), j = npc(s, 'Jonas'), i = npc(s, 'Ilka');
  setze(m, 500, 300); setze(j, 560, 300); setze(i, 440, 300); m.blick = 0;
  return { s, m, j, i };
}

test('Hinter dem Rücken wird nichts gesehen: im Kegel ja, dahinter nein; die Blickrichtung folgt der Bewegung', () => {
  const { s, m, j, i } = bild(); runden(s, 1);
  assert.deepEqual(m.sinne.gesehen.filter((x) => x.art === 'person').map((x) => x.id), ['Jonas'], 'nur wer davor steht');
  assert.equal(nimmtWahr(s, m, j), true); assert.equal(nimmtWahr(s, m, i), false);
  m.arrived = false; m.target = { x: 300, y: 300 }; runden(s, 1); // jetzt geht Mara nach Westen
  assert.equal(m.blick, 180);
  assert.ok(m.sinne.gesehen.some((x) => x.id === 'Ilka') && !m.sinne.gesehen.some((x) => x.id === 'Jonas'), 'jetzt sieht sie Ilka, nicht mehr Jonas');
  assert.ok(sichtweite(s, m) > 100); s.t = Math.floor(s.t / DAY) * DAY + 23 * 60; assert.ok(sichtweite(s, m) < 70, 'nachts kürzere Sicht');
  assert.equal(imKegel({ x: 0, y: 0, blick: 0 }, { x: 100, y: 100 }, 200), true); assert.equal(imKegel({ x: 0, y: 0, blick: 0 }, { x: -3, y: 100 }, 200), false);
});

test('Lautes wird gehört, auch von hinten: Streit weit, Plaudern kurz; Dinge und Orte werden gesehen', () => {
  const { s, m, j, i } = bild();
  emit(s, { type: 'dinge-streit', actor: 'Ilka', about: 'Jonas', reason: 'Test', text: 'Test' });
  j.bubble = { txt: 'Hallo', ttl: 50 };
  runden(s, 1);
  assert.ok(m.sinne.gehoert.some((x) => x.art === 'ereignis' && x.laut >= 0.9), 'Streit hinter dem Rücken gehört');
  assert.ok(!m.sinne.gesehen.some((x) => x.art === 'ereignis'), 'aber nicht gesehen');
  assert.ok(m.sinne.gehoert.some((x) => x.art === 'person' && x.id === 'Jonas' && x.laut < 0.5), 'Plaudern ist leise');
  setze(i, 100, 300); // sehr weit weg: Plaudern von dort nicht mehr, Streit schon nicht
  const w = npc(s, 'Selin'); setze(w, 250, 300); w.bubble = { txt: 'Hi', ttl: 50 }; runden(s, 1);
  assert.ok(!m.sinne.gehoert.some((x) => x.id === 'Selin'), 'Plaudern aus 250 Einheiten Entfernung hört niemand');
  assert.ok(m.sinne.gesehen.length <= 6 && m.sinne.gehoert.length <= 6, 'höchstens 6 je Liste');
});

test('Wer schläft, sieht nichts und hört nur Lautes', () => {
  const { s, m, j, i } = bild(); setze(m, 500, 300, 'sleep'); j.bubble = { txt: 'Hallo', ttl: 50 };
  emit(s, { type: 'dinge-streit', actor: 'Ilka', reason: 'Test', text: 'Test' }); emit(s, { type: 'spott', actor: 'Ilka', reason: 'Test', text: 'Test' });
  runden(s, 1);
  assert.deepEqual(m.sinne.gesehen, []); assert.equal(nimmtWahr(s, m, j), false);
  assert.ok(m.sinne.gehoert.length === 1 && m.sinne.gehoert[0].laut >= 0.7, `nur der laute Streit: ${JSON.stringify(m.sinne.gehoert)}`);
});

test('Gemeldete Wahrnehmung hat Vorrang vor der Kern-Regel, solange sie frisch ist (30 Spielminuten)', () => {
  const { s, m, j } = bild(); const otto = npc(s, 'Otto'); setze(otto, 900, 580);
  const [meldung, e] = pruefeSicht({ gesehen: [{ art: 'person', id: 'Otto', d: 400 }] }); assert.equal(e, null);
  sinneMelden(s, m, meldung); runden(s, 4);
  assert.deepEqual(m.sinne.gesehen, [{ art: 'person', id: 'Otto', d: 400 }], 'bleibt, wie gemeldet');
  assert.equal(nimmtWahr(s, m, otto), true, 'Otto steht weit weg, wurde aber gemeldet'); assert.equal(nimmtWahr(s, m, j), false, 'Jonas steht nah, wurde aber nicht gemeldet');
  runden(s, 3); // 35 Minuten nach der Meldung
  assert.ok(m.sinne.gesehen.some((x) => x.id === 'Jonas') && !m.sinne.gesehen.some((x) => x.id === 'Otto'), 'danach gilt wieder die Kern-Regel');
  assert.equal(m.sinne.ext, undefined);
});

test('Meldungen werden streng geprüft', () => {
  for (const m of [{}, { gesehen: 'x' }, { gesehen: [{ art: 'wolke', id: 'a', d: 1 }] }, { gesehen: [{ art: 'person', id: '', d: 1 }] }, { gesehen: [{ art: 'person', id: 'a', d: -1 }] },
    { gehoert: [{ art: 'person', id: 'a', laut: 2 }] }, { gesehen: Array(7).fill({ art: 'ding', id: 'a', d: 1 }) }, { gesehen: [null] }]) assert.ok(pruefeSicht(m)[1], JSON.stringify(m));
  assert.equal(pruefeSicht({ gesehen: [{ art: 'ding', id: 'k1', d: 3.456 }], gehoert: [{ art: 'ereignis', id: 'x', laut: 0.5 }] })[1], null);
});

test('Das Gehirn bemerkt nur Personen, die der Bewohner wahrnimmt (g.bem)', () => {
  const { s, m, j, i } = bild(); advance(s, 5); setze(m, 500, 300); setze(j, 550, 300); setze(i, 450, 300); m.blick = 0; // beide gleich nah, einer davor, einer dahinter
  s.t += 5; weltteileStep(s);
  m.gehirn = undefined; gehirnSehen(s, m);
  assert.ok(m.gehirn.bem.includes('Jonas') && !m.gehirn.bem.includes('Ilka'), `bemerkt: ${m.gehirn.bem}`);
});

test('Ohne beide Teile (dinge und koerper aus) ändert sich nichts: nimmtWahr ist immer ja, keine Felder', () => {
  const s = createState(3); s.settings.dinge = 'aus'; s.settings.koerper = 'aus'; const m = npc(s, 'Mara'), j = npc(s, 'Jonas');
  advance(s, DAY); assert.equal(m.sinne, undefined); assert.equal(m.blick, undefined); assert.equal(nimmtWahr(s, m, j), true);
});
