// Etappe 13a, Fertig-Kriterium aus dem Konzept: drei Bewohner streiten am Marktplatz, ein vierter hört es mit, und am nächsten Tag liegt ein Brief dazu
// beim Spieler. Gestellt wird nur die Ausgangslage (Orte, Beziehungen, Spieler weit weg); Gruppe, Parteinahme, Mithören und Zettel entstehen aus den Regeln.
import test from 'node:test';
import assert from 'node:assert/strict';
import { advance } from '../src/core/sim.js';
import { talk } from '../src/core/social.js';
import { adjust } from '../src/core/relations.js';
import { causeChain, URHEBER_SPIELER } from '../src/core/events.js';
import { post, zettelLesen, zettelAntworten, lauschen } from '../src/core/stimmen.js';
import { run, clone, DAY } from './helpers.js';

const PRON = /\b(er|sie|ihn|ihm|ihr|ihre|ihren|seine|seinen|seinem|sein)\b/i;

// Ausgangslage: a und b streiten (Abneigung), c steht dabei und mag a, d steht in Hörweite und ist mit a befreundet; der Spieler ist weit weg
function lage(seed) {
  const s = clone(run(seed, 61));
  const l = s.npcs.filter((n) => !n.reise && (n.age ?? 30) >= 18).slice(0, 4); if (l.length < 4) return null;
  const [a, b, c, d] = l;
  adjust(a.rel, b.name, { affection: -60 }, s.t); adjust(b.rel, a.name, { affection: -60 }, s.t);
  adjust(c.rel, a.name, { affection: 55 }, s.t); adjust(c.rel, b.name, { affection: -10 }, s.t); c.needs.social = 30;
  adjust(d.rel, a.name, { affection: 45 }, s.t); adjust(d.rel, 'Du', { affection: 25, trust: 40 }, s.t);
  s.player.x = 60; s.player.y = 560;
  return { s, a, b, c, d };
}
const platz = (L) => { [[L.a, 440, 290], [L.b, 470, 290], [L.c, 455, 310], [L.d, 455, 380]].forEach(([n, x, y]) => Object.assign(n, { x, y, action: 'social', arrived: true, bubble: null, lock: 99 })); };

function streit(seed) {
  const L = lage(seed); if (!L) return null;
  const { s, a, b } = L;
  for (let i = 0; i < 80; i++) {
    s.t += 1100; platz(L); a.lastTalk = {}; b.lastTalk = {};
    const g0 = s.stimmen?.gruppen.length ?? 0, e0 = s.nextEventId;
    talk(s, a, b);
    const G = s.stimmen.gruppen[s.stimmen.gruppen.length - 1];
    const hoert = s.events.find((e) => e.id >= e0 && e.type === 'mithoeren' && e.actor === L.d.name);
    if (s.stimmen.gruppen.length > g0 && G.art === 'streit' && G.mit.length >= 3 && hoert) return { ...L, G, hoert };
  }
  return null;
}

test('Streit zu dritt am Marktplatz, ein vierter hört mit, am nächsten Tag liegt ein Zettel beim Spieler (vollständige Ursachenkette)', () => {
  let erfolg = 0, gruppen = 0, parteien = 0; const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  for (const seed of seeds) {
    const x = streit(seed); if (!x) continue; gruppen++;
    const { s, G } = x;
    if (Object.values(G.partei).some((v) => v)) parteien++;
    assert.ok(G.anteil && Object.values(G.anteil).reduce((p, q) => p + q, 0) >= 99 && Object.values(G.anteil).reduce((p, q) => p + q, 0) <= 101);
    assert.ok(s.events.some((e) => e.type === 'gruppe' && e.cause != null && e.actor && e.reason));
    // bis zum nächsten Mittag weiterlaufen lassen (Mitternacht: Zettel schreiben, früh am Morgen: zustellen)
    const heute = Math.floor(s.t / DAY);
    advance(s, (heute + 1) * DAY + 13 * 60 - s.t);
    const zu = (s.stimmen.post ?? []).filter((p) => p.an === 'Du' && p.zu && p.art === 'streit-zeuge' && p.von === x.d.name && p.t >= (heute + 1) * DAY);
    if (!zu.length) continue;
    const p = zu[0]; erfolg++;
    assert.ok(!PRON.test(p.text) && /gestritten|aneinandergeraten/.test(p.text), p.text);
    assert.ok(p.t >= (heute + 1) * DAY && p.ab < (heute + 1) * DAY + 13 * 60, 'Zustellung am nächsten Morgen');
    const kette = causeChain(s, p.da).map((e) => e.type);
    assert.deepEqual(kette.slice(0, 3), ['zettel-da', 'zettel', 'mithoeren']); assert.ok(kette.includes('gespraech'), kette.join(','));
    for (const e of causeChain(s, p.da)) assert.ok(e.actor && e.reason, e.type);
    assert.equal(causeChain(s, p.da).find((e) => e.type === 'zettel').actor, p.von);
    // deine Seite: lesen und antworten sind Ereignisse mit dir als Urheber
    assert.equal(post(s).zettel[0].gelesen, false);
    assert.equal(zettelLesen(s, p.id).zettel.gelesen, true);
    const r = zettelAntworten(s, p.id, 'kuemmern'); assert.ok(r.ereignis);
    assert.equal(s.events.find((e) => e.id === r.ereignis).actor, URHEBER_SPIELER);
    assert.ok(zettelAntworten(s, p.id, 'kuemmern').fehler && zettelAntworten(s, p.id, 'schreien').fehler);
    const w = s.npcs.find((n) => n.name === p.von), vor = w.rel.Du.trust; advance(s, DAY);
    assert.ok(w.rel.Du.trust > vor || w.rel.Du.affection > 0, 'die Antwort kommt an');
    assert.ok(JSON.parse(JSON.stringify(s)).stimmen.post.length <= 40, 'reines JSON');
  }
  console.log(`Fertig-Kriterium: Streit zu dritt gestellt in ${gruppen} von ${seeds.length} Dörfern (Parteinahme in ${parteien}), Zettel beim Spieler am nächsten Tag in ${erfolg}`);
  assert.ok(gruppen >= 4, `Gruppen ${gruppen}`); assert.ok(erfolg >= 2, `Zettel ${erfolg}`);
});

test("Mit stimmen 'aus' entsteht dieselbe Lage ohne Gruppe, Mithören und Zettel; Du-Funktionen melden einen Fehler", () => {
  const L = lage(2); L.s.settings.stimmen = 'aus'; const { s, a, b } = L; const vor = JSON.stringify(s.stimmen), n0 = s.events.filter((e) => /^(gruppe|partei|mithoeren|zettel)/.test(e.type)).length;
  for (let i = 0; i < 6; i++) { s.t += 300; platz(L); a.lastTalk = {}; b.lastTalk = {}; talk(s, a, b); }
  advance(s, DAY); assert.equal(JSON.stringify(s.stimmen), vor, 'der Zustand aus der Zeit davor bleibt unverändert'); assert.equal(s.events.filter((e) => /^(gruppe|partei|mithoeren|zettel)/.test(e.type)).length, n0);
  for (const r of [post(s), zettelLesen(s, 1), zettelAntworten(s, 1, 'freundlich'), lauschen(s)]) assert.ok(r.fehler);
});

test('Lauschen: Zeilen aus Gesprächen in Hörweite, Ereignis mit dir als Urheber; wer dich bemerkt, ist selbst Urheber', () => {
  const L = lage(3); const { s, a, b } = L; s.t += 300; platz(L); s.player.x = 455; s.player.y = 330; a.lastTalk = {}; b.lastTalk = {};
  talk(s, a, b);
  const r = lauschen(s); assert.ok(r.zeilen.length >= 1 && r.zeilen.every((z) => z.sprecher && z.text));
  const e = s.events.find((x) => x.id === r.ereignis); assert.equal(e.actor, URHEBER_SPIELER); assert.ok(e.reason);
  for (const nm of r.bemerkt) { const be = s.events.find((x) => x.type === 'belauscht' && x.actor === nm); assert.ok(be && be.cause === r.ereignis && be.reason); }
  s.player.x = 60; s.player.y = 560; assert.equal(lauschen(s).zeilen.length, 0);
});
