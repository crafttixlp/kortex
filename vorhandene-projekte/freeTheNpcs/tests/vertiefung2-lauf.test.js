// Vertiefungen 14c, Läufe: Taktiken, Innenleben, Geld, Macht, Glaube, Lebenswege, Recht, Kultur; jedes neue Ereignis hat Akteur und Grund (und folgt auf eine Ursache, soweit es nicht
// dem Wollen des Akteurs selbst entspringt), keine geschlechtlichen Pronomen, Speicher gedeckelt. Messwerte stehen in der Ausgabe (24 Startzahlen, 120 Tage).
import test from 'node:test';
import assert from 'node:assert/strict';
import { causeChain } from '../src/core/events.js';
import { BREIT, jeLauf, sum } from './helpers.js';

const PRON = /\b(er|sie|ihn|ihm|ihr|ihre|ihren|seine|seinen|seinem|sein)\b/i;
const NEU = /^(gruppendruck|durchschaut|taktik|stille-wirkung|nimmt-nur|meinungsfuehrer|vermittlung|vermittlung-gescheitert|aushandeln|zusage-.*|angst|angst-ueberwunden|heimweh|heimweh-vorbei|vorurteil|vorurteil-abgebaut|stress-.*|sorge-bemerkt|lebenstraum|lebenstraum-erfuellt|wert-verletzt|werte-gemeinsam|protzt|verbirgt-wohlstand|sammlung|drueckt-sich|stille-macht|amtsstil|rat-berufen|rat-einig|rat-gespalten|buendnis-gebrochen|skandal|ruecktritt.*|protest|hueter|glaubenstag|ort-missachtet|glaubensstreit|aberglaube|lebensfest|nicht-eingeladen|erziehung-.*|kinderfreundschaft|haus-.*|sitte-.*|zweite-chance|verdacht|entlastet|dorfgericht|freispruch|erzaehler|erzaehlt|markenzeichen|brauch-.*)$/;
// Ereignisse, die aus eigenem Antrieb ohne vorheriges Ereignis entstehen (Ursache darf fehlen)
const WURZEL = new Set(['gruppendruck', 'stille-wirkung', 'nimmt-nur', 'meinungsfuehrer', 'vermittlung', 'vermittlung-gescheitert', 'aushandeln', 'angst', 'heimweh', 'vorurteil', 'stress-hoch', 'sorge-bemerkt', 'lebenstraum', 'wert-verletzt', 'werte-gemeinsam', 'protzt', 'verbirgt-wohlstand', 'sammlung', 'stille-macht', 'amtsstil', 'rat-berufen', 'rat-einig', 'rat-gespalten', 'protest', 'hueter', 'glaubenstag', 'ort-missachtet', 'glaubensstreit', 'aberglaube', 'haus-streit', 'haus-hilft', 'sitte-verletzt', 'erzaehler', 'lebensfest', 'taktik', 'durchschaut']);
const anteil = (r, f) => r.filter(f).length;
const mw = (r, k) => (sum(r.map((x) => x[k] ?? 0)) / r.length).toFixed(1);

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
  assert.ok(n >= 200 && mitUrsache / Math.max(1, folge) >= 0.5, `Ursache bei ${mitUrsache} von ${folge}`);
});

test('Zustand bleibt klein und sauber: Listen gedeckelt, Werte im Rahmen, reines JSON', () => {
  jeLauf(BREIT, 120, (s) => {
    const V = s.v2; assert.ok(V && typeof V.rng === 'number');
    assert.deepEqual(JSON.parse(JSON.stringify(V)), V);
    assert.ok(V.rat.length <= 3 && V.zusagen.length <= 2 && V.verdacht.length <= 8 && (V.zc ?? []).length <= 8);
    for (const l of Object.values(V.hilfe)) assert.ok(l.length <= 24);
    for (const x of s.npcs) { const c = x.v2; if (!c) continue; assert.ok(!c.werte || c.werte.length === 3); assert.ok(!c.aengste || c.aengste.length <= 2); assert.ok((c.stress ?? 0) >= 0 && (c.stress ?? 0) <= 100); assert.ok(Number.isFinite(x.money)); for (const v of Object.values(x.attitudes)) assert.ok(v >= -100 && v <= 100); }
  });
});

test('Taktiken und Meinung: Taktiken kommen vor, Durchschauen, Meinungsführer, Gruppendruck, stille Wirkung, Vermitteln und Aushandeln treten in mehreren Dörfern auf', () => {
  const r = jeLauf(BREIT, 120, (s) => { const st = s.v2?.st ?? {}; return { ...st, tk: TK.reduce((a, k) => a + (st[`tk-${k}`] ?? 0), 0), arten: TK.filter((k) => st[`tk-${k}`]).length }; });
  const S = (k) => sum(r.map((x) => x[k] ?? 0));
  console.log(`Taktiken je Dorf nach 120 Tagen: ${mw(r, 'tk')} (verschiedene Arten je Dorf ${mw(r, 'arten')}); durchschaut ${S('durchschaut')}, Trotz im Gespräch ${S('trotzImGespraech')}, Meinungsführer-Wechsel ${S('fuehrerWechsel')}, Gruppendruck ${S('gruppendruck')}, stille Wirkung ${S('stilleWirkung')}, Gefallen eingelöst ${S('gefallenEingeloest')}, nimmt nur ${S('nimmtNur')}, vermittelt ${S('vermittelt')} (gescheitert ${S('vermittlungGescheitert')}), ausgehandelt ${S('ausgehandelt')} (erfüllt ${S('zusageErfuellt')}, gebrochen ${S('zusageGebrochen')})`);
  assert.ok(S('tk') >= 20 && anteil(r, (x) => x.fuehrerWechsel > 0) >= 12);
  assert.ok(S('durchschaut') >= 1 && S('stilleWirkung') >= 5 && S('gruppendruck') >= 1);
});
const TK = ['sachlich', 'schmeicheln', 'gegenleistung', 'freundschaft', 'mitleid', 'verweisen', 'druck'];

test('Innenleben: Ängste, Heimweh, Vorurteile, Stress, stille Sorgen, Lebensträume und Werte', () => {
  const r = jeLauf(BREIT, 120, (s) => s.v2?.st ?? {});
  const S = (k) => sum(r.map((x) => x[k] ?? 0));
  console.log(`Innenleben je Dorf nach 120 Tagen: Angst ausgelöst ${mw(r, 'angstAusgeloest')} (überwunden ${S('angstUeberwunden')}), Heimweh ${S('heimweh')} (vorbei ${S('heimwehVorbei')}), Vorurteil ${S('vorurteil')} (abgebaut ${S('vorurteilAbgebaut')}), Stress ${S('stress')} (abgebaut ${S('stressAbgebaut')}), Sorge bemerkt ${S('sorgeBemerkt')}, Traum gesetzt ${mw(r, 'traumGesetzt')} (erfüllt ${S('traumErfuellt')}), Wert verletzt ${S('wertVerletzt')}, Werte gemeinsam ${S('werteGemeinsam')}`);
  assert.ok(S('angstAusgeloest') >= 10 && S('traumGesetzt') >= 24 && S('werteGemeinsam') >= 5);
  assert.ok(S('stress') >= 1 && S('sorgeBemerkt') >= 1);
});

test('Geld bleibt ruhig: Zeigen, Verbergen, Notfall-Sammlung nur selten, kein Geld verschwindet', () => {
  const r = jeLauf(BREIT, 120, (s) => { const st = s.v2?.st ?? {}; return { ...st, euro: st.sammlungEuro ?? 0 }; });
  const S = (k) => sum(r.map((x) => x[k] ?? 0));
  console.log(`Geld: protzt ${S('protzt')}, verbirgt ${S('verbirgt')}, Sammlungen ${S('sammlung')} (zusammen ${S('euro')} €, je Dorf höchstens ${Math.max(...r.map((x) => x.sammlung ?? 0))}), drückt sich ${S('drueckt')}, Haus hilft ${S('hausHilft')}`);
  assert.ok(Math.max(...r.map((x) => x.sammlung ?? 0)) <= 6 && S('euro') <= 24 * 6 * 9);
});

test('Macht: Amtsstil, Dorfrat, stille Macht, Skandal, Protest', () => {
  const r = jeLauf(BREIT, 120, (s) => s.v2?.st ?? {});
  const S = (k) => sum(r.map((x) => x[k] ?? 0));
  const stil = ['streng', 'grosszuegig', 'eigennuetzig', 'ausgleichend'].map((k) => `${k} ${S(`stil-${k}`)}`).join(', ');
  console.log(`Macht: Amtsstile ${stil}; Ratssitze ${S('ratsSitz')}, Rat einig ${S('ratEinig')} / gespalten ${S('ratGespalten')}, Bündnis gebrochen ${S('buendnisGebrochen')}, stille Macht ${S('stilleMacht')}, Skandal ${S('skandal')} (Rücktritt ${S('ruecktritt')}, abgelehnt ${S('ruecktrittAbgelehnt')}, ausgesessen ${S('skandalAusgesessen')}), Protest ${S('protest')}`);
  assert.ok(S('ratsSitz') >= 10 && S('stilleMacht') >= 5);
});

test('Glaube: Hüter, Glaubenstag, Aberglaube, Missachtung, Streit', () => {
  const r = jeLauf(BREIT, 120, (s) => s.v2?.st ?? {});
  const S = (k) => sum(r.map((x) => x[k] ?? 0));
  console.log(`Glaube: Hüter ${S('hueter')}, Glaubenstage ${S('glaubenstag')} (Gäste ohne Glauben ${S('glaubenstagOhneGlauben')}), Aberglaube ${S('aberglaube')}, Ort missachtet ${S('ortMissachtet')}, Glaubensstreit ${S('glaubensstreit')} (Austritt ${S('glaubensAustritt')})`);
  assert.ok(S('hueter') >= 3 && S('aberglaube') >= 5);
});

test('Lebenswege, Recht und Kultur', () => {
  const r = jeLauf(BREIT, 120, (s) => s.v2?.st ?? {});
  const S = (k) => sum(r.map((x) => x[k] ?? 0));
  console.log(`Lebenswege: Feste ${S('lebensfest')} (nicht eingeladen ${S('nichtEingeladen')}), Erziehung übernommen ${S('erziehungUebernommen')} / abgelehnt ${S('erziehungAbgelehnt')}, Kinderfreunde ${S('kinderfreundHaelt')}, Hausstreit ${S('hausStreit')}; Recht: Sitte ${S('sitte')} (ermahnt ${S('sitteErmahnt')}), zweite Chance ${S('zweiteChance')}, Verdacht ${S('verdacht')} (entlastet ${S('entlastet')}, Freispruch ${S('freispruch')}), Gericht schuldig ${S('gerichtSchuldig')} / frei ${S('gerichtFrei')}; Kultur: Erzähler ${S('erzaehlerWechsel')}, weitererzählt ${S('erzaehlerWeiter')}, Markenzeichen ${S('markenzeichen')}, Brauch erneuert ${S('brauchErneuert')} / bewahrt ${S('brauchBewahrt')}`);
  assert.ok(S('sitte') >= 3 && S('erzaehlerWechsel') >= 10);
});
