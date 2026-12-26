// Lebendiger: echte Antworten auf Fragen des Spielers, Meinungen über andere im Gespräch, Einstellung „Dorfleben lebhaft“.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance, playerSay } from '../src/core/sim.js';
import { understand } from '../src/core/understand.js';
import { frageArt } from '../src/core/sprache/fragen.js';
import { adjust, stageOf, peekRelation } from '../src/core/relations.js';

const near = (seed = 5) => {
  const state = createState(seed), n = state.npcs[0];
  state.player.x = n.x + 10; state.player.y = n.y;
  for (const o of state.npcs.slice(1)) { o.x = n.x + 500; o.y = n.y; }
  adjust(n.rel, 'Du', { affection: 30, trust: 30, familiarity: 30 }, 0); // mag dich: antwortet offen
  return { state, n };
};
const frag = (state, text) => playerSay(state, understand(text).intent, text).reply.text;

test('frageArt erkennt die Art der Frage', () => {
  const namen = ['Otto', 'Mara'];
  assert.equal(frageArt('Was hast du heute vor?', namen).art, 'vorhaben');
  assert.equal(frageArt('Wer ist dein bester Freund?', namen).art, 'freunde');
  assert.equal(frageArt('Wen magst du nicht?', namen).art, 'feinde');
  assert.deepEqual(frageArt('Was hältst du von Otto?', namen), { art: 'person', name: 'Otto' });
  assert.equal(frageArt('Magst du mich?', namen).art, 'mich');
  assert.equal(frageArt('Warum?', namen).art, 'warum');
  assert.equal(frageArt('Bist du verliebt?', namen).art, 'liebe');
  assert.equal(frageArt('Gibt es was Neues?', namen).art, 'neues');
  assert.equal(frageArt('Blau oder grün', namen), null);
});

test('Antworten kommen aus dem echten Zustand', () => {
  const { state, n } = near();
  const o = state.npcs[1];
  adjust(n.rel, o.name, { affection: 35, familiarity: 30 }, 0);
  assert.match(frag(state, 'Wer ist dein bester Freund?'), new RegExp(o.name));
  assert.match(frag(state, `Was hältst du von ${o.name}?`), new RegExp(o.name));
  n.action = 'work';
  assert.match(frag(state, 'Was machst du gerade?'), /Arbeit|arbeite/);
  const z = state.npcs[2];
  adjust(n.rel, z.name, { affection: -40, familiarity: 30 }, 0);
  assert.match(frag(state, 'Wen magst du nicht?'), new RegExp(z.name));
  assert.match(frag(state, 'Magst du mich?'), /mag dich|ans Herz/);
});

test('Antworten auf Fragen ziehen nicht aus dem Zufallsstrom', () => {
  const a = near(3).state, b = near(3).state;
  frag(a, 'Was hast du heute vor?'); frag(b, 'Wo ist der Teich?');
  assert.deepEqual(a.rng, b.rng);
});

test('Dorfleben lebhaft: mehr Gespräche und Freundschaften; ohne Angabe bleibt alles wie bisher', () => {
  // Über vier Startzahlen gemessen statt nur Startzahl 7: eine einzelne Startzahl streut stark (Gespräche lebhaft/ruhig je Dorf 1,15 bis 1,5).
  // Gemessen (Startzahlen 7, 1, 2, 3; 16 Tage): 546 → 743 Gespräche (1,36-fach), mit Menschlicher 3b 534 → 722 (1,35-fach). Schwelle 1,25.
  const lauf1 = (lebhaft, seed) => {
    const s = createState(seed); if (lebhaft) (s.settings ??= {}).dorfleben = 'lebhaft';
    for (let i = 0; i < 16 * 24; i++) advance(s, 60);
    let freunde = 0; for (const n of s.npcs) for (const o of s.npcs) if (o !== n && ['freund', 'enger-freund'].includes(stageOf(peekRelation(n.rel, o.name)))) freunde++;
    return { gespraeche: s.events.filter((e) => e.type === 'gespraech').length, freunde, vorhaben: s.planSeq ?? 0, s };
  };
  const lauf = (lebhaft) => { const L = [7, 1, 2, 3].map((seed) => lauf1(lebhaft, seed)), sum = (k) => L.reduce((a, x) => a + x[k], 0); return { gespraeche: sum('gespraeche'), freunde: sum('freunde'), vorhaben: sum('vorhaben'), s: L[0].s }; };
  const ruhig = lauf(false), lebhaft = lauf(true);
  assert.ok(lebhaft.gespraeche > ruhig.gespraeche * 1.25, `Gespräche ${ruhig.gespraeche} → ${lebhaft.gespraeche}`);
  assert.ok(lebhaft.freunde > ruhig.freunde, `Freundschaften ${ruhig.freunde} → ${lebhaft.freunde}`);
  assert.ok(lebhaft.vorhaben > ruhig.vorhaben, `Vorhaben ${ruhig.vorhaben} → ${lebhaft.vorhaben}`);
  const ns = lebhaft.s.needStats; assert.ok(ns.sum / ns.count > 45, 'Bedürfnisse bleiben versorgt');
});

test('Dorfleben lebhaft: eigene Stellen nach Neigung, kürzere Wege und Mahlzeiten', () => {
  const s = createState(7); s.settings.dorfleben = 'lebhaft'; advance(s, 1);
  const arten = new Set(s.npcs.filter((n) => n.beruf).map((n) => n.beruf.art));
  assert.ok(arten.size >= 2, `Arbeitsorte: ${[...arten].join(', ')}`);
  assert.ok(s.events.some((e) => e.type === 'stelle' && e.actor && e.reason), 'die Wahl hat Urheber und Grund');
  const r = createState(7); advance(r, 1);
  assert.ok(r.npcs.every((n) => !n.beruf || n.beruf.art === 'buero'), 'ruhig: alle beginnen wie bisher im Büro');
});

test('Dorfleben lebhaft: nicht nur Harmonie, wer nicht zueinander passt, reibt sich', () => {
  // Über vier Startzahlen: ein einzelnes Dorf mit sechs Bewohnern kann auch ganz ohne Abneigung bleiben (gemessen über die Startzahlen 1 bis 6:
  // ohne Eigensinn 3, 2, 2, 0, 6, 2 Paare mit Abneigung, mit Eigensinn 0, 2, 0, 4, 2, 2). Geprüft wird, dass es Reibung im Schnitt gibt.
  let reibung = 0;
  for (const seed of [1, 2, 3, 4]) {
    const s = createState(seed); s.settings.dorfleben = 'lebhaft';
    for (let i = 0; i < 60 * 24; i++) advance(s, 60);
    const stufen = {}; for (const n of s.npcs) for (const o of s.npcs) if (o !== n) { const k = stageOf(peekRelation(n.rel, o.name)); stufen[k] = (stufen[k] ?? 0) + 1; }
    reibung += (stufen.abneigung ?? 0) + (stufen.feindschaft ?? 0);
    assert.ok((stufen.freund ?? 0) + (stufen['enger-freund'] ?? 0) >= 4, `${seed}: ${JSON.stringify(stufen)}`);
  }
  assert.ok(reibung >= 3, `Paare mit Abneigung über vier Dörfer: ${reibung}`);
});

