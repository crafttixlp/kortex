// Sprachkern, Sauberkeit: alle Gesprächszeilen aus 60 Tagen (Startzahlen 1–6) ohne Platzhalter, Doppelungen, Pronomenfehler und
// ohne falsche Artikel vor bekannten Substantiven; dazu deine Antworten und kurze Sprechblasen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance, playerSay } from '../src/core/sim.js';
import { NOMEN } from '../src/core/sprache/lexikon.js';
import { artikel, nomenForm } from '../src/core/sprache/grammatik.js';
import { antwortSpieler, sage, sauber, spracheVergiss } from '../src/core/sprache/index.js';
import { kontext } from '../src/core/sprache/kontext.js';
import { gruss } from '../src/core/sprache/bau-rahmen.js';
import { frageArt } from '../src/core/sprache/fragen.js';
import { run, SEEDS, DAY, gespraechsZeilen } from './helpers.js';

// Erlaubte Verbindungen Artikel + Substantiv, gebaut aus dem Lexikon
const ARTEN = ['def', 'ein', 'kein', 'mein', 'dein', 'unser', 'dies'], KASUS = ['nom', 'akk', 'dat', 'gen'];
const erlaubt = new Set(), formen = new Set(), woerter = new Set();
for (const n of Object.values(NOMEN)) for (const zahl of ['sg', 'pl']) for (const k of KASUS) {
  if (zahl === 'pl' && !n.pl) continue;
  const f = nomenForm(n.lemma, k, zahl); formen.add(f);
  for (const a of ARTEN) { const w = artikel(a, n.g, k, zahl); if (w) { erlaubt.add(`${w} ${f}`); woerter.add(w); } }
}
function artikelFehler(text) {
  const w = text.replace(/[„“",.!?:;()…]/g, ' ').split(/\s+/).filter(Boolean);
  for (let i = 1; i < w.length; i++) {
    const a = w[i - 1].toLowerCase();
    if (woerter.has(a) && formen.has(w[i]) && !erlaubt.has(`${a} ${w[i]}`)) return `${w[i - 1]} ${w[i]}`;
  }
  return null;
}

const PRONOMEN = [' er ', ' sie ', ' ihn ', ' ihr '];
function pruefe(text) {
  if (typeof text !== 'string') return 'kein Text';
  if (text.length < 2 || text.length > 220) return 'Länge';
  if (/undefined|null|NaN|\[object/.test(text)) return 'Platzhalter';
  if (/ {2}|,,|\s[,.!?:;]|^[\s,]|\(\s*\)/.test(text)) return 'leere Stelle oder doppelte Leerzeichen';
  if (!/[.!?…“"]$/.test(text)) return 'Schlusszeichen fehlt';
  // doppeltes Wort innerhalb eines Satzes („ich ich“); über die Satzgrenze („… ich. Ich …“) ist es kein Fehler
  for (const teil of text.split(/[.!?…:]\s/)) {
    const w = teil.toLowerCase().replace(/[„“",.!?:;–—…()]/g, ' ').split(/\s+/).filter(Boolean);
    for (let i = 1; i < w.length; i++) if (w[i] === w[i - 1] && !['ha', 'hihi', 'na', 'la'].includes(w[i])) return `doppeltes Wort „${w[i]}“`;
  }
  for (const p of PRONOMEN) if (` ${text} `.includes(p)) return `Pronomen „${p.trim()}“`;
  const a = artikelFehler(text); if (a) return `Artikel: ${a}`;
  return null;
}

test('Prüfer erkennt Fehler', () => {
  for (const [t, ok] of [['Ich gehe in den Park.', true], ['Ich gehe in die Park.', false], ['Ich mag dem Hund.', true], ['Ich mag der Hund.', true], ['Ich mag des Hund.', false],
    ['Das ist schön', false], ['Das  ist schön.', false], ['Das ist ist schön.', false], ['Er sagt, sie kommt.', false], ['Ich habe undefined gesehen.', false], ['Ha ha, sehr gut.', true]]) {
    assert.equal(pruefe(t) === null, ok, `${t}: ${pruefe(t)}`);
  }
});

test('Startzahlen 1–6, 60 Tage: jede Gesprächszeile ist sauber', () => {
  let n = 0;
  for (const seed of SEEDS) {
    const zeilen = gespraechsZeilen(seed, 60);
    assert.ok(zeilen.length > 1000, `${seed}: ${zeilen.length} Zeilen`);
    for (const z of zeilen) { const f = pruefe(z.text); assert.equal(f, null, `${seed}, Tag ${Math.floor(z.t / DAY)}, ${z.wer}: ${f}: ${z.text}`); n++; }
    const st = run(seed, 60).spracheStats;
    assert.ok(st.fallback / st.zeilen < 0.02, `${seed}: Rückfall auf alte Bausteine ${st.fallback}/${st.zeilen}`);
  }
  assert.ok(n > 6000);
});

test('Deine Antworten: sauber, auch mit freiem Text; ohne Wissen sagt der Bewohner es ehrlich', () => {
  const s = createState(2); advance(s, 6 * DAY);
  const saetze = ['Hallo!', 'Wie geht es dir?', 'Was weißt du über Mara?', 'Wie läuft die Arbeit?', 'Angelst du gern?', 'Was hältst du von der Dorffrage?', 'Wie ist das Wetter?', 'Hast du ein Tier?', 'Erzähl von deiner Familie.', 'Du bist toll.', 'Du nervst.', 'Tut mir leid.', 'Spielst du Schach?', 'Bist du krank?'];
  const keys = ['antwort', 'warm', 'kalt', 'patzig', 'gekraenkt', 'verzeihen', 'neutral'], intents = ['frage', 'plaudern', 'kompliment', 'spott', 'entschuldigung', 'gruss'];
  let n = 0;
  for (const npc of s.npcs) for (const text of saetze) for (const key of keys) for (const intent of intents) {
    const r = antwortSpieler(s, npc, intent, key, text);
    if (r == null) continue; n++;
    assert.equal(pruefe(r), null, `${npc.name} (${intent}/${key}) auf „${text}“: ${pruefe(r)}: ${r}`);
  }
  assert.ok(n > 1500, `${n}`);
  // Wer ein Hobby nicht hat, weiß nichts darüber oder verweist auf jemanden, der es hat
  const ohne = s.npcs.find((x) => !x.hobbies?.schach);
  const r = antwortSpieler(s, ohne, 'frage', 'antwort', 'Spielst du Schach?');
  assert.ok(/weiß ich nichts|verstehe ich nichts|musst du .* fragen/.test(r), r);
});

test('Spieler im Lauf: Antworten über den Sprachkern, Sprechblase gleich Antwort', () => {
  const s = createState(3); advance(s, 2 * DAY);
  const n = s.npcs[0]; s.player.x = n.x + 10; s.player.y = n.y;
  for (const o of s.npcs.slice(1)) { o.x = n.x + 500; o.y = n.y; }
  for (const [intent, text] of [['frage', 'Wie läuft es bei der Arbeit?'], ['kompliment', 'Du bist nett.'], ['gruss', 'Moin!']]) {
    const r = playerSay(s, intent, text);
    assert.equal(n.bubble.txt, r.reply.text); assert.equal(pruefe(r.reply.text), null, r.reply.text);
  }
});

test('Kurze Sprechblasen im Ton des Sprechers: sauber und je nach Sprecher verschieden', () => {
  const s = createState(1), seen = new Set();
  for (const akt of ['zusage', 'absage', 'dank', 'ankunft', 'empoert', 'ja', 'nein', 'gruss']) for (const n of s.npcs) for (let i = 0; i < 6; i++) {
    const t = sage(s, n, 'Platzhalter.', { akt, an: 'Mara' }); s.t += 1;
    assert.equal(pruefe(t), null, t); seen.add(t);
  }
  assert.ok(seen.size >= 40, `${seen.size}`);
  s.settings.sprache = 'einfach'; assert.equal(sage(s, s.npcs[0], 'Bleibt so.', { akt: 'dank' }), 'Bleibt so.');
});

test('Pronomen-Wächter: Wortgrenzen und Satzanfang; „sein“ als Infinitiv und „Ihr“ als Anrede bleiben erlaubt', () => {
  for (const t of ['Er hat Hunger.', 'Ich mag sie.', 'Wo war er, als es regnete?', 'Seine Katze ist süß.', 'Das ist sein Hund.', 'Gib es ihm!', 'Sie hat gelacht.', 'Ich sehe ihn nicht.']) assert.equal(sauber(t), false, t);
  for (const t of ['Ich will freundlich sein.', 'Ihr beiden seid nett.', 'Mara ist da.', 'Das ist René.', 'Wir sind immer da.']) assert.equal(sauber(t), true, t);
});

test('Gruß: nachts nie „Na, noch wach auch!“; „Was denkst du über mich?“ wird als Frage nach dir erkannt', () => {
  const s = createState(1); s.t = DAY + 3 * 60; const sp = s.npcs[0], li = s.npcs[1]; sp.age = 80;
  for (let i = 0; i < 300; i++) { const g = gruss(kontext(s, sp, li, { turn: i }, `z${i}`), []); assert.ok(!/wach auch/.test(JSON.stringify(g)), JSON.stringify(g)); }
  assert.equal(frageArt('Was denkst du über mich?').art, 'mich');
  assert.equal(frageArt('Was hältst du von mir?').art, 'mich');
});

test('spracheVergiss: entfernt alle Einträge zu einem Namen (Maps, Paare, Gelerntes), ohne Zufall und ohne etwas außerhalb von state.sprache', () => {
  const s = createState(1); advance(s, 3 * DAY);
  const S = s.sprache; S.lern ??= {}; (S.lern.w ??= {}).Mara = { x: { s: 1 } }; (S.lern.p ??= {})['Mara>Otto'] = { a: 1 }; S.lern.p['Otto>Mara'] = { a: 1 }; S.lern.p.Mara = { a: 1 }; S.lern.p.Otto = { a: 1 };
  (S.lern.gefragt ??= {}).Mara = [1]; (S.lern.vok ??= {}).Mara = ['x'];
  const hat = (o, n) => JSON.stringify(o).includes(`"${n}`) && Object.keys(o).some((k) => k === n || k.split(/[|>]/).includes(n));
  assert.ok(Object.keys(S.paare).some((k) => k.split('|').includes('Mara')), 'Vorbedingung: Paar mit Mara');
  const ausser = JSON.stringify({ ...s, sprache: null }), rng = [s.rng, s.xrng, s.m2rng];
  spracheVergiss(s, 'Mara');
  for (const f of ['zuletzt', 'gehoert', 'blasen', 'sig', 'kennt']) assert.ok(!('Mara' in (S[f] ?? {})), f);
  assert.ok(!Object.keys(S.paare).some((k) => k.split('|').includes('Mara')));
  for (const f of ['w', 'gefragt', 'vok']) assert.ok(!('Mara' in S.lern[f]), f);
  assert.ok(!Object.keys(S.lern.p).some((k) => k.split('>').includes('Mara')) && 'Otto' in S.lern.p);
  assert.ok('Otto' in S.zuletzt, 'andere bleiben');
  assert.equal(JSON.stringify({ ...s, sprache: null }), ausser); assert.deepEqual([s.rng, s.xrng, s.m2rng], rng);
  assert.doesNotThrow(() => spracheVergiss(s, 'Niemand'));
});

test('Sprachschicht räumt am Spieltag selbst auf: Einträge zu Namen, die nicht mehr im Dorf sind, verschwinden', () => {
  const s = createState(1); advance(s, 2 * DAY);
  const weg = s.npcs.at(-1).name; assert.ok(weg in s.sprache.zuletzt || weg in s.sprache.blasen || Object.keys(s.sprache.paare).some((k) => k.split('|').includes(weg)), 'Vorbedingung');
  s.npcs = s.npcs.filter((n) => n.name !== weg);
  advance(s, 2 * DAY);
  const noch = (o) => Object.keys(o ?? {}).some((k) => k === weg || k.split(/[|>]/).includes(weg));
  assert.ok(!noch(s.sprache.zuletzt) && !noch(s.sprache.blasen) && !noch(s.sprache.paare) && !noch(s.sprache.gehoert) && !noch(s.sprache.sig), 'noch Einträge');
});
