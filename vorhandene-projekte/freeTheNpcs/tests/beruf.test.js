// Berufe und Karriere (Etappe 11d): Stellen, Beförderung und Neid, Kündigung, Stellensuche, Gründung, Einkommen am Stand, Karriereziel. Einheitentests mit gesetzten Werten; Dorfläufe über die Startzahlen 1–6.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { PLACES } from '../src/core/world.js';
import { ACTIONS } from '../src/core/sim.js';
import { GOALS, pickGoal } from '../src/core/inner.js';
import { findEvent } from '../src/core/events.js';
import { BERUFE, STAENDE, titelOf, berufLohn, ortOf } from '../src/core/beruf-katalog.js';
import { berufDaily, stepBeruf, lohnFaktor, describeBeruf, GRUEND_KOSTEN } from '../src/core/beruf.js';
import { run, breit, SEEDS } from './helpers.js';

const DAY = 1440;
const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const clean = (text) => { for (const g of GENDERED) assert.ok(!` ${text} `.includes(g), `Pronomen "${g}" in: ${text}`); };
const npc = (s, name) => s.npcs.find((n) => n.name === name);
const total = (s) => s.npcs.reduce((a, n) => a + n.money, 0);
function scene(seed = 3) {
  const s = createState(seed); s.t = 65 * DAY + 10 * 60;
  for (const n of s.npcs) { n.age = 35; n.gesund.wert = 90; n.gesund.erschoepft = 0; n.beruf = { name: 'Bürokraft', art: 'buero', stufe: 1, seit: 0, zufrieden: 70, arbeitgeber: 'Büro', eigenes: false, ort: 'buero', stunden: 0, fehl: 0 }; }
  return { s, mara: npc(s, 'Mara'), otto: npc(s, 'Otto'), ilka: npc(s, 'Ilka'), jonas: npc(s, 'Jonas') };
}
const nextDay = (s) => { s.t += DAY; berufDaily(s); };

test('Katalog: Berufe als Daten mit Lohnfaktor je Stufe, Ort und hilfreichen Hobbys; Stände für Hobbys mit Waren', () => {
  for (const [art, d] of Object.entries(BERUFE)) {
    assert.equal(d.lohn.length, 4, art); assert.equal(d.titel.length, 4); assert.ok(PLACES[d.ort] && d.helfer.length && d.platz >= 1);
    assert.ok(d.lohn.every((v, i) => i === 0 || v > d.lohn[i - 1]), 'mit der Stufe steigt der Lohn');
  }
  assert.ok(Object.values(STAENDE).every((d) => d.name && d.ware));
});

test('Jeder Erwachsene startet mit Beruf (Stufe 0 bis 3, Arbeitgeber oder eigenes Geschäft); Kinder haben noch keinen', () => {
  for (const seed of SEEDS) {
    const s = createState(seed);
    for (const n of s.npcs) { const b = n.beruf; assert.ok(b && b.stufe >= 0 && b.stufe <= 3 && typeof b.eigenes === 'boolean' && (b.arbeitgeber || b.eigenes) && b.zufrieden >= 0, `${n.name}`); }
    assert.equal(JSON.stringify(s), JSON.stringify(createState(seed)), 'deterministisch');
  }
});

test('Der Arbeitsort folgt dem Beruf, der Lohn der Stufe und der Gesundheit', () => {
  const { s, mara, otto } = scene();
  mara.beruf = { ...mara.beruf, art: 'baeckerei', ort: 'baeckerei', arbeitgeber: 'Bäckerei', stufe: 0, name: 'Backhilfe' };
  assert.equal(ACTIONS.work.place(mara), PLACES.baeckerei); assert.equal(ACTIONS.work.place(otto), PLACES.buero); assert.equal(ortOf(mara), 'baeckerei');
  otto.beruf.stufe = 3; assert.ok(lohnFaktor(otto) > 1.1);
  otto.beruf.stufe = 0; otto.gesund.krank = { seit: 0, art: 'Grippe', schwere: 2, rest: 3, pflege: 0, pfleger: null, event: 1 };
  assert.equal(lohnFaktor(otto), berufLohn(otto.beruf) * 0.5, 'Kranke leisten weniger');
});

test('Beförderung: Fleiß und Können zählen; Stufe, Titel und Lohn steigen, Stolz und Ereignis mit Ursache; der Übergangene wird neidisch', () => {
  const { s, mara, otto } = scene();
  mara.beruf.stunden = 230; otto.beruf.stunden = 180; otto.beruf.stufe = 1; mara.beruf.stufe = 1;
  mara.hobbies.lesen = { tries: 5, liking: 60, skill: 60, xp: 10, last: 0, first: 0 };
  const lohn = lohnFaktor(mara), stolz = mara.feelings.stolz;
  nextDay(s);
  assert.equal(mara.beruf.stufe, 2); assert.equal(mara.beruf.name, 'Sachbearbeitung'); assert.equal(mara.beruf.stunden, 0);
  assert.ok(lohnFaktor(mara) > lohn, 'höherer Lohn'); assert.ok(mara.feelings.stolz > stolz, 'Stolz');
  const e = s.events.find((x) => x.type === 'befoerderung'); assert.ok(e && e.actor === 'Mara' && e.reason); clean(e.reason); clean(e.text);
  const neid = s.events.find((x) => x.type === 'neid'); assert.ok(neid && neid.actor === 'Otto' && neid.about === 'Mara' && neid.cause === e.id, 'Neid mit Ursache'); clean(neid.reason); clean(neid.text);
  assert.ok(otto.feelings.eifersucht > 10 && otto.feelCause.eifersucht.about === 'Mara'); assert.ok(otto.beruf.zufrieden < 70);
  assert.ok(mara.mem.episodes.some((m) => m.kind === 'befoerderung' && m.dim === 'tuechtig'), 'davon wird erzählt');
  const again = s.events.filter((x) => x.type === 'befoerderung').length; mara.beruf.stunden = 500; nextDay(s); assert.equal(s.events.filter((x) => x.type === 'befoerderung').length, again, 'höchstens eine Beförderung je Betrieb in fünf Tagen');
});

test('Keine Beförderung ohne genug Arbeit, bei Unzufriedenheit oder über die Obergrenze hinaus', () => {
  const { s, mara, otto } = scene();
  mara.beruf.stunden = 10; nextDay(s); assert.equal(mara.beruf.stufe, 1, 'zu wenig gearbeitet');
  mara.beruf.stunden = 500; mara.beruf.zufrieden = 20; mara.beruf.fehl = 0; nextDay(s); assert.ok(mara.beruf.stufe === 1 || mara.beruf.art === null, 'zu unzufrieden');
  const { s: s2, mara: m2 } = scene(); m2.beruf.stufe = 3; m2.beruf.stunden = 999; nextDay(s2); assert.equal(m2.beruf.stufe, 3);
  void otto;
});

test('Kündigung: lange unzufrieden, mit Grund und Ursache; danach Stellensuche mit neuer Stelle und Ereignis', () => {
  const { s, mara } = scene();
  mara.gesund.erschoepft = 50; mara.gesund.erschoepftEvent = s.nextEventId++; mara.beruf.zufrieden = 20; mara.beruf.fehl = 6;
  for (let d = 0; d < 30 && mara.beruf.art; d++) { mara.gesund.erschoepft = 50; mara.beruf.zufrieden = 20; nextDay(s); }
  const k = s.events.find((x) => x.type === 'kuendigung'); assert.ok(k && k.actor === 'Mara' && k.reason); clean(k.reason); clean(k.text);
  assert.equal(mara.beruf.art, null); assert.equal(mara.beruf.name, 'ohne Stelle'); assert.ok(lohnFaktor(mara) < 0.5);
  assert.ok(describeBeruf(s, mara)[0].includes('sucht Arbeit'));
  for (let d = 0; d < 4 && !mara.beruf.art; d++) { mara.gesund.erschoepft = 0; nextDay(s); }
  const st = s.events.find((x) => x.type === 'stelle'); assert.ok(st && st.actor === 'Mara' && st.cause === k.id, 'neue Stelle folgt der Kündigung'); clean(st.reason);
  assert.ok(mara.beruf.art && mara.beruf.stufe === 0 && mara.beruf.mied !== mara.beruf.art, 'nicht dieselbe Stelle');
});

test('Gründung: Erspartes, Können und Ehrgeiz ergeben einen eigenen Stand; die Kosten fließen aus dem Dorf', () => {
  const { s, mara } = scene();
  mara.money = 300; mara.w.work = 1.6; mara.hobbies.angeln = { tries: 8, liking: 70, skill: 60, xp: 20, last: 0, first: 0 };
  const geld = total(s), ext = s.econStats.external;
  for (let d = 0; d < 400 && !mara.beruf.eigenes; d++) nextDay(s);
  assert.ok(mara.beruf.eigenes && mara.beruf.name === 'Fischstand' && mara.beruf.arbeitgeber === null && ortOf(mara) === 'platz');
  const e = s.events.find((x) => x.type === 'gruendung'); assert.ok(e && e.actor === 'Mara' && e.reason); clean(e.reason); clean(e.text);
  assert.equal(Math.round(total(s) - geld), -GRUEND_KOSTEN); assert.equal(Math.round(s.econStats.external - ext), -GRUEND_KOSTEN, 'zählt als Geld nach draußen');
  assert.ok(describeBeruf(s, mara).some((l) => l.includes('Kunden')));
});

test('Ohne Erspartes, ohne Können oder ohne Ehrgeiz gründet niemand', () => {
  const { s, mara, otto, ilka } = scene();
  mara.money = 20; mara.hobbies.angeln = { tries: 8, liking: 70, skill: 60, xp: 20, last: 0, first: 0 };
  otto.money = 300; otto.hobbies.angeln = { tries: 1, liking: 70, skill: 5, xp: 1, last: 0, first: 0 };
  ilka.money = 300; ilka.w.work = 0.3; ilka.attitudes.arbeit = -60; ilka.hobbies.angeln = { tries: 8, liking: 70, skill: 60, xp: 20, last: 0, first: 0 };
  for (let d = 0; d < 150; d++) nextDay(s);
  assert.ok(!mara.beruf.eigenes && !otto.beruf.eigenes && !ilka.beruf.eigenes);
});

test('Marktstand: Kunden vom Marktplatz zahlen dem Besitzer; das Geld bleibt im Dorf', () => {
  const { s, mara, otto, jonas } = scene();
  mara.beruf = { name: 'Fischstand', art: 'stand', stufe: 0, seit: s.t - 30 * DAY, zufrieden: 70, arbeitgeber: null, eigenes: true, ort: 'platz', stunden: 0, fehl: 0, hobby: 'angeln', ware: 'Fisch', kunden: [], umsatz: 0 };
  mara.action = 'work'; mara.arrived = true;
  for (const o of [otto, jonas]) { o.action = 'social'; o.arrived = true; o.money = 200; }
  const geld = total(s);
  for (let h = 0; h < 200; h++) { s.t += 60; stepBeruf(s); }
  assert.ok(mara.beruf.kunden.length >= 1 && mara.beruf.umsatz > 0 && s.berufStats.kunden >= 1, 'es gibt Kunden');
  assert.equal(Math.round(total(s) - geld), 0, 'Geld wechselt nur den Besitzer');
  assert.ok(mara.beruf.stunden >= 150, 'Arbeitsstunden zählen');
});

test('Karriereziel im Zielsystem: aufsteigen, wer fleißig ist; erreicht mit der Beförderung', () => {
  const { s, mara } = scene();
  assert.ok(GOALS.karriere); mara.w.work = 1.8; mara.attitudes.arbeit = 60; mara.beruf.stunden = 50; mara.goal = null; mara.goalEnd = null;
  mara.feelings.stolz = 30;
  const d = GOALS.karriere.desire(s, mara); assert.ok(d && d.v >= 0.5 && d.value === 2);
  mara.beruf.stufe = 3; assert.equal(GOALS.karriere.desire(s, mara), null, 'ganz oben gibt es nichts mehr');
  mara.beruf.stufe = 1; const g = pickGoal(s, mara); assert.ok(g?.kind === 'karriere' || g, 'ein Ziel entsteht');
  mara.goal = { kind: 'karriere', target: null, value: 2, since: s.t, deadline: s.t + 28 * DAY, progress0: 0.2, eventId: null };
  assert.equal(GOALS.karriere.done(s, mara, mara.goal), false); mara.beruf.stufe = 2; assert.equal(GOALS.karriere.done(s, mara, mara.goal), true);
  assert.match(GOALS.karriere.won(s, mara), /Sachbearbeitung/); clean(GOALS.karriere.won(s, mara));
  assert.equal(titelOf(mara.beruf), 'Sachbearbeitung');
});

test('Neu Erwachsene und Zugezogene bekommen nachts eine Stelle', () => {
  const { s, otto } = scene(); otto.beruf = null; berufDaily(s);
  assert.ok(otto.beruf && otto.beruf.art && otto.beruf.stufe === 0);
});

test('Dorfläufe (120 Tage, Startzahlen 1–6): Beförderungen in mindestens vier Dörfern, Kündigung oder Gründung überhaupt, Geld ohne Explosion, niemand verhungert', () => {
  const worlds = SEEDS.map((seed) => run(seed, 120));
  const stats = worlds.map((s) => ({ bef: s.berufStats?.befoerderung ?? 0, kuend: s.berufStats?.kuendigung ?? 0, gruend: s.berufStats?.gruendung ?? 0, stelle: s.berufStats?.stelle ?? 0, neid: s.berufStats?.neid ?? 0 }));
  console.log('Berufe je Startzahl:', JSON.stringify(stats));
  // Anteil über den breiten Satz (Startzahlen 1–24), Schranke wie vorher 4 von 6: gemessen 1,00 ± 0,04.
  const bef = breit(120).map((kz) => kz.stats.berufStats?.befoerderung ?? 0);
  assert.ok(bef.filter((x) => x >= 1).length / bef.length >= 4 / 6, `Beförderungen: ${bef}`);
  assert.ok(stats.reduce((a, x) => a + x.kuend + x.gruend, 0) >= 1, 'Kündigung oder Gründung');
  worlds.forEach((s, i) => {
    const m = s.npcs.map((n) => n.money);
    assert.ok(Math.max(...m) < 900 && Math.min(...m) >= 0, `Startzahl ${SEEDS[i]}: Geld ${Math.round(Math.min(...m))}–${Math.round(Math.max(...m))}`);
    assert.ok(s.needStats.hunger < s.npcs.length * 120 / 7 * 1.6, `Startzahl ${SEEDS[i]}: Hungerphasen ${s.needStats.hunger}`);
    for (const n of s.npcs) if (n.age >= 18) assert.ok(n.beruf && n.beruf.stufe <= 3, n.name);
    for (const e of s.events.filter((x) => ['befoerderung', 'kuendigung', 'stelle', 'gruendung', 'neid'].includes(x.type))) { assert.ok(e.actor && e.reason); clean(e.text); clean(e.reason); if (e.type === 'neid') assert.ok(e.cause != null && (findEvent(s, e.cause) || s.events.length >= 1990), 'Neid hat eine auflösbare Ursache'); }
  });
});

test('Geld: Veränderung der Summe im Dorf entspricht genau dem Zufluss von außen (Lohn, Gründungskosten, Futter), Handel am Stand verschiebt nur', () => {
  for (const seed of SEEDS) {
    const s = run(seed, 120), start = createState(seed).npcs.reduce((a, n) => a + n.money, 0);
    assert.ok(Math.abs(total(s) - start - s.econStats.external) < 0.01, `Startzahl ${seed}: ${total(s) - start - s.econStats.external}`);
  }
});

test('Deterministisch: gleiche Startzahl, gleicher Verlauf der Berufe', () => {
  const a = createState(6), b = createState(6); advance(a, 80 * DAY); advance(b, 80 * DAY);
  assert.equal(JSON.stringify(a.npcs.map((n) => n.beruf)), JSON.stringify(b.npcs.map((n) => n.beruf)));
});
