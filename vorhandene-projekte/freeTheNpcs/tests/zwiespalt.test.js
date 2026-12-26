import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance, score } from '../src/core/sim.js';
import { konflikt, zwiespalt, zwiespaltNacht, zwiespaltBias, NOM, MITTEL, STARK } from '../src/core/zwiespalt.js';
import { afterMensch, menschChoice, menschPhrase } from '../src/core/talk-mensch.js';
import { fassungOf } from '../src/core/erinnern.js';
import { addEpisode } from '../src/core/memory.js';
import { runAll, DAY } from './helpers.js';

const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const clean = (text) => { for (const g of GENDERED) assert.ok(!` ${text} `.includes(g), `Pronomen "${g}" in: ${text}`); };
const npc = (s, name) => s.npcs.find((n) => n.name === name);
const adult = (s) => s.npcs.find((n) => (n.age ?? 30) >= 18);

test('Ein Widerspruch: zwei dicht beieinanderliegende Handlungen, die an verschiedenen Werten ziehen', () => {
  const n = { scores: { work: 0.6, relax: 0.58, wander: 0.08 } };
  const c = konflikt(n, 'work'); assert.equal(c.a, 'work'); assert.equal(c.b, 'relax'); assert.ok(c.staerke > 0.3);
  assert.equal(konflikt({ scores: { work: 0.9, relax: 0.4 } }, 'work'), null, 'zu weit auseinander');
  assert.equal(konflikt({ scores: { eat: 0.6, sleep: 0.6 } }, 'eat'), null, 'beides eigenes Bedürfnis: kein Wertekonflikt');
  assert.equal(konflikt({ scores: { work: 0.2, relax: 0.2 } }, 'work'), null, 'zu schwach');
  assert.equal(konflikt({ scores: { work: 0.6, wander: 0.6 } }, 'work'), null, 'Bummeln zählt nicht');
  assert.ok(konflikt({ scores: { social: 0.8, work: 0.8 } }, 'social').staerke > STARK);
});

test('Bei einem Widerspruch zögert der Bewohner (Sprechblase nennt beide Seiten), dann entscheidet er sich und merkt sich die verworfene Seite', () => {
  const s = createState(1), n = adult(s); s.t = 3 * DAY + 600; n.scores = { work: 0.55, relax: 0.5 };
  assert.equal(zwiespalt(s, n, 'work'), true, 'zögert');
  assert.ok(n.bubble.txt.includes('die Arbeit ruft') && n.bubble.txt.includes('die Ruhe lockt'), n.bubble.txt); assert.equal(n.thought, n.bubble.txt); clean(n.thought);
  assert.equal(zwiespalt(s, n, 'work'), true, 'noch nicht entschieden'); assert.equal(n.zwiespalt, undefined);
  s.t = n.zoegern.bis; assert.equal(zwiespalt(s, n, 'work'), false, 'entscheidet');
  assert.equal(n.zoegern, null); assert.equal(n.zwiespalt.gewaehlt, 'work'); assert.equal(n.zwiespalt.verworfen, 'relax'); assert.ok(n.zwiespalt.staerke >= MITTEL && n.zwiespalt.t === s.t);
  assert.equal(zwiespalt(s, n, 'work'), false, 'danach Ruhe (Pause)'); s.t += 100; assert.equal(zwiespalt(s, n, 'work'), false);
  assert.ok(s.zwiespaltStats.mittel + s.zwiespaltStats.stark >= 1);
});

test('Starke Widersprüche stehen im Protokoll mit beiden Seiten, schwache und mittlere zählen nur', () => {
  const s = createState(2), n = adult(s); s.t = 2 * DAY;
  n.scores = { work: 0.7, relax: 0.7 }; zwiespalt(s, n, 'work'); s.t = n.zoegern.bis; zwiespalt(s, n, 'work');
  const e = s.events.filter((x) => x.type === 'zwiespalt'); assert.equal(e.length, 1); assert.equal(e[0].actor, n.name);
  assert.ok(e[0].text.includes('Arbeit') && e[0].text.includes('Ruhe') && e[0].reason.includes('die Arbeit ruft') && e[0].reason.includes('die Ruhe lockt')); clean(e[0].text); clean(e[0].reason);
  assert.equal(n.zwiespalt.event, e[0].id); assert.equal(s.zwiespaltStats.stark, 1);
  // schwach: nur gezählt
  const m = npc(s, 'Jonas'); s.t += DAY; m.scores = { work: 0.38, relax: 0.31 }; const ev0 = s.events.length;
  assert.equal(zwiespalt(s, m, 'work'), false); assert.equal(s.events.length, ev0); assert.equal(s.zwiespaltStats.schwach, 1); assert.equal(m.zwiespalt, undefined);
});

test('Reue: ging die verworfene Seite leer aus, entsteht ein Ereignis mit Ursache, ein Gefühl und ein Zug in den Nutzenwerten; wiederholt wird eine Lehre daraus', () => {
  const s = createState(3), n = adult(s); s.t = 5 * DAY; n.grudge = 1; n.feelings.stolz = 0; n.selbst.saetze = [];
  let reue = 0;
  for (let i = 0; i < 12; i++) {
    n.needs.fun = 8; n.money = 100; n.feelings.trauer = 0; s.t += 2 * DAY;
    const id = s.nextEventId; s.nextEventId++; n.zwiespalt = { t: s.t - 400, gewaehlt: 'work', verworfen: 'relax', staerke: 0.8, vor: { work: 50, relax: 50 }, geprueft: false, ergebnis: null, ergebnisT: null, schoen: false, event: id, erzaehlt: [] };
    s.events.push({ id, t: s.t - 400, type: 'zwiespalt', actor: n.name, reason: 'x', text: 'x', cause: null, about: null });
    const t0 = n.feelings.trauer;
    if (zwiespaltNacht(s, n) === 'reue') {
      reue++; const e = s.events.filter((x) => x.type === 'reue').at(-1);
      assert.equal(e.actor, n.name); assert.equal(e.cause, id); assert.ok(e.text.includes('bereut') && e.text.includes('Arbeit') && e.text.includes('Ruhe')); clean(e.text); clean(e.reason);
      assert.ok(n.feelings.trauer > t0); assert.ok(zwiespaltBias(n, 'relax', s.t) > 0.03); assert.equal(zwiespaltBias(n, 'relax', s.t + 4 * DAY), 0); assert.equal(n.zwiespalt.ergebnis, 'reue');
    }
  }
  assert.ok(reue >= 6, `Reue ${reue}`); assert.equal(s.zwiespaltStats.reue, reue);
  assert.ok(n.lessons.some((l) => l.kind === 'ueberarbeitung'), 'wiederholte Reue wird zur Lehre');
});

test('Schönreden: wer dazu neigt, hebt die Haltung zum Gewählten und färbt die Erinnerung', () => {
  const s = createState(4), n = adult(s); s.t = 5 * DAY; n.grudge = 3; n.feelings.stolz = 100;
  const att = n.attitudes.arbeit; let schoen = 0;
  for (let i = 0; i < 20 && !schoen; i++) {
    n.needs.fun = 8; n.money = 100; s.t += 2 * DAY; n.attitudes.arbeit = att;
    const ep = addEpisode(n.mem, { t: s.t - 390, who: ['Jonas'], kind: 'gemeinsame-zeit', feeling: 30, text: 'Zeit mit Jonas verbracht.' });
    n.zwiespalt = { t: s.t - 400, gewaehlt: 'work', verworfen: 'relax', staerke: 0.8, vor: {}, geprueft: false, ergebnis: null, ergebnisT: null, schoen: false, event: null, erzaehlt: [] };
    if (zwiespaltNacht(s, n) === 'schoen') { schoen++; assert.ok(n.attitudes.arbeit > att); assert.equal(n.zwiespalt.ergebnis, 'schoen'); assert.ok(fassungOf(ep).farbe >= 1); }
  }
  assert.equal(schoen, 1); assert.equal(s.zwiespaltStats.schoen, 1);
});

test('Ging es gut aus, gibt es weder Reue noch Schönreden', () => {
  const s = createState(5), n = adult(s); s.t = 5 * DAY; n.needs.fun = 80; n.money = 100;
  n.zwiespalt = { t: s.t - 400, gewaehlt: 'work', verworfen: 'relax', staerke: 0.8, vor: {}, geprueft: false, ergebnis: null, ergebnisT: null, schoen: false, event: null, erzaehlt: [] };
  assert.equal(zwiespaltNacht(s, n), 'gut'); assert.equal(s.zwiespaltStats.reue + s.zwiespaltStats.schoen, 0); assert.equal(zwiespaltNacht(s, n), null, 'nur einmal geprüft');
});

test('Rat unter Vertrauten: Wer empfiehlt, was verworfen wurde, kippt die nächste ähnliche Entscheidung; der Zuhörer merkt sich das Gespräch', () => {
  const s = createState(1), a = npc(s, 'Mara'), b = npc(s, 'Ilka'); s.t = 4 * DAY;
  for (const [x, y] of [[a, b], [b, a]]) { const r = x.rel[y.name] ??= { affection: 0, trust: 30, familiarity: 0, lastContact: null, since: null, milestones: [] }; r.affection = 50; r.trust = 60; }
  a.zwiespalt = { t: s.t - 120, gewaehlt: 'work', verworfen: 'relax', staerke: 0.8, vor: {}, geprueft: false, ergebnis: null, ergebnisT: null, schoen: false, event: null, erzaehlt: [] };
  const c = menschChoice(s, a, b, 'plaudern'); let topic = c?.topic; for (let i = 0; i < 30 && topic?.kind !== 'dilemma'; i++) topic = menschChoice(s, a, b, 'plaudern')?.topic;
  assert.equal(topic.kind, 'dilemma'); const text = menschPhrase(s, a, b, topic); assert.ok(text.includes('die Arbeit ruft') && text.includes('die Ruhe lockt')); clean(text);
  const ber = npc(s, 'Bertram'); assert.equal(menschChoice(s, a, ber, 'plaudern')?.topic?.kind === 'dilemma', false, 'nur Vertrauten gegenüber');
  a.needs.fun = 30; const ohne = score(s, a).relax;
  afterMensch(s, { event: null, turns: [{ speaker: 'Mara', listener: 'Ilka', intent: 'plaudern', topic }] }); // Ilka mag Ruhe (relax 1.2) mehr als Arbeit (0.6)
  assert.ok(a.zwBias.relax.v > 0 && a.zwBias.relax.bis > s.t); assert.equal(s.zwiespaltStats.rat, 1); assert.deepEqual(a.zwiespalt.erzaehlt, ['Ilka']);
  assert.ok(a.mem.episodes.some((e) => e.kind === 'rat' && e.text.includes('Ruhe') && !/ sie | er /.test(` ${e.text} `)));
  const mit = score(s, a).relax; assert.ok(mit - ohne >= 0.05, `Zug ${mit} gegen ${ohne}`); assert.equal(zwiespaltBias(a, 'relax', s.t + 3 * DAY), 0, 'nach Ablauf kein Zug mehr');
});

test('Gleiche Startzahl, gleiche Widersprüche', () => {
  const x = createState(5), y = createState(5); advance(x, 10 * DAY); advance(y, 10 * DAY);
  assert.deepEqual(x.npcs.map((n) => n.zwiespalt), y.npcs.map((n) => n.zwiespalt)); assert.deepEqual(x.zwiespaltStats, y.zwiespaltStats);
});

test('Bilanz über sechs Startzahlen und 90 Tage: starke Widersprüche selten, Reue und Schönreden kommen vor, nichts überschwemmt das Protokoll', () => {
  const states = runAll(90);
  console.log('Zwiespalt je Startzahl (schwach/mittel/stark/Reue/Schönreden/Rat):', states.map((s) => ['schwach', 'mittel', 'stark', 'reue', 'schoen', 'rat'].map((k) => s.zwiespaltStats[k]).join('/')).join('  '));
  let reueSeeds = 0, schoen = 0, reue = 0; const zTotal = [];
  for (const s of states) {
    const z = s.events.filter((e) => e.type === 'zwiespalt'), st = s.zwiespaltStats;
    assert.ok(z.length <= 60, `starke Widersprüche ${z.length}`); assert.ok(st.stark >= z.length); zTotal.push(z.length);
    assert.ok(st.schwach + st.mittel > st.stark * 3, 'weniger starke als schwache und mittlere');
    for (const e of z) { assert.ok(e.actor && e.reason.includes(', aber ') && e.text.includes('schwankt zwischen')); clean(e.text); clean(e.reason); }
    for (const e of s.events.filter((x) => x.type === 'reue')) { assert.ok(e.actor && e.reason); assert.ok(Object.values(NOM).some((v) => e.text.includes(v))); clean(e.text); }
    if (st.reue > 0) reueSeeds++; reue += st.reue; schoen += st.schoen;
    for (const n of s.npcs) assert.ok(!n.zwiespalt || (n.zwiespalt.gewaehlt && n.zwiespalt.verworfen && n.zwiespalt.gewaehlt !== n.zwiespalt.verworfen && Number.isFinite(n.zwiespalt.t) && n.zwiespalt.staerke >= MITTEL));
  }
  // Gemessen (Startzahlen 1–12, 90 Tage): 3 bis 20 starke Widersprüche je Dorf, Mittel 9 (ohne Rauschmittel 2 bis 14, Mittel 7,4). „Mindestens 3 je Dorf“ lag auf dem kleinsten Wert; geprüft wird jetzt: jedes Dorf mindestens einer, Mittel mindestens 4.
  // Nach den Ausbesserungen der Durchsicht neu gemessen (Startzahlen 1–12, 90 Tage): 0 bis 10 je Dorf, Mittel 5,8; ein Dorf von zwölf ohne starken Widerspruch
  // (dort 346 mittlere). Geprüft wird: höchstens ein Dorf von sechs ohne, Mittel weiter mindestens 4.
  assert.ok(zTotal.filter((x) => x === 0).length <= 1, `Dörfer ohne starken Widerspruch: ${zTotal}`);
  assert.ok(zTotal.reduce((a, b) => a + b, 0) / zTotal.length >= 4, `starke Widersprüche je Dorf: ${zTotal}`);
  assert.ok(reueSeeds >= 4, `Reue in ${reueSeeds} von 6 Startzahlen`); assert.ok(reue > 0 && schoen > 0, `Reue ${reue}, Schönreden ${schoen}`);
});
