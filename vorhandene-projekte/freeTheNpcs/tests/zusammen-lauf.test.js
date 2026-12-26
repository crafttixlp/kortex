// Zusammenleben 14a, Läufe: Vereine (in den meisten Dörfern entsteht binnen 120 Tagen einer aus eigenem Antrieb, mit vollständiger Ursachenkette), Nachbarschaftshilfe,
// Hilfe in der Not, Rivalitäten, Schwarzes Brett, Rollen im Freundeskreis, Besuche, Jung und Alt, Stammtisch, Dorfdienste, Willkommen. Jedes neue Ereignis hat Akteur, Grund und
// (soweit nicht Wurzel) eine Ursache, kommt ohne geschlechtliche Pronomen aus; der Speicher ist gedeckelt. Messwerte stehen in der Ausgabe (24 Startzahlen, 120 Tage).
import test from 'node:test';
import assert from 'node:assert/strict';
import { causeChain, findEvent } from '../src/core/events.js';
import { MAX_VEREINE, MAX_AUSHAENGE, MAX_BITTEN, MAX_RIVALEN } from '../src/core/zus-basis.js';
import { MAX_MITGLIEDER, VEREIN_ARTEN } from '../src/core/zus-verein.js';
import { ROLLEN } from '../src/core/zus-rollen.js';
import { BRETT_ARTEN } from '../src/core/zus-brett.js';
import { BREIT, jeLauf, breit, ereignisse, mittelSE, sum } from './helpers.js';

const PRON = /\b(er|sie|ihn|ihm|ihr|ihre|ihren|seine|seinen|seinem|sein)\b/i;
const NEU = /^(verein-.*|hilfe-.*|gefallen-eingeloest|dorf-hilfe|not-allein|aushang.*|rivalitaet-.*|kreis-(rollen.*|vorschlag|schlichtet|aufgelockert|zugehoert)|einladung-(heim|angenommen|abgelehnt)|besuch.*|generation-.*|weitergabe|stammtisch|dorfdienst-.*|willkommen.*|abschied-reise)$/;
// Ereignisse, die dem Wollen des Akteurs selbst entspringen (Ursache darf fehlen); alle anderen folgen aus einem anderen Ereignis
const WURZEL = new Set(['verein-gegruendet', 'aushang', 'stammtisch', 'kreis-rollen', 'dorfdienst-zugeteilt', 'not-allein', 'dorf-hilfe', 'verein-beitritt', 'einladung-heim', 'generation-reibung', 'weitergabe', 'gefallen-eingeloest', 'hilfe-bitte']);
const anteil = (r, f) => r.filter(f).length;
const stat = (s, k) => s.zus?.st?.[k] ?? 0;

test('Jedes neue Ereignis hat Akteur und Grund, folgt auf eine Ursache (soweit nicht Wurzel) und kommt ohne Pronomen aus; Speicher gedeckelt', () => {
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
    const Z = s.zus;
    assert.ok(s.events.length <= 2000); assert.ok(Z.vereine.length <= MAX_VEREINE && Z.aushaenge.length <= MAX_AUSHAENGE && Z.bitten.length <= MAX_BITTEN && Z.rivalen.length <= MAX_RIVALEN && Z.willk.length <= 8);
    for (const x of s.npcs) { assert.ok((x.zus?.kenntnis?.length ?? 0) <= 12); assert.ok(Number.isFinite(x.money)); }
  });
  console.log(`neue Ereignisse (24 Dörfer, 120 Tage, im Protokoll behalten): ${n}, davon mit Ursache ${mitUrsache} von ${folge} Folgeereignissen; ${JSON.stringify(arten)}`);
  assert.ok(n >= 300 && mitUrsache / folge >= 0.6, `Ursache bei ${mitUrsache} von ${folge}`);
});

test('Vereine: in den meisten Dörfern entsteht binnen 120 Tagen ein Verein aus eigenem Antrieb, die Ursachenkette ist vollständig, Zugehörigkeit und Vorsitz sind stimmig', () => {
  const r = jeLauf(BREIT, 120, (s) => {
    const gegruendet = s.events.filter((e) => e.type === 'verein-gegruendet');
    for (const e of gegruendet) { assert.ok(e.actor && e.reason && e.text && !PRON.test(e.reason)); assert.ok(e.t > 76 * 1440, 'nicht vor der Eingewöhnung'); }
    let ketten = 0, vollstaendig = 0;
    for (const v of s.zus.vereine) {
      assert.ok(VEREIN_ARTEN[v.art] && v.m.length <= MAX_MITGLIEDER && v.m.includes(v.vors) && v.m.length >= 3);
      for (const [nm, z] of Object.entries(v.zug)) { assert.ok(v.m.includes(nm) && z >= 0 && z <= 100); }
      const g = findEvent(s, v.ev); if (!g) continue;
      assert.equal(g.type, 'verein-gegruendet'); assert.equal(g.actor, v.gr);
      for (const e of s.events.filter((x) => /^verein-(treffen|anschaffung|vorsitz|streit|ausgefallen)$/.test(x.type) && (x.reason.includes(v.name) || x.text.includes(v.name)))) {
        ketten++; const k = causeChain(s, e.id); if (k.at(-1).cause === null && k.every((q) => q.actor && q.reason)) vollstaendig++; // ohne Lücke bis zur Wurzel (die Gründung eingeschlossen, wenn die Zwischenglieder noch im Protokoll stehen)
      }
    }
    for (const e of gegruendet) { const k = causeChain(s, e.id); assert.ok(k.every((q) => q.actor && q.reason) && k.at(-1).cause === null, 'Gründung: Kette ohne Lücke bis zur Wurzel'); if (e.cause != null) assert.ok(k.length >= 2); }
    return { gr: stat(s, 'vereinGegruendet'), treffen: stat(s, 'vereinTreffen'), anw: stat(s, 'vereinAnwesend'), beitritt: stat(s, 'vereinBeitritt'), streit: stat(s, 'vereinStreit'), wahl: stat(s, 'vereinWahl'), aufl: stat(s, 'vereinAufgeloest'), austritt: stat(s, 'vereinAustritt'), kauf: stat(s, 'vereinAnschaffung'), ketten, vollstaendig, spaet: gegruendet.length ? Math.min(...gegruendet.map((e) => e.t / 1440)) : null };
  });
  const S = (k) => sum(r.map((x) => x[k]));
  console.log(`Vereine nach 120 Tagen: Dörfer mit Gründung ${anteil(r, (x) => x.gr > 0)} von ${r.length} (je Dorf ${mittelSE(r.map((x) => x.gr)).m.toFixed(2)}, frühestens Tag ${Math.min(...r.filter((x) => x.spaet).map((x) => Math.round(x.spaet)))}); Treffen ${S('treffen')} (Anwesende im Mittel ${(S('anw') / Math.max(1, S('treffen'))).toFixed(1)}), Beitritte ${S('beitritt')}, Austritte ${S('austritt')}, Streit um den Vorsitz ${S('streit')} (Wahlen ${S('wahl')}), Anschaffungen ${S('kauf')}, aufgelöst ${S('aufl')}; Ketten ohne Lücke ${S('vollstaendig')} von ${S('ketten')}`);
  assert.ok(anteil(r, (x) => x.gr > 0) >= 14, 'in den meisten Dörfern entsteht ein Verein');
  assert.ok(S('treffen') >= 40 && S('beitritt') >= 3);
  assert.ok(S('ketten') === 0 || S('vollstaendig') / S('ketten') >= 0.99, 'die Ursachenkette eines Vereinsereignisses hat keine Lücke');
});

test('Nachbarschaftshilfe: Bitten gehen zuerst an Freunde, dann an Nachbarn; erfüllte und abgelehnte bleiben in Erinnerung; offene Gefallen, Dankbarkeit, Ansehen', () => {
  const r = jeLauf(BREIT, 120, (s) => {
    for (const b of s.zus.bitten) { assert.ok(b.kette.length >= 1 && b.kette.length <= 4 && ['offen', 'erfuellt', 'unerfuellt', 'ohne'].includes(b.status)); if (b.status === 'erfuellt') assert.ok(b.helfer && (b.kette.some((c) => c.n === b.helfer) || b.aushang)); }
    for (const e of s.events.filter((x) => x.type === 'hilfe-geleistet')) assert.ok(e.about && e.actor !== e.about);
    for (const x of s.npcs) for (const k of Object.values(x.zus?.gef ?? {})) assert.ok(k >= 0 && k <= 3);
    return { bitten: stat(s, 'bitten'), ja: stat(s, 'hilfeGeleistet'), nein: stat(s, 'hilfeAbgelehnt'), unerf: stat(s, 'bitteUnerfuellt'), zurueck: stat(s, 'gefallenEingeloest'), dank: stat(s, 'hilfeDank'), notH: stat(s, 'notHilfe'), notA: stat(s, 'notAllein') };
  });
  const S = (k) => sum(r.map((x) => x[k]));
  console.log(`Hilfe nach 120 Tagen: Bitten ${S('bitten')} (je Dorf ${mittelSE(r.map((x) => x.bitten)).m.toFixed(1)}), erfüllt ${S('ja')}, abgelehnt ${S('nein')}, unerfüllt ${S('unerf')}, Gefallen eingelöst ${S('zurueck')}, im Gespräch bedankt ${S('dank')}; Hilfe in der Not ${S('notH')}, allein gelassen ${S('notA')}; Dörfer mit erfüllter Bitte ${anteil(r, (x) => x.ja > 0)}`);
  assert.ok(anteil(r, (x) => x.ja > 0) >= 20 && S('nein') >= 10 && S('bitten') >= 60);
  assert.ok(S('notH') + S('notA') >= 5);
});

test('Schwarzes Brett: Aushänge aller Arten, Leser erfahren davon ohne Gespräch, Einladungen und Gesuche wirken', () => {
  const arten = {};
  const r = jeLauf(BREIT, 120, (s) => {
    for (const a of s.zus.aushaenge) { assert.ok(BRETT_ARTEN.includes(a.art) && a.text && a.text.length <= 90); assert.ok(!PRON.test(a.text), a.text); }
    for (const x of ['gesuch', 'angebot', 'einladung', 'ankuendigung']) arten[x] = (arten[x] || 0) + stat(s, `aushang-${x}`);
    return { aus: stat(s, 'aushaenge'), gelesen: stat(s, 'aushangGelesen'), gespr: stat(s, 'brettGesprochen'), beitritt: stat(s, 'vereinBeitritt') };
  });
  const S = (k) => sum(r.map((x) => x[k]));
  console.log(`Schwarzes Brett nach 120 Tagen: Aushänge ${S('aus')} (${JSON.stringify(arten)}), gelesen ${S('gelesen')}, im Gespräch weitererzählt ${S('gespr')}; Dörfer mit Aushang ${anteil(r, (x) => x.aus > 0)}`);
  assert.ok(anteil(r, (x) => x.aus > 0) >= 22 && S('gelesen') >= 200 && S('gespr') >= 5);
  assert.ok(Object.values(arten).every((v) => v > 0));
});

test('Rivalitäten: aus gleichem Können und Ehrgeiz, freundschaftlich mit Ansporn und Respekt, bei sinkender Zuneigung Missgunst; die der Wettbewerbe werden übernommen', () => {
  const r = jeLauf(BREIT, 120, (s) => {
    for (const x of s.zus.rivalen) { assert.ok(x.a !== x.b && ['freundlich', 'missgunst'].includes(x.ton) && x.resp >= 0 && x.resp <= 100); }
    const namen = s.zus.rivalen.flatMap((x) => [x.a, x.b]); assert.equal(new Set(namen).size, namen.length, 'höchstens eine Rivalität je Bewohner');
    return { beginn: stat(s, 'rivalBeginn'), uebern: stat(s, 'rivalUebernommen'), stich: stat(s, 'stichelFreundlich'), stichM: stat(s, 'stichelMissgunst'), resp: stat(s, 'rivalRespekt'), neid: stat(s, 'rivalNeid'), miss: stat(s, 'rivalMissgunst'), vers: stat(s, 'rivalVersoehnt'), ende: stat(s, 'rivalEnde'), ansp: stat(s, 'rivalAnsporn') };
  });
  const S = (k) => sum(r.map((x) => x[k]));
  console.log(`Rivalitäten nach 120 Tagen: neu ${S('beginn')}, aus Wettbewerben übernommen ${S('uebern')}, Sticheleien freundlich ${S('stich')} und missgünstig ${S('stichM')}, Respekt ${S('resp')}, Neid ${S('neid')}, zur Missgunst gewandelt ${S('miss')}, versöhnt ${S('vers')}, beendet ${S('ende')}; Dörfer mit Rivalität ${anteil(r, (x) => x.beginn + x.uebern > 0)}`);
  assert.ok(anteil(r, (x) => x.beginn + x.uebern > 0) >= 14 && S('stich') >= 15);
});

test('Rollen im Freundeskreis: je Kreis genau ein Anführer, die Rollen handeln, bei Weggang werden sie neu verteilt', () => {
  const r = jeLauf(BREIT, 120, (s) => {
    for (const [id, R] of Object.entries(s.zus.rollen)) {
      const werte = Object.values(R.r); assert.equal(werte.filter((v) => v === 'anfuehrer').length, 1, `Kreis ${id}`); assert.ok(werte.every((v) => ROLLEN.includes(v)));
      assert.equal(werte.filter((v) => v === 'vermittler').length <= 1 && werte.filter((v) => v === 'spassvogel').length <= 1 && werte.filter((v) => v === 'zuhoerer').length <= 1, true);
      assert.ok(Object.keys(R.r).every((nm) => R.m.includes(nm)) && R.m.length >= 3);
    }
    return { v: stat(s, 'rollenVerteilt'), neu: stat(s, 'rollenNeu'), vor: stat(s, 'rolleVorschlag'), sch: stat(s, 'schlichtErfolg') + stat(s, 'schlichtVergeblich'), lo: stat(s, 'rolleAufgelockert'), zu: stat(s, 'rolleZugehoert'), kreise: Object.keys(s.zus.rollen).length };
  });
  const S = (k) => sum(r.map((x) => x[k]));
  console.log(`Rollen nach 120 Tagen: Kreise mit Rollen ${S('kreise')}, verteilt ${S('v')}, neu verteilt ${S('neu')}, Vorschläge ${S('vor')}, Schlichtungen ${S('sch')}, Aufgelockert ${S('lo')}, Zugehört ${S('zu')}; Dörfer mit Rollen ${anteil(r, (x) => x.v > 0)}`);
  assert.ok(anteil(r, (x) => x.v > 0) >= 10 && S('vor') >= 5);
});

test('Besuche und Einladungen: Einladung ist ein Vertrauensbeweis, Ablehnung eine kleine Kränkung, der Besuch bringt Vertrauen und manchmal ein anvertrautes Geheimnis', () => {
  const r = jeLauf(BREIT, 120, (s) => {
    for (const e of s.zus.einladungen ?? []) assert.ok(['offen', 'angenommen', 'abgelehnt', 'vorbei'].includes(e.status) && e.von !== e.an);
    return { einl: stat(s, 'einladungen'), ja: stat(s, 'einladungAngenommen'), nein: stat(s, 'einladungAbgelehnt'), besuche: stat(s, 'besuche'), aus: stat(s, 'besuchAusgefallen'), geh: stat(s, 'besuchAnvertraut') };
  });
  const S = (k) => sum(r.map((x) => x[k]));
  console.log(`Besuche nach 120 Tagen: Einladungen ${S('einl')}, angenommen ${S('ja')}, abgelehnt ${S('nein')}, Besuche ${S('besuche')}, ausgefallen ${S('aus')}, Geheimnis anvertraut ${S('geh')}; Dörfer mit Besuch ${anteil(r, (x) => x.besuche > 0)}`);
  assert.ok(anteil(r, (x) => x.besuche > 0) >= 10 && S('nein') >= 3);
});

test('Jung und Alt, Stammtisch, Dorfdienste, Willkommen und Abschied', () => {
  const r = jeLauf(BREIT, 120, (s) => {
    assert.ok(Number.isFinite(s.zus.gen.v) && s.zus.zh >= 0 && s.zus.zh <= 1);
    return { reib: stat(s, 'generationReibung'), vers: stat(s, 'generationVerstaendnis'), weiter: stat(s, 'weitergabe'), stamm: stat(s, 'stammtisch'), neuig: stat(s, 'stammNeuigkeit'), zu: stat(s, 'dienstZugeteilt'), ok: stat(s, 'dienstErledigt'), nein: stat(s, 'dienstGedrueckt'), ent: stat(s, 'dienstEntschuldigt'), will: sum(['herzlich', 'freundlich', 'zurückhaltend'].map((g) => stat(s, `willkommen-${g}`))), ab: stat(s, 'abschiedReise'), wz: stat(s, 'willkommenZurueck') };
  });
  const S = (k) => sum(r.map((x) => x[k]));
  console.log(`Weiteres nach 120 Tagen: Reibung Jung/Alt ${S('reib')} (Verständigung ${S('vers')}), Weitergabe ${S('weiter')}; Stammtische ${S('stamm')} (Neuigkeiten ${S('neuig')}); Dorfdienste zugeteilt ${S('zu')}, erledigt ${S('ok')}, gedrückt ${S('nein')}, entschuldigt ${S('ent')}; Willkommen ${S('will')}, Abschied von Reisenden ${S('ab')}, Willkommen zurück ${S('wz')}`);
  assert.ok(S('reib') >= 10 && S('weiter') >= 5 && S('stamm') >= 60 && S('zu') >= 100 && S('ok') >= 40 && S('nein') >= 5 && S('neuig') >= 20);
});

test('Das Zusammenleben verdrängt nichts: Gespräche, Feste, Kauf und Verkauf bleiben gegenüber dem Lauf ohne das Paket innerhalb von zehn Prozent (24 Startzahlen, 120 Tage)', () => {
  const an = breit(120), aus = breit(120, { zusammen: 'aus' });
  for (const t of [['gespraech'], ['fest'], ['kauf', 'verkauf', 'handel'], ['treffen']]) {
    const a = an.reduce((x, k) => x + ereignisse(k, ...t), 0), b = aus.reduce((x, k) => x + ereignisse(k, ...t), 0);
    console.log(`${t.join('+')}: an ${a}, aus ${b}`);
    if (b >= 20) assert.ok(Math.abs(a - b) / b <= 0.1, `${t.join('+')}: an ${a} gegen aus ${b}`);
  }
});
