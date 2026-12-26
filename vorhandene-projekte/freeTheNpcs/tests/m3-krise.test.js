// Menschlicher, Teil 3, Trauer und Krisen: Tod, Trennung, Jobverlust und schwere Krankheit lösen Phasen aus (Schock, Rückzug, Rückkehr), die durchlaufen
// und enden; Beistand verkürzt, Alleinsein verlängert; Essen und Schlafen bleiben gesichert; andere merken es und stehen bei.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { emit } from '../src/core/events.js';
import { sterben } from '../src/core/abschied.js';
import { adjust } from '../src/core/relations.js';
import { menschlich3Daily, m3Nutzen, describeM3 } from '../src/core/menschlich3.js';
import { beginne, beistehen, krisenFaktor, MAX_TAGE, PHASEN } from '../src/core/m3-krise.js';
import { m3Choice, m3Scores } from '../src/core/m3-talk.js';
import { mx3 } from '../src/core/m3-basis.js';
import { DAY } from './helpers.js';

const npc = (s, name) => s.npcs.find((n) => n.name === name);
const welt = (seed = 1) => { const s = createState(seed); advance(s, DAY); return s; };
// Tage, bis die Krise vorbei ist (ohne die Welt weiterlaufen zu lassen); vorher jeden Tag tut `taeglich` etwas
function bisEnde(s, n, taeglich = () => {}) {
  const phasen = [n.m3.krise.phase]; let tage = 0;
  while (n.m3.krise && tage < 40) { taeglich(s, tage); s.t += DAY; menschlich3Daily(s); tage++; if (n.m3.krise && phasen.at(-1) !== n.m3.krise.phase) phasen.push(n.m3.krise.phase); }
  return { tage, phasen };
}

test('Tod eines Nahestehenden: Schock, Rückzug, Rückkehr laufen durch und enden; jede Stufe hat Ereignis mit Ursache', () => {
  const s = welt(); const jonas = npc(s, 'Jonas'), selin = npc(s, 'Selin');
  adjust(jonas.rel, 'Selin', { affection: 80, familiarity: 70, trust: 70 }, s.t);
  const tod = sterben(s, selin); menschlich3Daily(s);
  const k = jonas.m3.krise; assert.ok(k, 'Krise'); assert.equal(k.art, 'tod'); assert.equal(k.who, 'Selin'); assert.equal(k.phase, 'schock'); assert.ok(k.stufe >= 0.4);
  const start = s.events.find((e) => e.id === k.event); assert.equal(start.type, 'krise'); assert.equal(start.cause, tod); assert.equal(start.actor, 'Jonas');
  assert.ok(jonas.feelings.trauer > 20);
  const { tage, phasen } = bisEnde(s, jonas);
  assert.deepEqual(phasen, PHASEN, 'alle drei Phasen'); assert.ok(tage <= MAX_TAGE + 1 && tage >= 5, `${tage} Tage`);
  assert.equal(jonas.m3.krise, null); assert.equal(jonas.m3.krisen.at(-1).art, 'tod');
  const ev = s.events.filter((e) => ['krise-phase', 'krise-vorbei'].includes(e.type) && e.actor === 'Jonas'); assert.equal(ev.length, 3);
  for (const e of ev) { assert.equal(e.cause, k.event); assert.ok(e.reason); }
  assert.ok(jonas.mem.episodes.some((e) => e.kind === 'krisenende'));
  // wer dem Verstorbenen kaum nahestand, gerät nicht in eine Krise
  assert.equal(npc(s, 'Bertram').m3.krise, null);
});

test('Trennung, Jobverlust und schwere Krankheit lösen Krisen aus, die Verlassene stärker trifft als die, die sich trennen', () => {
  const s = welt(2); const mara = npc(s, 'Mara'), jonas = npc(s, 'Jonas'), otto = npc(s, 'Otto'), ilka = npc(s, 'Ilka');
  emit(s, { type: 'trennung', actor: 'Mara', about: 'Jonas', reason: 'hat sich auseinandergelebt', text: 'Mara trennt sich von Jonas' });
  emit(s, { type: 'kuendigung', actor: 'Otto', reason: 'hat genug', text: 'Otto kündigt' });
  ilka.gesund.krank = { seit: s.t, art: 'Fieber', schwere: 3, rest: 5, pflege: 0, pfleger: null, event: null };
  menschlich3Daily(s);
  assert.equal(jonas.m3.krise.art, 'trennung'); assert.equal(mara.m3.krise.art, 'trennung'); assert.ok(jonas.m3.krise.stufe > mara.m3.krise.stufe);
  assert.equal(otto.m3.krise.art, 'jobverlust'); assert.equal(ilka.m3.krise.art, 'krankheit');
  // eine Erkältung ist keine Krise
  const t = welt(3); npc(t, 'Mara').gesund.krank = { seit: t.t, art: 'Erkältung', schwere: 1, rest: 2, pflege: 0, pfleger: null, event: null }; menschlich3Daily(t); assert.equal(npc(t, 'Mara').m3.krise, null);
});

test('Wirkung: Krise dämpft Geselligkeit, Arbeit und Freizeit, aber nie Essen und Schlafen; bei Not gibt es keine Dämpfung', () => {
  const s = welt(); const n = npc(s, 'Jonas'); n.m3.praegung = null; beginne(s, n, 'tod', 0.9, { who: 'Selin' });
  const basis = () => ({ eat: 0.6, sleep: 0.7, work: 0.5, social: 0.5, relax: 0.4, hobby: 0.4, wander: 0.08, greet: 0 });
  n.needs.hunger = 70; n.needs.energy = 70;
  const s1 = basis(); m3Nutzen(s, n, s1); assert.ok(s1.social < 0.35 && s1.work < 0.4 && s1.relax < 0.35 && s1.hobby < 0.35, JSON.stringify(s1)); assert.equal(s1.eat, 0.6); assert.equal(s1.sleep, 0.7); assert.equal(s1.wander, 0.08);
  n.needs.hunger = 20; const s2 = basis(); m3Nutzen(s, n, s2); assert.equal(s2.social, 0.5); assert.equal(s2.work, 0.5); assert.equal(krisenFaktor(n), null);
  n.needs.hunger = 70; n.m3.krise.phase = 'rueckkehr'; n.m3.krise.rest = 1; const s3 = basis(); m3Nutzen(s, n, s3); assert.ok(s3.social > s1.social, 'in der Rückkehr kommt die Geselligkeit zurück');
  // Gespräche: wer trauert, klagt eher und plaudert weniger
  const m = welt(); const a = npc(m, 'Jonas'), b = npc(m, 'Mara'); const x = () => ({ plaudern: 0.4, klagen: 0.1, spott: 0.2, kompliment: 0.3, frage: 0.2, geruecht: 0, erinnerung: 0, entschuldigung: 0, ueberzeugen: 0 });
  const v0 = x(); m3Scores(m, a, b, v0); beginne(m, a, 'tod', 0.9, { who: 'Selin' }); a.m3.krise.phase = 'rueckzug'; const v1 = x(); m3Scores(m, a, b, v1);
  assert.ok(v1.klagen > v0.klagen && v1.plaudern < v0.plaudern && v1.spott < v0.spott);
});

test('Beistand verkürzt, Alleinsein verlängert (gleiche Krise, gleiche Welt)', () => {
  const lauf = (mitBeistand) => {
    const s = welt(); const n = npc(s, 'Jonas'), h = npc(s, 'Mara'); adjust(h.rel, n.name, { affection: 60 }, s.t);
    beginne(s, n, 'trennung', 0.8, { who: 'Selin' });
    const r = bisEnde(s, n, () => { if (mitBeistand && n.m3.krise?.phase !== 'rueckkehr') beistehen(s, h, n, 'test'); });
    return { ...r, allein: n.m3.krisen.at(-1).allein, beistand: n.m3.krisen.at(-1).beistand };
  };
  const mit = lauf(true), ohne = lauf(false);
  assert.ok(mit.tage < ohne.tage, `mit Beistand ${mit.tage} Tage, allein ${ohne.tage}`); assert.ok(ohne.allein >= 2 && mit.allein === 0 && mit.beistand >= 2);
  assert.ok(ohne.tage <= MAX_TAGE + 1, 'auch allein endet die Krise');
});

test('Beistand hat Ereignis mit Ursache (die Krise), Gründe und Erinnerungen auf beiden Seiten', () => {
  const s = welt(); const n = npc(s, 'Jonas'), h = npc(s, 'Mara'); adjust(h.rel, n.name, { affection: 60 }, s.t);
  beginne(s, n, 'tod', 0.9, { who: 'Selin' }); const id = beistehen(s, h, n, 'test');
  const e = s.events.find((x) => x.id === id); assert.equal(e.type, 'beistand'); assert.equal(e.actor, 'Mara'); assert.equal(e.about, 'Jonas'); assert.equal(e.cause, n.m3.krise.event); assert.match(e.reason, /merkt|mag/);
  assert.ok(n.mem.episodes.some((x) => x.kind === 'beistand' && x.who.includes('Mara'))); assert.ok(h.mem.episodes.some((x) => x.kind === 'beistand' && x.who.includes('Jonas')));
  assert.ok(n.rel.Mara.affection > 0 && describeM3(s, n).some((z) => z.includes('Beistand')));
});

test('Andere merken es: Im Gespräch spricht ein Freund die Krise an, der Leidende vertraut sich an; im Dorfleben kommen Besuche vor', () => {
  const s = welt(); const a = npc(s, 'Jonas'), b = npc(s, 'Mara'); for (const [x, y] of [[a, b], [b, a]]) adjust(x.rel, y.name, { affection: 50, familiarity: 50 }, s.t);
  beginne(s, b, 'tod', 0.9, { who: 'Selin' });
  let t1 = null; for (let i = 0; i < 40 && !t1; i++) { a.m3.beistandAt = {}; const c = m3Choice(s, a, b, 'frage'); if (c?.topic.kind === 'beistand') t1 = c; }
  assert.ok(t1 && t1.reason.includes('beistehen'), 'Freund spricht an');
  let t2 = null; for (let i = 0; i < 40 && !t2; i++) { b.m3.krisenAt = {}; const c = m3Choice(s, b, a, 'klagen'); if (c?.topic.kind === 'krise') t2 = c; }
  assert.ok(t2, 'Leidender vertraut sich an');
  let besuche = 0;
  for (const seed of [1, 2, 3]) {
    const w = welt(seed); const x = npc(w, 'Mara'); for (const o of w.npcs) if (o !== x) adjust(o.rel, 'Mara', { affection: 45, familiarity: 45 }, w.t); beginne(w, x, 'tod', 0.9, { who: 'Selin' }); advance(w, 6 * DAY);
    besuche += w.events.filter((e) => e.type === 'beistand' && e.about === 'Mara' && e.cause === x.m3.krise?.event).length;
  }
  assert.ok(besuche >= 2, `Beistand im Dorfleben: ${besuche}`);
});

test('Nie Dauerstillstand: in der Krise essen und schlafen die Bewohner weiter; die Krise endet binnen 20 Tagen', () => {
  const s = welt(); const n = npc(s, 'Jonas'); beginne(s, n, 'tod', 1, { who: 'Selin' });
  const taten = {}; let minHunger = 100, minEnergie = 100, h = 0;
  for (; h < 21 * 24 && n.m3.krise; h++) { advance(s, 60); taten[n.action] = (taten[n.action] ?? 0) + 1; minHunger = Math.min(minHunger, n.needs.hunger); minEnergie = Math.min(minEnergie, n.needs.energy); }
  assert.ok(!n.m3.krise, `Krise endete nach ${(h / 24).toFixed(1)} Tagen`); assert.ok(h / 24 <= MAX_TAGE);
  assert.ok((taten.eat ?? 0) >= h / 24 * 0.5 && (taten.sleep ?? 0) >= h / 24 * 5, JSON.stringify(taten));
  assert.ok(minHunger > 3 && minEnergie > 3, `Not: Hunger ${minHunger.toFixed(1)}, Energie ${minEnergie.toFixed(1)}`);
  assert.ok(Object.keys(taten).length >= 4, 'weiterhin abwechslungsreich: ' + JSON.stringify(taten));
});

test('Kinder geraten in keine Krise (sie werden durch Verlust nur geprägt); Stärke unter der Schwelle löst nichts aus', () => {
  const s = welt(); const n = npc(s, 'Mara');
  assert.equal(beginne(s, n, 'tod', 0.2, { who: 'X' }), null); n.age = 10; assert.equal(beginne(s, n, 'tod', 0.9, { who: 'X' }), null);
  const m = mx3(s, () => 1); assert.equal(m, 1);
});
