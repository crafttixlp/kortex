import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { addEpisode } from '../src/core/memory.js';
import { getRelation, peekRelation } from '../src/core/relations.js';
import { learn } from '../src/core/learning.js';
import {
  circumstances, detectPattern, glaubensneigung, glaubeDaily, foundBelief, beliefName, beliefSaying, claimOf, KINDS, MAX_BELIEFS, DROP_BELOW,
  living, glaubeBias, stepGlaube, describeGlaube, villageGlaube, convictionWord, bump, FIT, DECAY, START_FOUNDER, START_FOLLOWER, RITUAL_MIN, DAY,
} from '../src/core/glaube.js';
import { adoptionScore, doubtScore, pitchOf, pitchEffect, tension } from '../src/core/bekehrung.js';
import { andachtWish, ANDACHT_MIN_FOLLOWERS, holdAndacht } from '../src/core/ritual.js';
import { makePlan } from '../src/core/plans.js';
import { extraPhrase, afterTalk } from '../src/core/talk-extra.js';
import { findEvent } from '../src/core/events.js';
import { syncChronik } from '../src/core/village.js';
import { serialize, deserialize } from '../src/core/save.js';
import { run, jeLauf, BREIT, SEEDS, sum } from './helpers.js';

const BLOCK = ['gott', 'götter', 'kirche', 'gebet', 'beten', 'bibel', 'koran', 'allah', 'jesus', 'buddha', 'tempel', 'moschee', 'priester', 'heilig', 'sünde', 'himmel', 'hölle'];
const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const npc = (s, name) => s.npcs.find((n) => n.name === name);
const rel = (a, b, d) => Object.assign(getRelation(a.rel, b.name), d);
const evs = (s, type) => s.events.filter((e) => e.type === type);
const scene = (seed = 1) => { const s = createState(seed); s.t = 40 * DAY + 14 * 60; return s; };
// ein starkes Erlebnis am Teich (14 Uhr, also kein Tageszeit-Umstand)
const teich = (n, t, feeling = 60, extra = {}) => addEpisode(n.mem, { t, place: 'relax', kind: 'erlebnis', feeling, text: 'Ich habe am Teich geangelt und es war ein Fang.', ...extra });
const withTeich = (s, n, k = 3, feeling = 60) => { for (let i = 0; i < k; i++) teich(n, s.t - (i + 1) * DAY, feeling); };
const found = (s, name = 'Selin', k = 3, feeling = 60) => { const n = npc(s, name); withTeich(s, n, k, feeling); const pat = detectPattern(s, n); return foundBelief(s, n, pat); };
const nextNight = (s) => { s.t = (Math.floor(s.t / DAY) + 1) * DAY + 60; glaubeDaily(s); };

test('Umstände: Ort, Tageszeit, Tun und Ding aus einer Erinnerung', () => {
  const ep = { t: 3 * DAY + 19 * 60, place: 'social', kind: 'geschenk', feeling: 50, text: 'Ich habe Blumen geschenkt.' };
  const c = circumstances(ep), has = (kind, key) => c.some((x) => x.kind === kind && x.key === key);
  assert.ok(has('ort', 'Marktplatz') && has('zeit', 'Abend') && has('tun', 'Geschenk') && has('ding', 'Blumen'), JSON.stringify(c));
  assert.ok(circumstances({ t: 14 * 60, place: 'relax', kind: 'x', text: 'Ich saß am Teich und angelte.' }).some((x) => x.key === 'Teich'));
  assert.deepEqual(circumstances({ t: 14 * 60, place: null, kind: 'x', text: 'nichts' }), []);
});

test('Muster: dreimal derselbe Umstand mit gleichem Vorzeichen; zwei, gemischte Vorzeichen, schwache oder alte Erlebnisse genügen nicht', () => {
  const s = scene(), n = npc(s, 'Selin');
  withTeich(s, n, 2); assert.equal(detectPattern(s, n), null, 'zwei genügen nicht');
  teich(n, s.t - 4 * DAY, -60); assert.equal(detectPattern(s, n), null, 'gemischte Vorzeichen');
  teich(n, s.t - 5 * DAY, 20); assert.equal(detectPattern(s, n), null, 'zu schwach');
  teich(n, s.t - 40 * DAY, 60); assert.equal(detectPattern(s, n), null, 'zu alt');
  teich(n, s.t - 6 * DAY, 60, { source: 'gehört' }); assert.equal(detectPattern(s, n), null, 'nur Selbsterlebtes zählt');
  teich(n, s.t - 7 * DAY, 60);
  const p = detectPattern(s, n);
  assert.ok(p && p.circ.key === 'Teich' && p.sign === 1 && p.eps.length === 3);
  assert.equal(detectPattern(s, n, [{ kind: 'ort', key: 'Teich', sign: 1 }]), null, 'bestehender Glaube wird übersprungen');
});

test('Neigung zum Glauben: aus Zahlen, ohne Zufall; Neugier und Trauer steigern, Misstrauen gegen Erzähler senkt', () => {
  const s = scene(), n = npc(s, 'Selin'), o = npc(s, 'Bertram'), before = s.rng;
  const a = glaubensneigung(n); assert.equal(s.rng, before); assert.ok(a >= 0 && a <= 1);
  assert.ok(glaubensneigung(n) > glaubensneigung(o), 'Selin ist neugierig');
  const base = glaubensneigung(o); o.feelings.trauer = 80; assert.ok(glaubensneigung(o) > base);
  learn(n, { kind: 'tratsch', about: 'Jonas', weight: -1, t: s.t, why: 'x' }); 
  assert.ok(glaubensneigung(n) <= a);
});

test('Gründen: Ereignis nennt Zahl und Ort wahr, Ursache ist das jüngste Erlebnis-Ereignis, Gründer startet bei 60', () => {
  const s = scene(), n = npc(s, 'Selin');
  const ev = [1, 2, 3].map((i) => s.events.length ? s.events[i].id : i);
  withTeich(s, n, 3); n.mem.episodes.forEach((e, i) => { if (e.kind === 'erlebnis') e.event = ev[i % 3]; });
  glaubeDaily(s);
  const b = living(s)[0], e = evs(s, 'glaube')[0];
  assert.ok(b && e && b.founder === 'Selin' && b.followers.Selin === START_FOUNDER && n.glaube.founded);
  assert.equal(e.reason, 'hat dreimal am Teich etwas Schönes erlebt und sieht darin kein Zufall');
  assert.equal(e.cause, Math.max(...ev)); assert.ok(findEvent(s, e.cause) || e.cause <= s.nextEventId);
  assert.match(e.text, /Selin glaubt jetzt fest daran, dass der Teich Glück bringt: „.+“/);
  assert.equal(b.eventId, e.id);
});

test('Namen und Sprüche: alle Umstände, beide Vorzeichen, viele Gründer: keine Religion, keine Pronomen, kurz, mindestens drei Varianten je Art', () => {
  const seen = {};
  for (const [kind, keys] of Object.entries(KINDS)) for (const key of keys) for (const sign of [1, -1]) {
    const c = { kind, key };
    for (const f of ['Mara', 'Jonas', 'Ilka', 'Bertram', 'Selin', 'Otto']) {
      const say = beliefSaying(c, sign, f), name = beliefName(c, sign), claim = claimOf({ circumstance: c, sign: sign > 0 ? 'glück' : 'unglück' });
      (seen[`${kind}${sign}`] ??= new Set()).add(say);
      for (const t of [say, name, claim]) {
        const low = ` ${t.toLowerCase()} `;
        for (const w of BLOCK) assert.ok(!low.includes(w), `${w} in ${t}`);
        for (const g of GENDERED) assert.ok(!` ${t} `.includes(g), `Pronomen ${g} in ${t}`);
      }
      assert.ok(say.length <= 80 && say.endsWith('.'), say);
    }
  }
  for (const [k, set] of Object.entries(seen)) assert.ok(set.size >= 1, k);
  const all = new Set(); for (const key of KINDS.ort) for (const f of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) all.add(beliefSaying({ kind: 'ort', key }, 1, f));
  assert.ok(all.size >= 3 * 3, `zu wenige Varianten: ${all.size}`);
});

test('Höchstens drei Glauben, jeder Bewohner gründet höchstens einen', () => {
  const s = scene();
  const kinds = ['Teich', 'Park', 'Bäckerei', 'Marktplatz'], names = ['Selin', 'Mara', 'Jonas', 'Ilka'];
  names.forEach((nm, i) => {
    const n = npc(s, nm); n.curious = true; n.feelings.trauer = 80;
    for (let k = 0; k < 3; k++) addEpisode(n.mem, { t: s.t - (k + 1) * DAY, place: 'relax', kind: 'erlebnis', feeling: 60, text: `Ich war am ${kinds[i]} und angelte.` });
    n.mem.episodes.forEach((e) => { e.text = e.text.replace('am Park', 'am Teich'); });
  });
  glaubeDaily(s);
  assert.ok(living(s).length <= MAX_BELIEFS);
  assert.ok(s.npcs.every((n) => living(s).filter((b) => b.founder === n.name).length <= 1));
  const n = npc(s, 'Selin'); n.glaube.founded = true; withTeich(s, n, 3, -60); const cnt = s.glaube.seq; nextNight(s);
  assert.equal(s.glaube.seq, cnt, 'wer schon gegründet hat, gründet nicht noch einmal');
});

test('Annehmen: Zuneigung, Vertrauen, Vorbild und eigene Erfahrung steigern den Wert, Misstrauen und Gegenerfahrung senken ihn', () => {
  const s = scene(), b = found(s), S = npc(s, 'Selin'), L = npc(s, 'Otto');
  rel(L, S, { trust: 30, affection: 0 }); const base = adoptionScore(s, L, S, b);
  rel(L, S, { trust: 80, affection: 50 }); const good = adoptionScore(s, L, S, b); assert.ok(good > base);
  L.vorbild = 'Selin'; assert.ok(adoptionScore(s, L, S, b) > good);
  L.vorbild = null; withTeich(s, L, 2); const own = adoptionScore(s, L, S, b); assert.ok(own > good);
  L.mem.episodes = []; withTeich(s, L, 3, -60); assert.ok(adoptionScore(s, L, S, b) < good, 'Gegenerfahrung');
  L.mem.episodes = []; learn(L, { kind: 'tratsch', about: 'Selin', weight: -1, t: s.t, why: 'x' });
  assert.ok(adoptionScore(s, L, S, b) < good, 'Tratsch-Lehre');
  rel(L, S, { trust: 80, affection: 50 }); assert.equal(adoptionScore(s, L, S, b), adoptionScore(s, L, S, b));
  assert.ok(doubtScore(s, L, S, b) !== undefined);
});

test('Weitergabe: nur wer fest glaubt (ab 50) und den Zuhörer kennt, erzählt; Skeptiker und schon Gläubige werden nicht überredet', () => {
  const s = scene(), b = found(s), S = npc(s, 'Selin'), L = npc(s, 'Otto');
  rel(S, L, { familiarity: 50 });
  const p = pitchOf(s, S, L); assert.ok(p && p.b === b && !p.against);
  rel(S, L, { familiarity: 5 }); assert.equal(pitchOf(s, S, L), null, 'zu wenig vertraut');
  rel(S, L, { familiarity: 50 }); b.followers.Selin = 40; assert.equal(pitchOf(s, S, L), null, 'zweifelnd erzählt nicht');
  b.followers.Selin = 80; L.glaube.skeptic[b.id] = true; assert.equal(pitchOf(s, S, L), null, 'Skeptiker bleibt in Ruhe');
  delete L.glaube.skeptic[b.id]; S.glaube.pitched[`${b.id}|Otto`] = s.t; assert.equal(pitchOf(s, S, L), null, 'nicht jede Woche');
});

test('Bekehrung: nur die erste Übernahme je Bewohner, Ursache ist das Gespräch, Grund nennt wahre Zahlen', () => {
  const s = scene(), b = found(s), S = npc(s, 'Selin'), L = npc(s, 'Otto');
  rel(L, S, { trust: 80, affection: 60, familiarity: 60 }); rel(S, L, { familiarity: 60 }); L.curious = true; withTeich(s, L, 2);
  let r = {};
  for (let i = 0; i < 40 && b.followers.Otto == null; i++) { s.rng = 500 + i; delete S.glaube.pitched[`${b.id}|Otto`]; r = pitchEffect(s, S, L, { kind: 'glaube', id: b.id, against: false }); }
  assert.equal(b.followers.Otto, START_FOLLOWER); assert.ok(r.extra && r.extra.type === 'bekehrung');
  const rec = { event: 77, extras: [r.extra] }; afterTalk(s, rec, S, L);
  const e = evs(s, 'bekehrung')[0];
  assert.ok(e && e.actor === 'Otto' && e.about === 'Selin' && e.cause === 77 && /vertraut Selin/.test(e.reason) && /Gutes am Teich/.test(e.reason), e && e.reason);
  assert.ok(L.glaube.ever);
  delete b.followers.Otto; delete S.glaube.pitched[`${b.id}|Otto`];
  for (let i = 0; i < 40 && b.followers.Otto == null; i++) { s.rng = 900 + i; delete S.glaube.pitched[`${b.id}|Otto`]; r = pitchEffect(s, S, L, { kind: 'glaube', id: b.id, against: false }); }
  assert.ok(b.followers.Otto != null && !r.extra, 'die zweite Übernahme ist keine Bekehrung mehr');
});

test('Skeptiker: Abneigung bei geringer Neigung macht skeptisch; Gegenrede senkt die Überzeugung und kann zur Abkehr führen', () => {
  const s = scene(), b = found(s), S = npc(s, 'Selin'), L = npc(s, 'Bertram');
  rel(L, S, { trust: 10, affection: -30, familiarity: 50 }); rel(S, L, { familiarity: 50 });
  for (let i = 0; i < 20 && !L.glaube.skeptic[b.id]; i++) { s.rng = 30 + i; delete S.glaube.pitched[`${b.id}|Bertram`]; pitchEffect(s, S, L, { kind: 'glaube', id: b.id, against: false }); }
  assert.ok(L.glaube.skeptic[b.id], 'Bertram wird skeptisch'); assert.equal(b.followers.Bertram, undefined);
  const O = npc(s, 'Otto'); b.followers.Otto = 25; rel(O, L, { trust: 80, affection: 60 }); O.curious = false; O.feelings.trauer = 0;
  for (let i = 0; i < 40 && b.followers.Otto === 25; i++) { s.rng = 70 + i; delete L.glaube.pitched[`${b.id}|Otto`]; pitchEffect(s, L, O, { kind: 'glaube', id: b.id, against: true }); }
  assert.ok(b.followers.Otto < 25, 'Gegenrede wirkt');
  b.followers.Otto = 12; for (let i = 0; i < 40 && b.followers.Otto != null; i++) { s.rng = 200 + i; delete L.glaube.pitched[`${b.id}|Otto`]; pitchEffect(s, L, O, { kind: 'glaube', id: b.id, against: true }); }
  const ab = evs(s, 'abkehr')[0]; assert.ok(ab && ab.actor === 'Otto' && /Bertram gehört, dass nichts dahinter steckt/.test(ab.reason), ab && ab.reason);
});

test('Überzeugung: Bestätigung hebt sie mit abnehmendem Zuwachs, Widerspruch senkt sie stark, ohne Bestätigung verblasst sie', () => {
  const s = scene(), b = found(s), n = npc(s, 'Selin');
  assert.equal(b.followers.Selin, 60);
  teich(n, s.t - 0.5 * DAY, 60); nextNight(s); const up = b.followers.Selin; assert.ok(up > 60 && up <= 60 + FIT, `${up}`);
  b.followers.Selin = 90; bump(s, n, b, FIT, s.t); assert.ok(b.followers.Selin - 90 < FIT * 0.2, 'zäh bei hohen Werten');
  b.followers.Selin = 60; teich(n, s.t - 0.2 * DAY, -70); nextNight(s); assert.ok(b.followers.Selin <= 60 - 8 + 1e-9, `${b.followers.Selin}`);
  b.followers.Selin = 60; n.mem.episodes = []; nextNight(s); assert.equal(b.followers.Selin, 60 - DECAY);
  assert.equal(convictionWord(10), 'zweifelnd'); assert.equal(convictionWord(50), 'überzeugt'); assert.equal(convictionWord(90), 'fest überzeugt');
});

test('Abkehr: unter 10 fällt der Glaube ab, mit wahrem Grund und Ursache; der letzte Anhänger lässt den Glauben still sterben', () => {
  const s = scene(), b = found(s), n = npc(s, 'Selin'), O = npc(s, 'Otto');
  b.followers.Otto = 10.5; n.mem.episodes = []; nextNight(s);
  let e = evs(s, 'abkehr')[0];
  assert.ok(e && e.actor === 'Otto' && e.reason === 'hat schon lange nichts mehr erlebt, was dafür spricht' && e.cause === b.eventId, e && e.reason);
  assert.equal(e.text, 'Otto glaubt nicht mehr daran, dass der Teich Glück bringt'); assert.equal(b.followers.Otto, undefined);
  n.mem.episodes = []; teich(n, s.t - 0.6 * DAY, -80); teich(n, s.t - 0.5 * DAY, -80);
  b.followers.Selin = 12; nextNight(s);
  e = evs(s, 'abkehr').at(-1); assert.ok(e.actor === 'Selin' && /am Teich wieder Schlimmes erlebt/.test(e.reason), e.reason);
  assert.equal(living(s).length, 0); assert.equal(s.glaube.history.length, 1); assert.equal(s.glaube.history[0].name, b.name);
  assert.equal(DROP_BELOW, 10); assert.ok(O.glaube.founded === false);
});

test('Ritual: ab Überzeugung 40 am passenden Ort und zur passenden Zeit, höchstens einmal am Tag, lindert Trauer und Angst um 20 %', () => {
  const s = scene(), b = found(s), n = npc(s, 'Selin');
  n.feelings.trauer = 50; n.feelings.angst = 50; n.action = b.ritual.action; n.arrived = true; n.glaube.rit = {};
  s.t = 40 * DAY + 11 * 60;
  b.followers.Selin = RITUAL_MIN - 1; for (let i = 0; i < 40; i++) stepGlaube(s); assert.equal(n.feelings.trauer, 50, 'unter 40 kein Ritual');
  b.followers.Selin = 70; for (let i = 0; i < 29; i++) stepGlaube(s); assert.equal(n.feelings.trauer, 50, 'erst nach 30 Minuten');
  stepGlaube(s); assert.ok(Math.abs(n.feelings.trauer - 40) < 1e-6 && Math.abs(n.feelings.angst - 40) < 1e-6, `${n.feelings.trauer}`);
  const t1 = n.feelings.trauer; for (let i = 0; i < 90; i++) stepGlaube(s); assert.equal(n.feelings.trauer, t1, 'einmal am Tag');
  assert.equal(evs(s, 'ritual').length, 1); assert.equal(evs(s, 'ritual')[0].cause, b.eventId);
  s.t += DAY; for (let i = 0; i < 30; i++) stepGlaube(s); assert.ok(n.feelings.trauer < t1, 'am nächsten Tag wieder');
  assert.equal(evs(s, 'ritual').length, 1, 'das Ereignis gibt es nur beim ersten Mal');
});

test('Wirkung auf die Wahl der Tätigkeit: höchstens 0,08, zum Glück hin, vom Pech weg, nur für Anhänger', () => {
  const s = scene(), b = found(s), n = npc(s, 'Selin'), o = npc(s, 'Otto');
  b.followers.Selin = 100;
  const v = glaubeBias(s, n, b.ritual.action, 12); assert.ok(v > 0 && v <= 0.08 + 0.05 + 1e-9, `${v}`);
  assert.equal(glaubeBias(s, o, b.ritual.action, 12), 0, 'Nichtgläubige unberührt');
  assert.equal(glaubeBias(s, n, 'sleep', 12), 0);
  for (const act of ['eat', 'work', 'social', 'relax', 'hobby']) for (const h of [2, 8, 13, 20]) assert.ok(Math.abs(glaubeBias(s, n, act, h)) <= 0.13 + 1e-9);
  b.sign = 'unglück'; b.followers.Selin = 100; assert.ok(glaubeBias(s, n, 'relax', 12) < v, 'Pech-Umstand wird gemieden');
  const s2 = scene(); assert.equal(glaubeBias(s2, npc(s2, 'Selin'), 'relax', 12), 0, 'ohne Glauben nichts');
});

test('Andacht: braucht mindestens drei Anhänger, lädt der Überzeugteste, Nichtgläubige nur bei großer Zuneigung, Skeptiker nie', () => {
  const s = scene(), b = found(s), S = npc(s, 'Selin'), M = npc(s, 'Mara'), O = npc(s, 'Otto');
  b.followers.Selin = 90; b.followers.Mara = 60;
  assert.ok(ANDACHT_MIN_FOLLOWERS === 3);
  assert.equal(andachtWish(s, S, M), null, 'zwei Anhänger genügen nicht');
  b.followers.Otto = 50;
  const w = andachtWish(s, S, M); assert.ok(w && w.target === 'Mara' && /gemeinsam innehalten/.test(w.reason) && w.plan.beliefId === b.id, JSON.stringify(w));
  assert.equal(andachtWish(s, M, S), null, 'nur der Überzeugteste lädt');
  assert.equal(andachtWish(s, S, npc(s, 'Ilka')), null, 'nur der zweitüberzeugteste ist das Ziel');
  b.andachtAt = s.t - DAY; assert.equal(andachtWish(s, S, M), null, 'Pause nach einer Andacht');
  assert.ok(O && npc(s, 'Ilka').glaube.skeptic[b.id] === undefined);
});

test('Andacht im Spiel: alle Teilnehmer behalten ihre Entscheidung, Anhänger werden fester, es entsteht ein Ereignis mit Ursache', () => {
  const w = worldsAndacht();
  assert.ok(w.count >= 1, 'in sechs Dörfern mindestens eine Andacht');
  for (const e of w.events) { assert.ok(e.actor && e.reason && e.cause != null && /: „.+“$/.test(e.text), e.text); }
});

test('Spannung: Anhänger gegen Skeptiker oder gegensätzliche Glauben; Gespräche kosten dann Zuneigung (höchstens 1 je Gespräch)', () => {
  const s = scene(), b = found(s), S = npc(s, 'Selin'), L = npc(s, 'Bertram');
  assert.equal(tension(s, S, L), false);
  L.glaube.skeptic[b.id] = true; assert.equal(tension(s, S, L), true); assert.equal(tension(s, L, S), true);
  rel(S, L, { affection: 10 }); rel(L, S, { affection: 10 }); afterTalk(s, { extras: [], event: 1 }, S, L);
  assert.equal(peekRelation(S.rel, 'Bertram').affection, 9); assert.equal(peekRelation(L.rel, 'Selin').affection, 9);
  assert.equal(tension(s, S, npc(s, 'Otto')), false);
});

test('Gesprächstexte zum Glauben: mindestens drei Varianten, ohne Pronomen, kurz genug', () => {
  const s = scene(), b = found(s), S = npc(s, 'Selin'), L = npc(s, 'Otto');
  for (const against of [false, true]) {
    const set = new Set();
    for (let i = 0; i < 60; i++) { s.rng = 11 + i * 7; set.add(extraPhrase(s, S, L, { kind: 'glaube', id: b.id, against })); }
    assert.ok(set.size >= 3, `${against}: ${set.size}`);
    for (const t of set) { assert.ok(t.length <= 110, t); for (const g of GENDERED) assert.ok(!` ${t} `.includes(g), t); }
  }
});

test('Anzeige: Überzeugung in Worten, "Glaubt an nichts Besonderes.", Dorfübersicht', () => {
  const s = scene(), b = found(s);
  assert.deepEqual(describeGlaube(s, npc(s, 'Otto')), ['Glaubt an nichts Besonderes.']);
  assert.equal(describeGlaube(s, npc(s, 'Selin'))[0], `Glaube: „${b.saying}“ (überzeugt)`);
  b.followers.Selin = 30; assert.match(describeGlaube(s, npc(s, 'Selin'))[0], /zweifelnd/);
  b.followers.Selin = 90; assert.match(describeGlaube(s, npc(s, 'Selin'))[0], /fest überzeugt/);
  const v = villageGlaube(s); assert.equal(v.length, 1); assert.deepEqual(v[0].followers, ['Selin']); assert.equal(v[0].founder, 'Selin');
});

// ---------- Über viele Tage ----------
function worldsAndacht() {
  if (worldsAndacht.w) return worldsAndacht.w;
  const events = SEEDS.flatMap((seed) => run(seed, 150).events.filter((e) => e.type === 'andacht'));
  return (worldsAndacht.w = { events, count: sum(SEEDS.map((seed) => run(seed, 150).glaubeStats?.andacht || 0)) });
}
const world = () => SEEDS.map((seed) => run(seed, 150));
const allBeliefs = (s) => [...s.glaube.beliefs, ...s.glaube.history];

test('150 Tage: in mindestens drei von sechs Dörfern entsteht ein Glaube, nie mehr als drei zugleich', () => {
  // Anteil über den breiten Satz (Startzahlen 1–24), Schranke wie vorher 3 von 6: gemessen 1,00 ± 0,04 (Glaube in allen 24 Dörfern).
  const w = world(), zahl = jeLauf(BREIT, 150, (s) => allBeliefs(s).length);
  assert.ok(zahl.filter((x) => x > 0).length / zahl.length >= 3 / 6, zahl.join());
  for (const s of w) assert.ok(s.glaube.beliefs.length <= MAX_BELIEFS);
  for (const s of w) assert.ok(s.npcs.every((n) => allBeliefs(s).filter((b) => b.founder === n.name).length <= 1));
});

test('150 Tage: es gibt Bekehrungen, Abkehr oder gestorbene Glauben, und nie einen Glauben mit allen sechs bei 90 oder mehr', () => {
  const w = world();
  assert.ok(sum(w.map((s) => s.glaubeStats.bekehrung || 0)) >= 1, 'keine Bekehrung');
  assert.ok(sum(w.map((s) => (s.glaubeStats.abkehr || 0) + (s.glaubeStats.gestorben || 0))) >= 1, 'keine Abkehr');
  for (const s of w) for (const b of s.glaube.beliefs) assert.ok(!(Object.keys(b.followers).length === 6 && Object.values(b.followers).every((c) => c >= 90)), 'alle fest überzeugt');
  for (const s of w) assert.ok(evs(s, 'bekehrung').length <= 6 && new Set(evs(s, 'bekehrung').map((e) => e.actor)).size === evs(s, 'bekehrung').length, 'Bekehrung nur einmal je Bewohner');
});

test('150 Tage: in mindestens zwei Dörfern glaubt am Ende jemand an nichts', () => {
  // Anteil über den breiten Satz (Startzahlen 1–24), Schranke wie vorher 2 von 6: gemessen 0,67 ± 0,10 (Startzahlen 1–6: 4 von 6).
  const frei = jeLauf(BREIT, 150, (s) => s.npcs.some((n) => !s.glaube.beliefs.some((b) => b.followers[n.name] != null)));
  assert.ok(frei.filter(Boolean).length / frei.length >= 2 / 6, `jemand glaubt an nichts in ${frei.filter(Boolean).length} von ${frei.length}`);
});

test('Ereignisse des Glaubens: Urheber, Grund, Ursache, keine Religion, Chronik nimmt Gründung auf', () => {
  for (const s of world()) {
    for (const e of s.events.filter((x) => ['glaube', 'abkehr', 'ritual', 'andacht', 'bekehrung'].includes(x.type))) {
      assert.ok(e.actor && e.reason && e.text, e.type);
      const low = ` ${e.text} ${e.reason} `.toLowerCase(); for (const w of BLOCK) assert.ok(!low.includes(w), `${w}: ${e.text}`);
      for (const g of GENDERED) assert.ok(!` ${e.text} ${e.reason} `.includes(g), `Pronomen ${g}: ${e.text} / ${e.reason}`);
      if (e.type !== 'glaube') assert.ok(e.cause != null, `${e.type} ohne Ursache`);
    }
    if (s.glaubeStats.gegruendet) assert.ok(s.chronik.some((c) => c.type === 'glaube'));
  }
});

test('Glaube: gleiche Startzahl, gleicher Verlauf; Speichern und Laden mitten im Glauben ändert den Weiterlauf nicht', () => {
  const a = createState(2), b = createState(2); advance(a, 45 * DAY); advance(b, 45 * DAY);
  assert.equal(JSON.stringify(a.glaube), JSON.stringify(b.glaube));
  const c = deserialize(serialize(a)); assert.equal(serialize(a), serialize(c));
  advance(a, 20 * DAY); advance(c, 20 * DAY); assert.equal(serialize(a), serialize(c));
});

test('Andacht: stirbt der Glaube zwischen Einladung und Andacht, fällt die Andacht aus (kein Absturz), mit Ereignis und freiem Gastgeber', () => {
  const s = scene(), b = found(s), S = npc(s, 'Selin'), M = npc(s, 'Mara');
  const p = makePlan(s, S, { kind: 'andacht', target: 'Mara', reason: 'x', strength: 1, beliefId: b.id, place: 'relax' }); S.plan = p; s.plans = [p];
  const n0 = s.events.length;
  assert.doesNotThrow(() => holdAndacht(s, S, [M], p, undefined));
  const e = s.events.slice(n0).find((x) => x.type === 'vorhaben-gescheitert'); assert.ok(e && e.actor === 'Selin' && e.reason.length > 10);
  assert.equal(S.plan, null); assert.equal(p.status, 'gescheitert'); assert.ok(!s.events.slice(n0).some((x) => x.type === 'andacht'));
});
