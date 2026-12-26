// Menschlicher, Teil 3, Teil 1 und 2b: Zeit ohne dich (Begrüßung, Nachrichten aus echten Erinnerungen, Abkühlen) und Vermissen (aufsuchen, Wiedersehen).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance, playerSay } from '../src/core/sim.js';
import { addEpisode } from '../src/core/memory.js';
import { adjust } from '../src/core/relations.js';
import { menschlich3Daily } from '../src/core/menschlich3.js';
import { wiedersehenText, abwesenheit, sieht } from '../src/core/m3-zeit.js';
import { DAY } from './helpers.js';

const npc = (s, name) => s.npcs.find((n) => n.name === name);
// Eine Welt, in der Mara neben dir steht und dich vor `tage` Tagen zuletzt gesprochen hat
function szene(tage, seed = 1) {
  const s = createState(seed); advance(s, 3 * DAY);
  const n = npc(s, 'Mara'); s.player.x = n.x + 10; s.player.y = n.y;
  if (tage != null) n.m3.duKontakt = s.t - tage * DAY;
  return { s, n };
}

test('Begrüßung: kurz weg, lange weg und sehr lange weg klingen verschieden und nennen die Dauer', () => {
  const texte = {};
  for (const [tage, stufe] of [[3, 'kurz'], [10, 'lang'], [30, 'sehr-lang']]) {
    const { s, n } = szene(tage);
    const w = wiedersehenText(s, n, 'gruss');
    assert.equal(w.stufe, stufe); assert.equal(w.tage, tage); texte[stufe] = w.text;
    if (stufe !== 'kurz') assert.ok(w.text.includes(String(tage)) || /lange|ewig/i.test(w.text), w.text);
  }
  assert.equal(new Set(Object.values(texte)).size, 3, JSON.stringify(texte));
  const { s, n } = szene(0.5); assert.equal(abwesenheit(s, n), null, 'weniger als zwei Tage: keine besondere Begrüßung');
  assert.equal(wiedersehenText(s, n, 'spott'), null, 'auf Spott antwortet niemand mit Wiedersehensfreude');
});

test('Du sprichst nach langer Pause: die Antwort ändert sich, erzählt eine echte Erinnerung und der Kontakt wird neu gemerkt', () => {
  const { s, n } = szene(12);
  n.mem.episodes = n.mem.episodes.filter((e) => e.source !== 'selbst'); // nur die eine erzählbare Erinnerung (andere Erlebnisse der ersten Tage hängen vom Verlauf ab)
  addEpisode(n.mem, { t: s.t - 2 * DAY, who: [], kind: 'krank', feeling: -25, importance: 6, text: 'Ich war krank: Grippe.' });
  const r = playerSay(s, 'gruss');
  assert.equal(r.npc, 'Mara');
  assert.match(r.reply.text, /12 Tage|lange/, r.reply.text);
  assert.ok(r.reply.text.includes('Ich war krank: Grippe.'), `Nachricht aus der Erinnerung: ${r.reply.text}`);
  assert.equal(n.m3.duKontakt, s.t); assert.equal(abwesenheit(s, n), null);
  const e = n.mem.episodes.find((x) => x.kind === 'wiedersehen'); assert.ok(e && e.event === s.events.at(-1).id, 'Erinnerung mit Ereignis');
  const r2 = playerSay(s, 'gruss'); assert.doesNotMatch(r2.reply.text, /Tage nicht gesehen|lange nicht/i, 'beim zweiten Gruß keine Wiederholung');
});

test('Nichts Erfundenes: ohne Erlebnisse seit dem letzten Gespräch heißt es, dass nicht viel los war', () => {
  const { s, n } = szene(10);
  n.mem.episodes = n.mem.episodes.filter((e) => e.t <= n.m3.duKontakt);
  const w = wiedersehenText(s, n, 'plaudern');
  assert.equal(w.news, null); assert.match(w.text, /nicht viel los/);
});

test('Die Nähe kühlt bei langer Abwesenheit leicht ab, aber nur bis zu einer Grenze und nicht bei kurzer Abwesenheit', () => {
  for (const [tage, soll] of [[3, false], [10, true]]) {
    const { s, n } = szene(tage); adjust(n.rel, 'Du', { affection: 50 }, s.t);
    const vor = n.rel.Du.affection;
    for (let i = 0; i < (soll ? 80 : 3); i++) { s.t += DAY; menschlich3Daily(s); }
    if (soll) { assert.ok(n.rel.Du.affection < vor - 1 || n.m3.kuehl >= 7.9, `abgekühlt ${vor} → ${n.rel.Du.affection}`); assert.ok(n.m3.kuehl <= 8.001); }
    else assert.equal(n.m3.kuehl ?? 0, 0);
  }
});

test('Vermissen: wer einem Nahestehenden lange nicht begegnet ist, vermisst ihn, nimmt sich ein Treffen vor (mit Ursache) und freut sich beim Wiedersehen', () => {
  const s = createState(1); advance(s, DAY);
  const a = npc(s, 'Jonas'), b = npc(s, 'Mara');
  for (const [x, y] of [[a, b], [b, a]]) adjust(x.rel, y.name, { affection: 65, trust: 60, familiarity: 65 }, s.t);
  a.plan = null; a.invites = [];
  a.m3.gesehen[b.name] = s.t - 8 * DAY; delete a.m3.vermisst[b.name];
  let ok = false;
  for (let i = 0; i < 40 && !ok; i++) { menschlich3Daily(s); ok = !!a.plan && a.plan.target === b.name; }
  const v = a.m3.vermisst[b.name]; assert.ok(v, 'vermisst');
  const ev = s.events.find((e) => e.id === v.event); assert.equal(ev.type, 'vermissen'); assert.equal(ev.actor, 'Jonas'); assert.equal(ev.about, 'Mara'); assert.ok(ev.reason.includes('8 Tagen'));
  assert.ok(ok, 'sucht sie auf: ein Vorhaben');
  const vor = s.events.find((e) => e.type === 'vorhaben' && e.actor === 'Jonas' && e.cause === v.event); assert.ok(vor, 'Vorhaben mit dem Vermissen als Ursache');
  sieht(s, a, b.name);
  assert.ok(!a.m3.vermisst[b.name]);
  const w = s.events.findLast((e) => e.type === 'wiedersehen'); assert.equal(w.actor, 'Jonas'); assert.equal(w.cause, v.event);
  assert.ok(a.m3.wieder[b.name].vermisst && a.m3.wieder[b.name].tage >= 8);
});

test('Vermissen schweigt bei Fremden und bei kurzer Trennung', () => {
  const s = createState(2); advance(s, DAY);
  const a = npc(s, 'Bertram'), b = npc(s, 'Ilka');
  a.m3.gesehen[b.name] = s.t - 20 * DAY; menschlich3Daily(s);
  assert.ok(!a.m3.vermisst[b.name], 'wer nicht nahesteht, wird nicht vermisst');
  adjust(a.rel, b.name, { affection: 70, trust: 60, familiarity: 70 }, s.t); a.m3.gesehen[b.name] = s.t - 1 * DAY; menschlich3Daily(s);
  assert.ok(!a.m3.vermisst[b.name], 'ein Tag ist keine Trennung');
});

test('Dorfleben: über 60 Tage entstehen Wiedersehen und Vermissen mit Ursachen, nie ohne Grund', () => {
  let wieder = 0;
  for (const seed of [1, 2]) {
    const s = createState(seed); advance(s, 60 * DAY);
    wieder += s.m3.stats.wiedersehenErzaehlt ?? 0;
    for (const e of s.events.filter((x) => x.type === 'vermissen' || x.type === 'wiedersehen')) { assert.ok(e.actor && e.reason, e.text); }
  }
  assert.ok(wieder >= 5, `Wiedersehen im Gespräch: ${wieder}`);
});
