// Eigene Bauwerke (src/core/bau-eigen.js): nur mit Eigensinn. Gezielte Zustände, kurze Läufe (< 1 Minute).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { BAUWERKE, bauwerk, MAX_BAUTEN } from '../src/core/bau-werk-katalog.js';
import { mangelTick, GRUNDFORMEN, MANGEL_MIN, MAX_EIGEN_BAUTEN, istEigenBau } from '../src/core/bau-eigen.js';
import { bauDaily, bauten } from '../src/core/bau-werk-plan.js';
import { dingeKompakt, naheDinge } from '../src/core/dinge-basis.js';
import { adjust } from '../src/core/relations.js';
import { bauwerkBloecke } from '../minecraft/lib/bauwerk.js';

const DAY = 1440, PRON = /\b(er|sie|ihn|ihm|ihr|ihre|ihren|seine|seinen|seinem|sein)\b/i;
const mitSchalter = (sd) => { const s = createState(sd); s.settings.eigensinn = 'an'; return s; };

// Ein Dorf, in dem einer an einer Stelle im Park oft müde ist und dort nichts zum Ausruhen steht; alle mögen ihn
function dorfMitMangel() {
  const s = mitSchalter(3); advance(s, DAY / 2); // Dinge entstehen beim ersten Schritt
  const erw = s.npcs.filter((n) => (n.age ?? 30) >= 18), u = erw[0];
  for (const n of erw) { n.money = 200; n.mood = 20; if (n !== u) { adjust(n.rel, u.name, { affection: 40 }, s.t); adjust(u.rel, n.name, { affection: 40 }, s.t); } }
  s.natur.holz = 14;
  u.mangel = { 'ruhen@700,540': { n: 20, d0: 0, t: s.t } };
  return { s, u };
}

test('Eine Bauidee entsteht aus einem wiederholt erlebten Mangel, steht im Zustand und wird über den vorhandenen Ablauf gebaut', () => {
  const { s, u } = dorfMitMangel();
  assert.equal(s.bauEigen, undefined);
  const vorher = new Set((s.dinge).filter((d) => d.bau).map((d) => d.bau));
  advance(s, 40 * DAY);
  const keys = Object.keys(s.bauEigen ?? {}); assert.ok(keys.length >= 1 && keys.length <= 8, `Ideen: ${keys.length}`);
  const b = s.bauEigen[keys[0]];
  assert.equal(b.u, u.name); assert.equal(b.art, 'sitzplatz'); assert.deepEqual(b.kann, GRUNDFORMEN.sitzplatz.kann); assert.ok(b.name.includes(u.name.slice(0, 3)) && b.name.length <= 28);
  assert.ok(b.x >= 20 && b.x <= 940 && b.y >= 20 && b.y <= 580 && b.holz > 0 && b.geld > 0 && b.e > 0);
  assert.equal(b.g, 2, '20 Erlebnisse: Größe 2'); assert.deepEqual([b.holz, b.geld, b.e], [5, 20, 6], 'Mittel nach Grundform und Größe'); assert.ok(Math.hypot(b.x - 700, b.y - 540) <= 90, 'nahe der Stelle des Mangels');
  const idee = s.events.find((e) => e.type === 'bau-idee'); assert.ok(idee && idee.actor === u.name && idee.reason.length > 10 && !PRON.test(idee.text + idee.reason), `${idee?.text} | ${idee?.reason}`);
  assert.ok(s.events.some((e) => e.type === 'bau-wunsch' && e.actor === u.name && e.text.includes(b.name)), 'der Wunsch nach dem eigenen Bauwerk');
  const d = s.dinge.find((x) => x.bau === keys[0]);
  assert.ok(d && !vorher.has(keys[0]), 'es wurde angefangen'); assert.equal(d.zustand, undefined, 'und fertig gebaut'); assert.equal(d.art, 'sitzplatz'); assert.deepEqual(d.kann, b.kann); assert.ok(d.erbauer.length >= 2);
  assert.ok(s.events.some((e) => e.type === 'bau-fertig' && e.text.includes(b.name)));
  assert.ok(s.dinge.filter((x) => x.bau).length <= MAX_BAUTEN);
  assert.deepEqual(JSON.parse(JSON.stringify(s.bauEigen)), s.bauEigen, 'reines JSON');
  const k = dingeKompakt(s).find((x) => x.id === d.id); assert.equal(k.bauArt, 'sitzplatz'); assert.equal(k.bauGroesse, 2);
  assert.ok(bauwerkBloecke(k.bauwerk, 1, { art: k.bauArt, groesse: k.bauGroesse }).length >= 3);
  for (const e of s.events.filter((x) => /^bau-/.test(x.type))) assert.ok(e.actor && e.reason, e.type);
});

test('Ohne Schalter geschieht nichts: kein Feld, keine Idee', () => {
  const s = createState(3); advance(s, DAY / 2);
  const u = s.npcs.find((n) => (n.age ?? 30) >= 18); u.mangel = { 'ruhen@700,540': { n: 20, d0: 0, t: s.t } }; s.natur.holz = 14;
  for (const n of s.npcs) { n.money = 200; n.mood = 20; }
  advance(s, 20 * DAY);
  assert.equal(s.bauEigen, undefined); assert.ok(!s.events.some((e) => e.type === 'bau-idee'));
  assert.ok(s.npcs.every((n) => n.id === u.id || n.mangel === undefined), 'niemand außer dem von Hand gesetzten hat ein Mangel-Feld');
});

test('Mangel wird nur gemerkt, wo kein passendes Ding in der Nähe steht, und nur mit Schalter', () => {
  const s = mitSchalter(5); advance(s, DAY / 2);
  const n = s.npcs.find((x) => (x.age ?? 30) >= 18);
  const setze = (x, y) => { Object.assign(n, { x, y, action: 'relax', nutzt: undefined }); delete n.nutzt; n.needs.energy = 30; n.koerper = { ...(n.koerper ?? {}), kaelte: 0 }; };
  setze(700, 540); assert.equal(naheDinge(s, n, 80, 'ruhen').length + naheDinge(s, n, 80, 'sitzen').length, 0, 'Testort ohne Sitzgelegenheit');
  mangelTick(s); assert.equal(Object.values(n.mangel ?? {})[0]?.n, 1);
  setze(700, 395); mangelTick(s);
  assert.equal(Object.keys(n.mangel).filter((k) => k.startsWith('ruhen@')).length, 1, 'an der Parkbank kein Mangel');
  const t = createState(5); advance(t, DAY / 2); const m = t.npcs[0]; Object.assign(m, { x: 700, y: 540, action: 'relax' }); m.needs.energy = 30; mangelTick(t); assert.equal(m.mangel, undefined, 'ohne Schalter nichts');
  assert.ok(MANGEL_MIN >= 3);
});

test('bauwerk(): feste Bauwerke unverändert, eigene aus dem Zustand, Unbekanntes nichts', () => {
  const s = createState(1);
  for (const k of Object.keys(BAUWERKE)) assert.strictEqual(bauwerk(s, k), BAUWERKE[k]);
  assert.equal(bauwerk(s, 'e-turm-1-1'), undefined); assert.equal(bauwerk(s, 'toString'), BAUWERKE.toString);
  s.bauEigen = { 'e-turm-1-1': { name: 'X', art: 'turm' } }; assert.equal(bauwerk(s, 'e-turm-1-1').art, 'turm');
});

// ---------- getrennte Grenze: feste gegen MAX_BAUTEN, eigene gegen MAX_EIGEN_BAUTEN (nur mit Eigensinn) ----------
// Gestellte Bauten: Kopien eines vorhandenen Dings mit `bau`-Schlüssel (so zählen sie für `bauten(state)`).
const stelle = (s, key, i) => s.dinge.push({ ...structuredClone(s.dinge[0]), id: `test-${i}`, bau: key });
// Lässt nachts die Wünsche entstehen (alle kennen sich), bis eine Baustelle da ist oder die Tage um sind
function wuensche(s, tage = 80) {
  for (let i = 0; i < tage && !s.jahr.bau; i++) { s.t += DAY; for (const a of s.npcs) { a.lastMet ??= {}; for (const b of s.npcs) a.lastMet[b.name] = s.t; } bauDaily(s); }
  return s.jahr.bau;
}
function dorfMitIdee(schalter = true) {
  const { s, u } = dorfMitMangel(); if (!schalter) s.settings.eigensinn = 'aus';
  return { s, u };
}
test('Getrennte Grenze: MAX_EIGEN_BAUTEN gilt nur für eigene, feste zählen gegen MAX_BAUTEN', () => {
  assert.equal(MAX_EIGEN_BAUTEN, 4); assert.equal(MAX_BAUTEN, 6);
  // Mit Eigensinn: alle sechs festen stehen, die eigene Idee wird trotzdem noch zum Wunsch
  const { s } = dorfMitIdee(); Object.keys(BAUWERKE).forEach((k, i) => stelle(s, k, i));
  assert.equal(bauten(s).length, MAX_BAUTEN); const B = wuensche(s);
  assert.ok(B && istEigenBau(s, B.k), `eigene Idee bleibt nicht liegen: ${B?.k}`);
  assert.ok(s.dinge.length <= 60, 'MAX_DINGE bleibt unberührt');
  // Ohne Eigensinn: sechs Bauten sind die Grenze wie immer, nichts Eigenes entsteht
  const o = dorfMitIdee(false); Object.keys(BAUWERKE).forEach((k, i) => stelle(o.s, k, i));
  assert.equal(wuensche(o.s), null); assert.equal(o.s.bauEigen, undefined);
  // Mit Eigensinn: vier eigene stehen schon, dann entsteht kein fünfter eigener Wunsch ...
  const v = dorfMitIdee().s; // Idee entstehen lassen (eine Nacht)
  v.t += DAY; for (const a of v.npcs) { a.lastMet ??= {}; for (const b of v.npcs) a.lastMet[b.name] = v.t; } bauDaily(v);
  const key = Object.keys(v.bauEigen ?? {})[0]; assert.ok(key, 'eine Idee ist da'); v.jahr.bau = null;
  for (let i = 0; i < MAX_EIGEN_BAUTEN; i++) { const k = `e-test-${i}`; v.bauEigen[k] = { ...structuredClone(v.bauEigen[key]), name: `T${i}` }; stelle(v, k, i); }
  assert.equal(bauten(v).filter((d) => istEigenBau(v, d.bau)).length, 4);
  const B4 = wuensche(v); assert.ok(!B4 || !istEigenBau(v, B4.k), `kein fünfter eigener Bau: ${B4?.k}`);
  // ... und feste (sechs) füllen die eigene Grenze nicht: bei sechs festen und vier eigenen ist Schluss
  Object.keys(BAUWERKE).forEach((k, i) => stelle(v, k, 10 + i)); v.jahr.bau = null; assert.equal(wuensche(v), null);
  // ... bei drei eigenen geht noch einer
  const w = dorfMitIdee().s; w.t += DAY; for (const a of w.npcs) { a.lastMet ??= {}; for (const b of w.npcs) a.lastMet[b.name] = w.t; } bauDaily(w);
  const k2 = Object.keys(w.bauEigen ?? {})[0]; assert.ok(k2); w.jahr.bau = null;
  for (let i = 0; i < MAX_EIGEN_BAUTEN - 1; i++) { const k = `e-test-${i}`; w.bauEigen[k] = { ...structuredClone(w.bauEigen[k2]), name: `T${i}` }; stelle(w, k, i); }
  const B3 = wuensche(w); assert.ok(B3 && B3.k === k2, `der vierte eigene darf entstehen: ${B3?.k}`);
});
