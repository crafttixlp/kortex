import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { erinnernNacht, erzaehle, nachErzaehlen, fassungOf, fassungText, abweichung, gedaechtnisOf, erinnerungsAnsicht, SKIP } from '../src/core/erinnern.js';
import { menschChoice, menschPhrase } from '../src/core/talk-mensch.js';
import { phrase } from '../src/core/talk.js';
import { addEpisode } from '../src/core/memory.js';
import { findEvent } from '../src/core/events.js';
import { runAll, breit, DAY, OHNE_NEUE } from './helpers.js';

const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const clean = (text) => { for (const g of GENDERED) assert.ok(!` ${text} `.includes(g), `Pronomen "${g}" in: ${text}`); };
const npc = (s, name) => s.npcs.find((n) => n.name === name);
// Ein gemeinsames Erlebnis von a und b, beide haben es (mit demselben Ereignis) gemerkt
function erlebnis(s, a, b, { t = s.t - 10 * DAY, feeling = 60, text = 'Otto hat mir beim Tragen geholfen.', event = 7 } = {}) {
  return [a, b].map((x, i) => addEpisode(x.mem, { t, who: [i ? a.name : b.name, 'Otto'], kind: 'hilfe', feeling, text, event }));
}

test('Jeder Bewohner hat eine Merkfähigkeit zwischen 0 und 1; neue Erinnerungen sind zuerst unverfälscht', () => {
  const s = createState(1);
  for (const n of s.npcs) { assert.ok(n.gedaechtnis >= 0 && n.gedaechtnis <= 1, `${n.name}: ${n.gedaechtnis}`); assert.equal(gedaechtnisOf(s, n), n.gedaechtnis); }
  assert.ok(new Set(s.npcs.map((n) => n.gedaechtnis)).size > 1, 'nicht alle gleich');
  const [ep] = erlebnis(s, s.npcs[0], s.npcs[1]);
  assert.equal(ep.fassung, undefined); assert.equal(fassungText(ep, s.t), ep.text, 'ohne Fassung gilt der Text');
});

test('Über die Nächte driftet die Fassung; der wahre Kern (Text, wahr, Gefühl, Ereignis, Personen) bleibt unangetastet', () => {
  const s = createState(2), n = npc(s, 'Mara'); n.gedaechtnis = 0.15;
  const [ep] = erlebnis(s, n, npc(s, 'Jonas')), kern = JSON.stringify([ep.text, ep.feeling, ep.event, ep.who, ep.kind, ep.t]);
  for (let i = 0; i < 60; i++) { s.t += DAY; erinnernNacht(s, n); }
  assert.ok(ep.fassung && abweichung(ep.fassung) > 0, 'die Fassung weicht ab');
  assert.equal(ep.wahr, 'Otto hat mir beim Tragen geholfen.'); assert.equal(JSON.stringify([ep.text, ep.feeling, ep.event, ep.who, ep.kind, ep.t]), kern);
  const a = erinnerungsAnsicht(ep, s.t); assert.ok(a.erinnert.length > 10); assert.equal(a.wirklich, ep.wahr); clean(a.erinnert);
  assert.ok(n.mem.episodes.filter((e) => SKIP.includes(e.kind)).every((e) => !e.fassung), 'Zusammenfassungen und Träume bleiben unverfälscht');
});

test('Wer gut merkt, driftet langsamer', () => {
  const drift = (g, feeling) => {
    let sum = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const s = createState(seed), n = s.npcs[0]; n.gedaechtnis = g;
      const [ep] = erlebnis(s, n, s.npcs[1], { feeling }); for (let i = 0; i < 40; i++) { s.t += DAY; erinnernNacht(s, n); }
      sum += ep.fassung ? abweichung(ep.fassung) : 0;
    }
    return sum;
  };
  assert.ok(drift(0.15, 60) > drift(0.95, 60), 'gutes Gedächtnis driftet weniger');
});

test('Die Fassung als Text: Namen verblassen, Gefühl färbt, die eigene Rolle wächst (stolz) oder die Sorge (ängstlich), nichts mit Pronomen', () => {
  const s = createState(1), n = npc(s, 'Mara'), [ep] = erlebnis(s, n, npc(s, 'Jonas')), f = fassungOf(ep);
  f.vergessen = ['Otto']; const t1 = fassungText(ep, s.t); assert.ok(!t1.includes('Otto') && t1.includes('Jemand'), t1);
  f.farbe = 3; assert.ok(fassungText(ep, s.t).includes('So schön war es selten'));
  f.farbe = -1; assert.ok(fassungText(ep, s.t).includes('So schön war es am Ende nicht'));
  f.farbe = 0; f.rolle = 2; f.stil = 'stolz'; assert.ok(fassungText(ep, s.t).includes('Ohne mich'));
  f.stil = 'angst'; assert.ok(fassungText(ep, s.t).includes('Angst'));
  f.tOff = 3; f.mix = 99; assert.ok(fassungText(ep, s.t).includes('verschwimmt'));
  for (const v of [0, 1, 2]) { f.var = v; clean(fassungText(ep, s.t)); }
});

test('Wer erzählt, erzählt die Fassung, und jedes Erzählen verändert sie ein wenig', () => {
  const s = createState(3), a = npc(s, 'Mara'), b = npc(s, 'Jonas'); a.gedaechtnis = 0.2;
  const [ep] = erlebnis(s, a, b), texte = new Set(), r0 = s.rng;
  for (let i = 0; i < 10; i++) { const v = erzaehle(s, a, ep, b); texte.add(v.text); assert.deepEqual(v.fas, ep.fassung); }
  assert.ok(texte.size >= 3, `${texte.size} verschiedene Fassungen`); assert.equal(ep.fassung.erz, 10); assert.equal(s.rng, r0, 'Hauptzufallsstrom unberührt');
  assert.equal(ep.wahr, 'Otto hat mir beim Tragen geholfen.');
});

test('Im Gespräch (Absicht erinnerung): das Thema trägt die Fassung, der Satz enthält sie, der Zuhörer speichert das Erzählte statt der Wahrheit', () => {
  const s = createState(1), a = npc(s, 'Mara'), b = npc(s, 'Jonas'); erlebnis(s, a, b);
  const c = menschChoice(s, a, b, 'erinnerung');
  assert.equal(c.topic.kind, 'fassung'); assert.ok(c.reason.includes('früher')); assert.equal(menschChoice(s, a, b, 'klagen'), null);
  const text = phrase(s, a, b, 'erinnerung', c.topic); assert.ok(text.includes(c.topic.text)); clean(text); assert.equal(menschPhrase(s, a, b, c.topic).includes(c.topic.text), true);
  const n0 = b.mem.episodes.length; nachErzaehlen(s, a, b, c.topic, null);
  const h = b.mem.episodes.find((e) => e.quelle === `Mara:${c.topic.ep}`);
  assert.ok(h && h.text.includes(c.topic.text) && h.source === 'Mara' && h.kind === 'erinnerung' && b.mem.episodes.length >= n0, 'gehörte Fassung gespeichert');
  nachErzaehlen(s, a, b, { ...c.topic, text: 'Anders erzählt.' }, null); assert.equal(b.mem.episodes.filter((e) => e.quelle === h.quelle).length, 1, 'dieselbe Geschichte wird ersetzt, nicht vervielfacht');
  assert.ok(menschChoice(s, npc(s, 'Ilka'), b, 'erinnerung') === null, 'ohne gemeinsames Erlebnis keine erinnerte Fassung');
});

test('War der Zuhörer dabei und weicht die Fassung deutlich ab: Streit (Ereignis, Vertrauen sinkt leicht) und Berichtigung (Fassung des Erzählers rückt zur Wahrheit)', () => {
  let streit = 0, korr = 0, trust = 0;
  for (let i = 0; i < 25; i++) {
    const s = createState(4), a = npc(s, 'Mara'), b = npc(s, 'Jonas'), [ea, eb] = erlebnis(s, a, b);
    Object.assign(fassungOf(ea), { vergessen: ['Otto'], farbe: 3, rolle: 3, stil: 'stolz', tOff: 4 }); fassungOf(eb);
    s.xrng = (s.xrng ?? 1) + i * 7919; s.t += i * 3;
    const before = abweichung(ea.fassung), t0 = b.rel.Mara?.trust ?? 30, topic = { kind: 'fassung', ep: ea.id, t: ea.t, text: 'x', fas: JSON.parse(JSON.stringify(ea.fassung)) };
    const ev0 = s.events.length; nachErzaehlen(s, a, b, topic, null);
    korr += s.erinnernStats.korrektur; assert.ok(abweichung(ea.fassung) < before, 'Berichtigung rückt zur Wahrheit');
    const e = s.events.slice(ev0).find((x) => x.type === 'erinnerung-streit');
    if (e) { streit++; assert.equal(e.actor, 'Jonas'); assert.equal(e.about, 'Mara'); assert.ok(e.reason.includes('So war das nicht')); clean(e.text); trust += t0 - b.rel.Mara.trust; }
  }
  assert.ok(streit >= 5 && korr >= 20, `Streit ${streit}, Berichtigung ${korr}`); assert.ok(trust > 0, 'Vertrauen sinkt');
});

test('Ähnliche Erlebnisse können verschwimmen (Vermischung)', () => {
  let mix = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const s = createState(seed), n = s.npcs[0]; n.gedaechtnis = 0.1;
    for (let k = 0; k < 6; k++) addEpisode(n.mem, { t: s.t - (30 - k * 4) * DAY, who: ['Jonas'], kind: 'gemeinsame-zeit', feeling: 20, text: 'Zeit mit Jonas im Park verbracht.' });
    for (let i = 0; i < 60; i++) { s.t += DAY; erinnernNacht(s, n); }
    mix += n.mem.episodes.filter((e) => e.fassung?.mix != null).length;
  }
  assert.ok(mix > 0);
});

test('Gleiche Startzahl, gleiche Erinnerungen', () => {
  const x = createState(5), y = createState(5); advance(x, 8 * DAY); advance(y, 8 * DAY);
  assert.deepEqual(x.npcs.map((n) => [n.gedaechtnis, n.mem.episodes.map((e) => e.fassung)]), y.npcs.map((n) => [n.gedaechtnis, n.mem.episodes.map((e) => e.fassung)])); assert.deepEqual(x.erinnernStats, y.erinnernStats);
});

test('Bilanz über sechs Startzahlen und 90 Tage: es driftet, der wahre Kern bleibt, Erzähltes weicht ab, es gibt Streit oder Berichtigung', () => {
  const states = runAll(90, undefined, OHNE_NEUE);
  console.log('Erinnerung je Startzahl (Abdrifte / erzählt / Streit / Berichtigung):', states.map((s) => `${s.erinnernStats.drift}/${s.erinnernStats.erzaehlt}/${s.erinnernStats.streit}/${s.erinnernStats.korrektur}`).join('  '));
  for (const s of states) {
    const eps = s.npcs.flatMap((n) => n.mem.episodes), drifted = eps.filter((e) => e.fassung && abweichung(e.fassung) >= 1);
    assert.ok(drifted.length >= 10, `abgedriftete Erinnerungen ${drifted.length}`);
    for (const e of eps.filter((x) => x.fassung)) { assert.ok(typeof e.wahr === 'string' && e.wahr.length > 0, 'wahrer Text bleibt'); if (e.source === 'selbst') assert.equal(e.wahr, e.text); clean(fassungText({ ...e, wahr: 'Ereignis.', text: 'Ereignis.' }, s.t)); } // geprüft werden die Zusätze dieses Moduls, nicht die Texte anderer
    for (const e of s.events.filter((x) => x.type === 'erinnerung-streit')) { clean(e.text); assert.ok(e.actor && e.reason); }
    assert.ok(s.erinnernStats.erzaehlt > 20, 'es wird erzählt');
    // erzählt man dieselbe Erinnerung noch einmal, kommt eine andere Fassung heraus
    const n = s.npcs.find((x) => x.mem.episodes.some((e) => e.fassung?.erz >= 1)), ep = n.mem.episodes.find((e) => e.fassung?.erz >= 1), o = s.npcs.find((x) => x !== n), texte = new Set(), copy = structuredClone(s);
    const n2 = copy.npcs.find((x) => x.name === n.name), ep2 = n2.mem.episodes.find((e) => e.id === ep.id), o2 = copy.npcs.find((x) => x.name === o.name);
    for (let i = 0; i < 8; i++) texte.add(erzaehle(copy, n2, ep2, o2).text);
    assert.ok(texte.size > 1, 'Fassungen unterscheiden sich');
    for (const e of s.events.filter((x) => x.type === 'erinnerung-streit' && x.cause != null)) assert.ok(findEvent(s, e.cause)?.type === 'gespraech', 'Streit gehört zu einem Gespräch');
  }
  // Der Anteil über den breiten Satz (Startzahlen 1–24), Schranke wie vorher 4 von 6: gemessen 1,00 ± 0,04.
  const sb = breit(90).map((kz) => (kz.stats.erinnernStats?.streit ?? 0) + (kz.stats.erinnernStats?.korrektur ?? 0));
  assert.ok(sb.filter((x) => x > 0).length / sb.length >= 4 / 6, `Streit oder Berichtigung: ${sb}`);
});

test('Namen mit Akzent („René“) werden beim Vergessen zu „jemand“; Sonderzeichen im Namen brechen nichts', () => {
  const s = createState(1), ep = { text: 'René hat mir mit René und Zoë geholfen.', wahr: 'René hat mir mit René und Zoë geholfen.', t: s.t - DAY, feeling: 10 };
  const f = { vergessen: ['René', 'Zoë'], tOff: 0, farbe: 0, rolle: 0, mix: null, var: 0 };
  const t = fassungText({ ...ep, fassung: f }, s.t, false);
  assert.ok(!/René|Zoë/.test(t), t);
  assert.equal(t, 'Gestern: Jemand hat mir mit jemandem und jemand geholfen.');
  assert.doesNotThrow(() => fassungText({ ...ep, fassung: { ...f, vergessen: ['A(b', 'C+'] } }, s.t, false));
});
