// Jahreslauf, Teil 2: Feiertage (ein Bewohner schlägt vor, das Dorf feiert, nächstes Jahr wieder) und gemeinsames Bauen (Wunsch bis Fertigstellung, Scheitern).
// Bilanzen über 24 Startzahlen und 48 Tage (zwei Spieljahre zu je 24 Tagen); Messwerte stehen bei den Grenzen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { causeChain } from '../src/core/events.js';
import { dingeKompakt } from '../src/core/dinge-basis.js';
import { BAUWERKE, MAX_BAUTEN } from '../src/core/bau-werk-katalog.js';
import { MAX_FEIERTAGE } from '../src/core/jahr-feiertag.js';
import { run, DAY } from './helpers.js';

const SEEDS24 = Array.from({ length: 24 }, (_, i) => i + 1);
const PRON = /\b(er|sie|ihn|ihm|ihr|ihre|ihren|seine|seinen|seinem|sein)\b/i;

test('Feiertage: binnen zwei Spieljahren hat fast jedes Dorf einen Feiertag mit Urheber, und viele begehen einen im Folgejahr wieder', () => {
  let mitFeiertag = 0, wieder = 0, imErstenJahr = 0;
  for (const sd of SEEDS24) {
    const s = run(sd, 48), J = s.jahr;
    assert.ok(J.feier.length <= MAX_FEIERTAGE, 'höchstens vier im Gedächtnis des Dorfes');
    for (const f of J.feier) assert.ok(s.npcs.some((n) => n.name === f.urheber) || s.verstorbene.some((v) => v.name === f.urheber), 'Urheber ist ein Bewohner');
    if (J.feier.length) mitFeiertag++; if (J.feier.some((f) => f.jahr === 1)) imErstenJahr++;
    if ((J.st.feierWieder ?? 0) >= 1) wieder++;
    for (const e of s.events.filter((x) => /^feiertag-/.test(x.type))) assert.ok(e.actor && e.reason && s.npcs.some((n) => n.name === e.actor), e.type);
  }
  console.log(`Feiertage (24 Startzahlen, 48 Tage): mit Feiertag ${mitFeiertag}, davon schon im ersten Jahr ${imErstenJahr}, wieder begangen ${wieder}`);
  // gemessen: 24 von 24, im ersten Jahr 21 von 24, wieder begangen 13 von 24. Gefordert wird: 18 von 24 (3 von 4) und 8 von 24 (1 von 3), also mit deutlichem Abstand
  assert.ok(mitFeiertag >= 18, `Feiertag in ${mitFeiertag} von 24`);
  assert.ok(wieder >= 8, `wieder begangen in ${wieder} von 24`);
});

test('Ein Feiertag hat eine Kette: Anlass oder Vorschlag, Fest, begangen; der Vorschlag nennt einen Urheber mit Grund', () => {
  let ketten = 0;
  for (const sd of [1, 2, 3, 4, 5, 6]) {
    const s = run(sd, 48);
    for (const e of s.events.filter((x) => x.type === 'feiertag-neu' || x.type === 'feiertag-wieder')) {
      const typen = causeChain(s, e.id).map((x) => x.type);
      if (typen.includes('feiertag-vorschlag') && typen.includes('fest')) ketten++;
      assert.ok(!PRON.test(e.text) && !PRON.test(e.reason), `${e.text} | ${e.reason}`);
    }
  }
  assert.ok(ketten >= 6, `Ketten ${ketten}`);
});

test('Bauen: in fast jedem Dorf entsteht ein Bauwerk; die Kette führt vom Wunsch über Vorschlag, Zusage, Start und Material bis zur Fertigstellung', () => {
  let mit = 0, kette = 0;
  for (const sd of SEEDS24) {
    const s = run(sd, 48), gebaut = s.dinge.filter((d) => d.bau && !d.zustand);
    assert.ok(gebaut.length <= MAX_BAUTEN && s.dinge.filter((d) => d.zustand === 'baustelle').length <= 1, 'Obergrenzen');
    for (const d of gebaut) { assert.equal(d.quelle, 'kern'); assert.ok(d.erbauer.length >= 2 && d.baujahr >= 1 && BAUWERKE[d.bau]); }
    if (gebaut.length) mit++;
    const fertig = s.events.filter((e) => e.type === 'bau-fertig').at(-1);
    if (fertig) { const t = causeChain(s, fertig.id).map((x) => x.type); if (['bau-wunsch', 'bau-vorschlag', 'bau-zusage', 'bau-start', 'bau-mittel', 'bau-einsatz'].every((k) => t.includes(k))) kette++; assert.ok(!PRON.test(fertig.text) && !PRON.test(fertig.reason)); }
  }
  console.log(`Bauen (24 Startzahlen, 48 Tage): mit Bauwerk ${mit}, vollständige Kette ${kette}`);
  // gemessen: 24 von 24 mit Bauwerk (meist zwei), Kette in allen; gefordert 18 und 16
  assert.ok(mit >= 18, `Bauwerk in ${mit} von 24`); assert.ok(kette >= 16, `Kette in ${kette}`);
});

test('Die Brücke sieht die Baustelle mit Fortschritt 0 bis 1 und das fertige Bauwerk mit Erbauern und Baujahr', () => {
  const s = createState(1); let sah = false, B = null;
  for (let tag = 0; tag < 40 && !sah; tag++) {
    advance(s, DAY); B = s.jahr?.bau;
    if (B?.st === 'baut' || B?.st === 'sammeln') { const k = dingeKompakt(s).find((d) => d.zustand === 'baustelle'); if (k) { assert.equal(typeof k.fortschritt, 'number'); assert.ok(k.fortschritt >= 0 && k.fortschritt <= 1); assert.equal(k.bauwerk, B.k); sah = true; } }
  }
  assert.ok(sah, 'eine Baustelle war zu sehen');
  advance(s, 12 * DAY);
  const fertig = dingeKompakt(s).filter((d) => d.bauwerk && d.zustand !== 'baustelle' && !d.zustand);
  assert.ok(fertig.length >= 1 && fertig.every((d) => d.erbauer.length >= 2 && d.baujahr >= 1 && d.fortschritt === undefined));
});

test('Ein Bau kann scheitern, wenn Holz und Geld nicht reichen: Ereignis mit Urheber und Grund, das angefangene Werk bleibt liegen, die Beteiligten trauern', () => {
  const s = createState(1); let B = null;
  for (let tag = 0; tag < 40 && !(B = s.jahr?.bau)?.st?.startsWith('samm'); tag++) advance(s, DAY);
  assert.ok(B && B.st === 'sammeln', 'ein Bau ist im Sammeln');
  B.tage = 6; B.holz = 0; B.geld = 0; if (s.natur) s.natur.holz = 0;
  for (const n of s.npcs) { n.money = 0; if (n.vorrat) n.vorrat.h = 0; }
  advance(s, DAY);
  const e = s.events.filter((x) => x.type === 'bau-gescheitert').at(-1);
  assert.ok(e && e.actor && /zu wenig/.test(e.reason), 'bau-gescheitert mit Grund');
  assert.ok(!PRON.test(e.text) && !PRON.test(e.reason));
  assert.equal(s.jahr.bau, null, 'keine Baustelle mehr');
  const d = s.dinge.find((x) => x.zustand === 'angefangen'); assert.ok(d && d.bau && d.erbauer.length >= 2, 'das angefangene Werk bleibt');
  assert.ok(B.h.every((n) => s.npcs.find((x) => x.name === n).mem.episodes.some((m) => m.kind === 'bau' && /nicht fertig/.test(m.text))), 'alle Beteiligten erinnern sich');
  assert.ok(causeChain(s, e.id).some((x) => x.type === 'bau-wunsch'), 'Kette zurück zum Wunsch');
});
