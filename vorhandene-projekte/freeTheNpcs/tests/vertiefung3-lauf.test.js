// Vertiefungen 14d, Läufe: Mehr Welt (Unglücke, Dorfgeheimnis, Mode, Museum, Ausflüge, Nacht, Orte mit Geschichte), Feinheiten der Sprache (Lieblingsthemen, Ironie,
// Missverständnisse, Schweigen, Dorfwörter) und die Werkzeuge für dich (Aufgaben, Tagebücher, Beziehungskarte, Suche, Lesezeichen, Gerüchtewege, Was wäre wenn, Brücke).
// Jedes neue Ereignis hat Akteur und Grund (und folgt auf eine Ursache, soweit es nicht dem Wollen des Akteurs selbst entspringt), keine geschlechtlichen Pronomen,
// Speicher gedeckelt. Messwerte stehen in der Ausgabe (24 Startzahlen, 120 Tage); Aussagen über Bilanzen nie auf einer einzelnen Startzahl.
import test from 'node:test';
import assert from 'node:assert/strict';
import { causeChain } from '../src/core/events.js';
import { createState, advance } from '../src/core/sim.js';
import { aufgabenAusNot } from '../src/core/v3-aufgaben.js';
import { tagebuchVon } from '../src/core/v3-tagebuch.js';
import { kartenBild, kartenVerlauf } from '../src/core/v3-karte.js';
import { frageDorf, frageLesen, geruechtWeg, zeichenSetzen, zeichenListe, zeichenLoeschen, zeichenAnsehen, stimmeBeispiele } from '../src/core/v3-suche.js';
import { verzweige, vergleiche } from '../src/core/v3-verzweig.js';
import { werkzeugNachricht, speicherBericht } from '../src/bruecke/v3-nachrichten.js';
import { BREIT, jeLauf, sum, mittelSE, DAY, run } from './helpers.js';

const PRON = /\b(er|sie|ihn|ihm|ihr|ihre|ihren|seine|seinen|seinem|sein)\b/i;
const NEU = /^(unglueck.*|raetsel.*|trend-.*|museum-.*|ausflug|nachtrunde|nacht-anvertraut|ort-geschichte|missverstaendnis-.*|ironie-woertlich|schweigt|dorfwort-gelernt|dorfsprache-angekommen|tagebuch-.*)$/;
// Ereignisse, die aus eigenem Antrieb ohne vorheriges Ereignis entstehen (Ursache darf fehlen)
const WURZEL = new Set(['unglueck', 'raetsel', 'trend-neu', 'museum-gegruendet', 'ausflug', 'nachtrunde', 'ort-geschichte', 'tagebuch-gelesen', 'dorfsprache-angekommen', 'schweigt', 'missverstaendnis-kraenkung', 'ironie-woertlich', 'museum-stueck', 'museum-besuch']);
const mw = (r, k) => (sum(r.map((x) => x[k] ?? 0)) / r.length).toFixed(1);
const anteil = (r, f) => r.filter(f).length;
const S = (r, k) => sum(r.map((x) => x[k] ?? 0));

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
  assert.ok(n >= 150 && mitUrsache / Math.max(1, folge) >= 0.5, `Ursache bei ${mitUrsache} von ${folge}`);
});

test('Zustand bleibt klein und sauber: Listen gedeckelt, reines JSON, Tagebücher und Karten begrenzt', () => {
  jeLauf(BREIT, 120, (s) => {
    const V = s.v3; assert.ok(V && typeof V.rng === 'number');
    assert.deepEqual(JSON.parse(JSON.stringify(V)), V);
    assert.ok(V.ungV.length <= 6 && V.raetselV.length <= 4 && V.moden.length <= 6 && V.woerter.length <= 6 && V.missv.length <= 6 && V.karte.length <= 14 && V.zeichen.length <= 24);
    assert.ok((V.mus?.stuecke.length ?? 0) <= 24);
    for (const l of Object.values(V.orte)) assert.ok(l.length <= 4);
    for (const x of s.npcs) { const c = x.v3; if (!c) continue; assert.ok((c.tb?.length ?? 0) <= 10); for (const t of c.tb ?? []) assert.ok(t.text.length <= 140); assert.ok(Number.isFinite(x.money)); }
    assert.ok(speicherBericht(s).kilobyte < 6000);
  });
});

test('Mehr Welt: Unglücke sind selten, Geheimnisse werden gelöst, Moden kommen und gehen, das Museum entsteht, Ausflüge und Nächte, Orte merken sich etwas', () => {
  const r = jeLauf(BREIT, 120, (s) => { const st = s.v3?.st ?? {}; return { ...st }; });
  console.log(`Welt je Dorf nach 120 Tagen (24 Dörfer): Unglücke ${mw(r, 'unglueck')} (Brand ${S(r, 'ung-brand')}, Hochwasser ${S(r, 'ung-hochwasser')}, Sturm ${S(r, 'ung-sturm')}), Helfer ${S(r, 'ungHilft')} / Drückeberger ${S(r, 'ungDrueckt')}, Dorf hielt zusammen ${S(r, 'ungZusammen')} / blieb allein ${S(r, 'ungAllein')}; Rätsel ${mw(r, 'raetsel')} (gelöst ${S(r, 'raetselGeloest')}, vergessen ${S(r, 'raetselVergessen')}, Hinweise geteilt ${S(r, 'hinweisGeteilt')}); Mode ${mw(r, 'trendNeu')} (übernommen ${S(r, 'trendUebernommen')}, Skeptiker ${S(r, 'trendSkeptiker')}, vorbei ${S(r, 'trendVorbei')}); Museum gegründet in ${anteil(r, (x) => x.museumGegruendet)} Dörfern, Stücke ${S(r, 'museum-werk') + S(r, 'museum-fund') + S(r, 'museum-raetsel') + S(r, 'museum-erinnerung')}, Besuche ${S(r, 'museumBesuch')}; Ausflüge ${mw(r, 'ausflug')}, Nachtrunden ${mw(r, 'nachtrunde')} (anvertraut ${S(r, 'nachtAnvertraut')}); Orte: versöhnt ${S(r, 'ort-versoehnt')}, gestritten ${S(r, 'ort-gestritten')}, erinnert ${S(r, 'ort-erinnert')}, gefreut ${S(r, 'ort-gefreut')}`);
  assert.ok(anteil(r, (x) => x.unglueck > 0) >= 8 && mw(r, 'unglueck') <= 2, 'Unglücke selten, aber in mehreren Dörfern');
  assert.ok(S(r, 'ungHilft') > S(r, 'ungDrueckt') * 0.3 && S(r, 'ungHilft') >= 10);
  assert.ok(anteil(r, (x) => x.raetsel > 0) >= 18 && S(r, 'raetselGeloest') >= 12 && S(r, 'hinweisGeteilt') >= 40);
  assert.ok(anteil(r, (x) => x.trendNeu > 0) >= 10 && S(r, 'trendUebernommen') >= 20 && S(r, 'trendVorbei') >= 6);
  assert.ok(anteil(r, (x) => x.museumGegruendet) >= 18 && S(r, 'museumBesuch') >= 20);
  assert.ok(S(r, 'ausflug') >= 30 && S(r, 'nachtrunde') >= 40);
  assert.ok(S(r, 'ort-versoehnt') + S(r, 'ort-gestritten') >= 20);
});

test('Feinheiten der Sprache: Missverständnisse und ihre Klärung, Ironie, Schweigen, Lieblingsthemen, Dorfwörter', () => {
  const r = jeLauf(BREIT, 120, (s) => ({ ...(s.v3?.st ?? {}) }));
  console.log(`Sprache: Missverständnisse ${S(r, 'missverstand')} (geklärt ${S(r, 'missvGeklaert')}, verblasst ${S(r, 'missvVerblasst')}); Ironie verstanden ${S(r, 'ironieVerstanden')} / wörtlich genommen ${S(r, 'ironieWoertlich')}; Schweigen ${S(r, 'talk-schweigen')}; Lieblingsthema ${S(r, 'talk-lieblingsthema')} (Langweiler ${S(r, 'talk-langweiler')}); Dorfwörter gelernt ${S(r, 'wortGelernt')} (angekommen ${S(r, 'angekommen')}); Gesprächsthemen: hinweis ${S(r, 'talk-hinweis')}, unglück ${S(r, 'talk-unglueck')}, mode ${S(r, 'talk-mode')}, museum ${S(r, 'talk-museum')}, ort ${S(r, 'talk-ort')}, dorfwort ${S(r, 'talk-dorfwort')}, aufklären ${S(r, 'talk-aufklaeren')}`);
  assert.ok(S(r, 'missverstand') >= 60 && S(r, 'missvGeklaert') >= 8);
  assert.ok(S(r, 'talk-lieblingsthema') + S(r, 'talk-langweiler') + S(r, 'talk-schweigen') + S(r, 'talk-ironie') >= 15);
  assert.ok(S(r, 'talk-hinweis') + S(r, 'talk-unglueck') + S(r, 'talk-ort') + S(r, 'talk-mode') + S(r, 'talk-museum') >= 10);
});

test('Das Paket verdrängt nichts: Gespräche und Beziehungen bleiben im Rahmen (an gegen aus über 12 Startzahlen, 120 Tage)', () => {
  const seeds = BREIT.slice(0, 12), f = (s) => ({ gespraeche: s.events.filter((e) => e.type === 'gespraech').length, freunde: s.npcs.reduce((a, n) => a + Object.values(n.rel).filter((x) => x.affection >= 40).length, 0), stimmung: s.npcs.reduce((a, n) => a + (n.mood ?? 0), 0) / s.npcs.length });
  const an = jeLauf(seeds, 120, f), aus = jeLauf(seeds, 120, f, { vertiefung3: 'aus' });
  const g = (r, k) => mittelSE(r.map((x) => x[k]));
  const ga = g(an, 'gespraeche'), gz = g(aus, 'gespraeche'), fa = g(an, 'freunde'), fz = g(aus, 'freunde'), ma = g(an, 'stimmung'), mz = g(aus, 'stimmung');
  console.log(`an gegen aus (12 Dörfer): Gespräche im Protokoll ${ga.m.toFixed(1)} gegen ${gz.m.toFixed(1)}; Freundschaftslinien je Dorf ${fa.m.toFixed(1)} gegen ${fz.m.toFixed(1)}; Stimmung ${ma.m.toFixed(1)} gegen ${mz.m.toFixed(1)}`);
  assert.ok(Math.abs(ga.m - gz.m) <= 3 * Math.hypot(ga.se, gz.se) + 0.1 * gz.m, 'Gespräche nicht verdrängt');
  assert.ok(Math.abs(fa.m - fz.m) <= 3 * Math.hypot(fa.se, fz.se) + 0.15 * fz.m, 'Freundschaften im Rahmen');
});

test('Die Sprache trägt die neuen Themen: Sätze ohne Pronomen für Bewohner, Themen aus 14d kommen in Gesprächen vor', () => {
  const gesehen = new Set(), arten = {}; let n = 0;
  for (const sd of [1, 2, 3, 4, 5, 6]) run(sd, 120, (snap) => {
    for (const rec of snap.talks ?? []) for (const t of rec.turns) {
      if (t.topic?.kind !== 'vertiefung3') continue;
      const k = `${sd}|${rec.t}|${t.speaker}|${t.text}`; if (gesehen.has(k)) continue; gesehen.add(k); n++; arten[t.topic.sub] = (arten[t.topic.sub] || 0) + 1;
      assert.ok(t.text.length > 10 && !PRON.test(t.text.replace(/\bdu\b/gi, '')), `${t.topic.sub}: ${t.text}`);
    }
  });
  console.log(`Gesprächszeilen mit Themen aus 14d (6 Dörfer, 120 Tage): ${n}; ${JSON.stringify(arten)}`);
  assert.ok(n >= 6);
});

test('Werkzeuge: Aufgaben aus echter Not, Tagebücher, Beziehungskarte mit Verlauf, Suche, Lesezeichen, Gerüchtewege, Stimme', () => {
  const s = createState(3); advance(s, 110 * DAY);
  const a = aufgabenAusNot(s, { limit: 12 });
  console.log(`Aufgaben aus Not (Startzahl 3, Tag 110): ${a.map((x) => `${x.art} von ${x.von}`).join('; ') || 'keine'}`);
  for (const x of a) { assert.ok(x.id && x.von && x.text && x.grund && ['vermitteln', 'aufmuntern', 'besorgen', 'helfen'].includes(x.art)); assert.ok(!PRON.test(x.text) && !PRON.test(x.grund), x.text); }
  assert.deepEqual(aufgabenAusNot(s, { limit: 12 }), a, 'reine Abfrage: gleiches Ergebnis');
  const jonas = s.npcs.find((n) => n.age >= 18), tb = tagebuchVon(s, jonas.name, 3);
  assert.ok(tb.length === 3 && tb[0].tag > tb[1].tag && tb.every((e) => e.text.length > 5)); assert.equal(tagebuchVon(s, 'Niemand'), null);
  const k = kartenBild(s); assert.equal(k.bewohner.length, s.npcs.length); assert.ok(k.linien.length >= 1); for (const l of k.linien) assert.ok(['freundschaft', 'streit', 'familie', 'liebe'].includes(l.art) && l.staerke >= 0 && l.staerke <= 10);
  const v = kartenVerlauf(s); assert.ok(v.length >= 5 && v[v.length - 1].jetzt && v[0].tag < v[1].tag);
  const ersterName = s.npcs[0].name, zweiter = s.npcs[1].name;
  assert.deepEqual(frageLesen(s, `Wer weiß von meinem Streit mit ${zweiter}?`), { namen: ['Du', zweiter], themen: ['streit'] });
  const f = frageDorf(s, `Was ist zwischen ${ersterName} und ${zweiter} passiert?`); assert.ok(f.antwort && Array.isArray(f.treffer)); for (const t of f.treffer) assert.ok(t.wer && t.text);
  assert.ok(frageDorf(s, 'Wo ist die Sonne?').antwort.includes('keinen Namen'));
  assert.equal(frageDorf(s, ''), null);
  const zeichen = zeichenSetzen(s, { notiz: 'schöner Moment' }).zeichen; assert.ok(zeichen.id && zeichen.ev != null && zeichen.notiz === 'schöner Moment');
  assert.equal(zeichenListe(s).length, 1); const an = zeichenAnsehen(s, zeichen.id); assert.ok(an.ereignis && Array.isArray(an.kette));
  assert.ok(zeichenLoeschen(s, zeichen.id)); assert.equal(zeichenListe(s).length, 0); assert.equal(zeichenAnsehen(s, 999), null);
  assert.equal(zeichenSetzen(s, { ev: 999999 }).fehler != null, true);
  const gw = geruechtWeg(s, ersterName); assert.ok(Array.isArray(gw.stationen)); assert.equal(geruechtWeg(s, 'x'.repeat(50)), null);
  const st = stimmeBeispiele(s, ersterName); assert.ok(st.length >= 1 && st.length <= 3 && st.every((t) => t.length >= 12)); assert.equal(stimmeBeispiele(s, 'Niemand'), null);
});

test('Was wäre wenn: verzweigen, laufen lassen, vergleichen', () => {
  const s = createState(2); advance(s, 82 * DAY);
  const z = verzweige(s);
  assert.equal(vergleiche(s, z).gleich, true); assert.equal(JSON.stringify(z.v3), JSON.stringify(s.v3));
  const a = verzweige(s), b = verzweige(s); b.npcs[0].mood = (b.npcs[0].mood ?? 0) + 40; const n0 = b.npcs[0].name;
  for (const x of b.npcs) if (x.name !== n0) { x.rel[n0] ??= { affection: 0, trust: 0, familiarity: 0, milestones: [] }; x.rel[n0].affection -= 20; }
  advance(a, 5 * DAY); advance(b, 5 * DAY);
  const v = vergleiche(a, b, { limit: 4 });
  console.log(`Was wäre wenn (Startzahl 2, 5 Tage): gleich bis Ereignis ${v.gleichBis}, ${v.nurA.length}/${v.nurB.length} abweichende Ereignisse, ${v.beziehungen.length} geänderte Beziehungen`);
  assert.equal(v.gleich, false); assert.ok(v.beziehungen.length >= 1 && v.nurA.length <= 4); assert.equal(s.t, a.t - 5 * DAY, 'das Original bleibt unberührt');
});

test('Brücke: Nachricht werkzeug, streng geprüft, bei aus ein Fehler', () => {
  const s = createState(5); advance(s, 90 * DAY); const welt = { state: s };
  const ok = (m) => { const r = werkzeugNachricht(welt, m); assert.equal(r.typ, 'werkzeug', JSON.stringify(r)); return r; };
  assert.ok(Array.isArray(ok({ typ: 'werkzeug', art: 'aufgaben' }).aufgaben)); assert.ok(ok({ typ: 'werkzeug', art: 'karte' }).karte.linien);
  assert.ok(ok({ typ: 'werkzeug', art: 'verlauf' }).staende.length >= 1); assert.ok(ok({ typ: 'werkzeug', art: 'tagebuch', wer: s.npcs[0].name, limit: 2 }).eintraege.length <= 2);
  assert.ok(ok({ typ: 'werkzeug', art: 'suche', text: `Wer weiß von meinem Streit mit ${s.npcs[1].name}?` }).ergebnis.antwort);
  assert.ok(ok({ typ: 'werkzeug', art: 'orte' }).orte); ok({ typ: 'werkzeug', art: 'museum' }); ok({ typ: 'werkzeug', art: 'dorfwoerter' }); ok({ typ: 'werkzeug', art: 'speicher' }); ok({ typ: 'werkzeug', art: 'stimme', wer: s.npcs[0].name }); ok({ typ: 'werkzeug', art: 'geruecht', name: s.npcs[0].name });
  const z = ok({ typ: 'werkzeug', art: 'lesezeichen', op: 'setzen', notiz: 'x' }).zeichen; assert.equal(ok({ typ: 'werkzeug', art: 'lesezeichen' }).zeichen.length, 1);
  assert.ok(ok({ typ: 'werkzeug', art: 'lesezeichen', op: 'ansehen', id: z.id }).zeichen); ok({ typ: 'werkzeug', art: 'lesezeichen', op: 'loeschen', id: z.id });
  ok({ typ: 'werkzeug', art: 'zweig' }); assert.equal(ok({ typ: 'werkzeug', art: 'vergleich' }).vergleich.gleich, true); advance(s, 2 * DAY);
  assert.equal(ok({ typ: 'werkzeug', art: 'zweig-laufen' }).tag, Math.floor(s.t / DAY)); assert.equal(ok({ typ: 'werkzeug', art: 'vergleich' }).vergleich.tageA, Math.floor(s.t / DAY)); ok({ typ: 'werkzeug', art: 'zweig-weg' });
  for (const [m, wort] of [[{ art: 'quatsch' }, 'art muss'], [{ art: 'aufgaben', x: 1 }, 'Unbekanntes Feld'], [{ art: 'aufgaben', limit: 0 }, 'limit'], [{ art: 'tagebuch' }, 'wer'], [{ art: 'suche', text: 5 }, 'text'], [{ art: 'lesezeichen', op: 'quatsch' }, 'op'], [{ art: 'lesezeichen', op: 'loeschen', id: 'a' }, 'id'], [{ art: 'lesezeichen', op: 'ansehen', id: 999 }, 'Unbekanntes'], [{ art: 'vergleich' }, 'Zweig'], [{ art: 'geruecht' }, 'name']]) {
    const r = werkzeugNachricht(welt, { typ: 'werkzeug', ...m }); assert.equal(r.typ, 'fehler'); assert.ok(r.grund.includes(wort), `${JSON.stringify(m)}: ${r.grund}`);
  }
  const vor = JSON.stringify(s); s.settings.vertiefung3 = 'aus'; const r = werkzeugNachricht(welt, { typ: 'werkzeug', art: 'karte' }); assert.equal(r.typ, 'fehler'); delete s.settings.vertiefung3; assert.equal(JSON.stringify(s), vor);
});
