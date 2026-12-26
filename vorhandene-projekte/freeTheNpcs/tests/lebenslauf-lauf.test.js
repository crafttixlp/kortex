// Lebenslauf 12c, Läufe: Spitznamen, Charakterwandel unter dem Jahresdeckel, Tod mit Trauer und Erbe (3 Spieljahre), Lebenslinie, keine Pronomen.
// Messwerte stehen in der Ausgabe (24 Startzahlen, 120 Tage; Tod: Startzahlen 1 bis 6, zwei Älteste auf 76 gesetzt, 72 Tage).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { causeChain } from '../src/core/events.js';
import { lebenslinie } from '../src/core/rueckblick.js';
import { JAHR_ATT_MAX, JAHR_CHAR_MAX } from '../src/core/wandel-lang.js';
import { SPITZ } from '../src/core/spitzname.js';
import { BREIT, jeLauf, DAY, mittelSE } from './helpers.js';

const PRON = /\b(er|sie|ihn|ihm|ihr|ihre|ihren|seine|seinen|seinem|sein)\b/i;

test('Spitznamen entstehen aus gemeinsamen Erlebnissen, mit Urheber, Grund und Ursache; Mitwisser sind vermerkt', () => {
  const r = jeLauf(BREIT, 120, (s) => {
    const w = s.ll?.witze ?? [];
    for (const x of w) {
      assert.ok(Object.values(SPITZ).some((k) => k.n.includes(x.nick)), x.nick);
      const e = s.events.find((q) => q.id === x.ev); if (e) { assert.equal(e.type, 'spitzname'); assert.ok(e.actor && e.reason && e.about === x.holder); assert.ok(!PRON.test(e.text) && !PRON.test(e.reason), e.text); }
      assert.ok(x.mit.includes(x.holder) && x.mit.includes(x.coiner));
    }
    assert.ok(w.length <= 30);
    return w.length;
  });
  const m = mittelSE(r); console.log(`Spitznamen je Dorf nach 120 Tagen: Mittel ${m.m.toFixed(1)} (+-${m.se.toFixed(1)}), Dörfer mit mindestens einem: ${r.filter((x) => x > 0).length} von ${r.length}`);
  assert.ok(r.filter((x) => x > 0).length >= 12, `Dörfer mit Spitzname ${r.filter((x) => x > 0).length}`);
});

test('Spitznamen werden im Gespräch benutzt', () => {
  const r = jeLauf(BREIT, 120, (s) => (s.ll?.st?.witzGesprochen ?? 0));
  console.log(`Gespräche über Spitznamen je Dorf: Mittel ${mittelSE(r).m.toFixed(1)}, Summe ${r.reduce((a, b) => a + b, 0)}`);
  assert.ok(r.reduce((a, b) => a + b, 0) >= 5);
});

test('Charakterwandel bleibt unter dem Deckel; jeder Schritt hat Urheber und Grund', () => {
  let schritte = 0, mis = 0, gro = 0;
  jeLauf(BREIT, 120, (s) => {
    for (const n of s.npcs) {
      const d = n.ll?.d ?? {};
      assert.ok((d.mis ?? 0) <= 12 && (d.gro ?? 0) <= 12);
      assert.ok((n.grudge ?? 1) <= 2 && (n.forgive ?? 1) <= 2);
      schritte += (n.ll?.w ?? []).length; mis += d.mis ?? 0; gro += d.gro ?? 0;
    }
    for (const e of s.events.filter((x) => x.type === 'charakterwandel')) { assert.ok(e.actor && e.reason); assert.ok(!PRON.test(e.text) && !PRON.test(e.reason), e.text); }
  });
  console.log(`Wandelschritte: misstrauischer ${mis}, großzügiger ${gro} (24 Dörfer, 120 Tage)`);
  assert.ok(mis + gro >= 1);
  assert.ok(JAHR_ATT_MAX === 3 && JAHR_CHAR_MAX < 0.07);
});

test('Wandel je Spieljahr: der Ausgangswert einer Haltung wandert höchstens um den Jahresdeckel', () => {
  let max = 0;
  for (const seed of [2, 5]) {
    const s = createState(seed); const alt = {};
    for (const n of s.npcs) alt[n.name] = { ...n.attitudes0 };
    for (let tag = 1; tag <= 120; tag++) {
      advance(s, DAY);
      if (tag % 24 === 0) for (const n of s.npcs) { if (!alt[n.name]) continue; for (const k of ['fremde', 'geben']) max = Math.max(max, Math.abs(n.attitudes0[k] - alt[n.name][k])); alt[n.name] = { ...n.attitudes0 }; }
    }
  }
  console.log(`größte Verschiebung eines Ausgangswerts in einem Spieljahr: ${max} (Deckel ${JAHR_ATT_MAX})`);
  assert.ok(max <= JAHR_ATT_MAX, `Verschiebung ${max}`);
});

const mitAlten = (seed) => { const s = createState(seed); const a = [...s.npcs].sort((x, y) => (y.age ?? 0) - (x.age ?? 0)); a[0].age = 76; a[1].age = 76; return s; };
test('Drei Spieljahre mit zwei Ältesten: Tod (Urheber Natur), Trauer, Erbe mit vollständiger Ursachenkette; das Dorf bleibt stabil', () => {
  let tode = 0, erbe = 0, trauer = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const s = mitAlten(seed); advance(s, 72 * DAY);
    assert.ok(s.npcs.length >= 4 && s.npcs.every((n) => Number.isFinite(n.money) && n.needs.hunger >= 0));
    for (const t of s.events.filter((e) => e.type === 'tod')) {
      tode++; assert.equal(t.actor, 'Natur'); assert.ok(t.reason && !PRON.test(t.text));
      for (const e of s.events.filter((x) => x.type === 'erbe' && x.cause === t.id)) { erbe++; const k = causeChain(s, e.id); assert.equal(k.at(-1).id, t.id); assert.equal(k.at(-1).actor, 'Natur'); }
      for (const n of s.npcs) trauer += n.mem.episodes.filter((x) => x.kind === 'verlust' && x.event === t.id).length;
      const rec = s.verstorbene.find((v) => v.eventId === t.id); assert.ok(rec && !s.npcs.some((n) => n.name === rec.name), 'tot und nicht mehr unter den Handelnden');
      assert.ok(lebenslinie(s, rec.id).length >= 1);
    }
  }
  console.log(`3 Spieljahre, 6 Startzahlen: Tode ${tode}, Erbfälle ${erbe}, Trauer-Erinnerungen ${trauer}`);
  assert.ok(tode >= 2 && trauer >= 3 && erbe >= 1);
});

test("Unterschalter tod 'aus': niemand altert, niemand stirbt", () => {
  const s = mitAlten(1); s.settings.tod = 'aus'; const alter = Object.fromEntries(s.npcs.map((n) => [n.name, n.age])); advance(s, 80 * DAY);
  for (const [name, a] of Object.entries(alter)) assert.equal(s.npcs.find((n) => n.name === name)?.age, a, name); assert.equal(s.verstorbene.length, 0);
});

test('Lebenslinie nennt mindestens drei Momente und verändert nichts', () => {
  let min = 99; const arten = new Set();
  jeLauf(BREIT, 120, (s) => {
    const vor = JSON.stringify(s);
    for (const n of s.npcs) {
      const l = lebenslinie(s, n.id); if (n.id < 6) min = Math.min(min, l.length); // die sechs Gründer; Neugeborene und Zugezogene haben noch kaum erlebt
      for (const m of l) { assert.ok(Number.isFinite(m.t) && m.art && m.text && 'ev' in m); arten.add(m.art); }
      assert.deepEqual(l.map((m) => m.t), l.map((m) => m.t).sort((a, b) => a - b));
    }
    assert.equal(JSON.stringify(s), vor, 'reine Lesefunktion');
  });
  console.log(`Lebenslinie: kleinste Länge ${min}, Arten ${[...arten].sort().join(' ')}`);
  assert.ok(min >= 3, `kleinste Länge ${min}`);
});

test('Sprache reich und einfach ergeben dieselben Zahlen', () => {
  const lauf = (sp) => { const s = createState(4); s.settings.sprache = sp; advance(s, 70 * DAY); return JSON.stringify([s.ll?.witze.map((w) => [w.nick, w.holder]), s.npcs.map((n) => [n.name, n.attitudes0, n.ll?.d])]); };
  assert.equal(lauf('reich'), lauf('einfach'));
});
