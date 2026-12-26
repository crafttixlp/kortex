// Menschlicher, Teil 3b, Unvollkommenheit im Gespräch: Versprecher, Faden verloren, vergessen, wiederholt, Missverständnis. Selten (höchstens jede 12. Äußerung),
// je nach Müdigkeit, Rausch, Alter und Aufregung; reiner Wortlaut plus höchstens ein Klärungszug (antwort: true); keine Zahl ändert sich.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { patzer, patzerP, MIN_ABSTAND } from '../src/core/m3-patzer.js';
import { converse } from '../src/core/talk.js';
import { DAY } from './helpers.js';

const npc = (s, name) => s.npcs.find((n) => n.name === name);
const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const sauber = (t) => { for (const g of GENDERED) assert.ok(!` ${t} `.includes(g), `Pronomen "${g}" in: ${t}`); };
const welt = (seed = 1) => { const s = createState(seed); advance(s, 2 * DAY); return s; };
const TEXT = 'Heute war ein richtig schöner Tag am Teich, ich habe lange gesessen und viel nachgedacht über Fische';

test('Wahrscheinlichkeit: müde, berauscht, alt oder aufgeregt macht Patzer wahrscheinlicher; ausgeruht und gelassen am seltensten', () => {
  const s = welt(), n = npc(s, 'Mara'); n.age = 30; n.needs.energy = 80; n.feelings = {}; n.rausch = undefined;
  const basis = patzerP(n);
  assert.ok(basis < 0.1);
  n.needs.energy = 10; const muede = patzerP(n); n.needs.energy = 80;
  n.age = 80; const alt = patzerP(n); n.age = 30;
  n.feelings = { angst: 30, freude: 20 }; const aufgeregt = patzerP(n); n.feelings = {};
  n.rausch = { pegel: { wein: 0.5 }, sucht: {} }; const rausch = patzerP(n);
  for (const [name, p] of Object.entries({ muede, alt, aufgeregt, rausch })) assert.ok(p > basis, `${name} ${p} gegen ${basis}`);
});

test('Jede Art: Versprecher mit Verbesserung, Faden verloren und wiedergefunden, vergessen und nachgefragt, wiederholt, Missverständnis im nächsten Zug; Klärungszug höchstens einer', () => {
  const s = welt(), a = npc(s, 'Mara'), b = npc(s, 'Jonas'); a.needs.energy = 5; a.age = 70; a.lastMet = { Jonas: s.t - 100 };
  const gefunden = {};
  for (let turn = 0; turn < 4000 && Object.keys(gefunden).length < 5; turn++) {
    s.t += 7; s.m3.ps = { n: 100, l: 0 };
    const r = patzer(s, a, b, 'plaudern', { kind: 'allgemein' }, TEXT, turn);
    if (r.kind && !gefunden[r.kind] && (r.text !== TEXT || r.klaerung)) gefunden[r.kind] = r;
  }
  assert.deepEqual(Object.keys(gefunden).sort(), ['faden', 'missverstaendnis', 'vergessen', 'versprecher', 'wiederholen']);
  const v = gefunden.versprecher; assert.ok(/, (äh|nein|Verzeihung), /.test(v.text) && v.klaerung == null, v.text);
  const f = gefunden.faden; assert.ok(f.text.endsWith('was wollte ich gerade sagen?') && f.klaerung.speaker === 'Mara' && f.klaerung.text.startsWith('Ach ja: ') && f.klaerung.text.endsWith('Fische'), JSON.stringify(f));
  const g = gefunden.vergessen; assert.ok(g.text.endsWith('… wie hieß das noch gleich?') && g.klaerung.text === 'Ach ja, Fische!', JSON.stringify(g));
  const w = gefunden.wiederholen; assert.equal(w.text, `${TEXT} Habe ich dir das schon erzählt?`); assert.equal(w.klaerung, null);
  const m = gefunden.missverstaendnis; assert.equal(m.text, TEXT); assert.equal(m.klaerung.speaker, 'Jonas'); assert.ok(m.klaerung.text.includes('falsch verstanden') && m.klaerung.text.startsWith('Wie bitte, „'), m.klaerung.text);
  for (const r of Object.values(gefunden)) { sauber(r.text); if (r.klaerung) { sauber(r.klaerung.text); assert.ok(r.klaerung.text.length <= 225 && r.klaerung.reason); } assert.ok(r.text.length <= 225); }
});

test('Keine Zahlenwirkung: patzer() ändert nur Zähler und Wortlaut; bei anderen Themen, Gruß und Abschied geschieht nichts; bei „aus“ rührt sich nichts', () => {
  const s = welt(), a = npc(s, 'Mara'), b = npc(s, 'Jonas'); a.needs.energy = 5;
  for (const [intent, kind] of [['abschied', 'allgemein'], ['gruss', 'allgemein'], ['plaudern', 'geheimnis'], ['frage', 'neugier']]) for (let turn = 0; turn < 300; turn++) { s.m3.ps = { n: 100, l: 0 }; const r = patzer(s, a, b, intent, { kind }, TEXT, turn); assert.equal(r.text, TEXT); assert.equal(r.klaerung, null); }
  const vor = structuredClone(s); let treffer = 0;
  for (let turn = 0; turn < 400; turn++) { s.m3.ps = { n: 100, l: 0 }; if (patzer(s, a, b, 'plaudern', { kind: 'hobby' }, TEXT, turn).kind) treffer++; }
  assert.ok(treffer > 10);
  const x = structuredClone(s); delete x.m3.ps; delete x.m3.stats; const y = structuredClone(vor); delete y.m3.ps; delete y.m3.stats; assert.deepEqual(x, y, 'Zustand sonst unverändert');
  assert.equal(s.rng, vor.rng, 'der Haupt-Zufallsstrom bleibt');
  s.settings.menschlich3 = 'aus'; const z = structuredClone(s); for (let turn = 0; turn < 300; turn++) assert.equal(patzer(s, a, b, 'plaudern', { kind: 'allgemein' }, TEXT, turn).text, TEXT); assert.deepEqual(s, z);
});

test('Im Dorfleben: selten (höchstens jede 12. Äußerung, über 40 Tage deutlich seltener), Klärungszüge tragen antwort: true, kein Pronomen, Zahlen von reich und einfach gleich', () => {
  const lauf = (sprache) => { const s = createState(2); s.settings.sprache = sprache; advance(s, 40 * DAY); return s; };
  const r = lauf('reich'), e = lauf('einfach');
  const n = r.m3.ps.n, k = r.m3.stats.patzer ?? 0;
  assert.ok(n > 500 && k >= 3, `${k} Patzer bei ${n} Äußerungen`); assert.ok(k <= Math.ceil(n / MIN_ABSTAND), `${k} von ${n}`); assert.ok(k < n / 20, `selten: ${k} von ${n}`);
  assert.deepEqual(r.m3.ps, e.m3.ps); assert.deepEqual(r.m3.stats, e.m3.stats); assert.equal(r.rng, e.rng);
  // ein Gespräch mit Klärungszug (müde, damit es bald vorkommt)
  const s = welt(3), a = npc(s, 'Mara'), b = npc(s, 'Jonas'); a.needs.energy = 5; b.needs.energy = 5; let rec = null;
  for (let i = 0; i < 400 && !rec; i++) { s.t += 13; s.m3.ps = { n: 100, l: 0 }; const c = converse(s, a, b, { maxTurns: 6, where: 'im Dorf' }); if (c.turns.some((t) => t.antwort)) rec = c; }
  assert.ok(rec, 'Klärungszug im Gespräch');
  assert.ok(rec.turns.filter((t) => t.antwort).length <= 2); for (const t of rec.turns) { sauber(t.text); if (t.antwort) assert.equal(t.antwort, true); }
  assert.ok(!/Ach ja|Wie bitte/.test(rec.summary), 'die Zusammenfassung kennt nur echte Züge');
});
