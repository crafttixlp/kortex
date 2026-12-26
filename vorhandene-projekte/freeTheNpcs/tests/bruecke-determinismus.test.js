import { test } from 'node:test';
import assert from 'node:assert/strict';
import { erzeugeWelt, takt, neueWelt, schnappschuss, MINUTEN_PRO_SEKUNDE } from '../src/bruecke/protokoll.js';
import { startDienst, TAKT_PRO_SEKUNDE } from '../src/bruecke/dienst.js';
import { advance } from '../src/core/sim.js';
import { serialize } from '../src/core/save.js';

const SCHRITTE = 600; // 30 Sekunden Echtzeit, bei Tempo 1 vier Spielstunden

test('Lauf über die Brücke ohne Eingaben = advance direkt mit denselben Schritten', () => {
  const w = erzeugeWelt({ seed: 5 });
  const direkt = neueWelt(5);
  const dt = 1 / TAKT_PRO_SEKUNDE;
  for (let i = 0; i < SCHRITTE; i++) { takt(w, dt); advance(direkt, dt * MINUTEN_PRO_SEKUNDE * 1); }
  assert.equal(serialize(w.state), serialize(direkt));
});

test('der Dienst (Server, Takt, Stände) verändert den Verlauf nicht', async () => {
  const d = await startDienst({ port: 0, seed: 5, uhrAn: false });
  try {
    const direkt = neueWelt(5);
    const dt = 1 / TAKT_PRO_SEKUNDE;
    for (let i = 0; i < SCHRITTE; i++) { d.einSchritt(); advance(direkt, dt * MINUTEN_PRO_SEKUNDE); }
    assert.equal(serialize(d.welt.state), serialize(direkt));
    assert.equal(schnappschuss(d.welt.state).t, Math.round(direkt.t * 100) / 100);
  } finally { await d.stop({ speichern: false }); }
});
