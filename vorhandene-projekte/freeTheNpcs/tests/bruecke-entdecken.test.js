// Brücke: Entdecken, Zeigen, Vormachen (rein, ohne Netz).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { erzeugeWelt, anwenden, takt, schnappschuss } from '../src/bruecke/protokoll.js';
import { serialize } from '../src/core/save.js';

const welt = (an = true) => {
  const w = erzeugeWelt({ seed: 3 });
  if (an) assert.equal(anwenden(w, { typ: 'einstellung', entdecken: 'an' }).entdecken, 'an');
  return w;
};
const MLG = [{ tat: 'nehmen', ziel: 'water_bucket' }, { tat: 'springen' }, { tat: 'setzen', ziel: 'water', wann: 'kurz vor dem Boden', genau: true }, { tat: 'aufheben', ziel: 'water', nach: 500 }];

test('Schnappschuss: ohne Entdecken keine neuen Felder, mit Entdecken entdeckt, koennen, ueben', () => {
  const w = welt(false); takt(w, 0.05);
  const s = schnappschuss(w.state);
  for (const b of s.bewohner) for (const f of ['entdeckt', 'koennen', 'ueben']) assert.ok(!(f in b), f);
  assert.equal(anwenden(w, { typ: 'einstellung', entdecken: 'an' }).typ, 'einstellung');
  const b = schnappschuss(w.state).bewohner[0];
  assert.deepEqual(b.entdeckt, []); assert.deepEqual(b.koennen, []); assert.equal(b.ueben, null);
  assert.deepEqual(anwenden(w, { typ: 'einstellung', entdecken: 'aus' }), { typ: 'einstellung', entdecken: 'aus', haende: 'kern' });
  assert.ok(!('entdeckt' in schnappschuss(w.state).bewohner[0]));
});

test('einstellung setzt entdecken und haende', () => {
  const w = welt(false);
  assert.deepEqual(anwenden(w, { typ: 'einstellung', haende: 'ansicht' }), { typ: 'einstellung', entdecken: 'aus', haende: 'ansicht' });
  assert.equal(w.state.settings.haende, 'ansicht');
  assert.deepEqual(anwenden(w, { typ: 'einstellung', entdecken: 'an', haende: 'kern' }), { typ: 'einstellung', entdecken: 'an', haende: 'kern' });
  assert.equal(w.state.settings.entdecken, 'an');
});

test('welt: Wahrnehmung wird gelernt, auch mit Tat und Folge, per id oder Name', () => {
  const w = welt(), n = w.state.npcs[0];
  assert.equal(anwenden(w, { typ: 'welt', wer: n.id, schluessel: 'oak_log', art: 'block', eig: { hart: 0.4, brennbar: 0.9, nützlich: 0.4 } }), null);
  assert.equal(anwenden(w, { typ: 'welt', wer: n.name, schluessel: 'oak_log', eig: { hart: 0.4, brennbar: 0.9 }, tat: 'abbauen', folge: 0.6 }), null);
  const S = n.entd.welt.oak_log;
  assert.equal(S.n, 2); assert.equal(S.art, 'block'); assert.equal(S.tun.abbauen.k, 1);
  anwenden(w, { typ: 'welt', wer: n.id, schluessel: 'glow_berries', eig: { leuchtend: 0.7, essbar: 0.5, glimmig: 0.6 } });
  assert.ok(w.state.weltEig.includes('glimmig')); // eine Eigenschaft, die der Kern nicht kannte
});

test('zeigen: Bewohner merkt sich das Wort', () => {
  const w = welt(), n = w.state.npcs[1];
  const r = anwenden(w, { typ: 'zeigen', wer: n.id, schluessel: 'Diamond_Ore', eig: { hart: 0.6, selten: 1 }, name: 'Glitzerstein', tat: 'abbauen' });
  assert.equal(r.typ, 'gezeigt'); assert.equal(r.id, n.id); assert.equal(r.schluessel, 'diamond_ore');
  assert.equal(r.nimmt, true); assert.equal(r.name, 'Glitzerstein'); assert.ok(Number.isInteger(r.ereignis));
  assert.equal(w.state.events.at(-1).type, 'vorgezeigt');
});

test('vormachen, Schnappschuss ueben und versuch', () => {
  const w = welt(), n = w.state.npcs[2];
  const r = anwenden(w, { typ: 'vormachen', wer: n.id, name: 'Wasser-Sprung', schritte: MLG });
  assert.equal(r.typ, 'vorgemacht'); assert.equal(r.ablauf.schritte, 4); assert.ok(r.kennt >= 1); assert.equal(r.schautWeg, false);
  const b = schnappschuss(w.state).bewohner.find((x) => x.id === n.id);
  assert.equal(b.ueben.id, r.ablauf.id); assert.equal(b.ueben.name, 'Wasser-Sprung'); assert.equal(b.ueben.schritte.length, r.kennt);
  assert.ok(b.ueben.streuung > 0); assert.equal(b.koennen[0].id, r.ablauf.id);
  const v = anwenden(w, { typ: 'versuch', wer: n.id, id: r.ablauf.id, erfolg: true, abweichung: -120 });
  assert.equal(v.typ, 'versucht'); assert.equal(v.erfolg, true); assert.equal(v.versuche, 1); assert.ok(v.koennen > 0);
  const v2 = anwenden(w, { typ: 'versuch', wer: n.id, id: r.ablauf.id, erfolg: false });
  assert.equal(v2.erfolg, false); assert.equal(v2.versuche, 2);
  assert.equal(anwenden(w, { typ: 'versuch', wer: w.state.npcs[0].id, id: r.ablauf.id, erfolg: true }).typ, 'fehler'); // kennt es nicht
});

test('bei Entdecken aus antworten alle neuen Nachrichten mit fehler und ändern nichts', () => {
  const w = welt(false); takt(w, 0.05);
  const vorher = serialize(w.state);
  for (const m of [
    { typ: 'welt', wer: 0, schluessel: 'stone', eig: { hart: 0.3 } },
    { typ: 'zeigen', wer: 0, schluessel: 'stone', eig: {} },
    { typ: 'vormachen', wer: 0, name: 'x', schritte: [{ tat: 'springen' }] },
    { typ: 'versuch', wer: 0, id: 'k1', erfolg: true },
  ]) { const a = anwenden(w, m); assert.equal(a.typ, 'fehler'); assert.match(a.grund, /Entdecken ist aus/); }
  assert.equal(serialize(w.state), vorher);
});

test('kaputte Entdecken-Nachrichten ergeben fehler und ändern nichts', () => {
  const w = welt(); takt(w, 0.05);
  const vorher = serialize(w.state);
  const lang = 'x'.repeat(41), eig = { hart: 0.5 };
  const kaputt = [
    { typ: 'einstellung' }, { typ: 'einstellung', entdecken: 'ja' }, { typ: 'einstellung', haende: true }, { typ: 'einstellung', entdecken: 'an', tempo: 1 },
    { typ: 'welt', schluessel: 'stone', eig }, { typ: 'welt', wer: 999, schluessel: 'stone', eig }, { typ: 'welt', wer: 'Niemand', schluessel: 'stone', eig }, { typ: 'welt', wer: 1.5, schluessel: 'stone', eig },
    { typ: 'welt', wer: 0, eig }, { typ: 'welt', wer: 0, schluessel: '', eig }, { typ: 'welt', wer: 0, schluessel: lang, eig }, { typ: 'welt', wer: 0, schluessel: 5, eig },
    { typ: 'welt', wer: 0, schluessel: '!!!', eig },
    { typ: 'welt', wer: 0, schluessel: 'stone' }, { typ: 'welt', wer: 0, schluessel: 'stone', eig: [] }, { typ: 'welt', wer: 0, schluessel: 'stone', eig: { hart: 2 } },
    { typ: 'welt', wer: 0, schluessel: 'stone', eig: { hart: '0.5' } }, { typ: 'welt', wer: 0, schluessel: 'stone', eig: { 'ha<rt': 0.5 } },
    { typ: 'welt', wer: 0, schluessel: 'stone', eig: Object.fromEntries(Array.from({ length: 25 }, (_, i) => [`e${i}`, 0.5])) },
    { typ: 'welt', wer: 0, schluessel: 'stone', eig, folge: 3 }, { typ: 'welt', wer: 0, schluessel: 'stone', eig, tat: 7 }, { typ: 'welt', wer: 0, schluessel: 'stone', eig, art: lang },
    { typ: 'welt', wer: 0, schluessel: 'stone', eig, geheim: 1 },
    { typ: 'zeigen', wer: 0, schluessel: 'stone', eig, name: 'y'.repeat(29) }, { typ: 'zeigen', wer: 0, schluessel: 'stone', eig, folge: 1 },
    { typ: 'vormachen', wer: 0, schritte: MLG }, { typ: 'vormachen', wer: 0, name: 'x' }, { typ: 'vormachen', wer: 0, name: 'x', schritte: [] },
    { typ: 'vormachen', wer: 0, name: 'x', schritte: Array.from({ length: 65 }, () => ({ tat: 'springen' })) },
    { typ: 'vormachen', wer: 0, name: 'x', schritte: [{ ziel: 'stone' }] }, { typ: 'vormachen', wer: 0, name: 'x', schritte: ['springen'] },
    { typ: 'vormachen', wer: 0, name: 'x', schritte: [{ tat: 'setzen', ort: [1] }] }, { typ: 'vormachen', wer: 0, name: 'x', schritte: [{ tat: 'setzen', ort: [1, 2, 3, 4] }] },
    { typ: 'vormachen', wer: 0, name: 'x', schritte: [{ tat: 'setzen', ort: [1, 'a'] }] }, { typ: 'vormachen', wer: 0, name: 'x', schritte: [{ tat: 'setzen', ort: [1, 999] }] },
    { typ: 'vormachen', wer: 0, name: 'x', schritte: [{ tat: 'warten', nach: -1 }] }, { typ: 'vormachen', wer: 0, name: 'x', schritte: [{ tat: 'warten', nach: 1.5 }] },
    { typ: 'vormachen', wer: 0, name: 'x', schritte: [{ tat: 'setzen', genau: 'ja' }] }, { typ: 'vormachen', wer: 0, name: 'x', schritte: [{ tat: 'x'.repeat(21) }] },
    { typ: 'vormachen', wer: 0, name: 'x', schritte: [{ tat: '!!!' }] },
    { typ: 'versuch', wer: 0, id: 'k1' }, { typ: 'versuch', wer: 0, erfolg: true }, { typ: 'versuch', wer: 0, id: 5, erfolg: true },
    { typ: 'versuch', wer: 0, id: 'k1', erfolg: 'ja' }, { typ: 'versuch', wer: 0, id: 'k1', erfolg: true, abweichung: 'viel' }, { typ: 'versuch', wer: 0, id: 'k999', erfolg: true },
  ];
  for (const m of kaputt) {
    const a = anwenden(w, m);
    assert.equal(a?.typ, 'fehler', JSON.stringify(m));
    assert.ok(typeof a.grund === 'string' && a.grund);
  }
  assert.equal(serialize(w.state), vorher);
});

test('versuch ohne passenden Wunsch wird abgelehnt und ändert nichts', () => {
  const w = welt(), n = w.state.npcs[2];
  const a = anwenden(w, { typ: 'vormachen', wer: n.id, name: 'Wasser-Sprung', schritte: MLG });
  const b = anwenden(w, { typ: 'vormachen', wer: n.id, name: 'Turm', schritte: [{ tat: 'setzen', ziel: 'stone' }, { tat: 'setzen', ziel: 'stone', ort: [0, 1] }] });
  assert.notEqual(a.ablauf.id, b.ablauf.id); assert.equal(n.entd.will, b.ablauf.id); // gewünscht ist jetzt der zweite
  const vorher = serialize(w.state);
  const f = anwenden(w, { typ: 'versuch', wer: n.id, id: a.ablauf.id, erfolg: true });
  assert.equal(f.typ, 'fehler'); assert.match(f.grund, /gerade nicht üben/); assert.equal(serialize(w.state), vorher);
  assert.equal(anwenden(w, { typ: 'versuch', wer: n.id, id: b.ablauf.id, erfolg: true }).typ, 'versucht');
});
