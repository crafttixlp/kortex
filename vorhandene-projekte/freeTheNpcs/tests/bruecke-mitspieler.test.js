// Feinheiten 13b: Brücke für weitere Spieler. Nachricht mitspieler streng geprüft, Protokollfassung bleibt 4, Felder nur mit Gästen, Dienst: jeder Client steuert höchstens einen eigenen Gast.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { erzeugeWelt, anwenden, takt, schnappschuss, hallo, PROTOKOLL_VERSION } from '../src/bruecke/protokoll.js';
import { startDienst } from '../src/bruecke/dienst.js';

const welt = () => erzeugeWelt({ seed: 3 });
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const offen = (ws) => new Promise((ok, no) => { ws.addEventListener('open', ok, { once: true }); ws.addEventListener('error', () => no(new Error('ws-Fehler')), { once: true }); });

test('Protokollfassung bleibt 4; ohne Gäste fehlen die Gäste-Felder, hallo.schalter bleibt wie er war', () => {
  assert.equal(PROTOKOLL_VERSION, 4);
  const w = welt(), h = hallo(w.state);
  assert.deepEqual(Object.keys(h.schalter).sort(), ['dinge', 'koerper']);
  assert.equal(h.mitspieler, undefined); assert.equal(h.maxMitspieler, 3); assert.equal(h.feinheiten, 'an');
  assert.equal(schnappschuss(w.state).mitspieler, undefined);
});

test('mitspieler: Beitritt, Liste, Bewegung, Sagen, Austritt; Fehler ändern nichts', () => {
  const w = welt();
  const b = anwenden(w, { typ: 'mitspieler', art: 'beitritt', name: 'Pia' });
  assert.equal(b.typ, 'mitspieler'); assert.equal(b.art, 'beitritt'); assert.equal(b.spieler.length, 1);
  assert.equal(schnappschuss(w.state).mitspieler.length, 1); assert.equal(hallo(w.state).mitspieler.length, 1);
  const vor = JSON.stringify(w.state);
  for (const m of [
    { typ: 'mitspieler', art: 'quatsch' }, { typ: 'mitspieler', art: 'beitritt' }, { typ: 'mitspieler', art: 'beitritt', name: 'Pia' }, { typ: 'mitspieler', art: 'beitritt', name: 'Du' },
    { typ: 'mitspieler', art: 'beitritt', name: 'a b!' }, { typ: 'mitspieler', art: 'geht', name: 'Unbekannt' }, { typ: 'mitspieler', art: 'bewege', name: 'Pia', x: 99999, y: 1 },
    { typ: 'mitspieler', art: 'bewege', name: 'Pia', dx: 5, dy: 0 }, { typ: 'mitspieler', art: 'bewege', name: 'Pia' }, { typ: 'mitspieler', art: 'sagen', name: 'Pia', absicht: 'unfug' },
    { typ: 'mitspieler', art: 'sagen', name: 'Pia', absicht: 'gruss', id: 1.5 }, { typ: 'mitspieler', art: 'liste', fremd: 1 }, { typ: 'mitspieler', art: 'sagen', name: 'Pia', absicht: 'gruss' },
  ]) { const r = anwenden(w, m); assert.equal(r?.typ, 'fehler', JSON.stringify(m)); }
  assert.equal(JSON.stringify(w.state), vor);
  assert.equal(anwenden(w, { typ: 'mitspieler', art: 'liste' }).spieler.length, 1);
  assert.equal(anwenden(w, { typ: 'mitspieler', art: 'bewege', name: 'Pia', x: 100, y: 100 }), null);
  for (let i = 0; i < 200; i++) takt(w, 0.1);
  const g = w.state.spieler[0]; assert.ok(Math.hypot(g.x - 100, g.y - 100) < 10);
  const n = w.state.npcs[0]; g.x = n.x; g.y = n.y;
  const s = anwenden(w, { typ: 'mitspieler', art: 'sagen', name: 'Pia', absicht: 'gruss' });
  assert.equal(s.typ, 'mitspieler'); assert.equal(s.art, 'gespraech'); assert.equal(s.zeilen.length, 2);
  const d = anwenden(w, { typ: 'bewohner', id: n.id });
  assert.ok(d === null || d.typ === 'bewohner' || d.typ === 'fehler');
  const g2 = anwenden(w, { typ: 'mitspieler', art: 'geht', name: 'Pia' });
  assert.equal(g2.art, 'geht'); assert.equal(w.state.spieler, undefined); assert.equal(schnappschuss(w.state).mitspieler, undefined);
});

test("mitspieler bei feinheiten 'aus': Fehler, nichts ändert sich", () => {
  const w = welt(); anwenden(w, { typ: 'einstellung', feinheiten: 'aus' });
  assert.equal(w.state.settings.feinheiten, 'aus');
  const vor = JSON.stringify(w.state);
  assert.equal(anwenden(w, { typ: 'mitspieler', art: 'beitritt', name: 'Pia' }).typ, 'fehler');
  assert.equal(JSON.stringify(w.state), vor);
  assert.equal(hallo(w.state).feinheiten, 'aus');
});

test('Dienst: jeder Client steuert höchstens einen eigenen Gast, Antworten gehen an alle, mit dem Client geht der Gast', async () => {
  const d = await startDienst({ port: 0, seed: 2 });
  try {
    const a = new WebSocket(`ws://127.0.0.1:${d.port}`), b = new WebSocket(`ws://127.0.0.1:${d.port}`), ga = [], gb = [];
    a.addEventListener('message', (e) => ga.push(JSON.parse(e.data))); b.addEventListener('message', (e) => gb.push(JSON.parse(e.data)));
    await offen(a); await offen(b); await warte(200);
    a.send(JSON.stringify({ typ: 'mitspieler', art: 'beitritt', name: 'Pia' })); await warte(150);
    assert.ok(gb.some((m) => m.typ === 'mitspieler' && m.art === 'beitritt' && m.name === 'Pia'), 'der Zuschauer erfährt vom Beitritt');
    a.send(JSON.stringify({ typ: 'mitspieler', art: 'beitritt', name: 'Pia2' })); await warte(100);
    assert.ok(ga.some((m) => m.typ === 'fehler' && /schon den Spieler/.test(m.grund)));
    b.send(JSON.stringify({ typ: 'mitspieler', art: 'bewege', name: 'Pia', x: 10, y: 10 })); await warte(100);
    assert.ok(gb.some((m) => m.typ === 'fehler' && /nicht dein Spieler/.test(m.grund)));
    b.send(JSON.stringify({ typ: 'mitspieler', art: 'beitritt', name: 'Tom' })); await warte(100);
    assert.equal(d.welt.state.spieler.length, 2);
    a.close(); await warte(200);
    assert.deepEqual(d.welt.state.spieler.map((g) => g.name), ['Tom']);
    b.close(); await warte(200);
    assert.equal(d.welt.state.spieler, undefined);
  } finally { await d.stop({ speichern: false }); }
});
