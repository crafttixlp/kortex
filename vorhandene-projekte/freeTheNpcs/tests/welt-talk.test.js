// Gesprächsthemen aus Dinge, Sehen und Hören, Körpergefühl: Ding, Lieblingsplatz, Frieren, Gehörtes; Belege lösen auf echten Zustand auf,
// keine Pronomen, Schalter 'aus' wählt nie ein Thema, reich und einfach ergeben dieselben Zahlen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { sprich, neuesGespraech, aufloesen } from '../src/core/sprache/index.js';
import { weltChoice, weltDanach } from '../src/core/welt-talk.js';
import { weltFakten } from '../src/core/sprache/inhalt-welt.js';
import { DAY } from './helpers.js';

const PRON = /\b(er|sie|ihn|ihm|ihr|ihre|ihren|seine|seinen|seinem|sein)\b/i;
const welt = () => { const s = createState(2); advance(s, 3 * DAY); return s; };

test('Ding, Platz, Körper und Gehörtes werden zu Sätzen mit Belegen, die auf den echten Zustand des Sprechers zeigen; ohne Pronomen', () => {
  const s = welt(), [a, b] = s.npcs;
  a.dinge = { k1: { n: 4, w: 0.5 } }; a.koerper.kaelte = 0.9; a.koerper.naesse = 0;
  a.koerper.orte = { '-1:k2:abend': [8, 30] };
  for (const kind of ['ding', 'koerper', 'platz']) {
    const sp = sprich(s, a, b, 'plaudern', { topic: { kind }, alt: 'x', gespraech: neuesGespraech(a, b), turn: 1, where: 'im Dorf' });
    assert.ok(sp, kind);
    assert.ok(!PRON.test(sp.text), sp.text);
    assert.ok(sp.inhalt.fakten.every((f) => aufloesen(s, f.ref)), kind);
  }
  const f = weltFakten(s, a, b, { kind: 'koerper' }); assert.equal(f[0].k, 'kalt');
  assert.equal(weltFakten(s, a, b, { kind: 'ding' })[0].name, 'Parkbank');
});

test("Schalter 'aus': kein Thema, keine Zahl verändert", () => {
  const s = welt(), [a, b] = s.npcs; a.koerper.kaelte = 0.9;
  s.settings.dinge = 'aus'; s.settings.koerper = 'aus'; s.m3 ??= {};
  for (let i = 0; i < 30; i++) { s.t += 40; assert.equal(weltChoice(s, a, b, 'klagen', 50), null); }
});

test('Frieren wird erzählt: das Gegenüber fasst Vertrauen, Sperrzeit gesetzt', () => {
  const s = welt(), [a, b] = s.npcs; a.koerper.kaelte = 0.9; a.m3 ??= {}; b.rel[a.name] ??= {};
  let c = null; for (let i = 0; i < 80 && !c; i++) { s.t += 31; c = weltChoice(s, a, b, 'klagen', 50); delete a.m3.cd; }
  assert.ok(c, 'irgendwann kommt das Thema'); assert.ok(['koerper', 'gehoert', 'ding', 'platz'].includes(c.topic.kind));
  const vorher = b.rel[a.name]?.trust ?? 0; weltDanach(s, a, b, { topic: { kind: 'koerper' }, listener: b.name });
  assert.ok((b.rel[a.name]?.trust ?? 0) > vorher);
  // Sperrzeit je Sprecher (eine Zahl, kein Eintrag je Gegenüber in m3.cd): zwölf Stunden lang kein solches Thema, mit niemandem
  assert.equal(a.weltT, Math.round(s.t)); assert.equal(a.m3.cd?.[b.name], undefined);
  const c2 = s.npcs[2]; for (let i = 0; i < 20; i++) { s.t += 31; assert.equal(weltChoice(s, a, b, 'klagen', 50), null); assert.equal(weltChoice(s, a, c2, 'klagen', 50), null); }
});

test('Reich gegen einfach: gleiche Zahlen mit den neuen Themen', () => {
  const r = createState(3), e = createState(3); e.settings.sprache = 'einfach'; advance(r, 20 * DAY); advance(e, 20 * DAY);
  const z = (s) => JSON.stringify([s.npcs.map((n) => [n.needs, n.koerper, n.dinge, n.rel]), s.dinge, s.weltZaehler]);
  assert.equal(z(r), z(e));
});
