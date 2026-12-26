// Menschlicher, Teil 3b, Neugier: Bewohner fragen von sich aus, was sie nicht wissen (Hobby, Neuigkeiten, dich), die Antwort ist echter Zustand des Gefragten,
// sie wird gemerkt und später wieder aufgegriffen; Neugierige probieren eher Neues.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance, playerSay } from '../src/core/sim.js';
import { addEpisode } from '../src/core/memory.js';
import { mx3 } from '../src/core/m3-basis.js';
import { neugierChoice, nachNeugier, frageWas, antwortAuf, neuOf, neugierGrad, neuesProbiert, neugierNutzen } from '../src/core/m3-neugier.js';
import { converse } from '../src/core/talk.js';
import { afterTalk } from '../src/core/talk-extra.js';
import { sprich, neuesGespraech, aufloesen } from '../src/core/sprache/index.js';
import { DAY } from './helpers.js';

const npc = (s, name) => s.npcs.find((n) => n.name === name);
const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const sauber = (t) => { for (const g of GENDERED) assert.ok(!` ${t} `.includes(g), `Pronomen "${g}" in: ${t}`); };
const welt = (seed = 1) => { const s = createState(seed); s.settings.dinge = 'aus'; s.settings.koerper = 'aus'; advance(s, 3 * DAY); return s; };
// Eine Frage von a an b mit Antwortzeile von b, danach die Wirkung (wie in talk(): das Gesprächsereignis steht fest)
function frageUndAntwort(s, a, b, topic) {
  const rec = { t: s.t, who: [a.name, b.name], turns: [{ speaker: a.name, listener: b.name, intent: 'frage', topic, text: '?', reason: 'r' }, { speaker: b.name, listener: a.name, intent: 'plaudern', topic: { kind: 'allgemein' }, text: '.', reason: 'r' }, { speaker: a.name, listener: b.name, intent: 'abschied', topic: { kind: 'allgemein' }, text: '.', reason: 'r' }], event: s.events.at(-1).id };
  afterTalk(s, rec, a, b); return rec;
}

test('Frage nach dem Hobby: wird gestellt, die Antwort ist das echte Hobby, S merkt sie sich (Ereignis mit Grund, Erinnerung, Beziehung)', () => {
  const s = welt(), a = npc(s, 'Mara'), b = npc(s, 'Jonas'); b.hobby = 'angeln'; b.hobbies.angeln ??= { tries: 3, liking: 40, skill: 20, xp: 5, last: s.t, first: 0 };
  assert.deepEqual(frageWas(s, a, b), { sub: 'hobby', hobby: 'angeln' });
  const c = { intent: 'frage', topic: { kind: 'neugier', sub: 'hobby', hobby: 'angeln' } };
  const aff = a.rel.Jonas?.familiarity ?? 0;
  frageUndAntwort(s, a, b, c.topic);
  const g = neuOf(a).g.find((x) => x.w === 'Jonas'); assert.deepEqual([g.k, g.v], ['hobby', 'angeln']);
  const ev = s.events.findLast((e) => e.type === 'frage' && e.actor === 'Mara' && e.about === 'Jonas'); assert.ok(ev && ev.reason.includes('Jonas'));
  assert.ok(a.mem.episodes.some((e) => e.kind === 'erfahren' && e.text.includes('Angeln') && e.event === ev.id));
  assert.ok(a.rel.Jonas.familiarity > aff);
  assert.equal(antwortAuf(s, a, b, c.topic).text, 'Angeln macht mir am meisten Freude.');
});

test('Wieder aufgreifen: nach ein paar Tagen fragt S nach (Machst du das noch?); die Antwort zeigt den echten Wandel des Hobbys', () => {
  const s = welt(), a = npc(s, 'Mara'), b = npc(s, 'Jonas'); b.hobby = 'angeln'; b.hobbies.angeln ??= { tries: 3, liking: 40, skill: 20, xp: 5, last: s.t, first: 0 };
  frageUndAntwort(s, a, b, { kind: 'neugier', sub: 'hobby', hobby: 'angeln' });
  assert.equal(frageWas(s, a, b)?.sub === 'nachhaken', false, 'sofort noch nicht');
  s.t += 3 * DAY; const f = frageWas(s, a, b); assert.deepEqual(f, { sub: 'nachhaken', hobby: 'angeln' });
  assert.equal(antwortAuf(s, a, b, f).text, 'Ja, Angeln macht mir immer noch Freude.');
  b.hobby = 'zeichnen'; b.hobbies.zeichnen ??= { tries: 2, liking: 30, skill: 5, xp: 2, last: s.t, first: 0 };
  assert.equal(antwortAuf(s, a, b, f).text, 'Inzwischen ist es eher Zeichnen.');
  frageUndAntwort(s, a, b, { kind: 'neugier', ...f });
  const g = neuOf(a).g.find((x) => x.w === 'Jonas' && x.k === 'hobby'); assert.equal(g.v, 'zeichnen');
  assert.ok(s.m3.stats.frageArt.nachhaken >= 1);
  // Sprache: Frage und Antwort stehen im Gespräch, mit Beleg auf das Hobby des Gefragten
  const sp = sprich(s, a, b, 'frage', { topic: { kind: 'neugier', sub: 'nachhaken', hobby: 'angeln' }, alt: 'x', gespraech: neuesGespraech(a, b), turn: 1, where: 'im Dorf' });
  assert.ok(sp?.text.includes('Angeln') && sp.text.includes('?'), sp?.text); sauber(sp.text); assert.ok(sp.inhalt.fakten.every((x) => aufloesen(s, x.ref)));
});

test('Neuigkeiten: die Antwort ist eine echte Erinnerung des Gefragten; ohne etwas Erzählbares wird nicht gefragt; unbeantwortet bleibt die Frage offen', () => {
  const s = welt(), a = npc(s, 'Mara'), b = npc(s, 'Selin'); b.hobby = null; b.mem.episodes = []; // nichts Erzählbares aus dem Vorlauf (hängt sonst vom Verlauf ab)
  assert.equal(frageWas(s, a, b), null, 'nichts zu fragen');
  addEpisode(b.mem, { t: s.t - DAY, who: [], kind: 'erlebnis', feeling: 30, importance: 6, text: 'Ich habe im Park einen seltenen Vogel gesehen.' });
  assert.deepEqual(frageWas(s, a, b), { sub: 'neuigkeit' });
  const ant = antwortAuf(s, a, b, { sub: 'neuigkeit' }); assert.ok(ant.text.includes('seltenen Vogel'));
  // keine Antwortzeile (die Frage war der vorletzte Zug): offen, nichts gemerkt
  const rec = { t: s.t, who: ['Mara', 'Selin'], turns: [{ speaker: 'Mara', listener: 'Selin', intent: 'frage', topic: { kind: 'neugier', sub: 'neuigkeit' } }, { speaker: 'Selin', listener: 'Mara', intent: 'abschied', topic: { kind: 'allgemein' } }], event: s.events.at(-1).id };
  mx3(s, () => nachNeugier(s, rec, a, b, rec.turns[0], 0));
  assert.deepEqual(neuOf(a).o.filter((o) => o.w === 'Selin').map((o) => [o.w, o.k]), [['Selin', 'neuigkeit']]); assert.equal(neuOf(a).g.filter((x) => x.w === 'Selin').length, 0);
  assert.equal(frageWas(s, a, b).sub, 'neuigkeit', 'dieselbe Frage kommt wieder');
  frageUndAntwort(s, a, b, { kind: 'neugier', sub: 'neuigkeit' });
  assert.equal(neuOf(a).o.filter((o) => o.w === 'Selin').length, 0); assert.ok(a.mem.episodes.some((e) => e.kind === 'erfahren' && e.text.includes('seltenen Vogel')));
  assert.equal(frageWas(s, a, b), null, 'ist beantwortet');
});

test('Im Gespräch: Neugierige fragen häufiger; die Frage steht im Wortlaut, die Antwort im nächsten Zug (reich), und wird nach dem Gespräch gemerkt', () => {
  const s = welt(), a = npc(s, 'Mara'), b = npc(s, 'Jonas'); b.hobby = 'lesen'; b.hobbies.lesen ??= { tries: 3, liking: 40, skill: 20, xp: 5, last: s.t, first: 0 };
  assert.ok(neugierGrad({ curious: true }) > neugierGrad({ curious: false }));
  const zaehle = (n) => { let z = 0; for (let i = 0; i < 1500; i++) { n.m3.cd = {}; neuOf(n).g = []; neuOf(n).o = []; s.t += 1; if (mx3(s, () => neugierChoice(s, n, b, 'frage'))) z++; } return z; };
  a.curious = false; const ruhig = zaehle(a); a.curious = true; const neugierig = zaehle(a);
  assert.ok(neugierig > ruhig * 1.3, `${neugierig} gegen ${ruhig}`);
  // ein echtes Gespräch mit der Frage
  let gefunden = null;
  for (let i = 0; i < 80 && !gefunden; i++) {
    s.t += 10; a.m3.cd = {}; neuOf(a).g = []; neuOf(a).o = [];
    const rec = converse(s, a, b, { maxTurns: 5, where: 'im Dorf' });
    const q = rec.turns.findIndex((t) => t.topic?.kind === 'neugier' && t.speaker === 'Mara');
    if (q >= 0 && rec.turns[q + 1] && rec.turns[q + 1].intent !== 'abschied') gefunden = { rec, q };
  }
  assert.ok(gefunden, 'Frage gestellt'); const { rec, q } = gefunden;
  assert.ok(rec.turns[q].text.includes('?') || rec.turns[q].text.length > 5); sauber(rec.turns[q].text);
  assert.ok(rec.turns[q + 1].text.includes('Lesen macht mir am meisten Freude'), rec.turns[q + 1].text);
});

test('Neugierige probieren Neues: stärkerer Zug zum noch nie Probierten, Ereignis beim ersten Mal; Fragen an dich werden gemerkt und später aufgegriffen', () => {
  const s = welt(), n = npc(s, 'Mara'); n.curious = true; n.hobbyPick = 'schach'; n.hobbies = {};
  const x = { hobby: 0.3, wander: 0.08 }; neugierNutzen(s, n, x); assert.ok(x.hobby > 0.3 && x.wander === 0.08, 'nur das Hobby reizt, die Wege hängen vom Wetter ab');
  n.hobbies.schach = { tries: 2, liking: 10, skill: 1, xp: 1, last: s.t, first: 0 }; const y = { hobby: 0.3, wander: 0.08 }; neugierNutzen(s, n, y); assert.equal(y.hobby, 0.3, 'nur das noch nie Probierte reizt');
  s.t += 2 * DAY; n.hobbies.schach.last = s.t - 60; n.hobbies.schach.tries = 1;
  neuesProbiert(s, n); assert.ok(s.events.some((e) => e.type === 'neugier' && e.actor === 'Mara' && e.reason.includes('Schach') && e.reason.includes('neugierig')));
  // Fragen an dich
  const m = npc(s, 'Selin'); m.curious = true; m.m3.krise = null; let frage = null;
  for (let i = 0; i < 40 && !frage; i++) { s.t += DAY; s.player.x = m.x + 10; s.player.y = m.y; m.m3.duGefragt = -1e9; const r = playerSay(s, 'plaudern'); if (neuOf(m).o.some((o) => o.w === 'Du')) frage = r; }
  assert.ok(frage, 'eine Frage an dich'); assert.ok(frage.reply.text.includes('?'), frage.reply.text); sauber(frage.reply.text);
  assert.equal(neuOf(m).g.length, 0);
  s.t += DAY; s.player.x = m.x + 10; s.player.y = m.y;
  playerSay(s, 'plaudern', 'Ich bin Gärtner und komme aus dem Norden.');
  const g = neuOf(m).g.find((x2) => x2.w === 'Du'); assert.ok(g && g.v.includes('Gärtner'), JSON.stringify(neuOf(m)));
  assert.equal(neuOf(m).o.length, 0); assert.ok(m.mem.episodes.some((e) => e.kind === 'erfahren' && e.who.includes('Du')));
  s.t += 2 * DAY; s.player.x = m.x + 10; s.player.y = m.y; m.m3.duGefragt = s.t; // keine neue Frage, nur das Aufgreifen
  const r2 = playerSay(s, 'plaudern'); assert.ok(r2.reply.text.includes('Du hast mir mal erzählt: „Ich bin Gärtner'), r2.reply.text); assert.equal(neuOf(m).g[0].a, 1);
  const r3 = playerSay(s, 'plaudern'); assert.ok(!r3.reply.text.includes('Du hast mir mal erzählt'), 'nur einmal');
});
