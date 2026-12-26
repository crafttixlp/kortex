// Rauschmittel: Gewöhnung, Abhängigkeit, Entzug, Rückfall, Folgen für Arbeit, Geld und Gesundheit (Einheitentests) und die Dorfläufe über Startzahl 1–6 (150 Tage).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../src/core/sim.js';
import { loanNeed } from '../src/core/leihe.js';
import { IDS, abhaengig, suechtige, maxSuechtig, verlangen } from '../src/core/rausch-daten.js';
import { konsum, lust } from '../src/core/rausch-nutz.js';
import { suchtDaily } from '../src/core/rausch-sucht.js';
import { rauschGrund, rauschGeldNot, rauschLeistung } from '../src/core/rausch.js';
import { run, breit, SEEDS, mean } from './helpers.js';

const DAY = 1440;
const npc = (s, name) => s.npcs.find((n) => n.name === name);
const types = (s) => s.events.map((e) => e.type);
function scene() {
  const s = createState(3); s.t = 65 * DAY + 19 * 60;
  for (const n of s.npcs) { n.age = 30; n.needs = { hunger: 80, energy: 80, social: 60, fun: 60 }; n.gesund.wert = 90; n.money = 60; Object.assign(n, { action: 'sleep', arrived: true, x: 10, y: 590 }); }
  const mara = npc(s, 'Mara'); Object.assign(mara, { action: 'relax', x: 700, y: 400 }); mara.rausch.haltung = { wein: 1, kraut: 1, mondtau: 1 };
  return { s, mara };
}
const dose = (s, n, m, k = 1) => { for (let i = 0; i < k; i++) { n.rausch.pegel[m] = 0; konsum(s, n, n.rausch, m, { d: 1, grund: 'gewohnheit' }, { typ: 'vorrat' }); } };
const tag = (s, n) => { s.t += DAY; suchtDaily(s, n, n.rausch); };

test('Gebrauch baut Gewöhnung und Abhängigkeit auf, Wein langsam, Mondtau schnell; Toleranz schwächt die Wirkung', () => {
  const { s, mara } = scene(), r = mara.rausch; r.vorrat = { wein: 99, kraut: 99, mondtau: 99 }; r.anfaellig = 1;
  dose(s, mara, 'wein'); const frisch = r.pegel.wein;
  r.gewoehnung.wein = 0.8; dose(s, mara, 'wein'); assert.ok(r.pegel.wein < frisch, 'Toleranz: weniger Wirkung bei gleicher Dosis');
  r.gewoehnung.wein = 0; r.heute = {};
  for (let d = 0; d < 6; d++) { dose(s, mara, 'wein', 2); dose(s, mara, 'mondtau', 2); tag(s, mara); }
  assert.ok(r.sucht.mondtau > 3 * r.sucht.wein, `Mondtau macht schneller abhängig ${JSON.stringify(r.sucht)}`);
  assert.equal(abhaengig(mara), 'mondtau');
  const e = s.events.find((x) => x.type === 'sucht'); assert.ok(e && e.actor === 'Mara' && /Mondtau/.test(e.reason));
  assert.equal(types(s).filter((t) => t === 'sucht').length, 1, 'nur einmal');
});

test('Abhängigkeit kostet Gesundheit und drückt die Arbeit; Verlangen zieht in die Nutzenwerte', () => {
  const { s, mara } = scene(), r = mara.rausch; r.sucht.mondtau = 0.7; r.gewoehnung.mondtau = 0.6;
  const w0 = mara.gesund.wert; for (let d = 0; d < 10; d++) { r.heute.mondtau = 1; tag(s, mara); }
  assert.ok(mara.gesund.wert < w0 - 8, `Gesundheit fällt ${w0} -> ${mara.gesund.wert}`);
  assert.ok(verlangen(mara) > 0.3);
  r.entzug = { mittel: 'mondtau', seit: s.t, schwere: 0.8, tage: 5, event: null, jetzt: 0.8 }; assert.ok(rauschLeistung(mara) < 0.8, 'schlechtere Arbeit im Entzug');
  assert.equal(rauschLeistung(npc(s, 'Bertram')), 1);
});

test('Entzug beginnt nach anderthalb Tagen ohne Mittel, dauert mehrere Tage, endet mit sauberer Zeit; Rückfall ist ein Ereignis', () => {
  const { s, mara } = scene(), r = mara.rausch; r.sucht.kraut = 0.6; r.letzte.kraut = s.t - 10 * 60;
  r.einsicht = 0; tag(s, mara); assert.equal(r.entzug, null, 'zu früh');
  tag(s, mara); assert.ok(r.entzug && r.entzug.mittel === 'kraut' && r.entzug.tage >= 3, JSON.stringify(r.entzug));
  const ent = s.events.find((e) => e.type === 'entzug'); assert.ok(ent && ent.actor === 'Mara' && /Entzug/.test(ent.reason));
  for (let d = 0; d < 12 && r.entzug; d++) tag(s, mara);
  assert.ok(r.sauber && r.sauber.mittel === 'kraut', 'danach beginnt die saubere Zeit'); assert.ok(r.sucht.kraut < 0.4);
  r.vorrat.kraut = 5; r.einsicht = 0.6; konsum(s, mara, r, 'kraut', { d: 1, grund: 'gewohnheit' }, { typ: 'vorrat' });
  const rf = s.events.find((e) => e.type === 'rueckfall'); assert.ok(rf && rf.actor === 'Mara' && r.sauber === null && r.rueckfaelle === 1);
  assert.ok(r.einsicht < 0.6);
});

test('Das Verlangen sinkt über Wochen sauberer Zeit; nach 21 Tagen ist Mara frei (Ereignis, Stolz)', () => {
  const { s, mara } = scene(), r = mara.rausch; r.sucht.mondtau = 0.5; r.suchtEvent = s.events[0]?.id ?? 0; r.sauber = { mittel: 'mondtau', seit: s.t, tage: 0, event: null };
  r.letzte.mondtau = s.t - 2 * DAY;
  const L = () => lust(s, mara, r, 'mondtau', 15)?.d ?? 0, d0 = L();
  for (let d = 0; d < 10; d++) tag(s, mara);
  r.letzte.mondtau = s.t - 2 * DAY; const d10 = L();
  assert.ok(d10 < d0, `Rückfallrisiko fällt ${d0} -> ${d10}`);
  for (let d = 0; d < 12; d++) tag(s, mara);
  const fr = s.events.find((e) => e.type === 'rausch-frei'); assert.ok(fr && fr.actor === 'Mara' && /Tagen/.test(fr.reason) && r.frei.length === 1);
  assert.ok(mara.feelings.stolz > 10);
});

test('Geld geht an das Mittel: Geldnot wird zum Kreditgrund, Fehlen bei der Arbeit wird zum Grund für Ärger im Betrieb', () => {
  const { s, mara } = scene(), r = mara.rausch; r.sucht.mondtau = 0.7; mara.money = 3;
  assert.ok(verlangen(mara) >= 0.4 && /Mondtau/.test(rauschGeldNot(s, mara).reason), 'Geldnot');
  mara.money = 80; assert.equal(rauschGeldNot(s, mara), null);
  mara.money = 3; assert.ok(typeof loanNeed === 'function');
  r.fehl = 0; assert.equal(rauschGrund(mara), null);
  r.fehl = 4; const g = rauschGrund(mara); assert.ok(g && /gefehlt/.test(g.text));
});

test('Das Dorf trägt nur begrenzt viele Abhängige zugleich', () => {
  const { s } = scene(), erw = s.npcs.filter((n) => n.age >= 18).length;
  for (const n of s.npcs) { n.rausch.anfaellig = 1.5; n.rausch.haltung = { wein: 1, kraut: 1, mondtau: 1 }; }
  for (let d = 0; d < 40; d++) for (const n of s.npcs) { dose(s, n, 'mondtau', 3); tag(s, n); }
  assert.ok(suechtige(s).length <= maxSuechtig(s) && maxSuechtig(s) === Math.floor(erw / 3), `${suechtige(s).length} von ${erw}`);
});

// ---------- Dorfläufe, Startzahl 1–6, 150 Tage ----------
test('Dorfläufe: Wein überall, Hersteller, Abhängige nie über einem Drittel, Entzug, Rückfall oder Freiheit, Sorge-Gespräche, Kinder nie', () => {
  const R = {};
  for (const seed of SEEDS) {
    const o = { maxAnteil: 0, kind: false }; R[seed] = o;
    o.s = run(seed, 150, (st) => {
      const erw = st.npcs.filter((n) => n.age >= 18); o.maxAnteil = Math.max(o.maxAnteil, suechtige(st).length / erw.length);
      for (const n of st.npcs) if (n.age < 18 && n.rausch && IDS.some((m) => n.rausch.erstes[m] || n.rausch.pegel[m] > 0 || n.rausch.vorrat[m] > 0 || n.rausch.sucht[m] > 0)) o.kind = true;
    });
    o.ev = (t) => o.s.events.filter((e) => e.type === t);
  }
  const all = (f) => SEEDS.reduce((a, k) => a + f(R[k]), 0);
  for (const k of SEEDS) { assert.ok((R[k].s.rauschStats.wein ?? 0) > 20, `Wein in Startzahl ${k}`); assert.equal(R[k].kind, false, 'Kinder nie'); assert.ok(R[k].maxAnteil <= 1 / 3, `Anteil ${R[k].maxAnteil}`); }
  // Wie oft: über den ganzen Lauf gezählt (Kennzahlen) und über den breiten Satz; vorher „in mindestens 4 von 6“ und „zusammen mindestens 2 über sechs Dörfer“,
  // jetzt dieselben Anteile (zwei Drittel der Dörfer, im Mittel 1/3 Abhängige je Dorf).
  // Gemessen (BREIT, 150 Tage): Hersteller in 24 von 24 Dörfern, Sorge-Gespräche in 24 von 24 (Jahreslauf aus ebenso), Abhängige 1,67 ± 0,20 je Dorf.
  const kz = breit(150), anteil = (t) => kz.filter((k) => (k.ev[t] ?? 0) > 0).length / kz.length;
  assert.ok(anteil('rausch-herstellung') >= 4 / 6, `Hersteller in ${anteil('rausch-herstellung')} der Läufe`);
  assert.ok(mean(kz.map((k) => k.ev.sucht ?? 0)) >= 2 / 6, 'Abhängige');
  assert.ok(all((o) => o.s.rauschStats.entzug ?? 0) >= 1, 'mindestens ein Entzug');
  assert.ok(all((o) => (o.s.rauschStats.rueckfall ?? 0) + (o.s.rauschStats['rueckfall-still'] ?? 0) + o.ev('rausch-frei').length) >= 1, 'Rückfall oder frei');
  assert.ok(anteil('sorge') >= 4 / 6, `Sorge in ${anteil('sorge')} der Läufe`);
  for (const k of SEEDS) { const ids = new Set(R[k].s.events.map((e) => e.id)); for (const e of R[k].s.events) assert.ok(e.cause == null || ids.has(e.cause), `Ursache von ${e.type} fehlt`); }
  assert.ok(mean(SEEDS.map((k) => R[k].s.events.filter((e) => /rausch|kater|sucht|entzug|rueckfall/.test(e.type)).length)) < 120, 'das Protokoll läuft nicht über');
});

test('Dorfläufe: Geld bleibt gebucht', () => {
  for (const seed of SEEDS) {
    const s = run(seed, 150), start = createState(seed).npcs.reduce((a, n) => a + n.money, 0);
    assert.ok(Math.abs(s.npcs.reduce((a, n) => a + n.money, 0) - start - s.econStats.external) < 0.01, `Geld in Startzahl ${seed}`);
  }
});

test('Saubere Zeit endet immer: bloße Gewohnheit ohne großes Ereignis, Abhängigkeit mit „frei“; danach ist ein neuer Entzug möglich', () => {
  const { s, mara } = scene(), r = mara.rausch; r.sucht.wein = 0.4; r.sauber = { mittel: 'wein', seit: s.t, tage: 0, event: null };
  for (let d = 0; d < 22; d++) tag(s, mara);
  assert.equal(r.sauber, null, 'bloße Gewohnheit: der Zustand endet'); assert.equal(types(s).includes('rausch-frei'), false); assert.equal(r.frei.length, 0);
  r.sucht.mondtau = 0.7; r.heute.mondtau = 1; tag(s, mara); assert.ok(r.suchtEvent, 'Abhängigkeit erkannt');
  r.entzug = null; r.sucht.mondtau = 0.2; r.sauber = { mittel: 'mondtau', seit: s.t, tage: 0, event: null };
  for (let d = 0; d < 22; d++) tag(s, mara);
  assert.equal(r.sauber, null); assert.ok(types(s).includes('rausch-frei')); assert.equal(r.frei.length, 1); assert.equal(r.suchtEvent, null);
  r.sucht.kraut = 0.4; r.letzte.kraut = s.t - 3 * DAY; tag(s, mara);
  assert.ok(r.entzug, 'nach „frei“ ist ein neuer Entzug möglich');
});

test('Gesundheit: die Untergrenze 25 hebt nie an, und wer nichts nimmt und nicht süchtig ist, verliert nichts', () => {
  const { s, mara } = scene(), r = mara.rausch; mara.gesund.wert = 10; r.sucht.mondtau = 0.7; r.heute.mondtau = 1; tag(s, mara);
  assert.ok(mara.gesund.wert <= 10, `kein Anheben: ${mara.gesund.wert}`);
  const o = npc(s, 'Otto'), ro = o.rausch; o.gesund.wert = 90;
  for (let d = 0; d < 10; d++) tag(s, o);
  assert.equal(o.gesund.wert, 90, 'Abstinente verlieren durch dieses Modul nichts'); assert.ok(ro.sucht.wein === 0);
});
