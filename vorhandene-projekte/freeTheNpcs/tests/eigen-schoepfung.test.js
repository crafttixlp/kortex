// Eigenständigkeit über Stufe 3 hinaus: eigene Erfindungen zählen mit (nur mit Einstellung „erfinden“); bekannte Witze werden nicht noch einmal ganz erzählt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../src/core/sim.js';
import { gruende, schoepfung } from '../src/core/gehirn/schlaf.js';
import { extra } from '../src/core/sprache/bau-extra.js';

const mitErfindung = (state, n, { kenner = 1, tries = 0, skill = 0, verbessert = 0 } = {}) => {
  const id = `erf-${(state.erfindungen ??= []).length + 1}`;
  state.erfindungen.push({ id, erfinder: n.name, kenner: [n.name, ...state.npcs.filter((o) => o !== n).slice(0, kenner - 1).map((o) => o.name)], verbessert, vergessen: null });
  ((n.erfinden ??= { kann: {} }).kann ??= {})[id] = { tries, skill, erfinder: true };
};

test('Schöpfung: ohne Erfinden kein Wert, mit Erfinden wächst sie mit Übung, Verbesserung und Verbreitung', () => {
  const s = createState(4), n = s.npcs[0], g = { regeln: [], mk: {}, vorN: 0, vorF: 0, st: { gea: 0, ent: 0 }, n: 0 };
  assert.equal(gruende(n, g, s).schoepfung, undefined, 'Standard: Feld fehlt, Zahlen wie bisher');
  s.settings.erfinden = 'an';
  assert.equal(gruende(n, g, s).schoepfung, 0);
  mitErfindung(s, n);
  const roh = schoepfung(s, n);
  mitErfindung(s, n, { kenner: 4, tries: 5, skill: 40, verbessert: 2 });
  const reich = schoepfung(s, n);
  assert.ok(roh > 0 && roh < 0.1 && reich > 0.4 && reich <= 1, `${roh} → ${reich}`);
  s.erfindungen[1].vergessen = 5;
  assert.equal(schoepfung(s, n), roh, 'Vergessenes zählt nicht');
  assert.equal(schoepfung(s, s.npcs[1]), 0, 'nur der Erfinder');
});

test('Bekannter Witz wird nicht noch einmal ganz erzählt, ein neuer schon', () => {
  const witz = 'Fragt Otto: „Wer hat das Brot gegessen?“', f = { art: 'kultur', id: 7, kultur: 'witz', text: witz };
  const K = (kennt) => ({ w: (slot, l) => l[0], li: { name: 'Mara' }, state: { sprache: { kennt: { Mara: kennt } } } });
  assert.ok(extra({ fakten: [f] }, K([]))[0].includes(witz));
  const wieder = extra({ fakten: [f] }, K([7]))[0];
  assert.ok(!wieder.includes(witz) && /Witz/.test(wieder), wieder);
});

test('Vergessenes kann nach einiger Zeit neu erfunden werden, vorher nicht', async () => {
  const { nimmErfindung } = await import('../src/core/erfinden.js');
  const s = createState(4); s.settings.erfinden = 'an';
  const gut = { art: 'spiel', name: 'Floßrennen', verb: 'lässt Flöße um die Wette treiben', ort: 'relax', solo: false, wirkung: { fun: 18, social: 5 }, ware: null, grund: 'hatte Lust auf ein Rennen' };
  assert.ok(nimmErfindung(s, s.npcs[0], gut, { quelle: 'modell' }).ok);
  assert.equal(nimmErfindung(s, s.npcs[1], gut, { quelle: 'modell' }).ok, false, 'Name ist vergeben');
  s.erfindungen[0].vergessen = s.t; s.t += 30 * 1440;
  assert.equal(nimmErfindung(s, s.npcs[1], gut, { quelle: 'modell' }).ok, false, 'noch zu frisch vergessen');
  s.t += 31 * 1440;
  assert.ok(nimmErfindung(s, s.npcs[1], gut, { quelle: 'modell' }).ok, 'wiederentdeckt');
});
