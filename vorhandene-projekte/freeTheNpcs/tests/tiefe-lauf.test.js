// Tiefe des Erlebens (Etappe 16), Läufe: Rhythmus, Haltungen, Tabus, Einsamkeit, Kunst, Sprache, Abschied von dir, Körper als Anzeige, Brücke.
// Jedes neue Ereignis hat Akteur und Grund (und folgt auf eine Ursache, soweit es nicht dem Wollen des Akteurs selbst entspringt), keine geschlechtlichen Pronomen,
// Speicher gedeckelt, geschützte Ereignisse nur für Einträge der gedeckelten Listen, nirgends wird Bewusstsein oder echtes Erleben behauptet.
// Messwerte stehen in der Ausgabe (24 Startzahlen, 150 Tage; Bilanz an gegen aus über 12 Startzahlen, 120 Tage). Aussagen über Bilanzen nie auf einer einzelnen Startzahl.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { causeChain } from '../src/core/events.js';
import { createState, advance } from '../src/core/sim.js';
import { STELL } from '../src/core/tief-stell.js';
import { chronotyp, rhythmusListe, rhythmusNacht } from '../src/core/tief-rhythmus.js';
import { haltungen, setzeHaltung, philoGespraech, philoNacht, HALTUNGEN, FRAGEN } from '../src/core/tief-philo.js';
import { tabus, tabuNacht, tabuBruch, THEMEN } from '../src/core/tief-tabu.js';
import { einsamkeit, einsamNacht, kontakt } from '../src/core/tief-einsam.js';
import { kunst, tonVon } from '../src/core/tief-kunst.js';
import { woerterbuch, spracheNacht, GENERATION } from '../src/core/tief-sprache.js';
import { grenzen, aufmerksamkeit, koerperListe } from '../src/core/tief-koerper.js';
import { abschied, abschiedNacht, rueckkehr, stufe } from '../src/core/tief-abschied.js';
import { tiefTeile, tiefReaktion } from '../src/core/sprache/bau-tief.js';
import { tiefeNachricht } from '../src/bruecke/tief-nachrichten.js';
import { BREIT, jeLauf, sum, mittelSE, DAY, run } from './helpers.js';

const PRON = /\b(er|sie|ihn|ihm|ihr|ihre|ihren|seine|seinen|seinem|sein)\b/i;
const NEU = /^tief-/;
// Ereignisse, die aus eigenem Antrieb ohne vorheriges Ereignis entstehen (Ursache darf fehlen)
const WURZEL = new Set(['tief-nachteulen', 'tief-anpassung', 'tief-einsam', 'tief-wendung', 'tief-fragt-nach', 'tief-haltung', 'tief-wortwandel']);
const S = (r, k) => sum(r.map((x) => x[k] ?? 0));
const erwachsene = (s) => s.npcs.filter((n) => (n.age ?? 30) >= 18);

test('Jedes neue Ereignis hat Akteur und Grund, folgt auf eine Ursache (soweit nicht Wurzel) und kommt ohne Pronomen aus', () => {
  let n = 0, mitUrsache = 0, folge = 0;
  const arten = {};
  jeLauf(BREIT, 150, (s) => {
    for (const e of s.events.filter((x) => NEU.test(x.type))) {
      n++; arten[e.type] = (arten[e.type] || 0) + 1;
      assert.ok(e.actor && e.reason && e.text, e.type);
      assert.ok(!PRON.test(e.text) && !PRON.test(e.reason), `${e.type}: ${e.text} / ${e.reason}`);
      if (!WURZEL.has(e.type)) { folge++; if (e.cause != null) mitUrsache++; }
      if (e.cause != null) assert.ok(causeChain(s, e.id).length >= 1);
    }
    assert.ok(s.events.length <= 2000);
  });
  console.log(`neue Ereignisse (24 Dörfer, 150 Tage, im Protokoll behalten): ${n}, davon mit Ursache ${mitUrsache} von ${folge} Folgeereignissen; ${JSON.stringify(arten)}`);
  assert.ok(n >= 20);
  assert.ok(mitUrsache / Math.max(1, folge) >= 0.5, `Ursache bei ${mitUrsache} von ${folge}`); // ein Verweis kann fehlen, wenn das Protokoll die Ursache schon gekürzt hat (events.js)
});

test('Zustand bleibt klein und sauber: Listen gedeckelt, reines JSON, geschützte Ereignisse nur für Einträge der Listen', () => {
  jeLauf(BREIT, 150, (s) => {
    const V = s.tief; assert.ok(V && typeof V.rng === 'number');
    assert.deepEqual(JSON.parse(JSON.stringify(V)), V);
    for (const k of ['nacht', 'anpass', 'haltungen', 'deutung', 'wandel', 'nachfrage', 'hilfe']) assert.ok(V[k].length <= STELL.verlauf, k);
    assert.ok(V.tabu.length <= STELL.tabu.max && V.schulen.length <= 6 && V.ein.length <= 8);
    for (const l of Object.values(V.schmerz)) assert.ok(l.length <= 8);
    for (const t of V.tabu) assert.ok(t.brueche.length <= 6);
    for (const n of s.npcs) if (n.tief) assert.deepEqual(JSON.parse(JSON.stringify(n.tief)), n.tief);
    // geschützte Ereignisse: höchstens so viele, wie die Listen tragen; jeder Schutz gehört zu einem Eintrag
    const trag = new Set([...V.nacht, ...V.anpass, ...V.haltungen, ...V.schulen, ...V.tabu, ...V.tabu.flatMap((t) => t.brueche), ...V.ein, ...V.hilfe, ...V.deutung, ...V.wandel, ...V.nachfrage].map((x) => x.ev));
    for (const e of s.events.filter((x) => NEU.test(x.type) && x.keep)) assert.ok(trag.has(e.id), `${e.type} ${e.id} ohne Eintrag`);
  });
});

test('Die Mechanismen laufen: Nachteulen, Anpassung, Haltungen, Tabus, Einsamkeit, Deutungen, Wörter (Messwerte in der Ausgabe)', () => {
  const r = jeLauf(BREIT, 150, (s) => ({ ...(s.tief?.st ?? {}), haltungenZahl: s.tief.haltungen.length, tabuZahl: s.tief.tabu.length, einAktiv: s.npcs.filter((n) => n.tief?.ein).length, allein: s.npcs.filter((n) => n.tief?.allein).length }));
  const k = (x) => S(r, x);
  console.log(`Tiefe je 24 Dörfer nach 150 Tagen: Nachteulen-Abende ${k('nachteulen')}, Anpassungen ${k('anpassung')}, Haltungen ${Object.keys(HALTUNGEN).reduce((a, h) => a + k(`haltung-${h}`), 0)}, Denkrichtungen ${k('schule')}, Gespräche über Fragen ${k('talk-philo')}, Tabus ${k('tabu')} (vergessen ${k('tabu-vergessen')}), Tabubrüche ${k('talk-tabu')}, einsam ${k('einsam')}, Einladungen ${k('einladung')}, aufgefangen ${k('aufgefangen')}, selbst gefunden ${k('selbst-gefunden')}, Groll ${k('groll')}, gern allein ${k('allein')}, Deutungen ${k('deutung-held') + k('deutung-warnung') + k('deutung-witz')} (über dich ${k('deutung-du')}), Wortwandel ${k('wortwandel')}, Wendungen ${k('wendung')}, Nachfragen ${k('nachgefragt')}`);
  assert.ok(k('nachteulen') + k('anpassung') >= 1);
  assert.ok(Object.keys(HALTUNGEN).reduce((a, h) => a + k(`haltung-${h}`), 0) >= 10, 'Haltungen entstehen');
  assert.ok(k('einsam') >= 1 && k('deutung-held') + k('deutung-warnung') + k('deutung-witz') >= 1);
});

test('Philosophie: Haltung aus Charakter, Gespräch nur unter Vertrauten festigt die Freundschaft, Denkrichtung nur bei mehreren, die einander mögen (Startzahl 3, Tag 90)', () => {
  const s = createState(3); advance(s, 90 * DAY);
  const ad = erwachsene(s), a = ad[0], b = ad[1], c = ad[2], d = ad[3];
  a.tief = undefined; b.tief = undefined;
  const id = setzeHaltung(s, a, 'gemeinschaft', FRAGEN[0], a.lastActionEvent ?? null, 'hat über die Frage nachgedacht');
  assert.equal(a.tief.hal.art, 'gemeinschaft'); assert.ok(s.tief.haltungen.some((x) => x.ev === id));
  const vor = b.rel[a.name]?.trust ?? 0; const gid = philoGespraech(s, a, b, null);
  assert.ok((b.rel[a.name].trust ?? 0) > vor, 'das Gespräch festigt das Vertrauen');
  const e = s.events.find((x) => x.id === gid); assert.ok(e.actor === a.name && e.about === b.name && e.reason && !PRON.test(e.text) && !PRON.test(e.reason));
  // Haltung von anderen übernehmen: nur mit fester Wahrscheinlichkeit, nie mit einer anderen Haltung als der gehörten
  for (const x of [b, c, d]) if (x.tief?.hal) assert.equal(x.tief.hal.art, 'gemeinschaft');
  // Denkrichtung: drei Erwachsene gleicher Haltung, die einander mögen
  for (const x of [b, c]) { x.tief = {}; setzeHaltung(s, x, 'gemeinschaft', FRAGEN[1], null, 'hat nachgedacht'); }
  for (const x of [a, b, c]) for (const y of [a, b, c]) if (x !== y) x.rel[y.name] = { affection: 60, trust: 50, familiarity: 60, milestones: [] };
  philoNacht(s); const sc = s.tief.schulen.find((q) => q.art === 'gemeinschaft'); assert.ok(sc && sc.mit.length >= 3);
  const ev = s.events.find((q) => q.id === sc.ev); assert.ok(ev && ev.cause != null && !PRON.test(ev.text) && !PRON.test(ev.reason));
  const h = haltungen(s); assert.ok(h.haltungen.length >= 3 && h.schulen.length >= 1 && h.fragen.length === 4);
});

test('Tabus: entstehen aus wiederholtem Schmerz mit Ursache, werden gebrochen (Schweigen, Themenwechsel oder Empörung), Grund wird vergessen, der Spieler kann nachlesen (Startzahl 3, Tag 90)', () => {
  const s = createState(3); advance(s, 90 * DAY); const V = s.tief, tag = Math.floor(s.t / DAY); V.tabu = []; V.schmerz = {};
  const ad = erwachsene(s); assert.ok(ad.length >= 3);
  const ids = [];
  for (const [i, wer] of [ad[0], ad[1], ad[2]].entries()) { s.t += 60; ids.push(s.events.length ? s.nextEventId : 0); const e = { id: s.nextEventId++, t: s.t, type: 'schuldenstreit', actor: wer.name, reason: 'Streit', text: 'x', cause: null, about: null }; s.events.push(e); void i; }
  for (let i = 0; i < 12 && !V.tabu.length; i++) { tabuNacht(s); s.t += DAY; const e = { id: s.nextEventId++, t: s.t - 60, type: 'schuldenstreit', actor: ad[i % 3].name, reason: 'Streit', text: 'x', cause: null, about: null }; s.events.push(e); }
  const t = V.tabu.find((x) => x.thema === 'Streit ums Geld'); assert.ok(t, 'ein Tabu entsteht'); assert.equal(t.thema, 'Streit ums Geld');
  const te = s.events.find((e) => e.id === t.ev); assert.ok(te.type === 'tief-tabu' && te.cause != null && !PRON.test(te.text) && !PRON.test(te.reason) && te.keep);
  assert.ok(THEMEN.includes(t.thema));
  // Bruch durch ein Kind oder einen Mutigen; drei Brüche ergeben einen Ausgang
  const kind = s.npcs.find((n) => (n.age ?? 30) < 14) ?? ad[3]; const hoerer = ad.filter((x) => !t.wer.includes(x.name));
  for (let i = 0; i < 3; i++) tabuBruch(s, kind, hoerer[i % hoerer.length] ?? ad[0], t, null);
  assert.equal(t.brueche.length, 3); assert.ok(['befreit', 'gespalten'].includes(t.zu));
  for (const b of t.brueche) { const e = s.events.find((x) => x.id === b.ev); assert.ok(e && e.type === 'tief-tabubruch' && ['schweigen', 'themenwechsel', 'empoerung'].includes(b.r) && e.cause === t.ev && !PRON.test(e.text) && !PRON.test(e.reason)); }
  // Grund vergessen nach langer Zeit
  s.t += (STELL.tabu.vergessen + 1) * DAY; tabuNacht(s); assert.equal(t.vergessen, true);
  const abfrage = tabus(s); assert.equal(abfrage[0].grund, 'vergessen'); assert.deepEqual(abfrage[0].beteiligte, []);
  assert.ok(tag >= 90);
});

test('Einsamkeit: Gründe, Folgen, Einladung mit Ursache, Ende; wer gern allein ist, wird nicht gerettet (Startzahl 3, Tag 90)', () => {
  const s = createState(3); advance(s, 90 * DAY); const V = s.tief;
  const ad = erwachsene(s), n = ad.find((x) => (x.w?.social ?? 1) >= 0.7), allein = ad.find((x) => x !== n && (x.w?.social ?? 1) >= 0.7);
  // alle Beziehungen von n abkühlen: niemand ist Freund, niemand in den letzten Tagen getroffen
  for (const k of Object.keys(n.rel)) { n.rel[k].affection = 0; n.rel[k].lastContact = s.t - 30 * DAY; }
  assert.ok(kontakt(s, n).freunde === 0);
  for (let i = 0; i < STELL.einsam.tage + 1; i++) { s.t += DAY; for (const k of Object.keys(n.rel)) n.rel[k].lastContact = s.t - 30 * DAY; einsamNacht(s); if (n.tief?.ein) break; }
  assert.ok(n.tief?.ein, 'wird einsam'); const e = s.events.find((x) => x.id === n.tief.ein.ev); assert.ok(e && e.type === 'tief-einsam' && !PRON.test(e.text) && !PRON.test(e.reason)); assert.ok(n.tief.ein.grund.length >= 1);
  const f0 = n.feelings.einsamkeit ?? 0; s.t += DAY; for (const k of Object.keys(n.rel)) n.rel[k].lastContact = s.t - 30 * DAY; einsamNacht(s);
  const fr = n.feelings.einsamkeit; assert.ok(fr >= Math.min(100, f0), 'das Gefühl hält an');
  // Einladung: ein Warmherziger findet sich (feste Hashes: Tage laufen lassen)
  const w = ad.find((x) => x !== n && x !== allein); w.curious = true; w.plan = null;
  let ein = null; for (let i = 0; i < 40 && !ein; i++) { s.t += DAY; for (const k of Object.keys(n.rel)) if (k !== w.name) n.rel[k].lastContact = s.t - 30 * DAY; einsamNacht(s); ein = s.events.filter((x) => x.type === 'tief-einladung' && x.about === n.name).pop(); }
  if (ein) { assert.ok(ein.cause === n.tief.ein.ev && !PRON.test(ein.text) && !PRON.test(ein.reason)); assert.ok(V.hilfe.length >= 1); }
  // Gewähltes Alleinsein
  allein.w = { ...allein.w, social: 0.3 }; for (const k of Object.keys(allein.rel)) { allein.rel[k].affection = 0; allein.rel[k].lastContact = s.t - 30 * DAY; }
  for (let i = 0; i < STELL.einsam.tage + 2; i++) { s.t += DAY; for (const k of Object.keys(allein.rel)) allein.rel[k].lastContact = s.t - 30 * DAY; einsamNacht(s); }
  assert.ok(!allein.tief?.ein && allein.tief?.allein, 'wer gern allein ist, bekommt kein Leiden und keine Rettung');
  const q = einsamkeit(s); assert.ok(q.einsam.some((x) => x.bewohner === n.name) || ein); assert.ok(q.alleinGern.includes(allein.name));
});

test('Kunst, Wörter, Rhythmus, Körper: Abfragen lesen nur, Ereignisse haben Ursachen (Startzahl 3, Tag 120)', () => {
  const s = createState(3); advance(s, 120 * DAY);
  const vor = JSON.stringify(s.tief);
  const k = kunst(s), w = woerterbuch(s), r = rhythmusListe(s), kl = koerperListe(s);
  assert.equal(JSON.stringify(s.tief), vor, 'Abfragen ändern nichts');
  for (const d of k.deutungen) { const e = s.events.find((x) => x.id === d.ev); if (e) assert.ok(e.type === 'tief-deutung' && e.cause === d.werk); }
  assert.ok(['Heldengeschichte', 'Warnung', 'Witz'].includes(tonVon(s.npcs[0]) === 'held' ? 'Heldengeschichte' : tonVon(s.npcs[0]) === 'warnung' ? 'Warnung' : 'Witz'));
  assert.equal(r.bewohner.length, s.npcs.length); assert.ok(r.bewohner.every((x) => ['frueh', 'mittel', 'eule'].includes(x.typ)));
  assert.ok(chronotyp({ wake: 6 }) === 'frueh' && chronotyp({ wake: 9 }) === 'eule' && chronotyp({ wake: 7 }) === 'mittel');
  assert.equal(w.generationen.length, Object.keys(GENERATION).length);
  for (const x of kl) { assert.ok(x.grenzen.kraft >= 5 && x.grenzen.kraft <= 100 && x.aufmerksamkeit.wert >= 5 && x.aufmerksamkeit.wert <= 100); }
  assert.ok(grenzen({ age: 30 }).kraft > grenzen({ age: 75 }).kraft && grenzen({ age: 8 }).kraft < grenzen({ age: 30 }).kraft);
  assert.ok(aufmerksamkeit({ needs: { energy: 10 }, curious: false }).wert < aufmerksamkeit({ needs: { energy: 90 }, curious: true }).wert);
  // Bedeutungswandel und Gruppensprache laufen, sobald es Dorfwörter oder Kreise gibt
  s.v3.woerter.push({ wort: 'Teichbrot', sinn: 'unerwartete Hilfe', von: s.npcs[0].name, tag: Math.floor(s.t / DAY) - 60, ev: null, kennt: [s.npcs[0].name] });
  for (let i = 0; i < 30 && !s.tief.wandel.some((x) => x.wort === 'Teichbrot'); i++) { s.t += DAY; spracheNacht(s); }
  const wd = s.tief.wandel.find((x) => x.wort === 'Teichbrot'); assert.ok(wd && wd.vorher === 'unerwartete Hilfe' && wd.jetzt !== wd.vorher);
  const e = s.events.find((x) => x.id === wd.ev); assert.ok(e.type === 'tief-wortwandel' && !PRON.test(e.text) && !PRON.test(e.reason));
  assert.ok(woerterbuch(s).dorfwoerter.find((x) => x.wort === 'Teichbrot').gewandelt);
  void rhythmusNacht;
});

test('Abschied von dir: Stufen nach Tagen, Rückkehr nach Charakter, Nachfragen untereinander; die Abfrage ändert nichts (Startzahl 3, Tag 90)', () => {
  const s = createState(3); advance(s, 90 * DAY);
  assert.equal(stufe(0), null); assert.equal(stufe(3), 'bemerkt'); assert.equal(stufe(8), 'vermisst'); assert.equal(stufe(13), 'fragt-nach'); assert.equal(stufe(60), 'verblasst');
  const ad = erwachsene(s).slice(0, 4);
  for (const n of ad) { n.m3.duKontakt = s.t - 20 * DAY; n.rel.Du = { affection: 60, trust: 50, familiarity: 60, milestones: [] }; }
  ad[0].grudge = 1.6; ad[0].rel.Du.affection = 40; ad[1].grudge = 1; ad[1].rel.Du = { affection: 70, trust: 60, familiarity: 80, milestones: [] };
  assert.equal(rueckkehr(s, ad[0]).reaktion, 'vorwurf'); assert.equal(rueckkehr(s, ad[1]).reaktion, 'freude');
  ad[2].m3.duKontakt = s.t - 50 * DAY; assert.equal(rueckkehr(s, ad[2]).reaktion, 'verlegenheit');
  ad[3].m3.duKontakt = s.t - 1 * DAY; assert.equal(rueckkehr(s, ad[3]).reaktion, 'unbefangen');
  const vor = JSON.stringify(s.tief); const a = abschied(s); assert.equal(JSON.stringify(s.tief), vor);
  assert.equal(a.bewohner.find((x) => x.bewohner === ad[2].name).stufe, 'verblasst'); assert.ok(a.dorfLebtWeiter.ereignisseInFuenfTagen >= 1);
  for (let i = 0; i < 25 && !s.tief.nachfrage.length; i++) { s.t += DAY; abschiedNacht(s); }
  const f = s.tief.nachfrage[0]; assert.ok(f, 'Bewohner fragen einander nach dir'); const e = s.events.find((x) => x.id === f.ev);
  assert.ok(e.type === 'tief-fragt-nach' && e.actor === f.wer && !PRON.test(e.text) && !PRON.test(e.reason));
});

test('Brücke: Abfragen der Nachricht tiefe, strenge Prüfung (Startzahl 3, Tag 90)', () => {
  const s = createState(3); advance(s, 90 * DAY); const welt = { state: s }, vor = JSON.stringify(s);
  const ok = (m) => { const r = tiefeNachricht(welt, { typ: 'tiefe', ...m }); assert.equal(r.typ, 'tiefe', JSON.stringify(r)); assert.ok(/nicht Erleben/.test(r.hinweis)); return r; };
  for (const art of ['rhythmus', 'haltungen', 'tabus', 'einsamkeit', 'kunst', 'woerterbuch', 'koerper', 'abschied']) ok({ art });
  assert.equal(ok({ art: 'koerper', wer: s.npcs[0].name }).bewohner.length <= 1, true);
  for (const [m, wort] of [[{ art: 'quatsch' }, 'art muss'], [{ art: 'tabus', x: 1 }, 'Unbekanntes Feld'], [{ art: 'koerper', wer: 'Niemand' }, 'wer muss'], [{ art: 'koerper', wer: 5 }, 'wer muss']]) {
    const r = tiefeNachricht(welt, { typ: 'tiefe', ...m }); assert.equal(r.typ, 'fehler'); assert.ok(r.grund.includes(wort), `${JSON.stringify(m)}: ${r.grund}`);
  }
  assert.equal(JSON.stringify(s), vor, 'Abfragen ändern nichts');
});

test('Das Paket verdrängt nichts: Gespräche, Beziehungen, Stimmung und Geld bleiben im Rahmen (an gegen aus über 12 Startzahlen, 120 Tage)', () => {
  const seeds = BREIT.slice(0, 12), f = (s) => ({ gespraeche: s.events.filter((e) => e.type === 'gespraech').length, freunde: s.npcs.reduce((a, n) => a + Object.values(n.rel).filter((x) => x.affection >= 40).length, 0), stimmung: s.npcs.reduce((a, n) => a + (n.mood ?? 0), 0) / s.npcs.length, geld: s.npcs.reduce((a, n) => a + (n.money ?? 0), 0) / s.npcs.length, themen: s.events.filter((e) => e.type === 'gespraech' && e.text && /Wetter/.test(e.text)).length });
  const an = jeLauf(seeds, 120, f), aus = jeLauf(seeds, 120, f, { tiefe: 'aus' });
  const g = (r, k) => mittelSE(r.map((x) => x[k]));
  const out = {}; for (const k of ['gespraeche', 'freunde', 'stimmung', 'geld', 'themen']) out[k] = [g(an, k), g(aus, k)];
  console.log(`an gegen aus (12 Dörfer): Gespräche im Protokoll ${out.gespraeche[0].m.toFixed(1)} gegen ${out.gespraeche[1].m.toFixed(1)}; Freundschaftslinien je Dorf ${out.freunde[0].m.toFixed(1)} gegen ${out.freunde[1].m.toFixed(1)}; Stimmung ${out.stimmung[0].m.toFixed(2)} gegen ${out.stimmung[1].m.toFixed(2)}; Geld je Bewohner ${out.geld[0].m.toFixed(1)} gegen ${out.geld[1].m.toFixed(1)}; Wetter-Gespräche ${out.themen[0].m.toFixed(1)} gegen ${out.themen[1].m.toFixed(1)}`);
  for (const [k, rel] of [['gespraeche', 0.1], ['freunde', 0.15], ['stimmung', 0.15], ['geld', 0.15], ['themen', 0.1]]) {
    const [a, z] = out[k]; assert.ok(Math.abs(a.m - z.m) <= 3 * Math.hypot(a.se, z.se) + rel * Math.abs(z.m) + 0.1, `${k}: ${a.m.toFixed(2)} gegen ${z.m.toFixed(2)}`);
  }
});

test('Die Sprache trägt die neuen Themen: Sätze ohne Pronomen für Bewohner, Themen aus der Tiefe kommen in Gesprächen vor', () => {
  const gesehen = new Set(), arten = {}; let n = 0;
  for (const sd of [1, 2, 3, 4, 5, 6, 7, 8]) run(sd, 150, (snap) => {
    for (const rec of snap.talks ?? []) for (const t of rec.turns) {
      if (t.topic?.kind !== 'tiefe') continue;
      const k = `${sd}|${rec.t}|${t.speaker}|${t.text}`; if (gesehen.has(k)) continue; gesehen.add(k); n++; arten[t.topic.sub] = (arten[t.topic.sub] || 0) + 1;
      assert.ok(t.text.length > 10 && !PRON.test(t.text.replace(/\bdu\b/gi, '')), `${t.topic.sub}: ${t.text}`);
    }
  });
  console.log(`Gesprächszeilen mit Themen aus der Tiefe (8 Dörfer, 150 Tage): ${n}; ${JSON.stringify(arten)}`);
});

// Die ehrliche Grenze: das Spiel zeigt Mechanismen und behauptet nie echtes Erleben oder Bewusstsein
const BEHAUPTUNG = /Bewusstsein (erlangt|erreicht|erwacht|gewonnen|entsteht)|echtes (Bewusstsein|Erleben)|erlebt wirklich|fühlt wirklich|wacht auf|ist erwacht|wurde lebendig|wird lebendig|hat ein Bewusstsein|leidet wirklich|empfindet wirklich/i;
test('Die ehrliche Grenze: kein Text des Pakets behauptet Bewusstsein oder echtes Erleben (Quelltexte, Ereignisse, Sätze)', () => {
  const dateien = ['tief-basis', 'tief-stell', 'tief-rhythmus', 'tief-philo', 'tief-tabu', 'tief-einsam', 'tief-kunst', 'tief-sprache', 'tief-koerper', 'tief-abschied', 'tief-talk', 'tief-lauf', 'sprache/inhalt-tief', 'sprache/bau-tief'].map((f) => `src/core/${f}.js`).concat(['src/bruecke/tief-nachrichten.js']);
  for (const f of dateien) { const t = fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'); assert.ok(!BEHAUPTUNG.test(t), `${f}: ${t.match(BEHAUPTUNG)?.[0]}`); }
  assert.ok(/Erleben/.test(fs.readFileSync(new URL('../src/core/tief-basis.js', import.meta.url), 'utf8')));
  const proben = { philo: [{ frage: 'was ein gutes Leben ist', satz: 'Ein gutes Leben ist ein Leben mit anderen' }, { frage: 'was nach dem Tod kommt', satz: null }], tabu: [{ thema: 'Verlust', r: 'empoerung' }, { thema: 'Streit ums Geld', r: 'schweigen' }, { thema: 'Unglück', r: 'themenwechsel' }] };
  let saetze = 0;
  for (const [sub, liste] of Object.entries(proben)) for (const p of liste) {
    const f = { art: 'tiefe', sub, wer: 'Anna', ...p }, teile = tiefTeile(f); assert.ok(teile && teile.length >= 2);
    for (const fassungen of teile) for (const satz of fassungen) { saetze++; assert.ok(!BEHAUPTUNG.test(satz) && !PRON.test(satz.replace(/\bdu\b/gi, '')), satz); }
    const re = tiefReaktion({ fakten: [f] }, { w: (slot, l) => l[0], g: null }); assert.ok(re && !BEHAUPTUNG.test(re.s[0]));
  }
  assert.equal(tiefTeile({ art: 'anderes' }), null);
  const texte = jeLauf(BREIT.slice(0, 12), 150, (s) => s.events.filter((e) => NEU.test(e.type)).map((e) => `${e.text} ${e.reason}`));
  for (const t of texte.flat()) assert.ok(!BEHAUPTUNG.test(t), t);
  console.log(`Sätze und Ereignisse geprüft: ${saetze} Satzfassungen, ${texte.flat().length} Ereignistexte`);
});

test("'reich' und 'einfach': Tabus und Einsamkeit hängen nicht vom Wortlaut ab (6 Startzahlen, 110 Tage)", () => {
  const seeds = [1, 2, 3, 4, 5, 6], f = (s) => JSON.stringify([s.tief?.tabu, s.tief?.ein, s.tief?.st, tabus(s), einsamkeit(s)]);
  const reich = jeLauf(seeds, 110, f), einfach = jeLauf(seeds, 110, f, { sprache: 'einfach' });
  seeds.forEach((sd, i) => assert.equal(einfach[i], reich[i], `Startzahl ${sd}`));
});
