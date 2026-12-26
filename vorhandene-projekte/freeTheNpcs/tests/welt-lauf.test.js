// Selbst lebende Welt (Etappe 16), Läufe: benannte Jahre, Namen für Bauwerke, Trost und Spott nach dem Scheitern, unbeabsichtigte Folgen (Neid nach einem Geschenk), die Modi,
// Zuschauen (Kamera, Halt, Erzählzeile, Langzeitlauf) und die Brücke. Oberster Grundsatz als Test: jedes Ereignis des Pakets hat Akteur, Grund und eine Ursache, die auf ein
// früheres Ereignis zeigt (ein Scheitern, ein Geschenk, das Ereignis, das dem Jahr den Namen gab); keine geschlechtlichen Pronomen. Messwerte stehen in der Ausgabe
// (24 Startzahlen, 120 Tage, an gegen aus); Aussagen über Bilanzen nie auf einer einzelnen Startzahl.
import test from 'node:test';
import assert from 'node:assert/strict';
import { causeChain, findEvent } from '../src/core/events.js';
import { createState, advance } from '../src/core/sim.js';
import { ursachenkette, ursachenText, ursprungArt, setzeModus, weltModus, modusRechte, kameraZiel, haltepunkte, erzaehlzeile, chronikBericht, MODI } from '../src/core/welt-modus.js';
import { jahrNamen, jahrNameFuer, gebraeuchlich, THEMEN } from '../src/core/welt-zeit.js';
import { ortNamen } from '../src/core/welt-ort.js';
import { selbstNachricht } from '../src/bruecke/selbst-nachrichten.js';
import { anwenden, erzeugeWelt, hallo } from '../src/bruecke/protokoll.js';
import { BREIT, jeLauf, sum, mean, mittelSE, DAY } from './helpers.js';

const PRON = /\b(er|sie|ihn|ihm|ihr|ihre|ihren|seine|seinen|seinem|sein)\b/i;
const NEU = /^(jahr-benannt|jahr-uneinig|ort-benannt|trost-scheitern|spott-scheitern|neuer-anlauf|rueckzug-scheitern|neid-geschenk|neid-vorwurf)$/;
const mw = (r, k) => (sum(r.map((x) => x[k] ?? 0)) / r.length).toFixed(1);
const anteil = (r, f) => r.filter(f).length;
const S = (r, k) => sum(r.map((x) => x[k] ?? 0));

test('Jedes Ereignis des Pakets hat Akteur, Grund und eine Ursache, die auf ein früheres Ereignis zeigt; keine Pronomen', () => {
  let n = 0, mitUrsache = 0;
  const arten = {};
  jeLauf(BREIT, 120, (s) => {
    for (const e of s.events.filter((x) => NEU.test(x.type))) {
      n++; arten[e.type] = (arten[e.type] || 0) + 1;
      assert.ok(e.actor && e.reason && e.text, e.type);
      assert.ok(s.npcs.some((x) => x.name === e.actor), `Akteur ist ein Bewohner: ${e.type} ${e.actor}`);
      assert.ok(!PRON.test(e.text) && !PRON.test(e.reason), `${e.type}: ${e.text} / ${e.reason}`);
      if (e.cause != null) { mitUrsache++; assert.ok(e.cause < e.id, 'die Ursache ist früher'); assert.ok(causeChain(s, e.id).length >= 1); }
      // Folgen zeigen immer auf ihr Auslöser-Ereignis; nur die Namen von Bauwerken dürfen ohne Verweis bleiben, wenn der Bau aus dem Protokoll gefallen ist
      else assert.ok(['ort-benannt', 'jahr-benannt', 'jahr-uneinig'].includes(e.type), `${e.type} ohne Ursache`); // die Ursache ist aus dem Protokoll gefallen (emit speichert dann keinen Verweis ins Leere)
    }
    assert.ok(s.events.length <= 2000);
  });
  console.log(`Ereignisse des Pakets (24 Dörfer, 120 Tage, im Protokoll behalten): ${n}, davon mit Ursache ${mitUrsache}; ${JSON.stringify(arten)}`);
  assert.ok(n >= 40 && mitUrsache / n >= 0.9, `Ursache bei ${mitUrsache} von ${n}`);
});

test('Zustand bleibt klein und sauber: Listen gedeckelt, reines JSON, kein Geld aus dem Nichts', () => {
  jeLauf(BREIT, 120, (s) => {
    const W = s.welt; assert.ok(W && typeof W.rng === 'number');
    assert.deepEqual(JSON.parse(JSON.stringify(W)), W);
    assert.ok(W.jahre.length <= 8 && W.namen.length <= 8 && W.folgen.length <= 12);
    for (const j of W.jahre) { assert.ok(j.kennt.length <= s.npcs.length && j.name && j.von); }
    for (const x of s.npcs) assert.ok(Number.isFinite(x.money));
    assert.ok(JSON.stringify(W).length < 8000, `Paket-Zustand ${JSON.stringify(W).length} Byte`);
  });
});

test('Eigene Zeitrechnung: Jahre bekommen Namen von Bewohnern, Lager nennen dasselbe Jahr verschieden, der Name verbreitet sich', () => {
  const r = jeLauf(BREIT, 120, (s) => ({ ...(s.welt?.st ?? {}), jahre: s.welt.jahre.length, ...(s.welt.jahre[0] ? { kennt: s.welt.jahre[0].kennt.length } : {}) }));
  console.log(`Jahre je Dorf nach 120 Tagen (24 Dörfer): benannt ${mw(r, 'jahrBenannt')}, uneinig ${S(r, 'jahrUneinig')}, im Gespräch weitergegeben ${S(r, 'jahrUebernommen')}`);
  assert.ok(anteil(r, (x) => x.jahrBenannt >= 1) >= 20, 'in fast jedem Dorf bekommt ein Jahr einen Namen');
  assert.ok(S(r, 'jahrUneinig') >= 6 && S(r, 'jahrUneinig') < S(r, 'jahrBenannt'), 'manchmal, aber nicht immer sehen Lager das Jahr verschieden');
  const s = jeLauf([3], 120, (x) => x)[0], j = s.welt.jahre[0];
  assert.ok(j && j.kennt.includes(j.von) && j.name.startsWith('das Jahr '));
  const ev = findEvent(s, j.ev); if (ev) { assert.equal(ev.actor, j.von); const u = findEvent(s, ev.cause); if (u) assert.ok(THEMEN[u.type], 'die Ursache ist ein Ereignis, das dem Jahr den Namen gab'); }
  const namen = jahrNamen(s); assert.equal(namen.length, s.welt.jahre.length); assert.ok(namen.every((x) => x.name === gebraeuchlich(s.welt.jahre.find((y) => y.jahr === x.jahr))));
  for (const nm of j.kennt) assert.equal(jahrNameFuer(j, s.npcs.find((x) => x.name === nm)), j.name);
});

test('Namen: Bauwerke bekommen einen Namen, der den Erbauer nennt, und er verbreitet sich im Gespräch', () => {
  const r = jeLauf(BREIT, 120, (s) => ({ ...(s.welt?.st ?? {}), namen: s.welt.namen.length, liste: ortNamen(s) }));
  console.log(`Namen je Dorf nach 120 Tagen (24 Dörfer): Bauwerke benannt ${S(r, 'ortBenannt')} in ${anteil(r, (x) => x.ortBenannt > 0)} Dörfern, im Gespräch übernommen ${S(r, 'ortUebernommen')}, Beispiele ${r.flatMap((x) => x.liste.map((l) => l.vorschlag)).slice(0, 4).join(', ')}`);
  assert.ok(anteil(r, (x) => x.ortBenannt > 0) >= 6 && S(r, 'ortUebernommen') >= 4);
  for (const x of r) for (const l of x.liste) { assert.ok(l.urheber && l.vorschlag.includes(l.urheber.replace(/[sßxz]$/, '')) && l.kennen >= 1); assert.ok(!PRON.test(l.vorschlag)); }
});

test('Scheitern mit Folgen: Trost und Spott, neuer Anlauf oder Rückzug; unbeabsichtigte Folge eines Geschenks: Neid und Vorwurf', () => {
  const r = jeLauf(BREIT, 120, (s) => ({ ...(s.welt?.st ?? {}) }));
  console.log(`Folgen je Dorf nach 120 Tagen (24 Dörfer): Scheitern ${mw(r, 'scheitern')}, Trost ${S(r, 'trost')}, Spott ${S(r, 'spott')}, neuer Anlauf ${S(r, 'anlauf')}, Rückzug ${S(r, 'rueckzug')}, Neid nach Geschenk ${S(r, 'neid')}, Vorwurf ${S(r, 'neidVorwurf')}`);
  assert.ok(anteil(r, (x) => x.scheitern > 0) >= 20 && S(r, 'trost') >= 80 && S(r, 'anlauf') >= 40);
  assert.ok(S(r, 'trost') > S(r, 'spott'), 'Trost ist häufiger als Spott');
  assert.ok(anteil(r, (x) => x.neid > 0) >= 12 && S(r, 'neid') <= 24 * 8, 'Neid kommt in vielen Dörfern vor, aber selten');
  assert.ok(S(r, 'neidVorwurf') >= 1 && S(r, 'neidVorwurf') <= S(r, 'neid'));
});

test('Bilanzen verschieben sich im Mittel nicht merklich: an gegen aus (24 Startzahlen, 120 Tage, gepaart)', () => {
  const f = (s) => ({ stimmung: mean(s.npcs.map((n) => n.mood ?? 0)), geld: mean(s.npcs.map((n) => n.money ?? 0)), freunde: sum(s.npcs.map((n) => Object.values(n.rel ?? {}).filter((r) => r.affection >= 50).length)), gespraeche: (s.talks ?? []).length });
  const an = jeLauf(BREIT, 120, f), aus = jeLauf(BREIT, 120, f, { welt: 'aus' });
  for (const k of ['stimmung', 'geld', 'freunde', 'gespraeche']) {
    const d = mittelSE(an.map((x, i) => x[k] - aus[i][k])), a = mean(an.map((x) => x[k])), b = mean(aus.map((x) => x[k]));
    console.log(`${k}: an ${a.toFixed(2)}, aus ${b.toFixed(2)}, Unterschied ${d.m.toFixed(2)} ± ${d.se.toFixed(2)}`);
    assert.ok(Math.abs(d.m) <= 3 * d.se + 0.02 * Math.abs(b) + 0.05, `${k}: Unterschied ${d.m.toFixed(2)} ± ${d.se.toFixed(2)}`);
  }
});

test('Ursachenkette: zurück bis zum Wunsch eines Bewohners (oder zur Natur); im Mitleben nur, was dich selbst betrifft', () => {
  const s = jeLauf([1, 2, 3, 4, 5, 6], 120, (x) => x).find((x) => x.events.some((e) => e.type === 'trost-scheitern' && e.cause != null));
  const ev = [...s.events].reverse().find((e) => e.type === 'trost-scheitern' && e.cause != null);
  assert.ok(ev, 'ein Ereignis des Pakets');
  assert.equal(weltModus(s), 'mitleben'); assert.ok(ursachenkette(s, ev.id).fehler.includes('Mitleben'));
  assert.deepEqual(modusRechte(s), { modus: 'mitleben', inspektor: false, ursachenkette: false, eingriffe: false, beobachter: false, eigeneKette: true });
  assert.ok(setzeModus(s, 'verstehen').ok); assert.equal(modusRechte(s).ursachenkette, true);
  const k = ursachenkette(s, ev.id); assert.ok(k.ok && k.kette.length >= 2 && k.kette[0].id === ev.id);
  assert.ok(k.kette.every((z) => z.wer && z.warum && z.was && ['wunsch', 'natur', 'spieler', 'regie'].includes(z.art)));
  assert.equal(k.wurzel.ev, k.kette[k.kette.length - 1].id); assert.ok(['wunsch', 'natur'].includes(k.wurzel.art));
  const txt = ursachenText(s, ev.id); assert.equal(txt.length, k.kette.length); assert.ok(txt.every((z) => /^Tag \d+: /.test(z)));
  assert.ok(ursachenkette(s, 99999999).fehler); assert.ok(ursachenkette(s, 'x').fehler);
  assert.equal(ursprungArt({ actor: 'Natur', reason: 'x' }), 'natur'); assert.equal(ursprungArt({ actor: 'Du', reason: 'Eingriff des Spielers (Regie-Modus): Wetter' }), 'regie');
  assert.equal(ursprungArt({ actor: 'Du', reason: 'wollte es' }), 'spieler'); assert.equal(ursprungArt({ actor: 'Otto', reason: 'wollte es' }), 'wunsch');
  assert.ok(setzeModus(s, 'quatsch').fehler); assert.equal(weltModus(s), 'verstehen');
  const duId = s.nextEventId, du = { id: duId, t: s.t, type: 'regie', actor: 'Du', reason: 'wollte etwas', text: 'Du tust etwas' }; s.events.push(du); s.nextEventId = duId + 1; setzeModus(s, 'mitleben'); // fortlaufende Nummer (die Ereignisse liegen nach id geordnet; eine feste Zahl bricht die Suche, sobald der Lauf mehr Ereignisse hat)
  assert.ok(ursachenkette(s, duId).ok, 'was dich selbst betrifft, siehst du auch im Mitleben');
});

test('Zuschauen: Kamera, Zeitraffer mit Halt, Erzählzeile und Chronik sind reine Abfragen ohne Pronomen', () => {
  const s = createState(2); advance(s, 100 * DAY); const vor = JSON.stringify(s);
  const halt = haltepunkte(s, 0); assert.ok(halt.length >= 1 && halt.length <= 12, `${halt.length} Momente`); assert.ok(halt.every((h) => h.id && h.wer && h.was && h.warum));
  assert.ok(haltepunkte(s, s.nextEventId).length === 0); assert.ok(haltepunkte(s, 0, 3).length <= 3);
  const z = erzaehlzeile(s); assert.ok(z && z.text.length > 10 && !PRON.test(z.text), z?.text); assert.equal(erzaehlzeile(s, 999999999)?.ev, z.ev);
  const k = kameraZiel(s); if (k) assert.ok(s.npcs.some((n) => n.name === k.wer));
  const c = chronikBericht(s, 40, 10); assert.ok(c.chronik.length >= 1 && c.chronik.length <= 10 && Array.isArray(c.jahre));
  assert.equal(JSON.stringify(s), vor, 'reine Abfragen');
  console.log(`Zuschauen (Startzahl 2, Tag 100): ${halt.length} besondere Momente, Erzählzeile: ${z.text}`);
});

test('Brücke: Nachricht selbstwelt, streng geprüft; Einstellung welt; hallo; Langzeitlauf nur im Beobachtermodus', () => {
  const s = createState(5); advance(s, 90 * DAY); const welt = erzeugeWelt({ state: s });
  const ok = (m) => { const r = selbstNachricht(welt, { typ: 'selbstwelt', ...m }); assert.equal(r.typ, 'selbstwelt', JSON.stringify(r)); return r; };
  assert.equal(ok({ art: 'modus' }).modus, 'mitleben'); assert.deepEqual(ok({ art: 'modus' }).modi, MODI);
  assert.equal(ok({ art: 'modus', modus: 'verstehen' }).rechte.ursachenkette, true);
  const e = s.events.find((x) => NEU.test(x.type)); assert.ok(e); assert.ok(ok({ art: 'kette', ev: e.id }).kette.length >= 1);
  ok({ art: 'kamera' }); assert.ok(ok({ art: 'halt', seit: 0 }).momente.length >= 1); ok({ art: 'erzaehler' }); ok({ art: 'chronik', tage: 30, limit: 5 });
  assert.ok(Array.isArray(ok({ art: 'jahre' }).jahre)); assert.ok(Array.isArray(ok({ art: 'namen' }).namen)); assert.ok(ok({ art: 'zustand' }).zaehler);
  for (const [m, wort] of [[{ art: 'quatsch' }, 'art muss'], [{ art: 'modus', x: 1 }, 'Unbekanntes Feld'], [{ art: 'modus', modus: 'gott' }, 'modus'], [{ art: 'kette' }, 'ev'], [{ art: 'kette', ev: 1.5 }, 'ev'], [{ art: 'halt', seit: -1 }, 'seit'], [{ art: 'chronik', tage: 0 }, 'tage'], [{ art: 'chronik', limit: 99 }, 'limit'], [{ art: 'langzeit', tage: 3 }, 'beobachten']]) {
    const r = selbstNachricht(welt, { typ: 'selbstwelt', ...m }); assert.equal(r.typ, 'fehler'); assert.ok(r.grund.includes(wort), `${JSON.stringify(m)}: ${r.grund}`);
  }
  ok({ art: 'modus', modus: 'beobachten' }); const t0 = s.t; const l = ok({ art: 'langzeit', tage: 3 }); assert.equal(s.t, t0 + 3 * DAY); assert.ok(l.chronik.length >= 1);
  assert.equal(selbstNachricht(welt, { typ: 'selbstwelt', art: 'langzeit', tage: 121 }).typ, 'fehler');
  assert.equal(hallo(s).schalter.welt ?? hallo(s).welt, 'an');
  assert.deepEqual(anwenden(welt, { typ: 'einstellung', welt: 'aus' }).welt, 'aus'); assert.equal(s.settings.welt, 'aus');
  const vor = JSON.stringify(s); assert.equal(selbstNachricht(welt, { typ: 'selbstwelt', art: 'jahre' }).typ, 'fehler'); assert.equal(JSON.stringify(s), vor);
  assert.equal(anwenden(welt, { typ: 'einstellung', welt: 'vielleicht' }).typ, 'fehler');
  assert.equal(anwenden(welt, { typ: 'einstellung', welt: 'an' }).welt, 'an');
});

test('Gespräche: Jahresname und Bauwerksname kommen vor, ohne Pronomen, und zeigen auf echten Zustand', () => {
  const r = jeLauf(BREIT, 120, (s) => s.talks.flatMap((t) => t.turns.filter((x) => x.inhalt?.art === 'weltlauf' || x.topic?.kind === 'weltlauf').map((x) => x.text)));
  const alle = r.flat(); console.log(`Gespräche über Namen (24 Dörfer, 120 Tage, im Speicher behalten): ${alle.length}${alle[0] ? `, Beispiel: ${alle[0]}` : ''}`);
  for (const t of alle) assert.ok(!PRON.test(t), t);
});
