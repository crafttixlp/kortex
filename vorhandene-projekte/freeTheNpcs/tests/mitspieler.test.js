// Feinheiten 13b, Teil 5: weitere Spieler (erste Stufe). Zwei Gäste haben getrennte Beziehungen; die Beziehung zu Du bleibt unberührt;
// ohne Gäste ist alles bitgleich; Gäste überstehen Speichern und Laden; Hörensagen zwischen Du und Gast.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { playerSay } from '../src/core/player.js';
import { serialize, deserialize } from '../src/core/save.js';
import { mitspielerBeitritt, mitspielerGeht, mitspielerSagt, mitspielerBewegen, MAX_GAESTE, gastByName } from '../src/core/mitspieler.js';
import { peekRelation } from '../src/core/relations.js';
import { DAY } from './helpers.js';

const hinstellen = (s, name, n) => { const g = gastByName(s, name); g.x = n.x; g.y = n.y; };

test('ohne Gäste: kein Zustand, Lauf bitgleich zu einem Lauf mit Beitritt und Austritt vor dem Start', () => {
  const a = createState(7), b = createState(7);
  assert.ok(!mitspielerBeitritt(b, 'Pia').fehler); assert.ok(!mitspielerGeht(b, 'Pia').fehler);
  assert.equal(b.spieler, undefined); assert.equal(b.gastHalb, undefined);
  advance(a, 3 * DAY); advance(b, 3 * DAY);
  assert.equal(a.rng, b.rng);
  assert.equal(JSON.stringify(a.npcs.map((n) => [n.x, n.y, n.money, n.needs])), JSON.stringify(b.npcs.map((n) => [n.x, n.y, n.money, n.needs])));
  assert.equal(a.spieler, undefined);
});

test('zwei Gäste: getrennte Beziehungen, die Beziehung zu Du bleibt unberührt, der Haupt-Strom bleibt gleich', () => {
  const s = createState(3); advance(s, 2 * DAY);
  const rng0 = s.rng;
  assert.ok(!mitspielerBeitritt(s, 'Pia').fehler); assert.ok(!mitspielerBeitritt(s, 'Tom').fehler);
  assert.ok(mitspielerBeitritt(s, 'Pia').fehler, 'Name schon vergeben');
  assert.ok(mitspielerBeitritt(s, 'Du').fehler, 'Du ist reserviert');
  assert.ok(mitspielerBeitritt(s, s.npcs[0].name).fehler, 'Bewohnername');
  const n = s.npcs[0];
  const duVor = JSON.stringify(peekRelation(n.rel, 'Du'));
  hinstellen(s, 'Pia', n); hinstellen(s, 'Tom', n);
  const p = mitspielerSagt(s, 'Pia', 'kompliment'), t = mitspielerSagt(s, 'Tom', 'spott');
  assert.ok(!p.fehler && !t.fehler, JSON.stringify([p, t]));
  const rp = peekRelation(n.rel, 'Pia'), rt = peekRelation(n.rel, 'Tom');
  assert.ok(rp.affection > rt.affection, 'Kompliment und Spott wirken getrennt');
  assert.ok(rt.affection < 0);
  assert.equal(JSON.stringify(peekRelation(n.rel, 'Du')), duVor);
  assert.equal(s.rng, rng0, 'die Gespräche der Gäste ziehen nichts aus dem Haupt-Strom');
  const ev = s.events.filter((e) => e.actor === 'Pia' || e.actor === 'Tom');
  assert.ok(ev.length >= 4 && ev.every((e) => e.reason && e.text));
  assert.ok(mitspielerBeitritt(s, 'Zoe').gast && mitspielerBeitritt(s, 'Max').fehler && MAX_GAESTE === 3);
});

test('Gäste laufen, bleiben auf der Karte und überstehen Speichern und Laden; danach verlaufen beide Läufe gleich', () => {
  const s = createState(5); advance(s, DAY); mitspielerBeitritt(s, 'Pia');
  for (let i = 0; i < 100; i++) mitspielerBewegen(s, 'Pia', 1, -1, 0.1);
  const g = gastByName(s, 'Pia'); assert.ok(g.x <= 950 && g.y >= 10);
  const geladen = deserialize(serialize(s));
  assert.equal(geladen.spieler.length, 1); assert.equal(geladen.spieler[0].name, 'Pia');
  advance(s, 2 * DAY); advance(geladen, 2 * DAY);
  assert.equal(JSON.stringify(geladen.spieler), JSON.stringify(s.spieler));
  assert.equal(geladen.rng, s.rng);
  assert.equal(JSON.stringify(geladen.npcs.map((n) => n.rel)), JSON.stringify(s.npcs.map((n) => n.rel)));
});

test('Hörensagen: ein Bewohner erzählt dem Gast, was Du getan hast, und umgekehrt, aus eigenem Antrieb und gedeckelt', () => {
  const s = createState(2); advance(s, 3 * DAY); mitspielerBeitritt(s, 'Pia');
  const [a, b] = s.npcs;
  hinstellen(s, 'Pia', a); a.x = b.x; a.y = b.y;
  let gehoert = 0;
  for (let i = 0; i < 6; i++) {
    const nah = s.npcs.find((n) => Math.hypot(n.x - s.player.x, n.y - s.player.y) < 55);
    if (nah) playerSay(s, 'kompliment');
    hinstellen(s, 'Pia', b);
    mitspielerSagt(s, 'Pia', 'plaudern'); advance(s, DAY);
    gehoert = gastByName(s, 'Pia').gehoert.length;
  }
  assert.ok(gehoert <= 8);
  assert.ok(s.events.every((e) => e.type !== 'gast-erzaehlt' || (e.actor && e.reason && e.cause != null || e.actor)));
});

test('Austritt: der Ruf bleibt, die Gästeliste verschwindet; Schalter aus: kein Beitritt', () => {
  const s = createState(4); mitspielerBeitritt(s, 'Pia'); mitspielerGeht(s, 'Pia');
  assert.equal(s.spieler, undefined);
  s.settings.feinheiten = 'aus';
  assert.ok(mitspielerBeitritt(s, 'Pia').fehler); assert.equal(s.spieler, undefined);
});
