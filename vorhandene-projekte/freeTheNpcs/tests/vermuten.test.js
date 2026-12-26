import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { beobachte, beobachteTurn, guess, wahrMag, wahrWille, magWort, vermutScores, vermutTalk, vermutenDaily, vermutenStunde, missvKlaeren, describeVermutung, vermutFehler, MV_PAUSE } from '../src/core/vermuten.js';
import { m2Choice, m2Alt, afterM2 } from '../src/core/talk-mensch2.js';
import { peekRelation } from '../src/core/relations.js';
import { withX } from '../src/core/util.js';
import { emit, causeChain, findEvent } from '../src/core/events.js';
import { runAll, breit, kennzahlen, mean, DAY } from './helpers.js';

const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const clean = (text) => { for (const g of GENDERED) assert.ok(!` ${text} `.includes(g), `Pronomen "${g}" in: ${text}`); };
const npc = (s, name) => s.npcs.find((n) => n.name === name);
const rel = (n, other, d) => Object.assign((n.rel[other] ??= { affection: 0, trust: 30, familiarity: 0, lastContact: null, since: null, milestones: [] }), d);
const turn = (S, L, intent, topic = { kind: 'allgemein' }) => ({ speaker: S, listener: L, intent, topic });

test('Jeder hat Menschenkenntnis (0,1 bis 1) und anfangs keine Vermutungen', () => {
  const s = createState(1);
  for (const n of s.npcs) { assert.ok(n.menschenkenntnis >= 0.1 && n.menschenkenntnis <= 1); assert.deepEqual(n.vermutung, {}); assert.equal(n.missv, null); assert.deepEqual(n.vermutRuf, { wert: 0, sicher: 0 }); }
  assert.ok(new Set(s.npcs.map((n) => n.menschenkenntnis)).size >= 4, 'Menschen unterscheiden sich');
});

test('Eine Vermutung entsteht nur aus Wahrgenommenem: Kompliment hebt, Spott senkt, ohne Wahrnehmung ändern auch echte Zahlen nichts', () => {
  const s = createState(1), a = npc(s, 'Mara'), b = npc(s, 'Jonas'); a.menschenkenntnis = 1;
  withX(s, () => { for (let i = 0; i < 4; i++) beobachteTurn(s, a, b, turn('Jonas', 'Mara', 'kompliment')); });
  const g = guess(a, 'Jonas'); assert.ok(g.mag > 0.4 && g.sicher > 0.2 && g.will === 'gesellschaft'); assert.equal(g.t, s.t);
  const vor = JSON.stringify(a.vermutung); rel(b, 'Mara', { affection: -90 }); s.t += DAY; withX(s, () => vermutenDaily(s, a));
  assert.equal(a.vermutung.Jonas.mag, vor ? JSON.parse(vor).Jonas.mag : 0, 'echte Zahlen von Jonas ändern die Vermutung nicht');
  withX(s, () => { for (let i = 0; i < 6; i++) beobachteTurn(s, a, b, turn('Jonas', 'Mara', 'spott')); }); assert.ok(a.vermutung.Jonas.mag < 0 && a.vermutung.Jonas.will === 'streit');
  withX(s, () => beobachteTurn(s, b, a, turn('Mara', 'Jonas', 'klagen'))); assert.equal(b.vermutung.Mara.will, 'hilfe', 'wer klagt, will Hilfe');
  assert.equal(Object.keys(b.vermutung).includes('Jonas'), false);
});

test('Menschenkenner irren sich weniger: bei gleicher Beobachtung liegt hohe Menschenkenntnis näher an der Wirklichkeit', () => {
  const s = createState(2), a = npc(s, 'Mara'), b = npc(s, 'Jonas'); let hoch = 0, tief = 0; const N = 300;
  withX(s, () => {
    for (let i = 0; i < N; i++) {
      for (const [mk, key] of [[0.95, 'hoch'], [0.1, 'tief']]) {
        a.menschenkenntnis = mk; a.vermutung = {};
        for (let k = 0; k < 4; k++) beobachte(s, a, b, { ton: 1, staerke: 1.3 });
        const f = Math.abs(a.vermutung.Jonas.mag - 0.8); if (key === 'hoch') hoch += f; else tief += f;
      }
    }
  });
  assert.ok(hoch / N < tief / N - 0.1, `hoch ${(hoch / N).toFixed(2)}, tief ${(tief / N).toFixed(2)}`);
});

test('Beobachtet werden auch Einladungen und Absagen, die jemanden betreffen, und sichtbares Tun in der Nähe', () => {
  const s = createState(1), a = npc(s, 'Mara'), b = npc(s, 'Jonas'); a.menschenkenntnis = 1; s.m2Cursor = s.events.at(-1)?.id ?? 0;
  emit(s, { type: 'absage', actor: 'Jonas', about: 'Mara', reason: 'will lieber Ruhe haben', text: 'Jonas sagt Mara ab' });
  emit(s, { type: 'geschenk', actor: 'Otto', about: 'Mara', reason: 'will eine Freude machen', text: 'Otto schenkt Mara etwas' });
  vermutenStunde(s);
  assert.ok(a.vermutung.Jonas.mag < 0 && a.vermutung.Otto.mag > 0.3, 'Absage kränkt, Geschenk freut');
  const c = s.m2Cursor; vermutenStunde(s); assert.equal(s.m2Cursor, c);
  b.arrived = true; b.action = 'work'; a.action = 'work'; a.arrived = true; b.x = a.x + 20; b.y = a.y; vermutenStunde(s);
  assert.equal(a.vermutung.Jonas.will, 'arbeit'); a.action = 'sleep'; b.action = 'relax'; vermutenStunde(s); assert.equal(a.vermutung.Jonas.will, 'arbeit', 'Schlafende sehen nichts');
});

test('Verhalten folgt der Vermutung, nicht der Wahrheit: wer Abneigung glaubt, geht aus dem Weg oder versöhnt sich', () => {
  const s = createState(1), a = npc(s, 'Mara'), b = npc(s, 'Jonas'); rel(b, 'Mara', { affection: 50 }); // in Wahrheit mag Jonas Mara sehr
  a.vermutung.Jonas = { mag: -0.7, will: 'streit', sicher: 0.7, t: s.t }; b.arrived = true; b.action = 'social'; a.action = 'relax'; a.arrived = true;
  const sc = { social: 0.6, relax: 0.5 }; assert.ok(vermutScores(s, a, sc) && sc.social < 0.5 && sc.relax === 0.5, 'geht dem anderen aus dem Weg');
  const t = { entschuldigung: 0, plaudern: 0.3, kompliment: 0.4 }; rel(a, 'Jonas', { affection: 40 }); vermutTalk(s, a, b, t); assert.ok(t.entschuldigung >= 0.5, 'will es wieder gutmachen');
  rel(a, 'Jonas', { affection: 0 }); const u = { entschuldigung: 0, plaudern: 0.3, kompliment: 0.4 }; vermutTalk(s, a, b, u); assert.equal(u.entschuldigung, 0); assert.equal(u.kompliment, 0); assert.ok(u.plaudern < 0.3);
  a.vermutung.Jonas = { mag: 0.5, will: 'streit', sicher: 0.7, t: s.t }; const v = { social: 0.6 }; assert.equal(vermutScores(s, a, v), false);
  a.vermutung.Jonas = { mag: -0.7, will: 'streit', sicher: 0.1, t: s.t }; const w = { social: 0.6 }; assert.equal(vermutScores(s, a, w), false, 'unsichere Vermutung ändert nichts');
});

test('Wer glaubt, jemand brauche Hilfe, bietet sie an: bei echter Not hilft es, sonst bleibt es eine nette Geste und die Vermutung wird berichtigt', () => {
  const s = createState(1), a = npc(s, 'Otto'), b = npc(s, 'Mara'); rel(a, 'Mara', { affection: 40 }); a.vermutung.Mara = { mag: 0.3, will: 'hilfe', sicher: 0.6, t: s.t };
  let c = null; for (let i = 0; i < 60 && !c; i++) { const x = m2Choice(s, a, b, 'plaudern'); if (x?.topic.kind === 'hilfe') c = x; }
  assert.ok(c && c.reason.includes('Hilfe')); const text = m2Alt(s, a, b, c.topic); assert.ok(text.includes('Hilfe') && text.includes('Mara')); clean(text); clean(c.reason);
  b.needs.hunger = 10; b.money = 3; const h0 = b.needs.hunger, r0 = peekRelation(b.rel, 'Otto').affection;
  assert.equal(wahrWille(s, b, a), 'hilfe'); afterM2(s, { event: null, who: ['Otto', 'Mara'], turns: [turn('Otto', 'Mara', 'plaudern', c.topic)] });
  assert.ok(b.needs.hunger > h0 && peekRelation(b.rel, 'Otto').affection > r0 && s.m2Stats.hilfeRichtig === 1);
  b.needs = { hunger: 90, energy: 90, social: 90, fun: 90 }; b.money = 80; b.action = 'work'; a.vermutung.Mara = { mag: 0.3, will: 'hilfe', sicher: 0.6, t: s.t };
  afterM2(s, { event: null, who: ['Otto', 'Mara'], turns: [turn('Otto', 'Mara', 'plaudern', { kind: 'hilfe' })] });
  assert.equal(a.vermutung.Mara.will, 'nichts'); assert.ok(a.vermutung.Mara.sicher < 0.5 && s.m2Stats.hilfeUmsonst === 1);
});

test('Missverständnis: ein starker Irrtum führt zur Tat (Ereignis), ein Gespräch klärt ihn; beide erinnern sich, die Beziehung erholt sich', () => {
  const s = createState(1), a = npc(s, 'Mara'), b = npc(s, 'Jonas'); a.age = b.age = 30; rel(b, 'Mara', { affection: 40 }); rel(a, 'Jonas', { affection: 35 });
  for (const o of s.npcs) if (o !== a) delete a.vermutung[o.name];
  a.vermutung.Jonas = { mag: -0.8, will: 'streit', sicher: 0.8, t: s.t }; a.m2.mvAt = -Infinity; assert.ok(wahrMag(s, b, a) > 0.5, 'in Wahrheit mag Jonas Mara');
  for (let i = 0; i < 40 && !a.missv; i++) { s.t += DAY; withX(s, () => vermutenDaily(s, a)); a.vermutung.Jonas.sicher = 0.8; a.vermutung.Jonas.mag = -0.8; a.m2.mvAt = -Infinity; }
  assert.ok(a.missv && a.missv.mit === 'Jonas'); const ev = findEvent(s, a.missv.event);
  assert.equal(ev.type, 'missverstaendnis'); assert.equal(ev.actor, 'Mara'); assert.equal(ev.about, 'Jonas'); assert.ok(ev.reason.includes('für unbeliebt')); clean(ev.reason); clean(ev.text);
  assert.equal(a.missv.art, 'ausbuegeln', 'wer den anderen mag, will es einrenken'); assert.equal(s.m2Stats.missverstaendnis, 1);
  const sc = { social: 0.3, relax: 0.2 }; b.arrived = true; b.action = 'social'; vermutScores(s, a, sc); assert.ok(sc.social > 0.6, 'sucht den anderen auf');
  // Das Gespräch klärt auf: der andere spricht an (rueckzug), oder die Person selbst (klaerung)
  const c = m2Choice(s, a, b, 'entschuldigung'); void c;
  let topic = null; for (let i = 0; i < 60 && !topic; i++) { const x = m2Choice(s, a, b, 'plaudern'); if (x?.topic.kind === 'klaerung') topic = x.topic; }
  assert.ok(topic); assert.ok(m2Alt(s, a, b, topic).includes('Jonas')); clean(m2Alt(s, a, b, topic));
  const ra = peekRelation(a.rel, 'Jonas').affection, rb = peekRelation(b.rel, 'Mara').affection;
  afterM2(s, { event: null, who: ['Mara', 'Jonas'], turns: [turn('Mara', 'Jonas', 'plaudern', topic)] });
  assert.equal(a.missv, null); const kl = s.events.find((e) => e.type === 'klaerung'); assert.ok(kl && kl.cause === ev.id && causeChain(s, kl.id).length === 2); clean(kl.reason);
  assert.ok(peekRelation(a.rel, 'Jonas').affection > ra && peekRelation(b.rel, 'Mara').affection > rb, 'Beziehung erholt sich');
  assert.ok(a.mem.episodes.some((e) => e.kind === 'missverstaendnis' && e.event === kl.id) && b.mem.episodes.some((e) => e.kind === 'missverstaendnis' && e.event === kl.id), 'beide erinnern sich');
  assert.ok(a.vermutung.Jonas.mag > 0.3, 'die Vermutung ist berichtigt'); assert.equal(s.m2Stats.klaerung, 1);
  // frühestens nach der Pause wieder
  a.m2.mvAt = ev.t;
  a.vermutung.Jonas = { mag: -0.8, will: 'streit', sicher: 0.8, t: s.t }; for (let i = 0; i < 3; i++) { s.t += DAY; withX(s, () => vermutenDaily(s, a)); } assert.equal(a.missv, null, `Pause ${MV_PAUSE / DAY} Tage`);
});

test('Stimmt die Vermutung, gibt es kein Missverständnis', () => {
  const s = createState(1), a = npc(s, 'Mara'), b = npc(s, 'Jonas'); a.age = b.age = 30; rel(b, 'Mara', { affection: -40 });
  a.vermutung.Jonas = { mag: -0.8, will: 'streit', sicher: 0.8, t: s.t }; for (let i = 0; i < 30; i++) { s.t += DAY; a.m2.mvAt = -Infinity; a.vermutung.Jonas.sicher = 0.8; a.vermutung.Jonas.mag = -0.8; withX(s, () => vermutenDaily(s, a)); }
  assert.equal(a.missv, null); assert.equal(s.m2Stats.missverstaendnis ?? 0, 0);
});

test('Ruf in den eigenen Augen: Wer glaubt, nicht gemocht zu werden, glaubt es auch von den anderen; Verlegenheit, wenn man Gerede vermutet oder Tratsch hört', () => {
  const s = createState(1), a = npc(s, 'Mara'), b = npc(s, 'Jonas'), c = npc(s, 'Otto');
  a.vermutung = { Jonas: { mag: -0.6, will: 'nichts', sicher: 0.8, t: 0 }, Otto: { mag: -0.4, will: 'nichts', sicher: 0.6, t: 0 } }; withX(s, () => vermutenDaily(s, a));
  assert.ok(a.vermutRuf.wert < -0.3 && a.vermutRuf.sicher > 0.3);
  c.vermutRuf = { wert: -0.5, sicher: 0.8 }; for (const x of [a, b, c]) { x.arrived = true; x.action = 'social'; x.x = 400; x.y = 300; }
  b.vermutRuf = { wert: 0, sicher: 0 }; for (let i = 0; i < 60 && !c.peinlich; i++) afterM2(s, { event: null, who: ['Mara', 'Jonas'], turns: [turn('Mara', 'Jonas', 'plaudern')] });
  assert.ok(c.peinlich, 'Otto glaubt, es werde über die eigene Person geredet'); const ev = s.events.find((e) => e.type === 'peinlich' && e.actor === 'Otto'); assert.ok(ev.reason.includes('über die eigene Person reden')); clean(ev.reason);
  const d = createState(2), p = npc(d, 'Bertram'), q = npc(d, 'Ilka'), r = npc(d, 'Selin'); r.menschenkenntnis = 1; for (const x of [p, q, r]) { x.arrived = true; x.action = 'social'; x.x = 400; x.y = 300; }
  const tp = { kind: 'person', about: 'Selin', feeling: -30, sign: -1 }; let hoerte = false;
  for (let i = 0; i < 40 && !hoerte; i++) { afterM2(d, { event: null, who: ['Bertram', 'Ilka'], turns: [turn('Bertram', 'Ilka', 'geruecht', tp)] }); hoerte = !!r.peinlich; }
  assert.ok(hoerte && r.vermutung.Bertram.mag < 0 && d.m2Stats.belauscht >= 1, 'wer Lästerei hört, hält den Lästerer für abgeneigt und ist peinlich berührt');
});

test('Der Inspektor zeigt je bekannter Person, was geglaubt wird und was tatsächlich stimmt', () => {
  const s = createState(1), a = npc(s, 'Mara'), b = npc(s, 'Jonas'); rel(b, 'Mara', { affection: 25 }); b.action = 'work';
  a.vermutung.Jonas = { mag: -0.4, will: 'ruhe', sicher: 0.5, t: s.t };
  const lines = describeVermutung(s, a), l = lines.find((x) => x.startsWith('Jonas'));
  assert.ok(l.includes('glaubt: mag mich nicht besonders') && l.includes('will Ruhe haben') && l.includes('50 % sicher') && l.includes('tatsächlich: mag mich, will arbeiten'), l); clean(l);
  assert.ok(lines.some((x) => x.startsWith('Glaubt, im Dorf')) && lines.some((x) => x.startsWith('Menschenkenntnis'))); lines.forEach(clean);
  assert.equal(magWort(0.8), 'schätzt mich sehr'); assert.equal(magWort(-0.9), 'kann mich nicht leiden');
});

test('Gleiche Startzahl, gleiche Vermutungen', () => {
  const x = createState(4), y = createState(4); advance(x, 10 * DAY); advance(y, 10 * DAY);
  assert.deepEqual(x.npcs.map((n) => [n.vermutung, n.menschenkenntnis, n.missv, n.vermutRuf]), y.npcs.map((n) => [n.vermutung, n.menschenkenntnis, n.missv, n.vermutRuf]));
});

test('Bilanz über sechs Startzahlen und 90 Tage: Vermutungen sind besser als Raten, aber nicht fehlerfrei; Menschenkenner liegen näher dran; Missverständnisse selten und geklärt', () => {
  const states = runAll(90), alle = [];
  let mitMissv = 0;
  console.log('Missverständnisse je Startzahl (Ereignisse/geklärt):', states.map((s) => `${s.events.filter((e) => e.type === 'missverstaendnis').length}/${s.events.filter((e) => e.type === 'klaerung').length}`).join('  '));
  for (const s of states) {
    alle.push(...vermutFehler(s).map((f) => ({ ...f, wahr: 0 })));
    const m = s.events.filter((e) => e.type === 'missverstaendnis'), k = s.events.filter((e) => e.type === 'klaerung');
    const kz = kennzahlen(s.seed, 90), mz = kz.ev.missverstaendnis ?? 0; // über den ganzen Lauf gezählt, nicht nur die behaltenen
    assert.ok(mz <= 15, `Missverständnisse ${mz}`); assert.ok((kz.ev.klaerung ?? 0) <= mz); assert.ok(m.length <= mz && k.length <= m.length);
    for (const e of m) { assert.ok(e.actor && e.about && e.reason); clean(e.text); clean(e.reason); }
    for (const e of k) { assert.ok(e.cause != null && findEvent(s, e.cause)?.type === 'missverstaendnis' || e.cause == null); clean(e.text); }
    assert.ok(s.npcs.every((n) => !n.vermutung || Object.values(n.vermutung).every((g) => g.mag >= -1 && g.mag <= 1 && g.sicher >= 0 && g.sicher <= 1)));
    assert.ok(s.m2Stats.thema.wetter >= 10, 'die neuen Gesprächsthemen kommen vor');
  }
  assert.ok(states.reduce((a, s) => a + (s.m2Stats.thema.laune || 0), 0) >= 6 && states.reduce((a, s) => a + (s.m2Stats.thema.klaerung || 0), 0) >= 1, 'Launen und Aussprachen kommen zur Sprache');
  // Missverständnisse kommen vor: vorher „in mindestens 3 von 6“, jetzt derselbe Anteil (die Hälfte) über den breiten Satz, über den ganzen Lauf gezählt.
  // Gemessen (BREIT, 90 Tage): in 24 von 24 Dörfern, 1 bis 5 je Dorf, Mittel 2,6 ± 0,3 (Jahreslauf aus: 20 von 24, Mittel 2,6).
  const missv = breit(90).map((k) => k.ev.missverstaendnis ?? 0); mitMissv = missv.filter((x) => x >= 1).length;
  assert.ok(mitMissv >= missv.length / 2, `Missverständnisse in ${mitMissv} von ${missv.length} Startzahlen: ${missv}`);
  assert.ok(alle.length >= 100, `${alle.length} Vermutungen`);
  // Zufälliges Raten (gleichverteilt in -1..1): erwarteter Fehler zu jeder wahren Zuneigung a ist (1 + a²) / 2
  const wahre = []; for (const s of states) for (const n of s.npcs) for (const [name, g] of Object.entries(n.vermutung ?? {})) { const X = s.npcs.find((o) => o.name === name); if (X && g.sicher > 0.2) wahre.push(wahrMag(s, X, n)); }
  const fehler = mean(alle.map((f) => f.fehler)), raten = mean(wahre.map((a) => (1 + a * a) / 2));
  const hoch = alle.filter((f) => f.mk >= 0.7), tief = alle.filter((f) => f.mk < 0.4);
  console.log(`Vermutungen: Fehler ${fehler.toFixed(2)} (Raten ${raten.toFixed(2)}); Menschenkenner ${mean(hoch.map((f) => f.fehler)).toFixed(2)} (${hoch.length}), Unkundige ${mean(tief.map((f) => f.fehler)).toFixed(2)} (${tief.length})`);
  assert.ok(fehler > 0.05, `Fehler ${fehler}`); assert.ok(fehler < 0.75 * raten, `Fehler ${fehler.toFixed(2)} gegen Raten ${raten.toFixed(2)}`);
  // Der Unterschied zwischen Menschenkennern und Unkundigen (gemessen über 24 Startzahlen: Fehler 0,31 gegen 0,40) ist kleiner als die Streuung zwischen einzelnen Bewohnern,
  // denn Menschenkenntnis gehört jedem Bewohner fest. Über sechs Dörfer kippt der Vergleich in etwa 5 von 100 Fällen, über zwölf in etwa 1 von 1000 (Neuziehen aus 24 Startzahlen): deshalb zwölf.
  const alle12 = []; for (const s of runAll(90, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])) alle12.push(...vermutFehler(s));
  const hoch12 = alle12.filter((f) => f.mk >= 0.7), tief12 = alle12.filter((f) => f.mk < 0.4);
  assert.ok(hoch12.length >= 20 && tief12.length >= 20); assert.ok(mean(hoch12.map((f) => f.fehler)) < mean(tief12.map((f) => f.fehler)), `höhere Menschenkenntnis, geringerer Fehler: ${mean(hoch12.map((f) => f.fehler)).toFixed(2)} gegen ${mean(tief12.map((f) => f.fehler)).toFixed(2)}`);
});

test('Vermutungen über Gegangene werden nachts vergessen, Lebende und du bleiben', () => {
  const s = createState(1), n = s.npcs[0];
  n.vermutung.Ghost = { mag: 0, will: 'nichts', sicher: 0.5, t: 0 }; n.vermutung.Du = { mag: 0.2, will: 'nichts', sicher: 0.5, t: 0 }; n.vermutung[s.npcs[1].name] = { mag: 0, will: 'nichts', sicher: 0.5, t: 0 };
  withX(s, () => vermutenDaily(s, n));
  assert.ok(!('Ghost' in n.vermutung) && 'Du' in n.vermutung && s.npcs[1].name in n.vermutung);
});
