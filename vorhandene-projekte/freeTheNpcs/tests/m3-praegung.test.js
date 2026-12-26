// Menschlicher, Teil 3, Prägung durch Kindheit: Start-Erwachsene bekommen eine plausible, deterministische Prägung aus Wesen und Lebenslauf;
// Kinder sammeln Erlebnisse (Zuwendung, Streit, Armut, Verlust, Lob), die beim Erwachsenwerden eine bleibende Prägung ergeben; sie färbt Verhalten und Gespräch leicht.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { makeChild } from '../src/core/kind.js';
import { menschlich3Daily, describeM3 } from '../src/core/menschlich3.js';
import { m3Scores, m3Choice } from '../src/core/m3-talk.js';
import { erlebt, verlustKind, PRAEGUNG, ARTEN } from '../src/core/m3-praegung.js';
import { extraPhrase } from '../src/core/talk-extra.js';
import { adjust } from '../src/core/relations.js';
import { DAY } from './helpers.js';

const npc = (s, name) => s.npcs.find((n) => n.name === name);

test('Start-Erwachsene: jeder hat eine Prägung aus Wesen und Lebenslauf, ohne Zufall (zwei Läufe gleich), verschieden bei verschiedenem Wesen', () => {
  const a = createState(1), b = createState(1), arten = new Set();
  for (const n of a.npcs) { const p = n.m3.praegung; assert.ok(p && ARTEN.includes(p.art) && p.staerke >= 0.3 && p.staerke <= 1 && p.quelle === 'lebenslauf', JSON.stringify(p)); arten.add(p.art); assert.deepEqual(p, npc(b, n.name).m3.praegung); }
  assert.ok(arten.size >= 3, [...arten].join());
  const wer = (s, n) => npc(s, n).m3.praegung.art;
  assert.equal(wer(a, 'Bertram'), 'streit', 'grantig, Einzelgänger: Streit im Haus'); assert.equal(wer(a, 'Jonas'), 'zuwendung', 'gesellig: Zuwendung'); assert.equal(wer(a, 'Ilka'), 'armut', 'verfressen: knapp aufgewachsen');
  assert.ok(describeM3(a, npc(a, 'Bertram')).some((z) => z.includes('streitscheu')));
  // der Zufallsstrom des Dorfes ist unberührt (kein Zug beim Start)
  const c = createState(1); c.settings.menschlich3 = 'aus'; assert.equal(a.rng, c.rng);
});

test('Kindheit prägt: wer als Kind knapp aufwächst, behält die Armut; wer Verlust erlebt, den Verlust; Zuwendung und Lob zählen', () => {
  const erwarte = { armut: (s, c, ps) => { for (const p of ps) p.money = 0; }, verlust: (s, c) => verlustKind(s, c, 90), zuwendung: (s, c) => { for (let i = 0; i < 100; i++) c.m3.kind.zuwendung += 0.7 / 1; }, lob: (s, c) => { c.m3.kind.lob += 20; } };
  for (const [art, vorbereiten] of Object.entries(erwarte)) {
    const s = createState(2); advance(s, DAY);
    const [a, b] = [npc(s, 'Otto'), npc(s, 'Mara')]; for (const p of [a, b]) p.money = 90;
    const c = makeChild(s, a, b); assert.ok(c, 'Kind');
    c.age = 16; menschlich3Daily(s); assert.ok(c.m3.kind, 'sammelt Erlebnisse'); assert.equal(c.m3.praegung, undefined, 'noch keine Prägung');
    vorbereiten(s, c, [a, b]);
    for (let d = 0; d < 100; d++) { s.t += DAY; for (const p of [a, b]) if (art === 'armut') p.money = 0; menschlich3Daily(s); }
    c.age = 18; const ev = s.events.length; menschlich3Daily(s);
    assert.equal(c.m3.praegung?.art, art, `${art}: ${JSON.stringify(c.m3.praegung)} ${JSON.stringify(c.m3.kind)}`); assert.equal(c.m3.praegung.quelle, 'kindheit');
    const e = s.events.slice(ev).find((x) => x.type === 'praegung'); assert.equal(e.actor, c.name); assert.ok(e.reason.includes(PRAEGUNG[art].kindheit));
    assert.ok(c.mem.episodes.some((x) => x.kind === 'praegung' && x.text === PRAEGUNG[art].ich), 'Erinnerung');
  }
});

test('Zuwendung der Eltern, Lob und Streit werden im Gespräch gezählt (höchstens einmal je Art und Tag)', () => {
  const s = createState(3); advance(s, DAY); const a = npc(s, 'Otto'), b = npc(s, 'Mara'), c = makeChild(s, a, b); c.age = 8; menschlich3Daily(s);
  const z0 = c.m3.kind.zuwendung; erlebt(s, c, 'zuwendung'); erlebt(s, c, 'zuwendung'); assert.equal(c.m3.kind.zuwendung, z0 + 1, 'einmal je Tag');
  erlebt(s, c, 'lob', 1, false); erlebt(s, c, 'lob', 1, false); assert.equal(c.m3.kind.lob, 2);
  s.t += DAY; erlebt(s, c, 'zuwendung'); assert.equal(c.m3.kind.zuwendung, z0 + 2);
});

test('Wirkung: Prägung verschiebt Absichten leicht (streitscheu: weniger Spott, geborgen: mehr Lob)', () => {
  const s = createState(1); const a = npc(s, 'Mara'), b = npc(s, 'Jonas'); adjust(a.rel, b.name, { affection: 30, familiarity: 40 }, s.t);
  const basis = () => ({ gruss: 0, plaudern: 0.4, kompliment: 0.4, klagen: 0.2, geruecht: 0.2, erinnerung: 0.2, frage: 0.3, spott: 0.3, entschuldigung: 0.2, ueberzeugen: 0, werben: 0, abschied: 0 });
  const mit = (art, st) => { a.m3.praegung = { art, staerke: st, quelle: 'lebenslauf', t: null }; const x = basis(); m3Scores(s, a, b, x); return x; };
  const ohne = (() => { a.m3.praegung = null; const x = basis(); m3Scores(s, a, b, x); return x; })();
  assert.ok(mit('streit', 1).spott < ohne.spott * 0.6, 'streitscheu sticht weniger'); assert.ok(mit('streit', 1).entschuldigung > ohne.entschuldigung);
  assert.ok(mit('zuwendung', 1).kompliment > ohne.kompliment && mit('zuwendung', 1).plaudern > ohne.plaudern);
  assert.ok(mit('lob', 1).klagen < ohne.klagen); assert.ok(mit('verlust', 1).erinnerung > ohne.erinnerung);
  assert.ok(Math.abs(mit('zuwendung', 1).kompliment - ohne.kompliment) < 0.1, 'nur leicht');
});

test('Im Gespräch: wer sich öffnet, erzählt von der eigenen Kindheit (reich und einfach), mit Beleg auf die Prägung', () => {
  const s = createState(1); advance(s, DAY); const a = npc(s, 'Ilka'), b = npc(s, 'Mara');
  adjust(a.rel, b.name, { affection: 40, familiarity: 50 }, s.t);
  let c = null; for (let i = 0; i < 400 && !c; i++) { a.m3.praegungAt = {}; const x = m3Choice(s, a, b, 'plaudern'); if (x?.topic.kind === 'praegung') c = x; }
  assert.ok(c, 'Thema Prägung kommt vor'); assert.ok(c.reason.includes('Kindheit'));
  for (const modus of ['reich', 'einfach']) { s.settings.sprache = modus; const text = extraPhrase(s, a, b, c.topic, { intent: 'plaudern', turn: 1 }); assert.match(text, /Kind|Hause|wenig|zurück|gelobt|gestritten|verloren|Zuwendung|geprägt/, `${modus}: ${text}`); }
});
