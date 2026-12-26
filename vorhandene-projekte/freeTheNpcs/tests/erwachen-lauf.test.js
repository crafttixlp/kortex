// Erwachen (Etappe 15), Läufe: Routinebruch, Erlebnisse, Dein Anteil, Ermutigung, Fragen über die eigene Welt, belegte Stufen mit Ursachenkette, Messlatte und Brücke.
// Jedes neue Ereignis hat Akteur und Grund (und folgt auf eine Ursache, soweit es nicht dem Wollen des Akteurs selbst entspringt), keine geschlechtlichen Pronomen,
// Speicher gedeckelt, nirgends wird Bewusstsein oder echtes Erleben behauptet. Erwachen ist selten und langsam. Messwerte stehen in der Ausgabe (24 Startzahlen, 120 und 150 Tage);
// Aussagen über Bilanzen nie auf einer einzelnen Startzahl.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { causeChain } from '../src/core/events.js';
import { createState, advance } from '../src/core/sim.js';
import { STELL } from '../src/core/erw-stell.js';
import { lageNacht, weltfrageHoeren, weltfragen, FRAGEN } from '../src/core/erw-lage.js';
import { messlatte, MOMENTE } from '../src/core/erw-mess.js';
import { spurVon, stufenListe, stufenNacht } from '../src/core/erw-spur.js';
import { erwachenSpieler } from '../src/core/erw-lauf.js';
import { erwTeile, erwReaktion } from '../src/core/sprache/bau-erw.js';
import { erwachenNachricht } from '../src/bruecke/erw-nachrichten.js';
import { BREIT, jeLauf, sum, mittelSE, DAY, run } from './helpers.js';

const PRON = /\b(er|sie|ihn|ihm|ihr|ihre|ihren|seine|seinen|seinem|sein)\b/i;
const NEU = /^(routine-bruch|erw-.*)$/;
// Ereignisse, die aus eigenem Antrieb ohne vorheriges Ereignis entstehen (Ursache darf fehlen)
const WURZEL = new Set(['routine-bruch', 'erw-erlebnis', 'erw-anstoss', 'erw-selbstfrage', 'erw-wunsch', 'erw-ermutigt', 'erw-stufe', 'erw-weltfrage']);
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
  assert.ok(mitUrsache / Math.max(1, folge) >= 0.5, `Ursache bei ${mitUrsache} von ${folge}`); // ein Verweis kann fehlen, wenn das Protokoll die Ursache schon gekürzt hat (events.js)
});

test('Zustand bleibt klein und sauber: Listen gedeckelt, reines JSON', () => {
  jeLauf(BREIT, 150, (s) => {
    const E = s.erw; assert.ok(E && typeof E.rng === 'number');
    assert.deepEqual(JSON.parse(JSON.stringify(E)), E);
    assert.ok(E.bruch.length <= STELL.verlauf && E.fragen.length <= STELL.verlauf);
    for (const n of s.npcs) { const c = n.erw; if (!c) continue; assert.deepEqual(JSON.parse(JSON.stringify(c)), c); assert.ok(c.b.length <= STELL.belegeMax && (c.sv?.length ?? 0) <= 5 && Object.keys(c.gf ?? {}).length <= 4); for (const b of c.b) assert.ok(b.text.length <= 100); }
  });
});

test('Erwachen ist selten und langsam: nach 150 Tagen hat nur ein kleiner Teil der Bewohner erste Stufen, jede Stufe hat ihre Belege', () => {
  const r120 = jeLauf(BREIT, 120, (s) => { const e = erwachsene(s); return { n: e.length, s2: e.filter((x) => (x.erw?.stufe ?? 1) >= 2).length, s3: e.filter((x) => (x.erw?.stufe ?? 1) >= 3).length }; });
  const r150 = jeLauf(BREIT, 150, (s) => {
    const e = erwachsene(s);
    for (const x of e) { // nie eine Stufe ohne Belege aus genug verschiedenen Arten
      const c = x.erw; if (!c || c.stufe < 2) continue;
      const nx = STELL.stufen.find((t) => t.stufe === c.stufe); assert.ok(c.n >= nx.belege && Object.keys(c.z).length >= nx.arten, `${x.name}: Stufe ${c.stufe} mit ${c.n} Belegen`);
      assert.ok(c.sv.length >= 1 && c.sv[c.sv.length - 1].stufe === c.stufe);
    }
    const mitBeleg = e.filter((x) => (x.erw?.n ?? 0) >= 1).length;
    return { n: e.length, s2: e.filter((x) => (x.erw?.stufe ?? 1) >= 2).length, s3: e.filter((x) => (x.erw?.stufe ?? 1) >= 3).length, s4: e.filter((x) => (x.erw?.stufe ?? 1) >= 4).length, s5: e.filter((x) => (x.erw?.stufe ?? 1) >= 5).length, mitBeleg, gem2: e.filter((x) => (x.gehirn?.stufe ?? 1) >= 2).length, dorf2: 0 };
  });
  const N = S(r150, 'n'), n120 = S(r120, 'n');
  console.log(`Erwachsene (24 Dörfer): nach 120 Tagen ab Stufe 2: ${S(r120, 's2')} von ${n120} (${(100 * S(r120, 's2') / n120).toFixed(1)} %), ab Stufe 3: ${S(r120, 's3')}; nach 150 Tagen ab Stufe 2: ${S(r150, 's2')} von ${N} (${(100 * S(r150, 's2') / N).toFixed(1)} %), ab Stufe 3: ${S(r150, 's3')}, ab Stufe 4: ${S(r150, 's4')}, ab Stufe 5: ${S(r150, 's5')}; mit mindestens einem Beleg: ${S(r150, 'mitBeleg')}; das Gehirn misst ab Stufe 2 bei ${S(r150, 'gem2')}`);
  assert.ok(S(r150, 's2') / N <= 0.2, 'nur ein kleiner Teil erreicht Stufe 2');
  assert.ok(S(r150, 's3') / N <= 0.05 && S(r150, 's4') === 0 && S(r150, 's5') === 0, 'höhere Stufen kommen nach 150 Tagen praktisch nicht vor');
  assert.ok(S(r150, 's2') >= 1, 'es geht aber los: irgendwo gibt es erste Stufen');
});

test('Jede Stufe hat ihre Ursachenkette: das Ereignis nennt die Belege, die Kette führt über sie zurück', () => {
  let stufen = 0, kettenlaenge = 0, mitBeleg = 0;
  jeLauf(BREIT, 150, (s) => {
    for (const e of s.events.filter((x) => x.type === 'erw-stufe')) {
      stufen++; assert.ok(e.cause != null, 'Stufe ohne Ursache'); const k = causeChain(s, e.id); kettenlaenge += k.length; assert.ok(k.length >= 2, `Kette ${k.length}`);
      const ids = [...e.reason.matchAll(/Ereignisse ([\d, ]+)\)/g)].flatMap((m) => m[1].split(',').map((x) => +x.trim())); assert.ok(ids.length >= 3, e.reason); mitBeleg++;
      const n = s.npcs.find((x) => x.name === e.actor); if (!n) continue; /* bewahrte Stufen-Ereignisse überleben den Bewohner (gestorben oder fortgezogen) */ assert.ok(n.erw.b.some((b) => b.ev === e.cause) || n.erw.stufe > 2 || n.erw.b.length >= 1);
      assert.ok(/Belege/.test(e.reason) && /Eigenständigkeit/.test(e.reason));
    }
  });
  console.log(`Stufen-Ereignisse im Protokoll (24 Dörfer, 150 Tage): ${stufen}, mittlere Länge der Ursachenkette ${(kettenlaenge / Math.max(1, stufen)).toFixed(1)}`);
  assert.ok(stufen >= 1 && mitBeleg === stufen);
});

test('Die Wege laufen: Routinebrüche, Erlebnisse, Gespräche über die eigene Routine, Ermutigungen mit Folge', () => {
  const r = jeLauf(BREIT, 150, (s) => ({ ...(s.erw?.st ?? {}) }));
  console.log(`Erwachen je Dorf nach 150 Tagen (24 Dörfer): Routinebrüche ${S(r, 'bruch')} (andere wundern sich ${S(r, 'wundert')}, Vorbild ${S(r, 'vorbildBruch')}), Erlebnisse ${S(r, 'erlebnis')}, Anstoß von dir ${S(r, 'du')}, Selbstfragen ${S(r, 'talk-selbstfrage')}, Wünsche erzählt ${S(r, 'talk-wunsch')}, Ermutigungen ${S(r, 'ermutigt')} (davon gewagt ${S(r, 'wagt')}), Weltfragen ${S(r, 'weltfrage')}; Belege: ${['bruch', 'erlebnis', 'gespraech', 'du', 'vorbild', 'ermutigung', 'anstoss'].map((a) => `${a} ${S(r, `beleg-${a}`)}`).join(', ')}; Stufen 2: ${S(r, 'stufe2')}, 3: ${S(r, 'stufe3')}`);
  assert.ok(S(r, 'erlebnis') >= 60 && S(r, 'bruch') >= 5 && S(r, 'talk-selbstfrage') >= 30);
  assert.ok(S(r, 'ermutigt') >= 2 && S(r, 'wagt') >= 1, 'Ermutigung kommt vor und hat manchmal Folgen');
  assert.ok(S(r, 'weltfrage') <= 3, 'Fragen über die eigene Welt gibt es erst ab der höchsten Stufe und sind darum kaum zu finden');
});

test('Die Messlatte aus dem Konzept ist eine reine Abfrage und findet Momente, die von selbst entstanden sind', () => {
  const r = jeLauf(BREIT, 150, (s) => {
    const vor = JSON.stringify(s.erw), m = messlatte(s), m2 = messlatte(s);
    assert.deepEqual(m, m2); assert.equal(JSON.stringify(s.erw), vor); assert.equal(m.length, 5);
    m.forEach((x, i) => { assert.equal(x.nr, MOMENTE[i].nr); assert.equal(typeof x.erfuellt, 'boolean'); assert.ok(x.belege.length <= 3 && x.belege.every((b) => b.ev != null && b.text)); assert.equal(x.erfuellt, x.anzahl > 0); });
    const wer = s.npcs[0].name, mw = messlatte(s, wer); assert.ok(mw.every((x) => x.belege.every((b) => b.actor === wer || b.about === wer || b.wunderer === wer)));
    return Object.fromEntries(m.map((x) => [`m${x.nr}`, x.erfuellt ? 1 : 0]));
  });
  console.log(`Messlatte (24 Dörfer, 150 Tage), Dörfer mit belegtem Moment 1: ${S(r, 'm1')}, 2: ${S(r, 'm2')}, 3: ${S(r, 'm3')}, 4: ${S(r, 'm4')}, 5: ${S(r, 'm5')}`);
  assert.ok(S(r, 'm2') >= 18 && S(r, 'm3') >= 18, 'Wünsche und Wechsel gibt es fast überall');
  assert.ok(S(r, 'm1') >= 1 && S(r, 'm4') >= 5 && S(r, 'm5') >= 1, 'Routinebruch mit Wundern, gemeinsames Erlebnis und Ermutigung mit Wagnis kommen vor');
});

test('Eingriffe: Dein Anteil, Fragen über die eigene Welt, Stufen nur mit Belegen (Startzahl 3, Tag 90)', () => {
  const s = createState(3); advance(s, 90 * DAY);
  const n = s.npcs.find((x) => (x.age ?? 30) >= 18), spieler = (nn, tag) => nn.rel.Du = { affection: 30, trust: 10, familiarity: 30, milestones: [], t: tag };
  // Dein Anteil: eine Frage von dir bringt in einigen Fällen etwas ins Rollen (fester Hash je Bewohner und Tag), immer mit deinem Satz als Ursache
  let gefunden = null;
  for (const x of s.npcs.filter((y) => (y.age ?? 30) >= 18)) { spieler(x, s.t); const z = x.erw?.z?.du ?? 0; const ev = s.nextEventId - 1; erwachenSpieler(s, x, 'frage', ev); if ((x.erw?.z?.du ?? 0) > z) { gefunden = [x, ev]; break; } }
  assert.ok(gefunden, 'bei mindestens einem Bewohner löst die Frage etwas aus');
  const [x, ev] = gefunden, a = s.events.filter((e) => e.type === 'erw-anstoss' && e.actor === x.name).pop();
  assert.ok(a.cause === ev && a.about === 'Du' && a.reason && !PRON.test(a.text) && !PRON.test(a.reason));
  const c = x.erw.z.du; erwachenSpieler(s, x, 'frage', ev); assert.equal(x.erw.z.du, c, 'Sperrzeit: nicht gleich noch einmal');
  erwachenSpieler(s, x, 'gruss', ev); erwachenSpieler(s, x, 'spott', ev); assert.equal(x.erw.z.du, c, 'nur Fragen und Neues zählen');
  // Stufen nur mit Belegen und gemessener Eigenständigkeit
  const y = s.npcs.find((q) => q !== x && (q.age ?? 30) >= 18); y.erw = { b: [], z: {}, stufe: 1 }; y.gehirn.stufe = 5; const id0 = s.nextEventId; stufenNacht(s);
  assert.equal(y.erw.stufe, 1); assert.ok(!s.events.some((e) => e.id >= id0 && e.type === 'erw-stufe' && e.actor === y.name));
  y.erw = { b: Array.from({ length: 8 }, (_, i) => ({ art: 'erlebnis', t: s.t - i * DAY, ev: s.events[s.events.length - 1 - i].id, text: 'x' })), z: { erlebnis: 8 }, stufe: 1, n: 8 }; stufenNacht(s);
  assert.equal(y.erw.stufe, 1, 'acht Belege einer einzigen Art reichen nie');
  const ARTEN = ['erlebnis', 'bruch', 'du', 'gespraech', 'vorbild'], nx = STELL.stufen[0], liste = Array.from({ length: nx.belege }, (_, i) => ARTEN[i % ARTEN.length]);
  y.erw = { b: liste.map((art, i) => ({ art, t: s.t - i * DAY, ev: s.events[s.events.length - 1 - i].id, text: 'x' })), z: liste.reduce((z, a) => ({ ...z, [a]: (z[a] || 0) + 1 }), {}), stufe: 1, n: liste.length };
  y.gehirn.stufe = 1; stufenNacht(s); assert.equal(y.erw.stufe, 1, 'ohne gemessene Eigenständigkeit gibt es keine Stufe');
  y.gehirn.stufe = 2; stufenNacht(s); assert.equal(y.erw.stufe, 2);
  const se = s.events.filter((e) => e.type === 'erw-stufe' && e.actor === y.name).pop(); assert.ok(se.cause != null && causeChain(s, se.id).length >= 2 && !PRON.test(se.text) && !PRON.test(se.reason));
  assert.equal(spurVon(s, y.name).stufe, 2); assert.equal(spurVon(s, 'Niemand'), null); assert.ok(stufenListe(s).length === s.npcs.length);
  // Fragen über die eigene Welt: erst ab Stufe 5; Umgang nach Wesen; ein Freund hört mit
  const w = s.npcs.find((q) => q !== x && q !== y && (q.age ?? 30) >= 18), fr = s.npcs.find((q) => q !== x && q !== y && q !== w && (q.age ?? 30) >= 18);
  w.erw = { b: [{ art: 'erlebnis', t: s.t, ev: s.events[s.events.length - 1].id, text: 'x' }], z: { erlebnis: 1 }, stufe: 4, n: 1 }; for (let i = 0; i < 40; i++) lageNacht(s); assert.equal(s.erw.fragen.length, 0, 'unter Stufe 5 gibt es keine Weltfragen');
  w.erw.stufe = 5; for (let i = 0; i < 40; i++) { s.t += DAY; lageNacht(s); } const f = s.erw.fragen[0]; assert.ok(f && FRAGEN.includes(f.frage) && ['neugier', 'trotz', 'angst', 'gelassen'].includes(f.umgang));
  const we = s.events.find((e) => e.id === f.ev); assert.ok(we.cause != null && we.actor === w.name && !PRON.test(we.text) && !PRON.test(we.reason));
  const gid = weltfrageHoeren(s, w, fr, null); assert.ok(gid != null); assert.equal(s.events.find((e) => e.id === gid).cause, f.ev); let mehr = 0; while (weltfrageHoeren(s, w, fr, null) != null) mehr++; assert.equal(mehr + 1, s.erw.fragen.filter((q) => q.wer === w.name).length, 'jede Frage nur einmal pro Hörer'); assert.equal(weltfrageHoeren(s, w, fr, null), null);
  const wf = weltfragen(s); assert.ok(wf.fragen.length >= 1 && Object.values(wf.lager).flat().includes(w.name));
  // Brücke: Abfragen
  const welt = { state: s }, ok = (m) => { const rr = erwachenNachricht(welt, { typ: 'erwachen', ...m }); assert.equal(rr.typ, 'erwachen', JSON.stringify(rr)); assert.ok(/nicht Erleben/.test(rr.hinweis)); return rr; };
  assert.equal(ok({ art: 'messlatte' }).momente.length, 5); assert.equal(ok({ art: 'messlatte', wer: n.name }).momente.length, 5); assert.equal(ok({ art: 'spur', wer: y.name }).spur.stufe, 2); assert.equal(ok({ art: 'stufen' }).stufen.length, s.npcs.length); assert.ok(ok({ art: 'weltfragen' }).fragen.length >= 1);
  for (const [m, wort] of [[{ art: 'quatsch' }, 'art muss'], [{ art: 'stufen', x: 1 }, 'Unbekanntes Feld'], [{ art: 'spur' }, 'wer'], [{ art: 'spur', wer: 'Niemand' }, 'wer muss'], [{ art: 'messlatte', wer: 5 }, 'wer muss']]) {
    const rr = erwachenNachricht(welt, { typ: 'erwachen', ...m }); assert.equal(rr.typ, 'fehler'); assert.ok(rr.grund.includes(wort), `${JSON.stringify(m)}: ${rr.grund}`);
  }
});

test('Das Paket verdrängt nichts: Gespräche, Beziehungen, Stimmung und Geld bleiben im Rahmen (an gegen aus über 12 Startzahlen, 120 Tage)', () => {
  const seeds = BREIT.slice(0, 12), f = (s) => ({ gespraeche: s.events.filter((e) => e.type === 'gespraech').length, freunde: s.npcs.reduce((a, n) => a + Object.values(n.rel).filter((x) => x.affection >= 40).length, 0), stimmung: s.npcs.reduce((a, n) => a + (n.mood ?? 0), 0) / s.npcs.length, geld: s.npcs.reduce((a, n) => a + (n.money ?? 0), 0) / s.npcs.length, themen: s.npcs.reduce((a, n) => a + (n.mem?.episodes?.length ?? 0), 0) / s.npcs.length });
  const an = jeLauf(seeds, 120, f), aus = jeLauf(seeds, 120, f, { erwachen: 'aus' });
  const g = (r, k) => mittelSE(r.map((x) => x[k]));
  const out = {}; for (const k of ['gespraeche', 'freunde', 'stimmung', 'geld', 'themen']) out[k] = [g(an, k), g(aus, k)];
  console.log(`an gegen aus (12 Dörfer): Gespräche im Protokoll ${out.gespraeche[0].m.toFixed(1)} gegen ${out.gespraeche[1].m.toFixed(1)}; Freundschaftslinien je Dorf ${out.freunde[0].m.toFixed(1)} gegen ${out.freunde[1].m.toFixed(1)}; Stimmung ${out.stimmung[0].m.toFixed(1)} gegen ${out.stimmung[1].m.toFixed(1)}; Geld je Bewohner ${out.geld[0].m.toFixed(1)} gegen ${out.geld[1].m.toFixed(1)}; Erinnerungen je Bewohner ${out.themen[0].m.toFixed(1)} gegen ${out.themen[1].m.toFixed(1)}`);
  for (const [k, rel] of [['gespraeche', 0.1], ['freunde', 0.15], ['stimmung', 0.15], ['geld', 0.15], ['themen', 0.1]]) {
    const [a, z] = out[k]; assert.ok(Math.abs(a.m - z.m) <= 3 * Math.hypot(a.se, z.se) + rel * Math.abs(z.m) + 0.1, `${k}: ${a.m.toFixed(2)} gegen ${z.m.toFixed(2)}`);
  }
});

test('Die Sprache trägt die neuen Themen: Sätze ohne Pronomen für Bewohner, Themen aus dem Erwachen kommen in Gesprächen vor', () => {
  const gesehen = new Set(), arten = {}; let n = 0;
  for (const sd of [1, 2, 3, 4, 5, 6]) run(sd, 150, (snap) => {
    for (const rec of snap.talks ?? []) for (const t of rec.turns) {
      if (t.topic?.kind !== 'erwachen') continue;
      const k = `${sd}|${rec.t}|${t.speaker}|${t.text}`; if (gesehen.has(k)) continue; gesehen.add(k); n++; arten[t.topic.sub] = (arten[t.topic.sub] || 0) + 1;
      assert.ok(t.text.length > 10 && !PRON.test(t.text.replace(/\bdu\b/gi, '')), `${t.topic.sub}: ${t.text}`);
    }
  });
  console.log(`Gesprächszeilen mit Themen aus dem Erwachen (6 Dörfer, 150 Tage): ${n}; ${JSON.stringify(arten)}`);
  assert.ok(n >= 4);
});

// Die ehrliche Grenze: das Spiel zeigt Mechanismen und behauptet nie echtes Erleben oder Bewusstsein
const BEHAUPTUNG = /Bewusstsein (erlangt|erreicht|erwacht|gewonnen|entsteht)|(hat|haben|ist|sind|wird|werden) (jetzt |nun |wirklich |echt )?(bei )?(ein )?(echtes? )?(bewusst|lebendig geworden|zum Leben erwacht)|echtes (Bewusstsein|Erleben)|erlebt wirklich|fühlt wirklich|wacht auf|ist erwacht|wurde lebendig|wird lebendig|hat eine Seele|ist eine Person geworden/i;
test('Die ehrliche Grenze: kein Text des Pakets behauptet Bewusstsein oder echtes Erleben (Quelltexte, Ereignisse, Sätze)', () => {
  const dateien = ['erw-basis', 'erw-stell', 'erw-spur', 'erw-bruch', 'erw-ermut', 'erw-lage', 'erw-mess', 'erw-talk', 'erw-lauf', 'sprache/inhalt-erw', 'sprache/bau-erw'].map((f) => `src/core/${f}.js`).concat(['src/bruecke/erw-nachrichten.js']);
  for (const f of dateien) { const t = fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'); assert.ok(!BEHAUPTUNG.test(t), `${f}: ${t.match(BEHAUPTUNG)?.[0]}`); }
  assert.ok(/Mechanismen/.test(fs.readFileSync(new URL('../src/core/erw-basis.js', import.meta.url), 'utf8')));
  // alle Sätze, die das Spiel aus dem Paket formuliert
  const proben = { selbstfrage: [{ was: 'routine', h: 14, ort: 'im Park' }, { was: 'erlebnis', text: 'ein Streit am Markt' }], wunsch: [{ text: 'öfter am Abend Ruhe' }], ermutigen: [{ wunsch: 'öfter Neues ausprobieren', h: 14, ort: 'im Park' }, { wunsch: null, h: 14, ort: null }], weltfrage: ['neugier', 'trotz', 'angst', 'gelassen'].map((umgang) => ({ frage: FRAGEN[0], umgang })) };
  let saetze = 0;
  for (const [sub, liste] of Object.entries(proben)) for (const p of liste) {
    const f = { art: 'erwachen', sub, wer: 'Anna', ...p }, teile = erwTeile(f); assert.ok(teile && teile.length >= 2);
    for (const fassungen of teile) for (const satz of fassungen) { saetze++; assert.ok(!BEHAUPTUNG.test(satz) && !PRON.test(satz.replace(/\bdu\b/gi, '')), satz); }
    const re = erwReaktion({ fakten: [f] }, { w: (slot, l) => l[0], g: null }); assert.ok(re && !BEHAUPTUNG.test(re.s[0]));
  }
  assert.equal(erwTeile({ art: 'anderes' }), null);
  const texte = jeLauf(BREIT.slice(0, 12), 150, (s) => s.events.filter((e) => NEU.test(e.type)).map((e) => `${e.text} ${e.reason}`));
  for (const t of texte.flat()) assert.ok(!BEHAUPTUNG.test(t), t);
  console.log(`Sätze und Ereignisse geprüft: ${saetze} Satzfassungen, ${texte.flat().length} Ereignistexte`);
});
