// Wissen und Werke (Etappe 12b), Schalter: 'aus' ist bitgleich zum Stand davor; Spielstand Fassung 24 lädt (Migration 24 → 25); Speichern und Laden mittendrin;
// Größen; keine Pronomen für Bewohner; Gesprächsthemen mit Belegen; 'reich' und 'einfach' ergeben dieselben Zahlen.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createState, advance } from '../src/core/sim.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { sprich, neuesGespraech, aufloesen } from '../src/core/sprache/index.js';
import { wissenChoice, WISSEN_PAUSE } from '../src/core/wissen-talk.js';
import { wissenAn } from '../src/core/wissen-basis.js';
import { run, runAll, DAY, OHNE_NEUE } from './helpers.js';

const PRON = /\b(er|sie|ihn|ihm|ihr|ihre|ihren|seine|seinen|seinem|sein)\b/i;
const MEINE = /^(reise|nachbar-haltung|buch-|kunstwerk|werk-lob|werk-spott|schule-|unterricht|vorbild-bewundert|vorbild-naehe|vorbild-enttaeuscht)/;
// Fingerabdrücke des Standes davor (30 Tage, gesamter Zustand ohne Einstellung 'wissen'), gemessen mit dem Quellstand ohne dieses Paket.
// Neu gemessen nach den Ausbesserungen der Durchsicht (sie ändern den Verlauf): Stand 7f84510 (vor Etappe 12b) mit dem heutigen Gehirn.
const VOR = { 1: '0f6e577353065808136893065f0fbb4ddcd1ae89', 2: '4844de56b31611be87514dd1f087058fd9b51b57', 3: '920ef65185ad6d0c0522751edd38a0b40e2322af' };

test("'aus' ist bitgleich zum Stand vor Wissen und Werken (Startzahlen 1 bis 3, 30 Tage): kein Ereignis, kein Zähler, kein Zufall, keine Felder", () => {
  for (const seed of [1, 2, 3]) {
    const s = createState(seed); s.settings.wissen = 'aus'; const rng0 = s.rng;
    advance(s, 30 * DAY);
    assert.equal(s.wissen, undefined); assert.ok(s.npcs.every((n) => n.reise === undefined && n.wissenT === undefined));
    assert.ok(!s.events.some((e) => MEINE.test(e.type)));
    delete s.settings.wissen;
    assert.equal(crypto.createHash('sha1').update(JSON.stringify(s)).digest('hex'), VOR[seed], `Startzahl ${seed}`);
    assert.notEqual(s.rng, rng0);
  }
});

test("Neue Spielstände tragen keinen Eintrag, das heißt 'an'; ohne Jahreslauf bleibt der Teil still; 'aus' beim Start zieht keine Zufallszahl", () => {
  const a = createState(5), b = createState(5); b.settings.wissen = 'aus';
  assert.equal(a.rng, b.rng); assert.equal(a.settings.wissen, undefined); assert.equal(wissenAn(a), true); assert.equal(wissenAn(b), false);
  const c = createState(5); c.settings.jahr = 'aus'; assert.equal(wissenAn(c), false);
  advance(c, 3 * DAY); assert.equal(c.wissen, undefined);
});

test('Wissen und Werke ziehen nie aus dem Haupt-Strom: der Zufallsstrom des Teils ist ein eigener', () => {
  const s = createState(2); advance(s, 3 * DAY); assert.ok(typeof s.wissen.rng === 'number' && s.wissen.rng !== s.rng);
  assert.ok(s.wissen.ort.bew.length >= 6 && s.wissen.ort.bew.length <= 8, `Bewohner ${s.wissen.ort.bew.length}`);
  for (const b of s.wissen.ort.bew) assert.deepEqual(Object.keys(b).sort(), ['beruf', 'name', 'ruf']);
});

test('Spielstand Fassung 24 lädt: Schalter an, Wissen beginnt beim ersten Schritt, speichern und weiterlaufen ergibt denselben Verlauf', () => {
  assert.ok(SAVE_VERSION >= 25);
  const s = createState(4); s.settings.wissen = 'aus'; advance(s, 3 * DAY); delete s.settings.wissen;
  const alt = JSON.parse(serialize(s)); alt.version = 24;
  const g = deserialize(JSON.stringify(alt)); assert.equal(wissenAn(g), true); assert.equal(g.settings.wissen, undefined); assert.equal(g.wissen, undefined);
  advance(g, 8 * DAY); assert.ok(g.wissen && g.wissen.ort);
  const h = deserialize(JSON.stringify(alt)); advance(h, 4 * DAY);
  const h2 = deserialize(serialize(h)); advance(h2, 4 * DAY);
  assert.equal(JSON.stringify(h2), JSON.stringify(g), 'Speichern in der Mitte ändert nichts');
});

test('Speichern und Laden mitten in einer Reise: der Reisende kommt danach zurück', () => {
  let s = null;
  for (let seed = 1; seed <= 12 && !s; seed++) { // bis jemand unterwegs ist
    const x = createState(seed);
    for (let m = 0; m < 20 * DAY && !s; m += 60) { advance(x, 60); if (x.npcs.some((n) => n.reise)) s = x; }
  }
  assert.ok(s, 'irgendwann ist jemand unterwegs');
  const fort = s.npcs.find((n) => n.reise), bis = fort.reise.bis;
  assert.ok(fort.x < 0, 'außerhalb der Karte');
  const g = deserialize(serialize(s)); assert.equal(JSON.stringify(g), JSON.stringify(s));
  advance(g, bis - g.t + 2); const da = g.npcs.find((n) => n.name === fort.name);
  assert.equal(da.reise, undefined); assert.ok(da.x >= 0 && da.x <= 960);
  assert.ok(g.events.some((e) => e.type === 'reise-zurueck' && e.actor === fort.name && e.cause != null));
});

test('Größen: der Dorfteil (state.wissen) bleibt klein, je Bewohner kaum etwas dazu, auch nach 120 Tagen', () => {
  for (const seed of [1, 2, 3]) {
    const an = run(seed, 120), dorf = Buffer.byteLength(JSON.stringify(an.wissen ?? {}));
    console.log(`Größen Startzahl ${seed}: Dorfteil ${dorf} Byte`);
    assert.ok(dorf <= 24 * 1024, `Dorfteil ${dorf}`);
    for (const l of ['buecher', 'werke', 'vorb', 'nach']) assert.ok(an.wissen[l].length <= 10, l);
    for (const b of an.wissen.buecher) assert.ok(b.gel.length <= 12);
    assert.ok(an.events.length <= 2000);
    for (const n of an.npcs) assert.ok(Buffer.byteLength(JSON.stringify([n.reise ?? null, n.wissenT ?? null])) <= 120);
  }
});

test('Keine Pronomen für Bewohner in allen Ereignissen aus Wissen und Werken (12 Startzahlen)', () => {
  let n = 0; const typen = new Set();
  for (let seed = 1; seed <= 12; seed++) for (const e of run(seed, 40).events.filter((x) => MEINE.test(x.type))) { n++; typen.add(e.type); assert.ok(!PRON.test(e.text) && !PRON.test(e.reason), `${e.type}: ${e.text} | ${e.reason}`); assert.ok(e.actor && e.reason); }
  console.log(`geprüft: ${n} Ereignisse, Arten: ${[...typen].sort().join(' ')}`);
  assert.ok(typen.size >= 7, `Arten ${typen.size}`);
});

// Ein Dorf mit allem: Reise (Neuigkeit), Buch, Werk (mit Lob), Vorbild
function lage() {
  for (let seed = 1; seed <= 24; seed++) {
    const s = runAll(120, [seed], OHNE_NEUE)[0], W = s.wissen;
    if (W.nach.length && W.buecher.length && W.werke.some((w) => w.urteile.some((u) => u[1] === 'lob')) && W.vorb.length) return structuredClone(s);
  }
  throw new Error('kein Dorf mit allen vier Teilen in 24 Startzahlen');
}
test('Gesprächsthemen werden zu Sätzen ohne Pronomen, ihre Belege lösen auf den echten Zustand auf', () => {
  const s = lage(), W = s.wissen, [a, b] = s.npcs, nach = W.nach.at(-1), buch = W.buecher[0], werk = W.werke.find((w) => w.urteile.some((u) => u[1] === 'lob')), vor = W.vorb[0];
  const von = s.npcs.find((n) => n.name === nach.von), bw = s.npcs.find((n) => n.name === buch.urheber), vv = s.npcs.find((n) => n.name === vor.von), wk = s.npcs.find((n) => n.name === werk.urheber);
  const themen = [[von, { kind: 'reise', sub: nach.art, id: nach.id }], [bw, { kind: 'buch', sub: 'eigen', id: buch.id }], [a, { kind: 'buch', sub: 'gelesen', id: buch.id }], [wk, { kind: 'werk', sub: 'eigen', id: werk.id }], [a, { kind: 'werk', sub: 'lob', id: werk.id }], [a, { kind: 'werk', sub: 'spott', id: werk.id }], [vv, { kind: 'vorbild', sub: 'lob' }]];
  for (const [sp, topic] of themen) {
    const li = s.npcs.find((n) => n !== sp);
    const r = sprich(s, sp, li, 'plaudern', { topic, alt: 'x', gespraech: neuesGespraech(sp, li), turn: 1, where: 'im Dorf' });
    assert.ok(r, `${topic.kind}/${topic.sub}`);
    assert.ok(!PRON.test(r.text), r.text);
    assert.ok(r.inhalt.fakten.length >= 1 && r.inhalt.fakten.every((f) => aufloesen(s, f.ref)), `${topic.kind}/${topic.sub}: Beleg`);
  }
  // Enttäuschung braucht einen Eintrag
  const e = s.npcs[0]; s.wissen.enttaeuscht[e.name] = { wen: s.npcs[1].name, t: s.t, ev: null, grund: `${s.npcs[1].name} hat im Dorf viel Ansehen verloren` };
  const r = sprich(s, e, s.npcs[2], 'klagen', { topic: { kind: 'vorbild', sub: 'enttaeuscht' }, alt: 'x', gespraech: neuesGespraech(e, s.npcs[2]), turn: 1, where: 'im Dorf' });
  assert.ok(r && !PRON.test(r.text) && r.inhalt.fakten.every((f) => aufloesen(s, f.ref)), r?.text);
});

test('Wer gerade aus dem Nachbardorf zurück ist, erzählt davon; mit Schalter aus kommt kein solches Thema', () => {
  const s = lage(), W = s.wissen, nach = W.nach.at(-1), von = s.npcs.find((n) => n.name === nach.von), li = s.npcs.find((n) => n !== von);
  nach.t = s.t - 100; delete von.wissenT;
  let c = null; for (let i = 0; i < 200 && !c; i++) { s.t += 31; nach.t = s.t - 100; delete von.wissenT; c = wissenChoice(s, von, li, 'plaudern', 50); }
  assert.ok(c && ['reise', 'buch', 'werk', 'vorbild'].includes(c.topic.kind), 'irgendwann kommt ein Thema');
  assert.ok(c.reason && !PRON.test(c.reason), c.reason);
  von.wissenT = Math.round(s.t); assert.equal(wissenChoice(s, von, li, 'plaudern', 50), null, 'Sperrzeit'); assert.ok(WISSEN_PAUSE > 0);
  s.settings.wissen = 'aus'; delete von.wissenT; for (let i = 0; i < 30; i++) { s.t += 40; assert.equal(wissenChoice(s, von, li, 'plaudern', 50), null); }
});

test("'reich' und 'einfach' ergeben dieselben Zahlen (Wissen und Werke entscheiden nie nach Wortlaut)", () => {
  const f = (sprache) => { const s = createState(3); s.settings.sprache = sprache; advance(s, 40 * DAY); const W = s.wissen; return JSON.stringify({ n: s.npcs.map((n) => [n.x, n.y, n.money, n.hobbies, n.reise]), w: W.st, b: W.buecher.map((b) => [b.titel, b.gel]), k: W.werke.map((w) => [w.titel, w.urteile]), h: W.haltung, t: s.t }); };
  assert.equal(f('reich'), f('einfach'));
});
