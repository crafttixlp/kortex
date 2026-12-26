// Eigene Handlungen als eigene Wahl (src/core/eigentat.js): nur mit Eigensinn, mit Urheber und Grund, Not geht vor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { eigeneWahl, eigeneTaten } from '../src/core/eigentat.js';
import { gehirnTatWert } from '../src/core/gehirn/index.js';
import { isKind } from '../src/core/leben.js';

const DAY = 1440;
// Ein Erwachsener an einem freien Samstagvormittag, mit eigenem Hobby
function szene(es = true) {
  const s = createState(4); s.settings.eigensinn = es ? 'an' : 'aus';
  advance(s, 5 * DAY + 10 * 60); // Samstag 10 Uhr
  const n = s.npcs.find((x) => !isKind(x) && x.gehirn);
  n.action = 'wander'; n.needs = { hunger: 80, energy: 80, social: 70, fun: 20 }; n.money = 120;
  n.hobby = 'zeichnen'; n.hobbies.zeichnen = { tries: 6, liking: 70, skill: 30, xp: 10, last: s.t - 2 * DAY, first: 0 };
  if (es) { n.gehirn.es = 1; delete n.gehirn.eh; } else delete n.gehirn.es; // ohne Erfahrung aus dem Vorlauf
  return { s, n };
}

test('Ohne Eigensinn gibt es keine eigene Wahl', () => {
  const { s, n } = szene(false);
  assert.equal(eigeneWahl(s, n, 'wander', 0.08), null);
  const a = createState(6); a.settings.eigensinn = 'aus'; advance(a, 6 * DAY);
  assert.ok(!a.events.some((e) => /\(eigene Wahl\)/.test(e.text ?? '')));
  assert.ok(a.npcs.every((x) => !x.gehirn || x.gehirn.eh === undefined), 'kein Feld im Gehirn');
});

test('Mit Eigensinn tritt das eigene Hobby selbst an: es gewinnt gegen Schwaches, verliert gegen Starkes, und Not geht vor', () => {
  const { s, n } = szene();
  assert.deepEqual(eigeneTaten(s, n).map((t) => t.id), ['zeichnen']);
  const t = eigeneWahl(s, n, 'wander', 0.08);
  assert.ok(t && t.id === 'zeichnen' && t.art === 'hobby' && t.v > 0.08, JSON.stringify(t));
  assert.match(t.grund, /aus eigenem Antrieb für Zeichnen/);
  assert.equal(eigeneWahl(s, n, 'social', 5), null, 'gegen eine deutlich bessere feste Handlung gewinnt sie nicht');
  n.needs.hunger = 10; assert.equal(eigeneWahl(s, n, 'wander', 0.08), null, 'wer hungrig ist, bleibt bei den festen Handlungen');
  n.needs.hunger = 80; n.money = 5; assert.equal(eigeneWahl(s, n, 'wander', 0.08), null, 'wer kein Geld hat, auch');
  n.money = 120; n.action = 'hobby'; assert.equal(eigeneWahl(s, n, 'wander', 0.08), null, 'mitten im Hobby wird nicht gewechselt');
});

test('Was das Gehirn über eine Tätigkeit gelernt hat, zählt mit; gute Erfahrung macht eine Tätigkeit zur eigenen', () => {
  const { s, n } = szene(); n.hobby = null;
  assert.deepEqual(eigeneTaten(s, n), []);
  n.hobbies.angeln = { tries: 5, liking: 30, skill: 10, xp: 5, last: s.t - 2 * DAY, first: 0 };
  n.gehirn.eh = { angeln: { v: 20, n: 5, t: s.t } };
  assert.equal(gehirnTatWert(n, 'angeln'), 0.2);
  assert.deepEqual(eigeneTaten(s, n), [{ id: 'angeln', art: 'erfahrung' }]);
  const mit = eigeneWahl(s, n, 'wander', 0.08).v;
  n.gehirn.eh.angeln.v = -20; const ohne = eigeneWahl(s, n, 'wander', 0.08);
  assert.equal(ohne, null, 'schlechte Erfahrung: keine eigene Tätigkeit mehr');
  n.gehirn.eh.angeln.v = 8; assert.ok(eigeneWahl(s, n, 'wander', 0.08).v < mit, 'weniger gute Erfahrung, weniger Zug');
});

test('Im Dorflauf: eigene Wahlen kommen vor, jede mit Urheber und Grund, ausgeführt wird sie als Hobby; gelernt wird mit Deckel', () => {
  const s = createState(3); s.settings.eigensinn = 'an'; s.settings.erfinden = 'an';
  const wahl = []; let last = 0;
  for (let h = 0; h < 30 * 24; h++) { advance(s, 60); for (const e of s.events) if (e.id > last && e.type === 'handlung' && /\(eigene Wahl\)/.test(e.text)) wahl.push(e); last = s.events.at(-1)?.id ?? last; }
  assert.ok(wahl.length >= 10, `eigene Wahlen: ${wahl.length}`);
  for (const e of wahl) { assert.ok(e.actor && s.npcs.some((n) => n.name === e.actor) || e.actor); assert.match(e.reason, /aus eigenem Antrieb/); }
  const G = s.npcs.filter((n) => n.gehirn).map((n) => n.gehirn);
  assert.ok(G.some((g) => Object.keys(g.eh ?? {}).length > 0), 'das Gehirn lernt Werte für Tätigkeiten');
  for (const g of G) { assert.ok(Object.keys(g.eh ?? {}).length <= 8, 'Deckel 8'); for (const e of Object.values(g.eh ?? {})) assert.ok(Number.isInteger(e.v) && Math.abs(e.v) <= 100); }
  const ns = s.needStats; assert.ok(ns.sum / ns.count > 55, `Bedürfnisse bleiben versorgt: ${(ns.sum / ns.count).toFixed(1)}`);
});
