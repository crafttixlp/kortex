// Entdecken (innen): Bereiche Gefühl, Wert und Bedürfnis. Einheitentests mit gesetzten Werten, ohne Dorflauf.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../src/core/sim.js';
import { erfahre, kenntKonzepte, entdeckenWahl, bereich, wohlJetzt } from '../src/core/entdecken/schicht.js';
import { GEFUEHL_NAMEN, gefuehlRoh } from '../src/core/entdecken/b-gefuehl.js';
import { WERT_NAMEN, wertRoh, WERT_GRENZE } from '../src/core/entdecken/b-wert.js';
import { BED_NAMEN, bedRoh, BED_BONUS } from '../src/core/entdecken/b-beduerfnis.js';

const DAY = 1440;
const neu = (an = 'an') => { const state = createState(3); state.settings.entdecken = an; return { state, n: state.npcs[0] }; };
const wiederhole = (state, n, id, x, mal = 8) => { let r; for (let i = 0; i < mal; i++) { state.t += 300; r = erfahre(state, n, id, { x }) ?? r; } return r; };
const ok = (x, laenge) => { assert.equal(x.length, laenge); for (const v of x) assert.ok(v >= 0 && v <= 1 && Number.isFinite(v)); };

test('Gefühl: Merkmale, Mischgefühl-Schwelle, Konzept, Nachwirken', () => {
  const { state, n } = neu();
  assert.equal(bereich('gefuehl').art, 'Gefühl');
  n.feelings.freude = 60; n.feelings.dankbarkeit = 50; n.mood = 40;
  ok(gefuehlRoh(state, n).x, GEFUEHL_NAMEN.length);
  assert.equal(bereich('gefuehl').namen.length, bereich('gefuehl').frag.length);
  assert.equal(erfahre(state, n, 'gefuehl', { x: [0.6, 0, 0, 0, 0, 0, 0, 0, 0, 0] }), null, 'ein einzelnes Gefühl wird nicht bemerkt');
  assert.deepEqual(n.entd?.b?.gefuehl?.k ?? [], []);
  const x = [0.9, 0, 0, 0, 0, 0, 0.9, 0, 0.8, 0];
  const r = wiederhole(state, n, 'gefuehl', x);
  assert.ok(r?.kon, 'Konzept entstanden');
  const k = kenntKonzepte(state, n, 'gefuehl'); assert.equal(k.length, 1); assert.equal(k[0].erfinder, n.name);
  assert.ok(k[0].wert > 0);
  n.feelings.freude = 0; const f0 = n.feelings.freude;
  erfahre(state, n, 'gefuehl', { x });
  assert.ok(n.feelings.freude - f0 <= 2 + 1e-9);
  assert.ok(n.feelings.freude > 0);
});

test('Wert: Merkmale, nur bei klarer Laune, Konzept, Wirkung begrenzt', () => {
  const { state, n } = neu();
  n.mood = 0; assert.equal(wertRoh(state, n), null);
  n.mood = 60; ok(wertRoh(state, n).x, WERT_NAMEN.length);
  n.mood = -60; ok(wertRoh(state, n).x, WERT_NAMEN.length);
  assert.ok(WERT_NAMEN.length >= 8 && WERT_NAMEN.length <= 10);
  n.mood = 60;
  const x = [1, 0, 0, 0, 0.9, 0, 0, 0, 0];
  assert.ok(wiederhole(state, n, 'wert', x)?.kon);
  const kon = kenntKonzepte(state, n, 'wert')[0]; assert.ok(kon);
  const k = kon.kenner[n.name]; n.entd.akt = [kon.id];
  const scores = { social: 0.5, greet: 0.2, work: 0, relax: 0.3, wander: 0.08 };
  const vor = { ...scores }; n.scores = scores;
  entdeckenWahl(state, n);
  assert.ok(scores.social > vor.social && scores.social - vor.social <= WERT_GRENZE + 1e-9);
  assert.equal(scores.work, 0); assert.equal(scores.relax, vor.relax);
  assert.ok(k);
});

test('Bedürfnis: Merkmale, Konzept legt Dauerzustand an, Pegel, Wirkung', () => {
  const { state, n } = neu();
  const roh = bedRoh(state, n); // ohne klar besseren Moment nichts
  assert.equal(roh, null);
  n.needs.fun = 0; n.mood = -50; n.entd.bw = -1; n.needs.fun = 100; n.mood = 80; // jetzt deutlich besser als sonst
  const r2 = bedRoh(state, n); if (r2) ok(r2.x, BED_NAMEN.length);
  const x = [0, 1, 0, 1, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0];
  const r = wiederhole(state, n, 'beduerfnis', x);
  assert.ok(r?.kon, 'Konzept entstanden');
  const kon = kenntKonzepte(state, n, 'beduerfnis')[0];
  const b = n.entd.bed[kon.id]; assert.ok(b); assert.equal(b.was, 'wander'); assert.ok(b.pegel >= 0 && b.pegel <= 1);
  assert.ok(Object.keys(n.entd.bed).length <= 2);
  // Pegel wächst stündlich, wenn die Lage fehlt
  b.pegel = 0.5; state.t += 60; n.entd.bedStd = -1; bedRoh(state, n);
  assert.ok(b.pegel > 0.5);
  // Wirkung: Bonus auf die stillende Handlung, höchstens +0.1
  b.pegel = 1; n.scores = { wander: 0.08, social: 0.3 };
  entdeckenWahl(state, n);
  assert.ok(n.scores.wander > 0.08 && n.scores.wander - 0.08 <= BED_BONUS + 1e-9); assert.equal(n.scores.social, 0.3);
  assert.ok(n.feelings.aerger >= 2, 'Mahnung ab Pegel > 0.8');
  const a1 = n.feelings.aerger; entdeckenWahl(state, n); assert.equal(n.feelings.aerger, a1, 'höchstens einmal am Tag');
  // Wiedererleben stillt
  state.t += DAY; erfahre(state, n, 'beduerfnis', { x }); assert.ok(b.pegel < 1);
});

test('Schalter aus: nichts entsteht', () => {
  for (const wert of ['aus', undefined]) {
    const { state, n } = neu(); state.settings.entdecken = wert;
    const vorher = JSON.stringify(n.entd ?? null);
    for (const [id, x] of [['gefuehl', [0.9, 0, 0, 0, 0, 0, 0.9, 0, 0.8, 0]], ['wert', [1, 0, 0, 0, 0.9, 0, 0, 0, 0]], ['beduerfnis', [0, 1, 0, 1, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0]]]) {
      assert.equal(wiederhole(state, n, id, x), undefined);
    }
    n.mood = 60; assert.equal(bedRoh(state, n), null);
    n.scores = { wander: 0.08 }; entdeckenWahl(state, n);
    assert.equal(JSON.stringify(n.entd ?? null), vorher);
    assert.deepEqual(state.entdeckungen ?? {}, {});
    assert.equal(n.scores.wander, 0.08);
  }
});

test('Gefühl: ein deutliches Gefühl mit einem mitschwingenden zweiten wird bemerkt (Schwelle liegt im normalen Spiel)', () => {
  const { state, n } = neu(), B = bereich('gefuehl'), f = (a, b) => [a, b, 0, 0, 0, 0, 0, 0, 0, 0];
  assert.equal(B.bemerkt(f(0.3, 0.15)), true, 'stärkstes 0.3, zweites 0.15');
  assert.equal(B.bemerkt(f(0.25, 0.1)), true);
  assert.equal(B.bemerkt(f(0.5, 0.05)), false, 'ein einzelnes Gefühl ist nichts Gemischtes');
  assert.equal(B.bemerkt(f(0.2, 0.2)), false, 'beide zu schwach');
  assert.ok(erfahre(state, n, 'gefuehl', { x: f(0.5, 0.3) }) !== undefined);
  assert.ok(n.entd.b.gefuehl.k.length >= 1, 'solche Mischung wird als Häufung aufgenommen');
});

test('Bedürfnis: ein deutlich besserer Moment (Abstand 0.17) gilt, 0.1 nicht', () => {
  const { state, n } = neu();
  state.t = 5 * DAY; n.entd = { w: null, b: {}, bedStd: Math.floor(state.t / 60), bw: wohlJetzt(n) - 0.17 };
  assert.ok(bedRoh(state, n), 'Abstand 0.17 reicht');
  n.entd.bw = wohlJetzt(n) - 0.1; assert.equal(bedRoh(state, n), null);
});
