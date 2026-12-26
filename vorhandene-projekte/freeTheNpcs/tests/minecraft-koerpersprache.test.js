// Etappe 13a: Körpersprache im Kern (reine Felder) und in Minecraft (reine Funktionen, ohne Bot-Start).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../src/core/sim.js';
import { koerpersprache, HALTUNGEN, GESTEN, ABSTAND } from '../src/core/koerpersprache.js';
import { erzeugeWelt, schnappschuss, hallo, anwenden, PROTOKOLL_VERSION } from '../src/bruecke/protokoll.js';
import { deuteKoerpersprache, abstandsKorrektur, blickVonGrad, MAX_SCHRITT } from '../minecraft/lib/koerpersprache.js';
import { adjust } from '../src/core/relations.js';

const stelle = (s, namen) => namen.forEach((nm, i) => { const n = s.npcs.find((x) => x.name === nm); n.x = 400 + i * 40; n.y = 300; n.reise = undefined; n.action = 'social'; });

test('Kern: Freunde stehen zugewandt und nah, Zerstrittene wenden sich ab, Gefühle bestimmen die Haltung; der Zustand bleibt unverändert', () => {
  const s = createState(2); stelle(s, ['Mara', 'Jonas', 'Bertram']);
  const [m, j, b] = ['Mara', 'Jonas', 'Bertram'].map((x) => s.npcs.find((n) => n.name === x));
  adjust(m.rel, 'Jonas', { affection: 60 }, 0); adjust(m.rel, 'Bertram', { affection: -50 }, 0);
  m.feelings.trauer = 50; const vor = JSON.stringify(s);
  const k = koerpersprache(s, m);
  assert.equal(k.zugewandt, 'Jonas'); assert.equal(k.abgewandt, 'Bertram'); assert.equal(k.haltung, 'gebeugt'); assert.equal(k.geste, 'kopfhaengen');
  assert.equal(k.abstand.Jonas, ABSTAND.freund); assert.equal(k.abstand.Bertram, ABSTAND.feind); assert.ok(Number.isInteger(k.blickGrad) && k.blickGrad >= 0 && k.blickGrad < 360);
  assert.ok(HALTUNGEN.includes(k.haltung) && GESTEN.includes(k.geste)); assert.equal(JSON.stringify(s), vor, 'reine Lesefunktion');
  void j; void b;
  s.settings.stimmen = 'aus'; assert.equal(koerpersprache(s, m), null);
});

test('Brücke: stand trägt die Felder additiv, bei aus fehlen sie; Protokoll bleibt 4', () => {
  const w = erzeugeWelt({ seed: 3 }); assert.equal(PROTOKOLL_VERSION, 4);
  assert.equal(hallo(w.state).stimmen, 'an');
  const b = schnappschuss(w.state).bewohner[0]; assert.ok(HALTUNGEN.includes(b.haltung) && b.abstand && 'zugewandt' in b && 'abgewandt' in b);
  assert.equal(anwenden(w, { typ: 'einstellung', stimmen: 'aus' }).stimmen, 'aus');
  assert.ok(!('haltung' in schnappschuss(w.state).bewohner[0])); assert.ok(!('post' in schnappschuss(w.state)));
  assert.equal(anwenden(w, { typ: 'einstellung', stimmen: 'vielleicht' }).typ, 'fehler');
  assert.equal(anwenden(w, { typ: 'post' }).typ, 'fehler');
});

test('Minecraft: Sneaken, Kopf wegdrehen, Abstand (reine Funktionen)', () => {
  const traurig = deuteKoerpersprache({ haltung: 'gebeugt', geste: 'kopfhaengen', blickGrad: null, abstand: { Jonas: 22 } });
  assert.equal(traurig.sneaken, true); assert.equal(traurig.kopf.pitch, 40); assert.deepEqual(traurig.abstaende, [{ name: 'Jonas', soll: 22 }]);
  const froh = deuteKoerpersprache({ haltung: 'offen', geste: 'winken', zugewandt: 'Mara', blickGrad: 0 });
  assert.equal(froh.sneaken, false); assert.equal(froh.huepfen, true); assert.equal(froh.zugewandt, 'Mara'); assert.deepEqual(froh.kopf, { yaw: 270, pitch: 0 }); // nach Osten schauen = yaw 270
  assert.deepEqual(blickVonGrad(90), { yaw: 0, pitch: 0 }); // nach Süden = yaw 0
  const leer = deuteKoerpersprache({}); assert.equal(leer.sneaken, false); assert.equal(leer.kopf, null); assert.equal(deuteKoerpersprache(null).abstaende.length, 0);
  // Abstand: zu nah am Zerstrittenen rückt weg, zu weit vom Freund rückt hin, im Spielraum bleibt er stehen
  const k = abstandsKorrektur({ x: 100, y: 100, abstand: { Bertram: 95, Jonas: 22 } }, [{ name: 'Bertram', x: 140, y: 100 }, { name: 'Jonas', x: 100, y: 160 }]);
  assert.ok(k.dx < 0 && k.dy > 0 && Math.hypot(k.dx, k.dy) <= MAX_SCHRITT + 0.1);
  assert.equal(abstandsKorrektur({ x: 0, y: 0, abstand: { A: 40 } }, [{ name: 'A', x: 45, y: 0 }]), null);
  assert.equal(abstandsKorrektur(null, []), null);
});
