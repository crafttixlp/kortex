// Sprechen lernen und eigene Wörter (Kinderwortschatz: gehirn-dorf.test.js): Vorlieben folgen den Reaktionen, Freunde reden ähnlicher,
// Wendungen und Wörter verbreiten sich, im Benennungsspiel gewinnt ein Wort, Fremde verstehen ein Gruppenwort nicht.
// Grenze: nur Wortlaut, keine Zahl der Simulation ändert sich.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { serialize, deserialize } from '../src/core/save.js';
import { kontext } from '../src/core/sprache/kontext.js';
import { sprachLernen, tokens, idiolektVergleich } from '../src/core/gehirn/sprechen.js';
import { hoere, bestesWort, kennt } from '../src/core/gehirn/woerter.js';
import { DAY, run, runAll, gespraechsZeilen, mean } from './helpers.js';

// Projektion ohne Wortlaut: Sprachgedächtnis, Texte und Sprechblasen fallen weg, alles andere bleibt
function ohneText(s0) {
  const s = structuredClone(s0);
  delete s.sprache; delete s.spracheStats; if (s.settings) delete s.settings.sprachLernen;
  for (const r of s.talks ?? []) { r.turns = r.turns.filter((t) => !t.antwort); for (const t of r.turns) { delete t.text; delete t.inhalt; } } // nachgeschobene Antwort- und Klärungszüge (antwort: true) sind nur Wortlaut (talk.js)
  for (const n of s.npcs) delete n.bubble;
  return s;
}

test('Sprechen lernen an und aus: dieselben Zahlen und derselbe Zufallsstrom (Startzahlen 1–3, 30 Tage)', () => {
  for (const seed of [1, 2, 3]) {
    const an = createState(seed), aus = createState(seed); aus.settings.sprachLernen = 'aus';
    advance(an, 30 * DAY); advance(aus, 30 * DAY);
    assert.ok(Object.keys(an.sprache.lern?.p ?? {}).length > 3, `${seed}: es wurde gelernt`);
    assert.equal(aus.sprache.lern, undefined, `${seed}: aus lernt nichts`);
    assert.equal(an.rng, aus.rng, `${seed}: Zufallsstrom gleich`);
    assert.deepEqual(ohneText(an), ohneText(aus), `${seed}: Zahlen gleich`);
  }
});

test('Vorlieben verschieben sich zur Fassung, auf die besser reagiert wird (kontrolliert)', () => {
  const s = createState(1), [a, b] = s.npcs;
  const anteile = () => { const z = [0, 0]; for (let i = 0; i < 400; i++) { const K = kontext(s, a, b, { turn: i }, `probe${i}`); const t = K.w('probe', ['A', 'B', 'C', 'D']); if (t === 'A') z[0]++; if (t === 'B') z[1]++; } return z; };
  const vor = anteile();
  for (let i = 0; i < 40; i++) {
    const gut = i % 2 === 0; // A kommt an (Zuneigung steigt, Antwort folgt), B nicht (Zuneigung sinkt, keine Antwort)
    sprachLernen(s, { turns: [{ sprecher: a.name, adressat: b.name, akt: 'erzaehlen', lern: { k: [gut ? 'v:probe|0' : 'v:probe|1'], vor: 10, nach: gut ? 12 : 8 } }, ...(gut ? [{ sprecher: b.name, adressat: a.name, bezug: { art: 'zustimmen' } }] : [])] });
  }
  const nach = anteile();
  assert.ok(Math.abs(vor[0] - vor[1]) < 80, `vorher etwa gleich: ${vor}`);
  assert.ok(nach[0] > vor[0] + 60 && nach[1] < vor[1] - 60, `vorher A/B ${vor}, nachher ${nach}`);
});

test('Benennungsspiel: zwei Wörter für dieselbe Sache, am Ende bleibt eines (kontrolliert)', () => {
  const leute = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'].map((name) => ({ name, gehirn: null }));
  const W = { a: { id: 'a', wort: 'Stillkuling', sinn: 'abends-Park', kenner: ['P1', 'P2'], s: { P1: 3, P2: 3 }, letzt: {}, eigen: {}, adv: 'abends im Park' },
    b: { id: 'b', wort: 'Parkmorei', sinn: 'abends-Park', kenner: ['P4', 'P5', 'P6'], s: { P4: 2, P5: 2, P6: 2 }, letzt: {}, eigen: {}, adv: 'abends im Park' } };
  const state = { t: 0, npcs: leute, sprache: { neuwoerter: W } };
  let z = 12345; const r = () => { z = (z * 1103515245 + 12345) >>> 0; return (z >>> 8) % 6; }; // feste Reihe zufälliger Paare
  for (let i = 0; i < 600; i++) {
    const sp = leute[r()], li = leute[r()]; if (sp === li) continue;
    const w = bestesWort(state, sp.name, 'abends-Park'); if (!w) continue;
    hoere(state, sp, li, w, { gemeinsam: true }); state.t += 10;
  }
  const ka = W.a.kenner.length, kb = W.b.kenner.length;
  assert.ok((ka === 6 && kb === 0) || (kb === 6 && ka === 0), `Kenner a ${ka}, b ${kb}`);
});

test('Ein Gruppenwort versteht ein Außenstehender nicht: ohne Erklärung oder gemeinsame Lage wird nichts gelernt', () => {
  const w = { id: 'x', wort: 'Abendkurung', sinn: 'abends', kenner: ['A', 'B'], s: { A: 3, B: 3 }, letzt: {}, eigen: {}, adv: 'abends' };
  const state = { t: 0, npcs: [], sprache: { neuwoerter: { x: w } } }, A = { name: 'A' }, C = { name: 'C', gehirn: null };
  assert.equal(hoere(state, A, C, w), false); assert.ok(!kennt(w, 'C'));
  assert.equal(hoere(state, A, C, w, { erklaert: true }), true); assert.ok(kennt(w, 'C'));
  // im Dorf: wer ein Wort nicht kennt, fragt nach
  const fragen = gespraechsZeilen(2, 150).filter((z) => /^Was meinst du mit „/.test(z.text));
  assert.ok(fragen.length >= 1, `Nachfragen: ${fragen.length}`);
});

test('Eigene Wörter: in mindestens einer Startzahl kennt und benutzt binnen 150 Tagen mehr als die Hälfte der Erwachsenen eines', () => {
  const runs = [1, 2, 3].map((seed) => run(seed, 150));
  const ev = runs.flatMap((s) => (s.sprache?.gemeingut ?? []).filter((e) => e.type === 'neues-wort')); // nur Wortlaut: nicht in s.events
  assert.ok(ev.length >= 1, `neues-wort: ${ev.length}`);
  for (const e of ev) assert.ok(e.actor && e.reason && /„.+“/.test(e.text), e.text);
});

test('Freunde reden ähnlicher als Fremde, und eine Wendung verbreitet sich (Startzahlen 1–6, 120 Tage)', () => {
  const v = runAll(120).map(idiolektVergleich).filter((x) => x.nf && x.ne);
  assert.ok(v.length >= 3, `Läufe mit Freunden und Fremden: ${v.length}`);
  assert.ok(mean(v.map((x) => x.freunde)) > mean(v.map((x) => x.fremde)) * 1.3, `Freunde ${mean(v.map((x) => x.freunde)).toFixed(3)}, Fremde ${mean(v.map((x) => x.fremde)).toFixed(3)}`);
  const weit = runAll(120).map((s) => Math.max(0, ...Object.values(s.sprache.lern?.spread ?? {}).map((x) => x.length)));
  assert.ok(weit.filter((x) => x >= 2).length >= 2, `weiteste Verbreitung je Startzahl: ${weit}`);
});

test('Sprechen lernen: deterministisch und Spielstand hin und zurück', () => {
  const a = createState(4), b = createState(4); advance(a, 10 * DAY); advance(b, 10 * DAY);
  assert.equal(serialize(a), serialize(b));
  const g = deserialize(serialize(a)); assert.equal(JSON.stringify(g.sprache), JSON.stringify(a.sprache));
  advance(g, 3 * DAY); advance(a, 3 * DAY); assert.equal(serialize(g), serialize(a));
});
