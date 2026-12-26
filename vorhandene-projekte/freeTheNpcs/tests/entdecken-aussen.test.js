import test from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../src/core/sim.js';
import { erfahre, bereich, kenntKonzepte, entdeckenWechsel } from '../src/core/entdecken/schicht.js';
import { ablaufMerkmale } from '../src/core/entdecken/b-ablauf.js';
import { ortMerkmale, eigeneOrte } from '../src/core/entdecken/b-ort.js';
import { beziehungMerkmale, beziehungsartVon } from '../src/core/entdecken/b-beziehung.js';
import { brauchMerkmale } from '../src/core/entdecken/b-brauch.js';

const DAY = 1440;
const neu = (an = true) => { const s = createState(7); s.settings = { ...(s.settings ?? {}), entdecken: an ? 'an' : 'aus' }; return s; };
const form = (B, x) => { assert.equal(x.length, B.namen.length); assert.equal(B.frag.length, B.namen.length); for (const v of x) assert.ok(v >= 0 && v <= 1); };
const ueben = (state, n, id, x, mal = 14) => { for (let i = 0; i < mal; i++) { state.t += 600; erfahre(state, n, id, { x }); } };
const onehot = (len, ...idx) => { const x = new Array(len).fill(0); idx.forEach((i) => { x[i] = 1; }); return x; };

test('Ablauf: Form, Konzept, begrenzte Wirkung', () => {
  const s = neu(), n = s.npcs[0], B = bereich('ablauf');
  n.action = 'work'; form(B, ablaufMerkmale(s, n, 'wander').x);
  assert.equal(ablaufMerkmale(s, n, 'work'), null);
  ueben(s, n, 'ablauf', onehot(24, 2, 16, 22));
  const ks = kenntKonzepte(s, n, 'ablauf'); assert.ok(ks.length >= 1);
  ks[0].wert = 0.9; ks[0].p = onehot(24, 2, 16, 22).map((v) => v * 100).join(',');
  n.entd.akt = []; n.action = 'work'; s.t = 18 * 60 + 2 * DAY; n.scores = { wander: 0.5, work: 0.5, social: 0.5 };
  B.wahlImmer(s, n, n.scores);
  const d = n.scores.wander - 0.5; assert.ok(d > 0 && d <= 0.07 + 1e-9, String(d));
  assert.equal(n.scores.work, 0.5);
  ks[0].wert = -0.9; const v2 = n.scores.wander; B.wahlImmer(s, n, n.scores);
  assert.ok(v2 - n.scores.wander > 0 && v2 - n.scores.wander <= 0.05 + 1e-9);
});

test('Ort: Form, Konzept mit xy, eigeneOrte, begrenzte Wirkung', () => {
  const s = neu(), n = s.npcs[1], B = bereich('ort');
  n.arrived = true; n.mood = 50; n.x = 300; n.y = 200; s.t = 12 * 60;
  form(B, ortMerkmale(s, n).x);
  n.mood = 0; assert.equal(ortMerkmale(s, n), null); n.arrived = false; n.mood = 50; assert.equal(ortMerkmale(s, n), null);
  n.arrived = true;
  ueben(s, n, 'ort', ortMerkmale(s, n).x);
  const o = eigeneOrte(s, n); assert.ok(o.length >= 1);
  assert.ok(Math.abs(o[0].x - 300) < 200 && Math.abs(o[0].y - 200) < 200); assert.ok(Number.isInteger(o[0].x));
  kenntKonzepte(s, n, 'ort')[0].wert = 1; n.mood = -40; n.scores = { relax: 0.3, wander: 0.3 };
  B.wahlImmer(s, n, n.scores); assert.ok(n.scores.relax > 0.3 && n.scores.relax <= 0.36 + 1e-9); assert.equal(n.scores.wander, 0.3);
  n.mood = 30; n.scores = { relax: 0.3 }; B.wahlImmer(s, n, n.scores); assert.equal(n.scores.relax, 0.3);
});

test('Beziehung: Form, Konzept, beziehungsartVon', () => {
  const s = neu(), n = s.npcs[0], o = s.npcs[1], B = bereich('beziehung');
  n.rel[o.name] = { affection: 80, trust: 70, familiarity: 60, lastContact: s.t, since: 0, milestones: [] };
  form(B, beziehungMerkmale(s, n, o.name));
  assert.equal(beziehungMerkmale(s, n, 'Niemand'), null);
  ueben(s, n, 'beziehung', beziehungMerkmale(s, n, o.name));
  const ks = kenntKonzepte(s, n, 'beziehung'); assert.ok(ks.length >= 1);
  n.rel[o.name].lastContact = s.t;
  assert.equal(beziehungsartVon(s, n, o.name), ks[0].wort);
  assert.equal(beziehungsartVon(s, n, 'Niemand'), null);
  assert.deepEqual(B.merkmale(s, n), B.merkmale(s, n));
});

test('Brauch: Form, Konzept, begrenzte Wirkung', () => {
  const s = neu(), n = s.npcs[0], B = bereich('brauch');
  for (const o of s.npcs) { o.x = 400; o.y = 250; o.action = 'social'; }
  assert.equal(brauchMerkmale({ ...s, npcs: [n] }, n), null);
  s.t = 3 * DAY + 18 * 60; form(B, brauchMerkmale(s, n).x);
  const x = brauchMerkmale(s, n).x; ueben(s, n, 'brauch', x);
  const ks = kenntKonzepte(s, n, 'brauch'); assert.ok(ks.length >= 1);
  ks[0].wert = 1; ks[0].p = x.map((v, i) => (i === 3 || i === 9 ? 100 : 0)).join(',');
  s.t = 3 * DAY + 18 * 60; n.scores = { social: 0.4, work: 0.4 };
  B.wahlImmer(s, n, n.scores); assert.ok(n.scores.social > 0.4 && n.scores.social <= 0.48 + 1e-9); assert.equal(n.scores.work, 0.4);
  s.t = 4 * DAY + 18 * 60; n.scores = { social: 0.4 }; B.wahlImmer(s, n, n.scores); assert.equal(n.scores.social, 0.4);
});

test('aus: nichts entsteht', () => {
  const s = neu(false), n = s.npcs[0];
  n.arrived = true; n.mood = 50; n.action = 'work';
  for (const id of ['ablauf', 'ort', 'beziehung', 'brauch']) ueben(s, n, id, new Array(bereich(id).namen.length).fill(1), 10);
  entdeckenWechsel(s, n, 'wander');
  assert.equal(n.entd, undefined); assert.equal(Object.keys(s.entdeckungen ?? {}).length, 0);
});

test('an: Wechsel-Takt nimmt Abläufe auf', () => {
  const s = neu(), n = s.npcs[0]; n.action = 'work'; entdeckenWechsel(s, n, 'wander');
  assert.ok(n.entd?.b?.ablauf?.k.length >= 1);
});

test('Beziehungsart wirkt: gute Wertung hebt social leicht, schlechte drückt, fern oder nur gehört wirkt nichts', () => {
  const s = neu(), n = s.npcs[0], o = s.npcs[1], B = bereich('beziehung');
  n.rel[o.name] = { affection: 80, trust: 70, familiarity: 60, lastContact: s.t, since: 0, milestones: [] };
  ueben(s, n, 'beziehung', beziehungMerkmale(s, n, o.name)); n.rel[o.name].lastContact = s.t;
  const kon = kenntKonzepte(s, n, 'beziehung')[0]; assert.ok(kon);
  o.x = n.x + 10; o.y = n.y; const lauf = () => { n.scores = { social: 0.4, work: 0.4 }; B.wahlImmer(s, n, n.scores); return n.scores; };
  kon.wert = 1; let sc = lauf(); assert.ok(sc.social > 0.4 && sc.social <= 0.46 + 1e-9, `gut: ${sc.social}`); assert.equal(sc.work, 0.4);
  kon.wert = -1; sc = lauf(); assert.ok(sc.social < 0.4 && sc.social >= 0.34 - 1e-9, `schlecht: ${sc.social}`);
  kon.wert = 1; o.x = n.x + 500; assert.equal(lauf().social, 0.4, 'weit weg');
  o.x = n.x + 10; kon.kenner[n.name].eigen = false; assert.equal(lauf().social, 0.4, 'nur gehört wirkt nie');
});

test('wahlImmer nimmt nur selbst erlebte Konzepte, die vier stärksten', () => {
  const s = neu(), n = s.npcs[0], B = bereich('brauch');
  for (const o of s.npcs) { o.x = 400; o.y = 250; o.action = 'social'; }
  s.t = 3 * DAY + 18 * 60;
  const x = brauchMerkmale(s, n).x, p = x.map((v, i) => (i === 3 || i === 9 ? 100 : 0)).join(',');
  const mk = (id, wert, eigen, st) => { s.entdeckungen ??= {}; s.entdeckungen[id] = { id, bereich: 'brauch', wort: id, p, wert, bedeutung: 'x', erfinder: 'Q', kenner: { [n.name]: { s: st, t: s.t, eigen } } }; };
  for (let i = 1; i <= 5; i++) mk(`e${i}`, 0.2, true, 1); // fünf schwache eigene
  mk('e6', 0.2, false, 9); // gehört: darf nicht wirken, auch nicht als stärkstes
  n.entd = { w: null, b: {} }; n.scores = { social: 0.4 }; B.wahlImmer(s, n, n.scores);
  assert.ok(Math.abs(n.scores.social - 0.4 - 0.024) < 1e-9, `nur eigene (0.2*0.12): ${n.scores.social}`);
  for (let i = 1; i <= 5; i++) delete s.entdeckungen[`e${i}`]; s.t += 1; n.scores = { social: 0.4 };
  s.entdeckungen.e6.wert = 1; B.wahlImmer(s, n, n.scores); assert.equal(n.scores.social, 0.4, 'nur gehörte: keine Wirkung');
});
