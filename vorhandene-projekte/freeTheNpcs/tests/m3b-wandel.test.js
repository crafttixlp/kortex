// Menschlicher, Teil 3b, Langzeit-Wandel: Momentaufnahmen alle 30 Tage (höchstens vier, die älteste bleibt), Ansichten verschieben sich,
// Freundschaften schlafen ein und leben auf, der Rückblick nennt nur echte Unterschiede.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { adjust } from '../src/core/relations.js';
import { addEpisode } from '../src/core/memory.js';
import { wandelDaily, rueckblick, describeWandel, MAX_MOMENTE } from '../src/core/m3-wandel.js';
import { sprich, neuesGespraech, aufloesen } from '../src/core/sprache/index.js';
import { DAY } from './helpers.js';

const npc = (s, name) => s.npcs.find((n) => n.name === name);
const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const sauber = (t) => { for (const g of GENDERED) assert.ok(!` ${t} `.includes(g), `Pronomen "${g}" in: ${t}`); };
const welt = () => { const s = createState(1); advance(s, 2 * DAY); return s; };

test('Momentaufnahmen: alle 30 Tage eine, höchstens vier, die älteste bleibt', () => {
  const s = welt(), n = npc(s, 'Mara'); n.m3.moment = [];
  wandelDaily(s, n); const erster = n.m3.moment[0][0];
  for (let i = 0; i < 200; i++) { s.t += DAY; wandelDaily(s, n); assert.ok(n.m3.moment.length <= MAX_MOMENTE); }
  const L = n.m3.moment; assert.equal(L.length, MAX_MOMENTE); assert.equal(L[0][0], erster, 'die älteste bleibt');
  for (let i = 1; i < L.length; i++) assert.ok(L[i][0] - L[i - 1][0] >= 30 || i === 1, `Abstand ${L[i][0] - L[i - 1][0]}`);
  assert.ok(L.at(-1)[0] >= Math.floor(s.t / DAY) - 30);
});

test('Rückblick: nennt nur echte Unterschiede (Hobby, bester Freund, Haltung); ohne Unterschied oder zu früh nichts; im Gespräch mit Beleg', () => {
  const s = welt(), n = npc(s, 'Mara'), tag = Math.floor(s.t / DAY);
  n.hobby = 'angeln'; n.m3.moment = [[tag - 40, 'angeln', null]];
  for (const o of s.npcs) if (o !== n) adjust(n.rel, o.name, { affection: -50 }, s.t);
  assert.equal(rueckblick(s, n), null, 'nichts hat sich geändert');
  n.m3.moment = [[tag - 10, 'zeichnen', null]]; assert.equal(rueckblick(s, n), null, 'zu früh');
  n.m3.moment = [[tag - 40, 'zeichnen', null]];
  const r = rueckblick(s, n); assert.ok(r && /Früher war Zeichnen mein Ding, heute ist es Angeln/.test(r.saetze[0]), JSON.stringify(r));
  n.m3.moment = [[tag - 40, 'angeln', 'Jonas']]; adjust(n.rel, 'Selin', { affection: 110 }, s.t);
  const r2 = rueckblick(s, n); assert.ok(r2.saetze.some((x) => x.includes('Jonas') && x.includes('Selin')), JSON.stringify(r2));
  n.m3.moment = [[tag - 40, 'angeln', null, 'geselligkeit', 50]]; n.attitudes.geselligkeit = -40;
  assert.ok(rueckblick(s, n).saetze.some((x) => x.includes('früher dafür, heute bin ich dagegen')));
  assert.ok(describeWandel(s, n).some((x) => x.startsWith('Rückblick: ')));
  n.m3.moment = [[tag - 40, 'zeichnen', null]];
  const sp = sprich(s, n, npc(s, 'Jonas'), 'plaudern', { topic: { kind: 'rueckblick' }, alt: 'x', gespraech: neuesGespraech(n, npc(s, 'Jonas')), turn: 1, where: 'im Dorf' });
  assert.ok(sp?.text.includes('Früher war Zeichnen'), sp?.text); sauber(sp.text);
  assert.ok(sp.inhalt.fakten.every((x) => aufloesen(s, x.ref)));
});

test('Ansichten: ein Monat voller guter Erlebnisse macht offener (Ereignis mit Grund), ein Monat voller Ärger zurückhaltender', () => {
  for (const [kind, feeling, d] of [['beistand', 20, 1], ['streit', -20, -1]]) {
    const s = welt(), n = npc(s, 'Mara'); n.attitudes.geselligkeit = 0;
    n.m3.moment = [[Math.floor(s.t / DAY) - 31, null, null]];
    for (let i = 0; i < 4; i++) addEpisode(n.mem, { t: s.t - (i + 1) * 100, who: ['Jonas'], kind, feeling, importance: 4, source: 'selbst', text: 'Ein Erlebnis mit Jonas.' });
    const e0 = s.events.length; wandelDaily(s, n);
    assert.ok(Math.sign(n.attitudes.geselligkeit) === d, `${kind}: ${n.attitudes.geselligkeit}`);
    const ev = s.events.slice(e0).find((e) => e.type === 'wandel'); assert.ok(ev && ev.actor === 'Mara' && ev.reason, JSON.stringify(ev)); sauber(ev.reason);
    assert.equal(n.m3.moment.length, 2);
  }
});

test('Freundschaft: wer lange nicht gesehen wird, schläft ein (Ereignis, Erinnerung), beim Wiedersehen lebt sie auf', () => {
  const s = welt(), n = npc(s, 'Mara'); n.m3.moment = [[Math.floor(s.t / DAY), null, null]];
  adjust(n.rel, 'Jonas', { affection: 50 }, s.t); (n.m3.gesehen ??= {}).Jonas = s.t - 30 * DAY;
  const vor = n.rel.Jonas.affection; wandelDaily(s, n);
  assert.ok(n.m3.schlaeft?.Jonas != null, 'schläft ein'); assert.ok(n.rel.Jonas.affection < vor);
  const ev = s.events.findLast((e) => e.type === 'freundschaft'); assert.ok(ev.reason.includes('30 Tagen') && ev.about === 'Jonas'); sauber(ev.reason);
  assert.ok(n.mem.episodes.some((e) => e.kind === 'freundschaft' && e.event === ev.id));
  assert.ok(describeWandel(s, n).some((x) => x.includes('Jonas') && x.includes('schläft ein')));
  n.m3.gesehen.Jonas = s.t; const mitte = n.rel.Jonas.affection; wandelDaily(s, n);
  assert.ok(!n.m3.schlaeft?.Jonas, 'erwacht'); assert.ok(n.rel.Jonas.affection > mitte);
  assert.ok(/wieder auf/.test(s.events.findLast((e) => e.type === 'freundschaft').reason));
});
