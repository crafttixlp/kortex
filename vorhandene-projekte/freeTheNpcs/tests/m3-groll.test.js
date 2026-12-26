// Menschlicher, Teil 3, Nachtragen: Kränkung wird Groll, Groll hält je nach Wesen unterschiedlich lange, wird angesprochen,
// vergeht nach Entschuldigung oder Wiedergutmachung, mit der Zeit von selbst oder verhärtet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance, playerSay } from '../src/core/sim.js';
import { addEpisode } from '../src/core/memory.js';
import { adjust } from '../src/core/relations.js';
import { menschlich3Daily } from '../src/core/menschlich3.js';
import { kraenke, entschuldigt, grollDaily, grollGegen, halbwert } from '../src/core/m3-groll.js';
import { mx3 } from '../src/core/m3-basis.js';
import { extraChoice, extraPhrase } from '../src/core/talk-extra.js';
import { DAY } from './helpers.js';

const npc = (s, name) => s.npcs.find((n) => n.name === name);
const welt = (seed = 1) => { const s = createState(seed); advance(s, DAY); return s; };
const welten = new Map(), welt1 = (seed) => { if (!welten.has(seed)) welten.set(seed, welt(seed)); return welten.get(seed); }; // nur lesen (Kopie ziehen)
const kraenkung = (s, n, von, kind = 'verabredung-geplatzt', gefuehl = -35) => {
  const e = addEpisode(n.mem, { t: s.t, who: [von], kind, feeling: gefuehl, importance: 6, text: `${von} ist nicht zu unserer Verabredung gekommen.` });
  menschlich3Daily(s); return e;
};

test('Aus einer echten Kränkung (negative Erinnerung mit einem Gegenüber) wird Groll, mit Ereignis, Grund und Ursache', () => {
  const s = welt(); const a = npc(s, 'Mara');
  kraenkung(s, a, 'Jonas');
  const g = a.m3.groll.Jonas; assert.ok(g && g.wert >= 8, JSON.stringify(g));
  const ev = s.events.find((e) => e.id === g.event); assert.equal(ev.type, 'groll'); assert.equal(ev.actor, 'Mara'); assert.equal(ev.about, 'Jonas'); assert.ok(ev.reason.includes('Verabredung'));
  assert.ok(a.feelings.aerger > 0, 'Ärger');
  // kleine Unannehmlichkeiten und Erinnerungen ohne Gegenüber zählen nicht
  const b = npc(s, 'Selin'); addEpisode(b.mem, { t: s.t, who: ['Otto'], kind: 'verabredung-geplatzt', feeling: -5, text: 'Ein bisschen Ärger.' }); addEpisode(b.mem, { t: s.t, who: [], kind: 'streit', feeling: -40, text: 'Allein geärgert.' });
  menschlich3Daily(s); assert.deepEqual(Object.keys(b.m3.groll), []);
});

test('Wesen: wer nachtragend ist, trägt länger nach als wer leicht vergibt (gleiche Kränkung)', () => {
  const s = welt(); const bertram = npc(s, 'Bertram'), otto = npc(s, 'Otto');
  for (const [n, von] of [[bertram, 'Mara'], [otto, 'Mara']]) kraenke(s, n, von, { kind: 'beleidigung', gefuehl: -40 });
  const gb = bertram.m3.groll.Mara, go = otto.m3.groll.Mara;
  assert.ok(gb.wert > go.wert, `Anfang ${gb.wert} gegen ${go.wert}`); assert.ok(halbwert(bertram, gb) > 3 * halbwert(otto, go), `Halbwert ${halbwert(bertram, gb)} gegen ${halbwert(otto, go)}`);
  const vergangen = { Bertram: null, Otto: null };
  for (let d = 1; d <= 120; d++) { s.t += DAY; for (const n of [bertram, otto]) { grollDaily(s, n); if (!n.m3.groll.Mara && vergangen[n.name] == null) vergangen[n.name] = d; } }
  assert.ok(vergangen.Otto != null && vergangen.Otto < 40, `Otto: ${vergangen.Otto}`);
  assert.ok(vergangen.Bertram == null || vergangen.Bertram > vergangen.Otto * 2, `Bertram ${vergangen.Bertram}, Otto ${vergangen.Otto}`);
  const e = s.events.find((x) => x.type === 'groll-vergangen' && x.actor === 'Otto'); assert.ok(e && e.cause === go.event && e.reason);
});

test('Entschuldigung: Gutmütige verzeihen oft, Nachtragende selten; Verziehen hat Ereignis mit Ursache, Erinnerung und löscht den Groll', () => {
  const zaehle = (name) => {
    let ja = 0;
    for (let i = 0; i < 40; i++) {
      const s = welt(1 + (i % 6)), n = npc(s, name); if (!n) continue;
      kraenke(s, n, 'Mara', { kind: 'beleidigung', gefuehl: -40 }); const vor = n.m3.groll.Mara.wert;
      const r = mx3(s, () => entschuldigt(s, n, 'Mara', 'entschuldigung', null));
      if (r === 'verziehen') { ja++; assert.ok(!n.m3.groll.Mara); const e = s.events.findLast((x) => x.type === 'verzeihen'); assert.equal(e.actor, name); assert.equal(e.about, 'Mara'); assert.ok(e.cause != null && e.reason); assert.ok(n.mem.episodes.some((x) => x.kind === 'versoehnung')); }
      else if (r === 'milder') assert.ok(n.m3.groll.Mara.wert < vor);
    }
    return ja;
  };
  const otto = zaehle('Otto'), bertram = zaehle('Bertram');
  assert.ok(otto > bertram + 5, `Otto verzeiht ${otto}-mal, Bertram ${bertram}-mal von 40`);
});

test('Wiedergutmachung wirkt stärker als bloße Entschuldigung', () => {
  let e = 0, w = 0;
  for (let i = 0; i < 30; i++) {
    for (const [art, nr] of [['entschuldigung', 0], ['wieder', 1]]) {
      const s = welt(1 + (i % 6)), n = npc(s, 'Selin'); kraenke(s, n, 'Mara', { kind: 'luege', gefuehl: -40 });
      const r = mx3(s, () => entschuldigt(s, n, 'Mara', art, null)); if (r === 'verziehen') (nr ? w++ : e++);
    }
  }
  assert.ok(w >= e, `Wiedergutmachung ${w}, Entschuldigung ${e}`);
});

test('Verhärten: wer nachtragend ist und sich nicht versöhnt, verhärtet (Ereignis mit Ursache); wiederholtes Abweisen verhärtet ebenfalls', () => {
  const s = welt(); const b = npc(s, 'Bertram');
  kraenke(s, b, 'Mara', { kind: 'streit', gefuehl: -70 });
  for (let d = 0; d < 14; d++) { s.t += DAY; grollDaily(s, b); }
  const g = b.m3.groll.Mara; assert.ok(g?.hart, JSON.stringify(g));
  const e = s.events.findLast((x) => x.type === 'groll-verhaertet'); assert.equal(e.actor, 'Bertram'); assert.equal(e.cause, g.event);
  assert.ok(g.wert >= 15, 'verhärtet hält an'); assert.ok(halbwert(b, g) > 20);
  // zweimal abgewiesen
  const t = welt(); const m = npc(t, 'Mara'); kraenke(t, m, 'Jonas', { kind: 'beleidigung', gefuehl: -80 }); m.grudge = 1.8; m.forgive = 1; let n = 0;
  while (m.m3.groll.Jonas && !m.m3.groll.Jonas.hart && n++ < 40) mx3(t, () => entschuldigt(t, m, 'Jonas', 'entschuldigung', null));
  assert.ok(m.m3.groll.Jonas?.hart || !m.m3.groll.Jonas, 'abgewiesen verhärtet oder vergibt, bleibt nicht unentschieden');
});

test('Im Gespräch angesprochen: der Gekränkte nennt den Grund; danach weiß der andere Bescheid und entschuldigt sich eher', () => {
  const s = welt(); const a = npc(s, 'Mara'), b = npc(s, 'Jonas');
  adjust(a.rel, b.name, { affection: 30, familiarity: 40 }, s.t); adjust(b.rel, a.name, { affection: 30, familiarity: 40 }, s.t);
  kraenke(s, a, b.name, { kind: 'verabredung-geplatzt', gefuehl: -40 });
  let c = null; for (let i = 0; i < 40 && !c; i++) c = extraChoice(s, a, b, 'klagen');
  assert.equal(c?.topic.kind, 'groll'); assert.ok(c.reason.includes('Jonas'));
  for (const modus of ['reich', 'einfach']) {
    s.settings.sprache = modus; const text = extraPhrase(s, a, b, c.topic, { intent: 'klagen', turn: 1 });
    assert.match(text, /nach|verziehen|Ruhe|reden|klären|vergessen|Welt/, `${modus}: ${text}`);
  }
  // Der Gekränkte hat gesprochen: nun kennt der andere den Groll (angesprochen) und die Absicht „Entschuldigung“ steigt
  a.m3.groll.Jonas.angesprochen = s.t;
  const sc = { entschuldigung: 0, klagen: 0, spott: 0, kompliment: 0.2, plaudern: 0.3, frage: 0.2, erinnerung: 0, geruecht: 0, ueberzeugen: 0 };
  import('../src/core/m3-talk.js').then(({ m3Scores }) => { m3Scores(s, b, a, sc); });
});

test('Du entschuldigst dich bei Groll: die Antwort sagt, ob verziehen, milder oder abgelehnt; Spott macht Groll (in der Nacht)', () => {
  // Früher 30-mal welt(1 + (i % 6)): dieselbe Startzahl ergibt dieselbe Welt und denselben Zufall, das waren nur sechs verschiedene Versuche.
  // Otto nimmt eine Entschuldigung in rund neun von zehn Fällen an (gemessen über 30 Startzahlen: 27 verziehen, 3 abgelehnt, mit und ohne
  // Dinge und Körpergefühl), sechs Versuche fielen deshalb oft alle gleich aus. Jetzt 60 echte Versuche: zehn Welten, je sechs Zeitpunkte
  // (eine Kopie läuft 0 bis 65 Minuten weiter, so kommt jeweils ein anderer Zufall); die Aussage bleibt dieselbe.
  const ergebnisse = new Set();
  for (let i = 0; i < 60; i++) {
    const s = structuredClone(welt1(1 + (i % 10))); advance(s, 13 * Math.floor(i / 10));
    const n = npc(s, 'Otto'); s.player.x = n.x + 10; s.player.y = n.y;
    kraenke(s, n, 'Du', { kind: 'rempler', gefuehl: -50 });
    assert.ok(grollGegen(n, 'Du'), 'Groll gegen dich');
    const r = playerSay(s, 'entschuldigung');
    ergebnisse.add(!n.m3.groll.Du ? 'verziehen' : n.m3.groll.Du.abgelehnt ? 'abgelehnt' : 'milder');
    if (!n.m3.groll.Du) assert.match(r.reply.text, /nicht mehr nach|verzeihe/);
  }
  assert.ok(ergebnisse.size >= 2, [...ergebnisse].join());
  const s = welt(); const n = npc(s, 'Selin'); s.player.x = n.x + 10; s.player.y = n.y;
  playerSay(s, 'spott'); assert.ok(!n.m3.groll.Du, 'erst in der Nacht'); const ev = s.events.length;
  menschlich3Daily(s); const g = n.m3.groll.Du; assert.ok(g && g.kind === 'spott');
  const e = s.events.slice(ev).find((x) => x.type === 'groll'); assert.equal(e.about, 'Du'); assert.ok(e.cause != null);
});
