import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { MAROTTEN, MAROTTE, SAMMELN } from '../src/core/marotten-katalog.js';
import { hat, marotteOf, marottenScores, marottenHour, marottenDaily, marottenLeistung, peinlich, bemerke, describeMarotten, LANGWEILIG } from '../src/core/marotten.js';
import { m2Choice, m2Alt, afterM2 } from '../src/core/talk-mensch2.js';
import { peekRelation } from '../src/core/relations.js';
import { dayOf } from '../src/core/world.js';
import { runAll, breit, mean, DAY } from './helpers.js';

const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const clean = (text) => { for (const g of GENDERED) assert.ok(!` ${text} `.includes(g), `Pronomen "${g}" in: ${text}`); };
const npc = (s, name) => s.npcs.find((n) => n.name === name);
const mit = (n, ...qs) => { n.marotten = qs.map((q) => (typeof q === 'string' ? { id: q } : q)); n.peinlich = null; n.langeweile = 0; n.kenntMarotte = {}; };
const turn = (S, L, intent, topic = { kind: 'allgemein' }) => ({ speaker: S, listener: L, intent, topic });

test('Der Katalog hat mindestens 14 Eigenheiten als Daten, jede mit Name, Wirkung, Bemerkung und drei Sticheleien', () => {
  assert.ok(MAROTTEN.length >= 14, `${MAROTTEN.length}`); assert.equal(new Set(MAROTTEN.map((m) => m.id)).size, MAROTTEN.length);
  for (const m of MAROTTEN) {
    assert.ok(m.name && m.wirkung && m.neck.length >= 3 && m.neck.every((t) => t.includes('{L}')), m.id); clean(m.name); clean(m.wirkung); clean(m.merkt('Anna')); m.neck.forEach(clean);
    assert.ok(m.merkt('Anna').includes('Anna'));
  }
  assert.ok(SAMMELN.length >= 3);
});

test('Jeder hat 2 bis 3 verschiedene, vereinbare Eigenheiten; Frühaufsteher und Langschläfer folgen der Aufstehzeit', () => {
  for (let seed = 1; seed <= 4; seed++) {
    const s = createState(seed);
    for (const n of s.npcs) {
      assert.ok(n.marotten.length >= 2 && n.marotten.length <= 3, `${n.name}: ${n.marotten.length}`);
      const ids = n.marotten.map((q) => q.id); assert.equal(new Set(ids).size, ids.length);
      assert.ok(!(ids.includes('fruehvogel') && ids.includes('nachteule')));
      for (const q of n.marotten) { assert.ok(MAROTTE[q.id]); if (q.id === 'sammler') assert.ok(SAMMELN.includes(q.item)); if (q.id === 'unpuenktlich') assert.ok(q.min >= 6 && q.min <= 18); if (q.id === 'aberglaeubisch') assert.ok(q.tag >= 0 && q.tag <= 6); }
      assert.deepEqual(n.kenntMarotte, {});
    }
    assert.ok(hat(npc(s, 'Mara'), 'fruehvogel')); assert.ok(hat(npc(s, 'Ilka'), 'nachteule'));
  }
});

test('Immer zu spät: Gäste kommen einige Minuten nach der Zeit zur Verabredung; Pünktliche nicht', () => {
  const s = createState(1), a = npc(s, 'Jonas'), b = npc(s, 'Mara'); mit(b, { id: 'unpuenktlich', min: 12 });
  const p = { id: 99, kind: 'treffen', owner: 'Jonas', target: 'Mara', status: 'zugesagt', place: 'social', at: 10 * DAY + 600, until: 10 * DAY + 690, events: [] };
  a.plan = p; b.invites = [99]; b.needs.energy = 80; b.needs.hunger = 80;
  s.t = p.at - 5; const frueh = { social: 1 }; assert.deepEqual(marottenScores(s, b, frueh).starke, ['unpuenktlich']); assert.ok(frueh.social < 0.5);
  s.t = p.at + 5; const spaet = { social: 1 }; marottenScores(s, b, spaet); assert.ok(spaet.social < 0.5);
  s.t = p.at + 13; const da = { social: 1 }; assert.deepEqual(marottenScores(s, b, da).starke, []); assert.equal(da.social, 1);
  mit(b); s.t = p.at - 5; const pk = { social: 1 }; marottenScores(s, b, pk); assert.equal(pk.social, 1);
  mit(b, { id: 'unpuenktlich', min: 12 }); a.plan = null; s.t = p.at - 5; const keiner = { social: 1 }; assert.deepEqual(marottenScores(s, b, keiner).starke, []);
  s.t = p.at - 5; a.plan = p; mit(a, { id: 'unpuenktlich', min: 12 }); const gastgeber = { social: 1 }; assert.deepEqual(marottenScores(s, a, gastgeber).starke, [], 'wer eingeladen hat, kommt rechtzeitig');
});

test('Trödler bleibt, Plappermaul sucht früher Gesellschaft, Abergläubischer meidet den Unglückstag, Frühaufsteher und Nachteule haben andere Tageszeiten', () => {
  const s = createState(1), n = npc(s, 'Otto'); mit(n, 'traeumer'); n.arrived = true; n.action = 'relax'; s.t = 10 * DAY + 15 * 60;
  const t = { relax: 0.4, social: 0.3, work: 0 }; marottenScores(s, n, t); assert.ok(Math.abs(t.relax - 0.5) < 1e-9);
  n.action = 'work'; const u = { relax: 0.4, work: 0.5 }; marottenScores(s, n, u); assert.equal(u.relax, 0.4, 'nur nach einer Beschäftigung der Freizeit');
  mit(n, 'plappermaul'); const p = { social: 0.3 }; marottenScores(s, n, p); assert.ok(p.social > 0.3); s.t = 10 * DAY + 3 * 60; const nacht = { social: 0.3 }; marottenScores(s, n, nacht); assert.equal(nacht.social, 0.3);
  mit(n, { id: 'aberglaeubisch', tag: dayOf(10 * DAY + 600) }); s.t = 10 * DAY + 600; const w = { work: 1, social: 1 }; assert.deepEqual(marottenScores(s, n, w).starke, ['aberglaeubisch']); assert.ok(w.work < 1 && w.social < 1);
  mit(n, { id: 'aberglaeubisch', tag: (dayOf(10 * DAY) + 1) % 7 }); const w2 = { work: 1, social: 1 }; marottenScores(s, n, w2); assert.equal(w2.work, 1);
  mit(n, 'fruehvogel'); s.t = 10 * DAY + 9 * 60; const f = { work: 0.5, sleep: 0.1 }; marottenScores(s, n, f); assert.ok(f.work > 0.5 && f.sleep === 0.1);
  s.t = 10 * DAY + 22 * 60; const f2 = { work: 0.5, sleep: 0.1 }; marottenScores(s, n, f2); assert.ok(f2.sleep > 0.1);
  mit(n, 'nachteule'); s.t = 10 * DAY + 21 * 60 + 30; const e = { social: 0.2, sleep: 0.5 }; marottenScores(s, n, e); assert.ok(e.social > 0.2 && e.sleep < 0.5);
});

test('Summen bei der Arbeit hebt die Laune und färbt auf die Nachbarn; Ordentliche arbeiten sorgfältiger; Sammler freuen sich über Sammelstücke', () => {
  const s = createState(1), n = npc(s, 'Jonas'), o = npc(s, 'Mara'); mit(n, 'brummer', 'ordentlich', { id: 'sammler', item: 'Blumen' }); n.arrived = true; n.action = 'work'; o.arrived = true; o.action = 'work'; o.x = n.x + 10; o.y = n.y;
  n.needs.fun = 40; const mood = o.mood ?? 0; marottenHour(s, n); assert.ok(n.needs.fun > 40 && o.mood !== mood);
  assert.ok(marottenLeistung(n) > 1 && marottenLeistung(o) === 1);
  const m0 = n.mood ?? 0; n.items = [{ name: 'Blumen', from: 'Otto', t: s.t }]; s.t += 120; marottenHour(s, n); assert.ok(n.mood > m0 - 1.9, 'Sammlerfreude');
  assert.ok(s.m2Stats.marotte.brummer >= 1 && s.m2Stats.marotte.ordentlich >= 1 && s.m2Stats.marotte.sammler >= 1);
});

test('Verlegenheit: nach einer Peinlichkeit wird ein Zeuge einen Tag lang gemieden (Empfindliche länger), Ereignis und Erinnerung vorhanden', () => {
  const s = createState(1), n = npc(s, 'Selin'), z = npc(s, 'Jonas'); mit(n, 'empfindlich');
  assert.ok(peinlich(s, n, 'Jonas', 'wurde von Jonas verspottet und schämt sich', null));
  assert.equal(n.peinlich.vor, 'Jonas'); assert.equal(n.peinlich.bis - n.peinlich.t, 1.5 * DAY);
  const ev = s.events.find((e) => e.type === 'peinlich'); assert.ok(ev && ev.actor === 'Selin' && ev.about === 'Jonas'); clean(ev.reason); clean(ev.text);
  assert.ok(n.mem.episodes.some((e) => e.kind === 'peinlich' && e.event === ev.id));
  assert.equal(peinlich(s, n, 'Jonas', 'x', null), false, 'nicht doppelt');
  z.arrived = true; z.action = 'relax'; const r = { relax: 0.8, work: 0.5, eat: 0.3 }, res = marottenScores(s, n, r);
  assert.ok(r.relax < 0.4 && r.work === 0.5 && res.starke.includes('empfindlich'));
  z.action = 'work'; const r2 = { relax: 0.8 }; marottenScores(s, n, r2); assert.equal(r2.relax, 0.8, 'der Zeuge ist woanders');
  s.t += 2 * DAY; marottenDaily(s, n); assert.equal(n.peinlich, null);
  const m = createState(1), q = npc(m, 'Selin'); mit(q); peinlich(m, q, 'Jonas', 'x', null); assert.equal(q.peinlich.bis - q.peinlich.t, DAY);
});

test('Langeweile steigt, wenn dieselbe Freizeit Tag für Tag wiederkehrt; dann lockt etwas anderes; Neugierige langweilen sich schneller', () => {
  const s = createState(1), n = npc(s, 'Ilka'), k = npc(s, 'Otto'); mit(n); mit(k, 'unrastig');
  for (let d = 0; d < 12; d++) { s.t += DAY; for (const x of [n, k]) { x.m2.tagH = { relax: 3, work: 6 }; marottenDaily(s, x); } }
  assert.ok(n.langeweile >= LANGWEILIG - 6 && k.langeweile >= LANGWEILIG, `${n.langeweile} / ${k.langeweile}`); assert.ok(k.langeweile > n.langeweile - 1);
  const ev = s.events.find((e) => e.type === 'langeweile' && e.actor === 'Otto'); assert.ok(ev && ev.reason); clean(ev.reason);
  const sc = { relax: 0.6, social: 0.3, hobby: 0.2 }; const r = marottenScores(s, k, sc);
  assert.ok(sc.relax < 0.4 && sc.social > 0.4 && sc.hobby > 0.3 && r.leise.includes('unrastig'), 'das Gewohnte verliert, anderes lockt');
  const vorher = k.langeweile; k.m2.tagH = { social: 3 }; marottenDaily(s, k); assert.ok(k.langeweile < vorher - 10, 'etwas Neues macht die Langeweile kleiner');
});

test('Andere bemerken Eigenheiten: liebenswert bei guter Passung, lästig bei schlechter, mit kleinem Beziehungseffekt, Ereignis und Erinnerung', () => {
  const s = createState(1), a = npc(s, 'Mara'), b = npc(s, 'Jonas'), c = npc(s, 'Bertram'); mit(b, 'plappermaul', 'selbstlacher');
  a.w = { ...a.w }; b.w = { eat: 1, sleep: 1, work: 1, social: 1, relax: 1 }; a.w = { ...b.w }; c.w = { eat: 1.8, sleep: 0.3, work: 0.3, social: 0.2, relax: 1.8 }; c.kenntMarotte = {};
  const a0 = peekRelation(a.rel, 'Jonas').affection, c0 = peekRelation(c.rel, 'Jonas').affection;
  const x = bemerke(s, a, b, null), y = bemerke(s, c, b, null);
  assert.equal(x.wert, 1); assert.equal(y.wert, -1); assert.ok(peekRelation(a.rel, 'Jonas').affection > a0 && peekRelation(c.rel, 'Jonas').affection < c0);
  assert.ok(a.kenntMarotte.Jonas[x.q.id] === 1 && c.kenntMarotte.Jonas[y.q.id] === -1);
  const e1 = s.events.find((e) => e.type === 'eigenheit' && e.actor === 'Mara'), e2 = s.events.find((e) => e.type === 'eigenheit' && e.actor === 'Bertram');
  assert.ok(e1.reason.includes('liebenswert') && e2.reason.includes('lästig') && e1.about === 'Jonas'); clean(e1.reason); clean(e2.reason); clean(e1.text);
  assert.ok(a.mem.episodes.some((e) => e.kind === 'eigenheit' && e.event === e1.id));
  assert.ok(bemerke(s, a, b, null) && bemerke(s, a, b, null) === null, 'jede Eigenheit wird nur einmal bemerkt');
  assert.ok(describeMarotten(s, a).some((l) => l.startsWith('Bemerkt: Jonas')) && describeMarotten(s, b)[0].includes(' – '));
});

test('Gesprächsstoff aus Eigenheiten: Stichelei, Lieblingsgeschichte, falscher Name, Sammelwunsch; ohne Pronomen', () => {
  const s = createState(1), a = npc(s, 'Jonas'), b = npc(s, 'Mara');
  mit(a, 'erzaehler', 'namensvergesser', { id: 'sammler', item: 'Kuchen' }); a.kenntMarotte = { Mara: { unpuenktlich: 1 } }; mit(b, 'unpuenktlich'); a.kenntMarotte = { Mara: { unpuenktlich: 1 } };
  const sehe = (kind) => { for (let i = 0; i < 400; i++) { const c = m2Choice(s, a, b, 'plaudern'); if (c?.topic.kind === kind) return c; } return null; };
  const neck = sehe('neck'), wieder = sehe('wieder'), name = sehe('verwechselt'), sam = sehe('sammler');
  for (const c of [neck, wieder, name, sam]) { assert.ok(c && c.reason); clean(c.reason); clean(m2Alt(s, a, b, c.topic)); }
  const nk = m2Alt(s, a, b, { ...neck.topic, sting: false }); assert.ok(MAROTTE.unpuenktlich.neck.some((t) => nk.includes(t.replace('{L}', 'Mara'))));
  assert.notEqual(name.topic.wrong, 'Mara'); assert.notEqual(name.topic.wrong, 'Jonas'); assert.ok(m2Alt(s, a, b, name.topic).includes(name.topic.wrong) && m2Alt(s, a, b, name.topic).includes('Mara'));
  b.items = [{ name: 'Kuchen', from: 'Otto', t: s.t }]; b.rel.Jonas = { affection: 30, trust: 40, familiarity: 30, lastContact: null, since: null, milestones: [] };
  afterM2(s, { event: null, who: ['Jonas', 'Mara'], turns: [turn('Jonas', 'Mara', 'plaudern', { kind: 'sammler', item: 'Kuchen', hat: true })] });
  assert.ok(a.items.some((i) => i.name === 'Kuchen') && b.items.length === 0 && s.events.some((e) => e.type === 'sammlerstueck' && e.actor === 'Mara' && e.about === 'Jonas'));
  for (let k = 0; k < 3; k++) afterM2(s, { event: null, who: ['Jonas', 'Mara'], turns: [turn('Jonas', 'Mara', 'plaudern', { kind: 'wieder', story: 0, n: k })] });
  assert.equal(a.m2.erz.Mara, 3); assert.ok(b.mem.episodes.some((e) => e.kind === 'erzaehlt'));
});

test('Selbstlacher und Unterbrecher wirken im Gespräch auf die Beziehung', () => {
  const s = createState(1), a = npc(s, 'Jonas'), b = npc(s, 'Otto'); mit(a, 'selbstlacher', 'unterbrecher'); b.w = { ...a.w }; // gleiche Gewichte: gute Passung
  const r0 = peekRelation(b.rel, 'Jonas').affection;
  for (let i = 0; i < 40; i++) afterM2(s, { event: null, who: ['Jonas', 'Otto'], turns: [turn('Jonas', 'Otto', 'plaudern')] });
  assert.ok(s.m2Stats.marotte.selbstlacher >= 1 || s.m2Stats.marotte.unterbrecher >= 1);
  assert.ok(peekRelation(b.rel, 'Jonas').affection !== r0, 'es verschiebt etwas');
  const c = npc(s, 'Bertram'); mit(a, 'unterbrecher'); c.w = { eat: 1.8, sleep: 0.3, work: 0.3, social: 0.2, relax: 1.8 }; const c0 = peekRelation(c.rel, 'Jonas').affection;
  for (let i = 0; i < 40; i++) afterM2(s, { event: null, who: ['Jonas', 'Bertram'], turns: [turn('Jonas', 'Bertram', 'frage')] });
  assert.ok(peekRelation(c.rel, 'Jonas').affection < c0 - 1, 'wer schlecht passt, ärgert sich'); assert.ok(c.mem.episodes.some((e) => e.kind === 'unterbrochen'));
});

test('Bilanz über sechs Startzahlen und 90 Tage: jede vergebene Eigenheit zeigt mindestens einmal ihre Wirkung', () => {
  const states = runAll(90), vergeben = new Set(), gewirkt = {};
  for (const s of states) { for (const n of s.npcs) for (const q of n.marotten ?? []) vergeben.add(q.id); for (const [k, v] of Object.entries(s.m2Stats.marotte ?? {})) gewirkt[k] = (gewirkt[k] || 0) + v; }
  console.log('Eigenheiten vergeben:', vergeben.size, 'von', MAROTTEN.length, '| Wirkungen:', Object.entries(gewirkt).map(([k, v]) => `${k} ${v}`).join(', '));
  assert.ok(vergeben.size >= 12, `${vergeben.size} verschiedene vergeben`);
  for (const id of vergeben) assert.ok(gewirkt[id] > 0, `${id} ohne Wirkung`);
  // Wie oft bemerkt, verlegen, gelangweilt: über den ganzen Lauf gezählt (Kennzahlen; das Protokoll ist auf 2000 gedeckelt und beschneidet gerade diese
  // häufigen Arten), als Mittel je Dorf über den breiten Satz. Vorher „über sechs Dörfer mindestens 100 / 10 / 3“, also je Dorf 100/6, 10/6 und 3/6.
  // Gemessen (BREIT, 90 Tage, alle Teilsysteme an): bemerkt 79,1 ± 1,8, verlegen 7,4 ± 0,6, Langeweile 1,75 ± 0,31 je Dorf (Jahreslauf aus: 79,1 / 6,8 / 3,0).
  const kz = breit(90), jeDorf = (f) => mean(kz.map(f));
  const bemerkt = jeDorf((k) => k.ev.eigenheit ?? 0), peinlichE = jeDorf((k) => k.stats.m2Stats?.peinlich ?? 0), lw = jeDorf((k) => k.stats.m2Stats?.langeweile ?? 0);
  assert.ok(bemerkt >= 100 / 6 && peinlichE >= 10 / 6 && lw >= 3 / 6, `je Dorf: bemerkt ${bemerkt.toFixed(1)}, peinlich ${peinlichE.toFixed(2)}, Langeweile ${lw.toFixed(2)}`);
  for (const k of kz) assert.equal(k.ev.peinlich ?? 0, k.stats.m2Stats?.peinlich ?? 0, 'jede Verlegenheit ist ein Ereignis');
  for (const s of states) {
    for (const e of s.events.filter((x) => ['eigenheit', 'peinlich', 'langeweile'].includes(x.type))) { assert.ok(e.actor && e.reason); clean(e.text); clean(e.reason); }
    const lieb = s.m2Stats.bemerktLieb || 0, laestig = s.m2Stats.bemerktLaestig || 0; assert.ok(lieb + laestig >= 5, 'sowohl liebenswert als auch lästig kommt vor');
    for (const n of s.npcs) for (const [w, ids] of Object.entries(n.kenntMarotte ?? {})) for (const id of Object.keys(ids)) { const o = s.npcs.find((x) => x.name === w); if (o) assert.ok(o.marotten.some((q) => q.id === id), 'bemerkt wurde nur, was es gibt'); }
  }
  assert.ok(states.reduce((a, s) => a + (s.m2Stats.bemerktLieb || 0), 0) > 0 && states.reduce((a, s) => a + (s.m2Stats.bemerktLaestig || 0), 0) > 0);
});

test('Eigenheiten sind stabil: gleiche Startzahl, gleiche Eigenheiten, und sie ändern sich nicht im Lauf der Zeit', () => {
  const x = createState(2), y = createState(2), vorher = JSON.stringify(x.npcs.map((n) => n.marotten)); advance(x, 5 * DAY);
  assert.equal(JSON.stringify(y.npcs.map((n) => n.marotten)), vorher); assert.equal(JSON.stringify(x.npcs.slice(0, 6).map((n) => n.marotten)), JSON.stringify(y.npcs.map((n) => n.marotten)));
});
