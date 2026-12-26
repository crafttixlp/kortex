// Sprachkern, Inhalt und Zusammenhang: Belege zeigen auf echte Einträge, Antworten beziehen sich aufs Vorige,
// der Zuhörer behält die Nachricht, das Paargedächtnis wird genutzt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { aufloesen, belegText, sprich, neuesGespraech } from '../src/core/sprache/index.js';
import { gespraechsZeilen, run, DAY } from './helpers.js';

// Stündlich vorspulen; jede neue Zeile sofort prüfen, solange ihr Zustand noch derselbe ist
function stuendlich(seed, days, jeZeile) {
  const s = createState(seed), gesehen = new WeakSet();
  for (let h = 0; h < days * 24; h++) {
    advance(s, 60);
    for (const r of s.talks ?? []) if (!gesehen.has(r)) { gesehen.add(r); r.turns.forEach((t, i) => jeZeile(s, t, i, r)); }
  }
  return s;
}

test('Belege (Startzahlen 1–2, 30 Tage, stündlich): jeder Inhalt zeigt auf einen echten Eintrag; Erinnerungen stammen aus dem Gedächtnis des Sprechers', () => {
  for (const seed of [1, 2]) {
    let belege = 0, offen = 0, episoden = 0; const arten = new Set();
    stuendlich(seed, 30, (s, t) => {
      for (const b of t.inhalt?.belege ?? []) {
        belege++; arten.add(b.typ);
        if (!aufloesen(s, b)) offen++;
        assert.ok(belegText(s, b).length > 2);
        if (b.typ === 'episode') {
          episoden++;
          assert.equal(b.npc, t.speaker, 'Erinnerung des Sprechers');
          assert.ok(s.npcs.find((n) => n.name === t.speaker).mem.episodes.some((e) => e.id === b.id), `Episode ${b.id} bei ${t.speaker}`);
        }
      }
    });
    assert.ok(belege > 400, `${seed}: ${belege} Belege`); assert.ok(offen / belege < 0.01, `${seed}: ${offen} von ${belege} ohne Eintrag`);
    assert.ok(episoden >= 4, `${seed}: ${episoden} Erinnerungen`); assert.ok(arten.size >= 12, `${seed}: Belegarten ${[...arten]}`);
  }
});

test('Zusammenhang (Startzahlen 1–3, 30 Tage): mindestens 70 % der Antworten beziehen sich auf die vorige Zeile; Fragen werden beantwortet', () => {
  for (const seed of [1, 2, 3]) {
    const z = gespraechsZeilen(seed, 30), antworten = z.filter((x) => x.i > 0 && x.inhalt);
    const mit = antworten.filter((x) => x.inhalt.bezug);
    assert.ok(antworten.length > 300); assert.ok(mit.length / antworten.length >= 0.7, `${seed}: Bezug ${mit.length}/${antworten.length}`);
    for (const x of mit) assert.equal(x.inhalt.bezug.turn, x.i - 1, 'Bezug auf die Zeile davor');
    // nach einer Frage folgt eine Antwort
    const nachFrage = z.filter((x, k) => x.i > 0 && x.inhalt && z[k - 1]?.inhalt?.frage && z[k - 1].inhalt.akt === 'fragen');
    const beantwortet = nachFrage.filter((x) => x.inhalt.bezug?.art === 'antwort');
    assert.ok(nachFrage.length > 20 && beantwortet.length / nachFrage.length >= 0.9, `${seed}: ${beantwortet.length}/${nachFrage.length} beantwortet`);
    // Begrüßung wird erwidert, Abschied kommt am Ende
    const gegen = z.filter((x) => x.i === 1 && z.find((y) => y.t === x.t && y.i === 0)?.inhalt?.akt === 'gruessen');
    assert.ok(gegen.filter((x) => x.inhalt?.bezug?.art === 'gegengruss').length / gegen.length >= 0.8);
  }
});

test('Gedächtnis: der Zuhörer behält die strukturierte Nachricht; das Paargedächtnis kennt Themen und offene Fragen und fragt später nach', () => {
  const s = createState(1); advance(s, 30 * DAY);
  const geh = Object.entries(s.sprache.gehoert);
  assert.ok(geh.length >= 5);
  for (const [wer, liste] of geh) for (const m of liste) {
    assert.ok(m.von !== wer && m.akt && m.thema != null && Array.isArray(m.belege) && typeof m.text === 'string' && m.nr > 0);
    for (const b of m.belege) assert.ok(b.typ);
  }
  const paare = Object.values(s.sprache.paare);
  assert.ok(paare.length >= 6 && paare.some((p) => p.themen.length >= 3));
  // irgendwann wird eine offene Frage aus dem Paargedächtnis gestellt (Beleg vom Typ „paar“)
  // Früher nur Startzahl 1: dort gab es in 30 Tagen genau eine Nachfrage, die bei jeder Verlaufsänderung kippte. Nachfragen sind selten:
  // gemessen über die Startzahlen 1–8 je Dorf 0 0 3 2 2 3 1 1 (mit Wissen und Werken) bzw. 1 1 2 3 2 3 1 1 (ohne), Summe 12 gegen 14.
  // Entscheid von Le (25.11.): über sechs Dörfer messen; in mindestens der Hälfte kommt eine Nachfrage vor, zusammen mindestens fünf.
  const je = [1, 2, 3, 4, 5, 6].map((seed) => gespraechsZeilen(seed, 30).filter((x) => x.inhalt?.belege?.some((b) => b.typ === 'paar')).length);
  assert.ok(je.filter((c) => c > 0).length >= 3 && je.reduce((a, c) => a + c, 0) >= 5, `Nachfrage aus dem Paargedächtnis: ${je}`);
});

test('Der Sprachkern zieht nie aus dem Zufallsstrom und ändert keinen Bewohner', () => {
  // Früher ein einziges Gespräch (Startzahl 2, Tag 5, die ersten beiden Bewohner) mit „mindestens 5 von 6 Zügen mit Bezug“. Ob ein Zug
  // Bezug hat, hängt an der Fassung des Zugs davor (ein Gegengruß mit oder ohne „Und selbst?“), also am Verlauf der ersten Tage: gemessen
  // über Startzahlen 1–6 und je sechs Paare erreichen 33 von 36 Gesprächen (mit Dingen und Körpergefühl) bzw. 34 von 36 (ohne) die 5,
  // keines liegt unter 4. Ein einzelnes Gespräch lag so bei jeder Änderung am Verlauf auf der Kante. Jetzt dieselben sieben Züge in
  // 36 Gesprächen: jedes ohne Zufallszug und ohne Änderung an Bewohnern, jedes mit Bezug in mindestens der Hälfte der Züge, und
  // mindestens 30 von 36 mit 5 oder 6 Bezügen.
  let fuenf = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    for (const [i, j] of [[0, 1], [2, 3], [4, 5], [1, 2], [3, 4], [5, 0]]) {
      const s = structuredClone(run(seed, 5)), a = s.npcs[i], b = s.npcs[j], rng = s.rng, vorher = JSON.stringify(s.npcs), g = neuesGespraech(a, b);
      for (const [sp, li, intent] of [[a, b, 'gruss'], [b, a, 'gruss'], [a, b, 'frage'], [b, a, 'plaudern'], [a, b, 'klagen'], [b, a, 'kompliment'], [a, b, 'abschied']]) {
        const r = sprich(s, sp, li, intent, { gespraech: g, turn: g.turns.length });
        assert.ok(r?.text, intent);
      }
      assert.equal(s.rng, rng); assert.equal(JSON.stringify(s.npcs), vorher);
      const bezug = g.turns.slice(1).filter((m) => m.bezug).length;
      assert.equal(g.turns.length, 7); assert.ok(bezug >= 3, `Startzahl ${seed}, ${a.name} und ${b.name}: ${bezug} Bezüge`);
      if (bezug >= 5) fuenf++;
    }
  }
  assert.ok(fuenf >= 30, `${fuenf} von 36 Gesprächen mit mindestens 5 Bezügen`);
});
