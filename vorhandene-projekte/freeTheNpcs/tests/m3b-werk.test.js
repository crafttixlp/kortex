// Menschlicher, Teil 3b, Eigene Werke: Briefe werden zugestellt und wirken (Trost in der Krise, Versöhnung bei Groll, Freude), Lieder werden vorgetragen und
// im Dorf bekannt, das Tagebuch bleibt privat; Texte stammen aus echtem Erleben, sind kurz, und jeder behält höchstens drei.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { adjust } from '../src/core/relations.js';
import { addEpisode } from '../src/core/memory.js';
import { stir } from '../src/core/inner.js';
import { menschlich3Daily } from '../src/core/menschlich3.js';
import { schaffe, vortragen, festVortrag, werkDaily, werkText, MAX_WERKE } from '../src/core/m3-werk.js';
import { beginne } from '../src/core/m3-krise.js';
import { kraenke } from '../src/core/m3-groll.js';
import { mx3 } from '../src/core/m3-basis.js';
import { describeM3 } from '../src/core/menschlich3.js';
import { sprich, neuesGespraech, aufloesen } from '../src/core/sprache/index.js';
import { DAY } from './helpers.js';

const npc = (s, name) => s.npcs.find((n) => n.name === name);
const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const sauber = (t) => { for (const g of GENDERED) assert.ok(!` ${t} `.includes(g), `Pronomen "${g}" in: ${t}`); };
const welt = (seed = 1) => { const s = createState(seed); advance(s, 2 * DAY); return s; };
const brief = (s, n, o, art, d, cause = null) => mx3(s, () => schaffe(s, n, { a: 'brief', o, art, w: 1, d, cause }));
const nacht = (s) => { s.t += DAY; menschlich3Daily(s); };

test('Brief des Trostes: wird zugestellt (Ereignis mit Ursache Krise) und wirkt beim Empfänger in der Krise (Beistand, Dankbarkeit, Erinnerung)', () => {
  const s = welt(), mara = npc(s, 'Mara'), bertram = npc(s, 'Bertram');
  adjust(mara.rel, 'Bertram', { affection: 40, familiarity: 50 }, s.t);
  beginne(s, bertram, 'tod', 0.9, { who: 'Selin' }); const k = bertram.m3.krise;
  const w = brief(s, mara, bertram, 'trost', { k }, k.event);
  assert.equal(w.a, 'brief'); assert.equal(w.an, 'Bertram'); assert.ok(w.text.length <= 200 && w.text.includes('Bertram') && w.text.includes('Selin'), w.text); sauber(w.text);
  assert.equal(w.z, undefined, 'noch unterwegs');
  const rest = k.rest, dank = bertram.feelings.dankbarkeit ?? 0;
  nacht(s); nacht(s);
  assert.ok(!mara.m3.werke.some((x) => x.t === w.t), 'zugestellt: der Brief steht nicht mehr in der Liste'); assert.ok(s.events.some((e) => e.type === 'brief' && e.actor === 'Mara'));
  const ev = s.events.find((e) => e.type === 'brief' && e.actor === 'Mara' && e.about === 'Bertram'); assert.ok(ev && ev.reason.includes('Trost'), ev?.reason);
  assert.equal(ev.cause, k.event, 'Ursache: die Krise');
  const bs = s.events.find((e) => e.type === 'beistand' && e.actor === 'Mara' && e.cause === ev.id); assert.ok(bs, 'Beistand durch den Brief');
  assert.ok(k.rest < rest, 'die Krise wird kürzer'); assert.ok((bertram.feelings.dankbarkeit ?? 0) > dank || bertram.m3.krise.beistand > 0);
  assert.ok(bertram.mem.episodes.some((e) => e.kind === 'brief' && e.who.includes('Mara') && e.text.includes(w.text)));
  assert.equal(s.m3.stats.briefWirkung.trost, 1);
});

test('Brief zur Versöhnung: Wer gekränkt hat, schreibt; der Empfänger trägt weniger nach oder verzeiht (über mehrere Startzahlen mindestens einmal ganz)', () => {
  let verziehen = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const s = welt(seed), mara = npc(s, 'Mara'), jonas = npc(s, 'Jonas');
    jonas.forgive = 2; jonas.grudge = 0.8;
    const g = kraenke(s, jonas, 'Mara', { kind: 'beleidigung', gefuehl: -30 }); const vor = g.wert, id = g.event;
    const w = brief(s, mara, jonas, 'versoehnung', { g }, id);
    assert.ok(w.text.includes('Beleidigung') && w.text.includes('tut mir leid'), w.text);
    nacht(s); nacht(s);
    const ev = s.events.find((e) => e.type === 'brief' && e.actor === 'Mara' && e.about === 'Jonas'); assert.ok(ev, `Brief zugestellt (Startzahl ${seed})`); assert.equal(ev.cause, id);
    const nach = jonas.m3.groll.Mara; assert.ok(!nach || nach.wert < vor, `Groll ${vor} -> ${nach?.wert}`);
    if (!nach) { verziehen++; assert.ok(s.events.some((e) => e.type === 'verzeihen' && e.actor === 'Jonas' && e.cause === ev.id)); }
    assert.ok(Object.keys(s.m3.stats.briefWirkung).length >= 1);
  }
  assert.ok(verziehen >= 1, `verziehen: ${verziehen} von 6`);
});

test('Brief der Freude und des Vermissens: aus einer echten gemeinsamen Erinnerung, kommt an und freut', () => {
  const s = welt(), mara = npc(s, 'Mara'), otto = npc(s, 'Otto');
  adjust(mara.rel, 'Otto', { affection: 50, familiarity: 60 }, s.t);
  addEpisode(mara.mem, { t: s.t, who: ['Otto'], kind: 'fest', feeling: 40, importance: 6, text: 'Ich habe mit Otto im Park Schach gespielt.' });
  const w = mx3(s, () => schaffe(s, mara, { a: 'brief', o: otto, art: 'freude', w: 1, d: { e: mara.mem.episodes.at(-1) }, cause: null }));
  assert.ok(w.text.includes('Ich habe mit Otto im Park Schach gespielt.')); sauber(w.text);
  const aff = otto.rel.Mara?.affection ?? 0, fr = otto.feelings.freude ?? 0;
  nacht(s); nacht(s);
  assert.ok(otto.rel.Mara.affection > aff && (otto.feelings.freude ?? 0) > fr, 'wirkt beim Empfänger');
});

test('Werke: höchstens drei je Bewohner, höchstens 200 Zeichen, Tagebuch aus einem echten Erlebnis und privat (nur im Inspektor), Lied aus echtem Gefühl', () => {
  const s = welt(), mara = npc(s, 'Mara');
  addEpisode(mara.mem, { t: s.t, who: [], kind: 'erlebnis', feeling: 30, importance: 6, text: 'Ich habe heute am Teich einen großen Fisch gefangen.' });
  for (let i = 0; i < 6; i++) { s.t += 3 * DAY; addEpisode(mara.mem, { t: s.t, who: [], kind: 'erlebnis', feeling: 30, importance: 6, text: `Ich habe heute den ${i + 1}. Kuchen gebacken.` }); mx3(s, () => schaffe(s, mara, { a: 'tagebuch', w: 1, e: mara.mem.episodes.at(-1) })); }
  assert.equal(mara.m3.werke.length, MAX_WERKE); assert.ok(mara.m3.werke.every((w) => w.text.length <= 200 && w.text.startsWith('Tag ')));
  assert.ok(mara.m3.werke.at(-1).text.includes('6. Kuchen'));
  assert.ok(!s.events.some((e) => (e.type === 'werk') && (e.text.includes('Kuchen') || e.reason.includes('Kuchen'))), 'der Inhalt steht in keinem Ereignis');
  assert.ok(describeM3(s, mara).some((l) => l.startsWith('Tagebuch (privat)') && l.includes('Kuchen')), 'im Inspektor sichtbar');
  // Lied aus echtem Gefühl, mit dem, der es auslöste
  stir(mara, 'dankbarkeit', 40, { about: 'Jonas', why: 'x', t: s.t });
  const w = mx3(s, () => schaffe(s, mara, { a: 'lied', w: 1, f: 'dankbarkeit' })); assert.ok(w.text.includes('Jonas') && w.text.length <= 200, w.text); sauber(w.text);
  assert.ok(mara.m3.werke.some((x) => x.a === 'lied') && mara.m3.werke.length === MAX_WERKE, 'das Lied bleibt, ältere Einträge weichen');
});

test('Lied vortragen: beim Fest und im Gespräch; es wird Dorfkultur, die Zuhörer kennen es, mit Ereignis und Erinnerung', () => {
  const s = welt(), mara = npc(s, 'Mara'), bertram = npc(s, 'Bertram'), otto = npc(s, 'Otto');
  mx3(s, () => schaffe(s, mara, { a: 'lied', w: 1, f: 'freude' }));
  const lied = mara.m3.werke.find((w) => w.a === 'lied');
  // Fest läuft: Mara singt (mit Zufall über mehrere Feste)
  let ok = false;
  for (let id = 100; id < 140 && !ok; id++) { s.plans.push({ id, kind: 'fest', status: 'läuft', owner: 'Bertram', guests: ['Mara', 'Otto'], events: [] }); mx3(s, () => festVortrag(s)); ok = s.events.some((e) => e.type === 'lied-vorgetragen'); }
  assert.ok(ok, 'beim Fest vorgetragen');
  const ev = s.events.find((e) => e.type === 'lied-vorgetragen'); assert.equal(ev.actor, 'Mara'); assert.ok(ev.reason.includes('Lied'));
  const it = s.kultur.items.find((x) => x.id === lied.k); assert.ok(it && it.kind === 'lied' && it.text === werkText(lied) && it.author === 'Mara', 'Dorfkultur');
  assert.ok(it.known.includes('Bertram') && it.known.includes('Otto'));
  assert.ok(otto.mem.episodes.some((e) => e.kind === 'werk' && e.text.includes(werkText(lied))));
  // im Gespräch: der Zuhörer lernt es dazu
  const jonas = npc(s, 'Jonas'); assert.ok(!it.known.includes('Jonas'));
  const sp = sprich(s, mara, jonas, 'plaudern', { topic: { kind: 'lied' }, alt: 'x', gespraech: neuesGespraech(mara, jonas), turn: 1, where: 'im Dorf' });
  assert.ok(sp?.text.includes(werkText(lied)), sp?.text); sauber(sp.text); assert.ok(sp.inhalt.fakten.every((f) => aufloesen(s, f.ref)));
  mx3(s, () => vortragen(s, mara, [jonas], 'gespraech', null)); assert.ok(it.known.includes('Jonas'));
});

test('Im Dorfleben (60 Tage): Werke entstehen von selbst, jeder Text echt, kurz und ohne Pronomen; Briefe kommen an', () => {
  const s = createState(1); advance(s, 60 * DAY);
  const st = s.m3.stats; assert.ok((st.werk ?? 0) >= 5, JSON.stringify(st));
  assert.ok((st.brief ?? 0) >= 1, 'mindestens ein Brief angekommen');
  for (const n of s.npcs) { assert.ok((n.m3.werke ?? []).length <= MAX_WERKE); for (const w of n.m3.werke ?? []) { const t = werkText(w); if (t) { assert.ok(t.length <= 200, t); sauber(t); } else assert.equal(w.a, 'brief', 'nur zugestellte Briefe tragen keinen Text mehr'); } }
  for (const e of s.events.filter((x) => ['werk', 'brief', 'lied-vorgetragen'].includes(x.type))) { assert.ok(e.actor && e.reason, e.type); sauber(e.reason); }
  assert.ok(werkDaily, 'Einstieg vorhanden');
});
