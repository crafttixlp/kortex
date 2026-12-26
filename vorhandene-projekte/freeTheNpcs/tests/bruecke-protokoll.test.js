import { test } from 'node:test';
import assert from 'node:assert/strict';
import { erzeugeWelt, anwenden, takt, schnappschuss, hallo, neueEreignisse, TEMPI } from '../src/bruecke/protokoll.js';
import { serialize } from '../src/core/save.js';

const welt = () => erzeugeWelt({ seed: 3 });
// Läuft zum ersten Bewohner, bis man ansprechen kann.
function zuBewohnerGehen(w, id = 0) {
  for (let i = 0; i < 2000; i++) {
    const n = w.state.npcs.find((x) => x.id === id);
    const nah = Math.hypot(n.x - w.state.player.x, n.y - w.state.player.y) < 40;
    if (nah) return n;
    anwenden(w, { typ: 'bewege', x: n.x, y: n.y }); takt(w, 0.05);
  }
  throw new Error('nicht angekommen');
}

test('hallo enthält Karte, Orte, Häuser und alle Absichten', () => {
  const h = hallo(welt().state);
  assert.equal(h.typ, 'hallo');
  assert.equal(h.karte.breite, 960);
  assert.ok(h.orte.some((o) => o.name === 'Bäckerei' && Number.isFinite(o.x)));
  assert.ok(h.haeuser.length >= 6);
  assert.deepEqual(h.absichten.map((a) => a.id), ['gruss', 'plaudern', 'kompliment', 'frage', 'entschuldigung', 'spott']);
  assert.ok(h.absichten.every((a) => typeof a.label === 'string' && a.label));
});

test('Schnappschuss enthält alle Bewohner mit Zahlenkoordinaten und ist klein', () => {
  const w = welt(); takt(w, 0.05);
  const s = schnappschuss(w.state);
  assert.equal(s.typ, 'stand');
  assert.equal(s.bewohner.length, w.state.npcs.length);
  for (const b of s.bewohner) {
    assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y), b.name);
    assert.equal(typeof b.name, 'string'); assert.equal(typeof b.action, 'string'); assert.equal(typeof b.aktion, 'string');
    assert.match(b.col, /^#[0-9a-f]{6}$/i);
  }
  assert.ok(Number.isFinite(s.spieler.x) && Number.isFinite(s.t));
  assert.match(s.zeit, /^(Mo|Di|Mi|Do|Fr|Sa|So) \d\d:\d\d$/);
  assert.ok(JSON.stringify(s).length < 5000);
  assert.ok(!JSON.stringify(s).includes('episodes'));
});

test('bewege: Richtung und Ziel bewegen den Spieler, Richtung verfällt', () => {
  const w = welt();
  const x0 = w.state.player.x;
  assert.equal(anwenden(w, { typ: 'bewege', dx: 1, dy: 0 }), null);
  for (let i = 0; i < 10; i++) takt(w, 0.05);
  assert.ok(w.state.player.x > x0 + 20);
  for (let i = 0; i < 20; i++) takt(w, 0.05); // länger als die Haltezeit ohne neue Meldung
  const x1 = w.state.player.x; takt(w, 0.05);
  assert.equal(w.state.player.x, x1);
  anwenden(w, { typ: 'bewege', x: 300, y: 400 });
  for (let i = 0; i < 200; i++) takt(w, 0.05);
  assert.ok(Math.hypot(w.state.player.x - 300, w.state.player.y - 400) < 10);
  anwenden(w, { typ: 'bewege', dx: 0, dy: 0 });
});

test('tempo: 0 hält die Welt an, andere Werte beschleunigen', () => {
  const w = welt();
  assert.equal(anwenden(w, { typ: 'tempo', tempo: 0 }).tempo, 0);
  const t = w.state.t; takt(w, 1); assert.equal(w.state.t, t);
  anwenden(w, { typ: 'tempo', tempo: 60 }); takt(w, 1);
  assert.equal(w.state.t, t + 8 * 60);
  assert.deepEqual(TEMPI, [0, 1, 4, 12, 60]);
});

test('ansprechen, sagen und bewohner wirken', () => {
  const w = welt();
  assert.equal(anwenden(w, { typ: 'ansprechen' }).grund, 'Niemand in der Nähe.');
  const n = zuBewohnerGehen(w, 0);
  const r = anwenden(w, { typ: 'ansprechen', id: 0 });
  assert.equal(r.typ, 'gespraech'); assert.equal(r.bewohner, n.name);
  assert.equal(r.zeilen.length, 2); assert.ok(r.zeilen.every((z) => z.sprecher && z.text));
  const r2 = anwenden(w, { typ: 'sagen', id: 0, absicht: 'kompliment', text: 'Schönes Wetter heute.' });
  assert.equal(r2.typ, 'gespraech'); assert.equal(r2.zeilen[0].text, 'Schönes Wetter heute.');
  const d = anwenden(w, { typ: 'bewohner', id: 0 });
  assert.equal(d.typ, 'bewohner'); assert.ok(d.beziehungZuDir.zuneigung > 0); assert.ok(d.beduerfnisse.Sattheit >= 0);
});

test('Ereignisse kommen genau einmal', () => {
  const w = welt();
  assert.equal(neueEreignisse(w), null);
  anwenden(w, { typ: 'tempo', tempo: 60 });
  const ids = [];
  for (let i = 0; i < 40; i++) { takt(w, 0.05); const e = neueEreignisse(w); if (e) ids.push(...e.liste.map((x) => x.id)); }
  assert.ok(ids.length > 0);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(ids, [...ids].sort((a, b) => a - b));
  assert.equal(neueEreignisse(w), null);
  const e = w.state.events.at(-1); assert.ok(ids.includes(e.id));
});

test('kaputte Eingaben ergeben fehler und ändern nichts', () => {
  const w = welt(); takt(w, 0.05);
  const vorher = serialize(w.state), tempo = w.tempo;
  const kaputt = [
    null, 5, 'text', [], {}, { typ: 7 }, { typ: 'gibtesnicht' },
    { typ: 'bewege' }, { typ: 'bewege', x: 'a', y: 1 }, { typ: 'bewege', x: 1e9, y: 1 }, { typ: 'bewege', x: NaN, y: 1 }, { typ: 'bewege', x: -1, y: 5 },
    { typ: 'bewege', dx: 5, dy: 0 }, { typ: 'bewege', dx: 'x', dy: 0 },
    { typ: 'ansprechen', id: 'x' }, { typ: 'ansprechen', id: 1.5 },
    { typ: 'sagen', absicht: 'beleidigen' }, { typ: 'sagen' }, { typ: 'sagen', absicht: 'gruss', text: 5 }, { typ: 'sagen', absicht: 'gruss', id: 'a' },
    { typ: 'tempo', tempo: 7 }, { typ: 'tempo', tempo: '4' }, { typ: 'tempo' },
    { typ: 'bewohner', id: 999 }, { typ: 'bewohner', id: 'Mara' }, { typ: 'bewohner' },
    { typ: 'neu', startzahl: -1 }, { typ: 'neu', startzahl: 'x' }, { typ: 'neu', startzahl: 1.5 },
    { typ: 'speichern' }, { typ: 'laden' },
  ];
  for (const m of kaputt) {
    const a = anwenden(w, m);
    assert.equal(a?.typ, 'fehler', JSON.stringify(m));
    assert.ok(typeof a.grund === 'string' && a.grund);
  }
  assert.equal(serialize(w.state), vorher);
  assert.equal(w.tempo, tempo); assert.equal(w.ctl, null);
});

test('speichern, laden und neu', () => {
  let gespeichert = null;
  const w = erzeugeWelt({ seed: 3, io: { schreibe: (t) => { gespeichert = t; }, lese: () => gespeichert } });
  assert.equal(anwenden(w, { typ: 'laden' }).typ, 'fehler');
  anwenden(w, { typ: 'tempo', tempo: 60 }); for (let i = 0; i < 20; i++) takt(w, 0.05);
  const t = w.state.t;
  assert.equal(anwenden(w, { typ: 'speichern' }).typ, 'gespeichert');
  for (let i = 0; i < 20; i++) takt(w, 0.05);
  assert.ok(w.state.t > t);
  const g = anwenden(w, { typ: 'laden' });
  assert.equal(g.typ, 'geladen'); assert.equal(g.hallo.typ, 'hallo'); assert.equal(w.state.t, t);
  const n = anwenden(w, { typ: 'neu', startzahl: 9 });
  assert.equal(n.typ, 'geladen'); assert.equal(n.quelle, 'neu'); assert.equal(w.seed, 9);
  assert.equal(neueEreignisse(w), null); // alte Ereignisse der neuen Welt werden nicht nachgeliefert
});
