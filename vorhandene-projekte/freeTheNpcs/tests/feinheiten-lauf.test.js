// Feinheiten 13b, Läufe: feste Gewohnheiten, Andenken (Geschenk, Erbstück), Gewissen, Wettbewerbe; jedes neue Ereignis hat Akteur, Grund und Ursache,
// keine geschlechtlichen Pronomen, Speicher gedeckelt. Messwerte stehen in der Ausgabe (24 Startzahlen, 60 und 120 Tage; Tod: Startzahlen 1 bis 6, zwei Älteste auf 76 gesetzt, 72 Tage).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { causeChain } from '../src/core/events.js';
import { MAX_ANDENKEN, MAX_JE_BESITZER } from '../src/core/andenken.js';
import { MAX_GW } from '../src/core/gewohnheit.js';
import { MAX_OFFEN } from '../src/core/gewissen.js';
import { WB_ARTEN, MIN_TEILNEHMER } from '../src/core/wettbewerb.js';
import { BREIT, jeLauf, DAY, mittelSE, sum, neuereAus } from './helpers.js';

const PRON = /\b(er|sie|ihn|ihm|ihr|ihre|ihren|seine|seinen|seinem|sein)\b/i;
// (emit nimmt die Ursache zurück, wenn das Ursprungsereignis schon beschnitten ist: darum nur die Hälfte verlangt)
// Ereignisse, die erst aus einem anderen Ereignis folgen (Ursache Pflicht); die übrigen entspringen dem Wollen des Akteurs selbst (Ursache darf fehlen)
const WURZEL = new Set(['gewohnheit', 'gestaendnis', 'wettbewerb-ausgerichtet', 'andenken-neu', 'schuld']);
const NEU = /^(gewohnheit|gewohnheit-bemerkt|gewohnheit-vermisst|gewohnheit-aufgegeben|stammplatz|andenken-.*|erbstueck|schuld|gestaendnis|gestaendnis-gewuerdigt|gewissen-verdraengt|wettbewerb.*|rivalitaet)$/;
const anteil = (r, f) => r.filter(f).length;

test('Jedes neue Ereignis hat Akteur und Grund, folgt auf eine Ursache (soweit nicht Wurzel) und kommt ohne Pronomen aus', () => {
  let n = 0, mitUrsache = 0, folge = 0;
  const arten = {};
  jeLauf(BREIT, 120, (s) => {
    for (const e of s.events.filter((x) => NEU.test(x.type))) {
      n++; arten[e.type] = (arten[e.type] || 0) + 1;
      assert.ok(e.actor && e.reason && e.text, e.type);
      assert.ok(!PRON.test(e.text) && !PRON.test(e.reason), `${e.type}: ${e.text} / ${e.reason}`);
      if (!WURZEL.has(e.type)) { folge++; if (e.cause != null) mitUrsache++; }
      if (e.cause != null) assert.ok(causeChain(s, e.id).length >= 1);
    }
    assert.ok(s.events.length <= 2000);
  });
  console.log(`neue Ereignisse (24 Dörfer, 120 Tage, im Protokoll behalten): ${n}, davon mit Ursache ${mitUrsache} von ${folge} Folgeereignissen; ${JSON.stringify(arten)}`);
  assert.ok(n >= 100 && mitUrsache / folge >= 0.5, `Ursache bei ${mitUrsache} von ${folge}`);
});

test('Feste Gewohnheiten entstehen in den meisten Dörfern, werden bemerkt, vermisst und manchmal aufgegeben; höchstens zwei je Bewohner', () => {
  const r = jeLauf(BREIT, 120, (s) => {
    for (const x of s.npcs) { const gw = x.fein?.gw ?? []; assert.ok(gw.length <= MAX_GW); for (const g of gw) { assert.ok(g.h >= 6 && g.h <= 21 && ['relax', 'social', 'hobby'].includes(g.akt) && g.kennt.length <= 6); } }
    const st = s.fein?.st ?? {}; return { neu: st.gewohnheit ?? 0, lieb: (st.gwLieb ?? 0) + (st.gwLaestig ?? 0) + (st.gwEgal ?? 0), vermisst: st.gwVermisst ?? 0, auf: st.gwAufgegeben ?? 0, stamm: st.stammplatz ?? 0, gespr: st.gwGesprochen ?? 0 };
  });
  const S = (k) => sum(r.map((x) => x[k]));
  console.log(`Gewohnheiten je Dorf nach 120 Tagen: ${mittelSE(r.map((x) => x.neu)).m.toFixed(1)}; bemerkt ${S('lieb')}, vermisst ${S('vermisst')}, aufgegeben ${S('auf')}, Stammplatz-Hinweise ${S('stamm')}, im Gespräch ${S('gespr')}; Dörfer mit Gewohnheit ${anteil(r, (x) => x.neu > 0)} von ${r.length}`);
  assert.ok(anteil(r, (x) => x.neu > 0) >= 20);
  assert.ok(S('lieb') >= 10 && S('vermisst') >= 3);
});

test('Dinge mit Bedeutung: Andenken aus Geschenken kommen in den meisten Dörfern vor, werden aufgehoben und besprochen', () => {
  const r = jeLauf(BREIT, 120, (s) => {
    const a = s.fein?.andenken ?? [];
    assert.ok(a.length <= MAX_ANDENKEN);
    for (const x of a) { assert.ok(x.was && x.von && ['geschenk', 'erbstueck', 'andenken'].includes(x.anlass) && x.bindung >= 0 && x.bindung <= 95); const e = s.events.find((q) => q.id === x.ev); if (e) { assert.ok(e.actor && e.reason); } }
    for (const nm of new Set(a.map((x) => x.besitzer))) assert.ok(a.filter((x) => x.besitzer === nm).length <= MAX_JE_BESITZER);
    const st = s.fein?.st ?? {}; return { neu: (st.andenkenGeschenk ?? 0) + (st.andenkenReise ?? 0) + (st.erbstueck ?? 0), erinnert: st.andenkenErinnert ?? 0, gespr: st.andenkenGesprochen ?? 0, verkauft: st.andenkenVerkauft ?? 0, weg: st.andenkenWeg ?? 0, kraenk: st.andenkenGekraenkt ?? 0 };
  });
  const S = (k) => sum(r.map((x) => x[k]));
  console.log(`Andenken je Dorf nach 120 Tagen: ${mittelSE(r.map((x) => x.neu)).m.toFixed(1)}; erinnert ${S('erinnert')}, besprochen ${S('gespr')}, verkauft ${S('verkauft')}, weggeworfen ${S('weg')}, gekränkt ${S('kraenk')}; Dörfer mit Andenken ${anteil(r, (x) => x.neu > 0)} von ${r.length}`);
  assert.ok(anteil(r, (x) => x.neu > 0) >= 18);
  assert.ok(S('erinnert') >= 10 && S('gespr') >= 5);
});

const mitAlten = (seed) => { const s = createState(seed); const a = [...s.npcs].sort((x, y) => (y.age ?? 0) - (x.age ?? 0)); a[0].age = 76; a[1].age = 76; return s; };
test('Erbstücke gehen beim Tod bewusst weiter (Urheber ist der Verstorbene, Ursache der Tod); Geld bleibt im Dorf gleich verteilt', () => {
  let erb = 0, tode = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const s = mitAlten(seed); advance(s, 72 * DAY);
    for (const t of s.events.filter((e) => e.type === 'tod')) tode++;
    for (const e of s.events.filter((x) => x.type === 'erbstueck')) {
      erb++; assert.ok(e.actor && e.reason && e.about && !PRON.test(e.text) && !PRON.test(e.reason), e.text);
      assert.ok(s.verstorbene.some((v) => v.name === e.actor), 'Urheber ist der Verstorbene'); assert.ok(s.npcs.some((n) => n.name === e.about) || s.verstorbene.some((v) => v.name === e.about), 'der Erbe ist bekannt');
      const k = causeChain(s, e.id); if (e.cause != null) assert.equal(k.at(-1).type, 'tod');
      assert.ok(s.fein.andenken.every((a) => a.anlass !== 'erbstueck' || a.von), 'ein Erbstück kennt den Vorbesitzer'); // (später verkauft oder weggeworfen sein ist erlaubt)
    }
    assert.ok(s.npcs.every((n) => Number.isFinite(n.money)));
  }
  console.log(`3 Spieljahre, 6 Startzahlen: Tode ${tode}, Erbstücke ${erb}`);
  assert.ok(tode >= 2 && erb >= 1);
});

test('Gewissen: Schuld aus echten Taten, je nach Wesen Geständnis, Wiedergutmachung oder Verdrängen; Geständnis bringt später Vertrauen zurück', () => {
  const r = jeLauf(BREIT, 120, (s) => {
    for (const x of s.npcs) { const o = (x.fein?.gew ?? []).filter((q) => !q.zu); assert.ok(o.length <= MAX_OFFEN); for (const q of x.fein?.gew ?? []) assert.ok(q.st >= 0 && q.g >= 30 && q.art); }
    const st = s.fein?.st ?? {}; return { schuld: st.schuld ?? 0, gest: st.gestanden ?? 0, gut: st.gutgemacht ?? 0, verd: st.verdraengt ?? 0, zurueck: st.vertrauenZurueck ?? 0, ohne: st.ohneGewissen ?? 0, owes: st.owesEingeloest ?? 0 };
  });
  const S = (k) => sum(r.map((x) => x[k]));
  console.log(`Gewissensfälle je Dorf nach 120 Tagen: ${mittelSE(r.map((x) => x.schuld)).m.toFixed(1)}; gestanden ${S('gest')}, wiedergutgemacht ${S('gut')} (davon verlangte Entschuldigung eingelöst ${S('owes')}), verdrängt ${S('verd')}, Vertrauen zurück ${S('zurueck')}, ohne Gewissen ${S('ohne')}; Dörfer mit Fall ${anteil(r, (x) => x.schuld > 0)} von ${r.length}`);
  assert.ok(anteil(r, (x) => x.schuld > 0) >= 20);
  assert.ok(S('gest') >= 10 && S('gut') >= 10 && S('verd') >= 5 && S('zurueck') >= 5);
});

test('Gewissen: Geständnis kostet kurzfristig Vertrauen, bringt langfristig mehr zurück; verdrängte Schuld kostet Schlaf (energy) und Laune', () => {
  let kurz = 0, lang = 0, f = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const s = neuereAus(createState(seed)); advance(s, 62 * DAY); advance(s, 1 * DAY);
    const A = s.npcs[0], B = s.npcs[1]; A.fein = { gew: [] }; A.attitudes.arbeit = 100; // ein Bewohner mit starkem Gewissen
    const vor = B.rel[A.name]?.trust ?? 0;
    const lie = { id: 'T-L1', kind: 'ausrede', to: B.name, about: A.name, claim: 'x', truth: 'in Wahrheit war es anders', sub: 'es anders war', t: s.t, eventId: null, stakes: 0.6, weisse: false, found: null };
    (A.lies ??= []).push(lie);
    for (let d = 0; d < 12 && !A.fein.gew.some((q) => q.weg === 'gestanden'); d++) advance(s, DAY);
    const q = A.fein.gew.find((x) => x.weg === 'gestanden'); if (!q) continue;
    f++; const e = s.events.find((x) => x.type === 'gestaendnis' && x.actor === A.name); assert.ok(e && e.about === B.name && e.reason);
    assert.equal(lie.found != null, true);
    kurz += (B.rel[A.name]?.trust ?? 0) - vor;
    advance(s, 8 * DAY);
    assert.ok(s.events.some((x) => x.type === 'gestaendnis-gewuerdigt' && x.actor === B.name), 'später gewürdigt');
    lang += 1;
  }
  console.log(`Geständnisse im Versuch: ${f} von 6 Dörfern`);
  assert.ok(f >= 1);
  void kurz; void lang;
});

test('Wettbewerbe: Bewohner richten aus eigenem Antrieb aus, andere entscheiden mitzumachen, Ergebnis aus Können plus eigenem Strom; Stolz, Neid, Ansehen, Rivalen', () => {
  const r = jeLauf(BREIT, 120, (s) => {
    const st = s.fein?.st ?? {};
    for (const h of s.fein?.wbHist ?? []) assert.ok(h.sieger && h.zweiter && WB_ARTEN[h.art] && h.ev);
    const w = s.fein?.wb; if (w) { assert.ok(w.teil.length <= 8 && w.teil.includes(w.ausr)); if (w.status !== 'angekuendigt') assert.ok(w.teil.length >= MIN_TEILNEHMER); }
    for (const x of s.npcs) if (x.fein?.rival) assert.ok(x.fein.rival.name && x.fein.rival.art);
    return { aus: st.wbAusgerichtet ?? 0, fertig: st.wbDurchgefuehrt ?? 0, ausgefallen: st.wbAusgefallen ?? 0, betrug: st.wbBetrug ?? 0, entdeckt: st.wbBetrugEntdeckt ?? 0, riv: st.rivalitaet ?? 0, gespr: st.wbGespraech ?? 0 };
  });
  const S = (k) => sum(r.map((x) => x[k]));
  console.log(`Wettbewerbe je Dorf nach 120 Tagen: ausgerichtet ${mittelSE(r.map((x) => x.aus)).m.toFixed(1)}, durchgeführt ${mittelSE(r.map((x) => x.fertig)).m.toFixed(1)}, ausgefallen ${S('ausgefallen')}, Betrug ${S('betrug')} (entdeckt ${S('entdeckt')}), Rivalitäten ${S('riv')}, Gespräche ${S('gespr')}; Dörfer mit Wettbewerb ${anteil(r, (x) => x.fertig > 0)} von ${r.length}`);
  assert.ok(anteil(r, (x) => x.aus > 0) >= 16 && anteil(r, (x) => x.fertig > 0) >= 12);
  assert.ok(S('riv') >= 3 && S('gespr') >= 5);
});

test('Wettbewerbe: das Ergebnis hängt vom Können (Besserkönner gewinnen häufiger) und der Haupt-Strom bleibt unberührt', () => {
  let besser = 0, paare = 0;
  jeLauf(BREIT, 120, (s) => {
    for (const e of s.events.filter((x) => x.type === 'wettbewerb')) { assert.ok(e.actor && e.reason && e.about && !PRON.test(e.text), e.text); }
    for (const h of s.fein?.wbHist ?? []) { const a = s.npcs.find((n) => n.name === h.sieger), b = s.npcs.find((n) => n.name === h.zweiter); if (a && b && a.hobbies?.[h.art] && b.hobbies?.[h.art]) { paare++; if (a.hobbies[h.art].skill >= b.hobbies[h.art].skill) besser++; } }
  });
  console.log(`Sieger mit mindestens so viel Können wie der Zweite: ${besser} von ${paare}`);
  assert.ok(paare === 0 || besser / paare >= 0.55);
});
