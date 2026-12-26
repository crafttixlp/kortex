import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, playerSay, interact, PLAYER_INTENTS, PLAYER_INTENT_LABELS } from '../src/core/sim.js';
import { peekRelation, adjust } from '../src/core/relations.js';

const aff = (n) => peekRelation(n.rel, 'Du').affection;
const near = (seed = 5) => {
  const state = createState(seed), n = state.npcs[0];
  state.player.x = n.x + 10; state.player.y = n.y;
  for (const o of state.npcs.slice(1)) { o.x = n.x + 500; o.y = n.y; }
  return { state, n };
};

test('PLAYER_INTENTS: geordnet, mit Beschriftung', () => {
  assert.deepEqual(PLAYER_INTENTS, ['gruss', 'plaudern', 'kompliment', 'frage', 'entschuldigung', 'spott']);
  assert.equal(PLAYER_INTENT_LABELS.gruss, 'Gruß');
});

test('playerSay ohne Nachbarn gibt null', () => {
  const state = createState(1);
  state.player.x = -500; state.player.y = -500;
  assert.equal(playerSay(state, 'gruss'), null);
});

for (const intent of PLAYER_INTENTS) {
  test(`${intent}: genau ein Ereignis von Du mit Grund, Antwort und Gespräch`, () => {
    const { state, n } = near();
    const before = state.events.length;
    const r = playerSay(state, intent);
    assert.equal(state.events.length, before + 1);
    const ev = state.events.at(-1);
    assert.equal(ev.actor, 'Du'); assert.equal(ev.about, n.name); assert.ok(ev.reason);
    assert.equal(n.lastPlayerEvent, ev.id);
    assert.equal(r.npc, n.name); assert.ok(r.said && r.reply.text && r.reply.intent);
    assert.equal(n.bubble.txt, r.reply.text);
    const rec = state.talks.at(-1);
    assert.deepEqual(rec.who, ['Du', n.name]); assert.equal(rec.turns.length, 2); assert.equal(rec.event, ev.id);
  });
}

test('Kompliment hebt, Spott senkt die Zuneigung', () => {
  const a = near(), b = near();
  const x = aff(a.n); playerSay(a.state, 'kompliment'); assert.ok(aff(a.n) > x);
  const y = aff(b.n); playerSay(b.state, 'spott'); assert.ok(aff(b.n) < y);
});

test('Entschuldigung hilft nur bei negativer Zuneigung', () => {
  const a = near();
  adjust(a.n.rel, 'Du', { affection: 20 }, 0);
  const x = aff(a.n); playerSay(a.state, 'entschuldigung'); assert.equal(aff(a.n), x);
  const b = near();
  adjust(b.n.rel, 'Du', { affection: -30 }, 0);
  const y = aff(b.n); playerSay(b.state, 'entschuldigung');
  assert.ok(aff(b.n) > y && aff(b.n) - y <= 12);
});

test('Entschuldigung hilft Nachtragenden weniger', () => {
  const a = near(), b = near();
  for (const t of [a, b]) adjust(t.n.rel, 'Du', { affection: -30 }, 0);
  a.n.grudge = 2; b.n.grudge = undefined;
  const x = aff(a.n), y = aff(b.n);
  playerSay(a.state, 'entschuldigung'); playerSay(b.state, 'entschuldigung');
  assert.ok(aff(a.n) - x < aff(b.n) - y);
});

test('Gedächtnis des Bewohners bekommt eine Episode über Du', () => {
  const { state, n } = near();
  const k = n.mem.episodes.length;
  playerSay(state, 'kompliment', 'Du bist toll');
  const e = n.mem.episodes.at(-1);
  assert.equal(n.mem.episodes.length, k + 1);
  assert.deepEqual(e.who, ['Du']); assert.equal(e.kind, 'gespraech'); assert.ok(e.feeling > 0);
});

test('eigener Text wird als said übernommen', () => {
  const { state } = near();
  assert.equal(playerSay(state, 'plaudern', 'Schönes Wetter!').said, 'Schönes Wetter!');
});

test('interact(state, 1) grüßt wie bisher', () => {
  const { state, n } = near();
  assert.equal(interact(state, 1), n);
  assert.equal(state.events.at(-1).type, 'gruss');
  assert.ok(aff(n) > 0);
  assert.equal(state.talks.length, 1);
});

test('gleicher Seed, gleiches Ergebnis', () => {
  const run = () => { const { state } = near(9); const r = playerSay(state, 'frage'); return JSON.stringify([r, state.rng, state.talks]); };
  assert.equal(run(), run());
});

test('playerSay: Prototyp-Namen als Absicht werfen nicht; Rempler bleibt auf der Karte; Text wird im Spielstand gekürzt', () => {
  const { state, n } = near();
  for (const i of ['__proto__', 'constructor', 'toString']) assert.equal(playerSay(state, i), null);
  n.x = 12; n.y = 12; state.player.x = 40; state.player.y = 40; interact(state, -1);
  assert.ok(n.x >= 10 && n.y >= 10, `${n.x},${n.y}`);
  playerSay(state, 'plaudern', 'a'.repeat(500));
  assert.equal(state.talks.at(-1).turns[0].text.length, 200);
});
test('stichworte: Namen mit Sonderzeichen werfen nicht', async () => {
  const { stichworte } = await import('../src/core/understand.js');
  assert.deepEqual(stichworte('hallo A(b', ['A(b', 'C.d']).namen, ['A(b']);
});
