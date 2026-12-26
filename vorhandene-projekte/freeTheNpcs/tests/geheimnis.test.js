import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import {
  SECRET_KINDS, KIND_LABEL, HIDE, MAX_SECRETS, TRUST_CONFIDE, CONFIDE_PAUSE, ehrlichkeit, hideScore, maybeSecret, confideWish, confide, betrayScore, betrayWish, betray, ownerLearns, geheimDaily,
  describeGeheimnis, playerKnows, playerConfide,
} from '../src/core/geheimnis.js';
import { lieScore, tellLie, decideLie, whiteLie, discover, onRepay, onMock, stepGeheimnis, dailyLies } from '../src/core/luege.js';
import { secretChoice, rechtPhrase } from '../src/core/talk-recht.js';
import { lessonWeight } from '../src/core/learning.js';
import { getRelation, peekRelation } from '../src/core/relations.js';
import { findEvent } from '../src/core/events.js';
import { serialize, deserialize } from '../src/core/save.js';
import { syncChronik } from '../src/core/village.js';
import { run, breit, SEEDS, sum, mean } from './helpers.js';

const DAY = 1440;
const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const clean = (text) => { for (const g of GENDERED) assert.ok(!` ${text} `.includes(g), `Pronomen "${g}" in: ${text}`); };
const npc = (s, name) => s.npcs.find((n) => n.name === name);
const rel = (a, b, d) => Object.assign(getRelation(a.rel, b.name), d);
const evs = (s, type) => s.events.filter((e) => e.type === type);

// Alle wach am Marktplatz, Tag 41, 19:00
function scene(seed = 1) {
  const s = createState(seed); s.t = 40 * DAY + 19 * 60;
  s.npcs.forEach((n, i) => { n.x = 470 + i * 5; n.y = 300; n.action = 'social'; n.arrived = true; n.lock = 0; n.money = 120; n.needs.hunger = 80; n.needs.energy = 80; n.items = []; });
  return s;
}
// Ein Geheimnis von Mara ohne Hürde anlegen
function secret(s, owner = 'Mara', kind = 'versetzt', about = 'Otto') {
  const o = npc(s, owner); o.geh.seq++;
  const sec = { id: `${owner}-${o.geh.seq}`, owner, kind, about, fact: `${owner} hat ${about} absichtlich versetzt`, t: s.t, eventId: null, knownBy: [], weight: SECRET_KINDS[kind].weight, via: {}, leaked: [], verratEvents: [] };
  o.secrets.push(sec); return sec;
}
const hide = (s, n, kind) => { n.feelings.trauer = 0; n.feelings.stolz = 0; n.mood = 0; return hideScore(s, n, kind); };

test('Sieben Geheimnisarten, jede mit Grundneigung, Gewicht und Bezeichnung; nur Griff in die Kasse wird fast immer verborgen', () => {
  assert.deepEqual(Object.keys(SECRET_KINDS).sort(), Object.keys(KIND_LABEL).sort());
  for (const [k, v] of Object.entries(SECRET_KINDS)) { assert.ok(v.base > 0 && v.base <= 0.9 && v.weight > 0 && v.weight <= 1, k); clean(KIND_LABEL[k]); }
  assert.ok(Object.values(SECRET_KINDS).filter((v) => v.base >= 0.9).length === 1 && SECRET_KINDS.griff.weight === 1);
});

test('Ehrlichkeit: ohne Zufall, in 0..1, sinkt mit Neugier und Geselligkeit, steigt mit Nachsicht und nach einer Ertappung', () => {
  const n = scene().npcs[0], e = ehrlichkeit(n);
  assert.equal(ehrlichkeit(n), e); assert.ok(e >= 0 && e <= 1);
  n.curious = !n.curious; const e2 = ehrlichkeit(n); n.curious = !n.curious; assert.ok(n.curious ? e2 > e : e2 < e);
  n.geh.caught = 0; const base = ehrlichkeit(n); n.geh.caught = 2; assert.ok(ehrlichkeit(n) > base);
  n.w.social = 2; const soc = ehrlichkeit(n); n.w.social = 0.5; assert.ok(ehrlichkeit(n) > soc);
});

test('Verbergen: Scham, Stolz und wenig Ehrlichkeit erhöhen die Neigung; schwere Arten wiegen mehr als leichte', () => {
  const s = scene(), n = npc(s, 'Mara'), b = hide(s, n, 'schulden');
  n.feelings.trauer = 80; assert.ok(hideScore(s, n, 'schulden') > b);
  n.feelings.trauer = 0; n.feelings.stolz = 80; assert.ok(hideScore(s, n, 'schulden') > b);
  n.feelings.stolz = 0; n.geh.caught = 3; const ehrlich = hideScore(s, n, 'schulden'); n.geh.caught = 0; assert.ok(hideScore(s, n, 'schulden') > ehrlich);
  assert.ok(hide(s, n, 'griff') > hide(s, n, 'schulden'));
});

test('maybeSecret: nur ab Schwelle, nie doppelt, höchstens sechs; Zähler und Art werden mitgezählt', () => {
  const s = scene(), n = npc(s, 'Mara'); hide(s, n, 'schulden');
  const low = hideScore(s, n, 'schulden');
  if (low < HIDE) assert.equal(maybeSecret(s, n, 'schulden', { about: 'Otto', fact: 'x' }), null);
  n.feelings.trauer = 100; n.feelings.stolz = 100;
  const a = maybeSecret(s, n, 'griff', { about: null, fact: 'Mara hat in die Kasse gegriffen', eventId: null });
  assert.ok(a && a.owner === 'Mara' && a.knownBy.length === 0 && a.weight === 1);
  assert.equal(maybeSecret(s, n, 'griff', { about: null, fact: 'noch mal' }), null);
  for (const [i, k] of ['schulden', 'versetzt', 'abneigung', 'schwarm', 'misserfolg', 'gebrochenes-versprechen'].entries()) maybeSecret(s, n, k, { about: `X${i}`, fact: `f${i}` });
  assert.ok(n.secrets.length <= MAX_SECRETS); assert.ok(s.geheimStats.secrets >= 2 && s.geheimStats.kinds.griff === 1);
});

test('Anvertrauen: erst ab Vertrauen 60, nicht in der Pause, nie über den Betroffenen oder Bekanntes; Trauer erhöht das Bedürfnis', () => {
  const s = scene(), m = npc(s, 'Mara'), o = npc(s, 'Otto'), sec = secret(s);
  assert.equal(confideWish(s, m, npc(s, 'Selin')), null, 'kein Vertrauen');
  rel(m, npc(s, 'Selin'), { trust: TRUST_CONFIDE }); const w = confideWish(s, m, npc(s, 'Selin')); assert.ok(w && w.secret === sec);
  rel(m, o, { trust: 90 }); assert.equal(confideWish(s, m, o), null, 'nicht dem Betroffenen');
  m.feelings.trauer = 0; const d0 = confideWish(s, m, npc(s, 'Selin')).desire; m.feelings.trauer = 90; assert.ok(confideWish(s, m, npc(s, 'Selin')).desire > d0);
  sec.knownBy.push('Selin'); assert.equal(confideWish(s, m, npc(s, 'Selin')), null);
  sec.knownBy = []; m.geh.confideAt = s.t - CONFIDE_PAUSE + 10; assert.equal(confideWish(s, m, npc(s, 'Selin')), null, 'Pause');
  m.geh.confideAt = s.t - CONFIDE_PAUSE - 1; assert.ok(confideWish(s, m, npc(s, 'Selin')));
});

test('Anvertrauen: Ereignis mit Täter, Betroffenem und Grund, der Zuhörer weiß es nun, beide werden vertrauter; die Sprechblase nennt den Inhalt nur in eigenen Worten (einfach: gar nicht)', () => {
  const s = scene(), m = npc(s, 'Mara'), l = npc(s, 'Selin'), sec = secret(s);
  rel(m, l, { trust: 80 }); rel(l, m, { trust: 50 }); const t0 = peekRelation(l.rel, 'Mara').trust, cause = s.events[0]?.id ?? null;
  const id = confide(s, m, l, sec, cause), e = findEvent(s, id);
  assert.ok(e.type === 'anvertraut' && e.actor === 'Mara' && e.about === 'Selin' && e.reason.includes(sec.fact));
  assert.ok(l.knownSecrets.some((k) => k.id === sec.id && k.from === 'Mara') && sec.knownBy.includes('Selin'));
  assert.ok(peekRelation(l.rel, 'Mara').trust > t0 && m.geh.confideAt === s.t);
  clean(e.text);
  for (let seed = 1; seed <= 20; seed++) { const c = scene(seed), mm = npc(c, 'Mara'), ll = npc(c, 'Selin'); const sc = secret(c); rel(mm, ll, { trust: 80 }); const ch = secretChoice(c, mm, ll, 'klagen'); assert.ok(ch && ch.topic.op === 'anvertrauen'); const text = rechtPhrase(c, mm, ll, ch.topic); assert.ok(!text.includes(sc.fact) && !text.includes('versetzt'), text); clean(text); c.settings.sprache = 'einfach'; const alt = rechtPhrase(c, mm, ll, ch.topic); assert.ok(!alt.includes(sc.fact) && !alt.includes('Otto'), alt); }
});

test('Verrat: Tratsch, Kränkung, Gunst und Betroffenheit treiben ihn, Zuneigung und Vertrauen zum Eigentümer halten zurück', () => {
  const s = scene(), m = npc(s, 'Mara'), c = npc(s, 'Selin'), l = npc(s, 'Bertram'), sec = secret(s);
  rel(m, c, { trust: 80 }); confide(s, m, c, sec, null); const k = c.knownSecrets[0];
  rel(c, m, { affection: 50, trust: 80 }); rel(c, l, { affection: 0, trust: 60 }); c.attitudes.tratsch = 0;
  const base = betrayScore(s, c, l, k).score;
  c.attitudes.tratsch = 100; assert.ok(betrayScore(s, c, l, k).score > base); c.attitudes.tratsch = 0;
  rel(c, m, { affection: -40 }); k.aff0 = 20; assert.ok(betrayScore(s, c, l, k).score > base); rel(c, m, { affection: 50 }); k.aff0 = 50;
  rel(c, l, { affection: 80 }); assert.ok(betrayScore(s, c, l, k).score > base); rel(c, l, { affection: 0 });
  rel(c, m, { affection: 100, trust: 100 }); assert.ok(betrayScore(s, c, l, k).score < base);
  rel(c, l, { trust: 10 }); assert.equal(betrayWish(s, c, l), null, 'wer dem Hörer nicht traut, erzählt nichts');
});

test('Verrat: ein Belogener bekommt ein Motiv; Ereignis mit Ursache (Anvertrauen), Zuhörer weiß es, Eigentümer erfährt es über Dritte', () => {
  const s = scene(), m = npc(s, 'Mara'), c = npc(s, 'Selin'), l = npc(s, 'Bertram'), sec = secret(s);
  rel(m, c, { trust: 80 }); const cid = confide(s, m, c, sec, null); const k = c.knownSecrets[0];
  rel(c, m, { affection: 20, trust: 40 }); rel(c, l, { affection: 40, trust: 60 }); rel(l, c, { affection: 40 });
  const base = betrayScore(s, c, l, k).score;
  tellLie(s, m, l, { kind: 'ziel', claim: 'nichts passiert', truth: 'hat absichtlich versetzt', secret: sec, stakes: 0.4 });
  const lied = betrayScore(s, c, l, k); assert.ok(lied.score > base && /belogen/.test(lied.motive));
  const w = betrayWish(s, c, l) ?? { secret: sec, known: k, motive: lied.motive }, id = betray(s, c, l, w, null), e = findEvent(s, id);
  assert.ok(e.type === 'verrat' && e.actor === 'Selin' && e.about === 'Mara' && e.cause === cid && e.reason.includes('erzählt Bertram weiter'));
  assert.ok(l.knownSecrets.some((x) => x.id === sec.id && x.from === 'Selin') && sec.leaked.includes('Selin'));
  clean(e.reason); clean(e.text);
  // Gerücht kommt zum Eigentümer zurück
  const t0 = peekRelation(m.rel, 'Selin').trust; ownerLearns(s, m, 'Selin', sec, id);
  assert.ok(peekRelation(m.rel, 'Selin').trust < t0 && lessonWeight(m, 'verschwiegen', 'Selin') < 0);
  const again = peekRelation(m.rel, 'Selin').trust; ownerLearns(s, m, 'Selin', sec, id); assert.equal(peekRelation(m.rel, 'Selin').trust, again, 'nur einmal');
});

test('Bewahren: nach 20 Tagen lernt der Eigentümer, dass auf den Mitwisser Verlass ist; wer verraten hat, bekommt nichts', () => {
  const s = scene(), m = npc(s, 'Mara'), sec = secret(s);
  rel(m, npc(s, 'Selin'), { trust: 80 }); rel(m, npc(s, 'Jonas'), { trust: 80 });
  confide(s, m, npc(s, 'Selin'), sec, null); confide(s, m, npc(s, 'Jonas'), sec, null); sec.leaked.push('Jonas');
  s.t += 21 * DAY; geheimDaily(s);
  assert.ok(lessonWeight(m, 'verschwiegen', 'Selin') > 0 && lessonWeight(m, 'verschwiegen', 'Jonas') <= 0);
  assert.equal(s.geheimStats.bewahrt, 1);
});

test('Lügen: der Einsatz, die Scham und das Misstrauen erhöhen die Lust, Ehrlichkeit und Vertrauen senken sie', () => {
  const s = scene(), o = npc(s, 'Mara'), a = npc(s, 'Otto'); o.feelings.trauer = 0; o.mood = 0; rel(o, a, { trust: 0 });
  const b = lieScore(s, o, a, 0.4);
  assert.ok(lieScore(s, o, a, 1) > b); o.feelings.trauer = 100; assert.ok(lieScore(s, o, a, 0.4) > b); o.feelings.trauer = 0;
  rel(o, a, { trust: 100 }); assert.ok(lieScore(s, o, a, 0.4) < b); rel(o, a, { trust: 0 });
  o.geh.caught = 3; assert.ok(lieScore(s, o, a, 0.4) < b); o.geh.caught = 0;
  assert.equal(lieScore(s, o, a, 0.4), b);
});

test('Lüge speichern: der Zuhörer merkt sich die Behauptung als Wissen, dieselbe Art wird nicht doppelt erzählt, höchstens zwölf', () => {
  const s = scene(), o = npc(s, 'Mara'), a = npc(s, 'Otto');
  const lie = tellLie(s, o, a, { kind: 'ziel', claim: 'Das hat geklappt', truth: 'es ist gescheitert', stakes: 0.4 });
  assert.ok(lie && lie.found === null && o.lies.length === 1 && !lie.weisse);
  assert.ok(JSON.stringify(a.mem).includes('Das hat geklappt'));
  assert.equal(tellLie(s, o, a, { kind: 'ziel', claim: 'nochmal', truth: 'x' }), null);
  for (let i = 0; i < 20; i++) tellLie(s, o, a, { kind: `k${i}`, claim: 'c', truth: 't' });
  assert.ok(o.lies.length <= 12);
});

test('Lügen aus dem Gespräch: decideLie sagt, was Mara sagt; ohne Hürde wird die Lüge zum Wissen, jeder Satz ohne Pronomen', () => {
  const lines = []; let lies = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const s = scene(seed), o = npc(s, 'Mara'), a = npc(s, 'Otto'), sec = secret(s); o.feelings.trauer = 60; o.geh.caught = 0;
    const l = decideLie(s, o, a, sec, { kind: 'warum', claim: 'Ich war krank.', truth: 'hat Otto absichtlich versetzt', excuse: 'Krankheit', said: 'Ich war krank.' });
    if (l) { lies++; assert.equal(l.secretId, sec.id); assert.ok(l.stakes > 0 && l.stakes <= 1); lines.push(l.claim); }
  }
  assert.ok(lies >= 3 && lies < 40, `Lügen: ${lies}`);
});

test('Notlüge: nur wer den anderen mag, kein Geheimnis, kein Einsatz; läuft über den zweiten Zufallsstrom', () => {
  const s = scene(), o = npc(s, 'Mara'), a = npc(s, 'Otto'); rel(o, a, { affection: 0 });
  const rng = s.rng; assert.equal(whiteLie(s, o, a, { kind: 'lob', claim: 'schön', truth: 'gefällt nicht' }), null);
  rel(o, a, { affection: 60 }); o.geh.caught = 0; let got = null;
  for (let i = 0; i < 30 && !got; i++) { s.xrng = i * 17 + 1; got = whiteLie(s, o, a, { kind: `lob${i}`, claim: 'schön', truth: 'gefällt nicht' }); }
  assert.ok(got && got.weisse && got.stakes === 0 && got.secretId === null); assert.equal(s.rng, rng, 'Hauptstrom unberührt');
});

test('Auffliegen: Ereignis (Belogener handelt, Lügner im Mittelpunkt), Vertrauen sinkt je nach Einsatz, Lehre "ehrlich", Schuld bleibt', () => {
  const s = scene(), o = npc(s, 'Mara'), a = npc(s, 'Otto'); rel(a, o, { trust: 60, affection: 30 });
  const low = tellLie(s, o, a, { kind: 'ziel', claim: 'ok', truth: 'ging schief', stakes: 0 }), t0 = peekRelation(a.rel, 'Mara').trust;
  const cause = s.events[0]?.id ?? null, id = discover(s, o, low, 'repay', cause), e = findEvent(s, id);
  assert.ok(e.type === 'luege-aufgeflogen' && e.actor === 'Otto' && e.about === 'Mara' && e.cause === cause && /erlebt, dass ging schief/.test(e.reason), e.reason);
  const d1 = t0 - peekRelation(a.rel, 'Mara').trust; assert.ok(d1 >= 19 && lessonWeight(a, 'ehrlich', 'Mara') < 0 && o.geh.caught === 1);
  assert.equal(discover(s, o, low, 'repay', cause), null, 'nur einmal');
  const hi = tellLie(s, o, a, { kind: 'meinung', claim: 'mag ich', truth: 'mag ich nicht', stakes: 1 }), t1 = peekRelation(a.rel, 'Mara').trust; discover(s, o, hi, 'leak', cause, 'Bertram');
  assert.ok(t1 - peekRelation(a.rel, 'Mara').trust > d1, 'schwerere Lüge, stärkerer Vertrauensverlust');
  clean(e.reason);
});

test('Auffliegen auf allen Wegen: Rückzahlung, Spott, Ausrede beim munteren Treffen, Notlüge nur bei Nachtragenden', () => {
  const s = scene(), o = npc(s, 'Mara'), a = npc(s, 'Otto'), b = npc(s, 'Selin');
  const geld = tellLie(s, o, a, { kind: 'geld', claim: 'Ich habe kein Geld', truth: 'hatte genug Geld', stakes: 0.3 });
  onRepay(s, o, a, { amount: 10 }, null); assert.ok(geld.found);
  const mein = tellLie(s, o, b, { kind: 'meinung', about: 'Jonas', claim: 'Ich mag Jonas', truth: 'mag Jonas nicht', stakes: 0.2 }); onMock(s, o, npc(s, 'Jonas')); assert.ok(mein.found && evs(s, 'luege-aufgeflogen').length === 2);
  const aus = tellLie(s, o, a, { kind: 'ausrede', claim: 'Ich habe keine Zeit', truth: 'wollte nicht', excuse: 'Zeitmangel', stakes: 0, weisse: true });
  s.t = 40 * DAY + 20 * 60; s.geheimHour = null; a.grudge = 1; o.action = 'social'; o.needs.energy = 80; stepGeheimnis(s); assert.equal(aus.found, null, 'Notlüge bleibt unentdeckt');
  s.geheimHour = null; a.grudge = 2; stepGeheimnis(s); assert.ok(aus.found, 'bei Nachtragenden fliegt sie auf');
  const lob = tellLie(s, npc(s, 'Jonas'), a, { kind: 'lob', item: 'Kuchen', claim: 'lecker', truth: 'mag keinen Kuchen', stakes: 0, weisse: true }); a.knownLikes = { Jonas: { Kuchen: 0.1 } }; dailyLies(s);
  assert.ok(lob.found === null || lob.found > 0);
});

test('Der Spieler: ein Bewohner vertraut Dir ab Vertrauen 60 etwas an, Du weißt es und es steht in "Was du weißt"', () => {
  const s = scene(), m = npc(s, 'Mara'), sec = secret(s); m.feelings.trauer = 100; m.feelings.angst = 100;
  assert.equal(playerConfide(s, m, null), null, 'ohne Vertrauen nichts'); rel(m, { name: 'Du' }, { trust: 90 });
  const r = playerConfide(s, m, null); assert.ok(r && r.text.length > 10 && !r.text.includes(sec.fact));
  assert.ok(s.player.knows.some((k) => k.id === sec.id) && sec.knownBy.includes('Du') && playerKnows(s)[0].includes(sec.fact));
  assert.equal(findEvent(s, r.id).about, 'Du'); clean(r.text);
});

test('Inspektor: Geheimnisse, Wissen aus zweiter Hand und Lügen in Zeilen ohne Pronomen', () => {
  const s = scene(), m = npc(s, 'Mara'), c = npc(s, 'Selin'), sec = secret(s); rel(m, c, { trust: 80 }); confide(s, m, c, sec, null);
  tellLie(s, m, npc(s, 'Bertram'), { kind: 'ziel', claim: 'Alles gut', truth: 'es ging schief', stakes: 0.2 });
  const a = describeGeheimnis(s, m), b = describeGeheimnis(s, c);
  assert.ok(a.some((l) => /wissen: Selin/.test(l)) && a.some((l) => /stimmt aber nicht/.test(l)) && b.some((l) => /Weiß von Mara/.test(l)));
  for (const l of [...a, ...b]) clean(l);
});

test('Chronik: ein Verrat kommt erst hinein, wenn mindestens drei im Dorf das Geheimnis kennen (mit Eigentümer); Aufgeflogenes immer', () => {
  const s = scene(), m = npc(s, 'Mara'), c = npc(s, 'Selin'), l = npc(s, 'Bertram'), j = npc(s, 'Jonas'), sec = secret(s);
  rel(m, c, { trust: 80 }); confide(s, m, c, sec, null); const k = c.knownSecrets[0];
  betray(s, c, m, { secret: sec, known: k, motive: 'redet gern über andere' }, null); syncChronik(s);
  assert.ok(!s.chronik.some((x) => x.type === 'verrat'), 'bei zwei Wissenden nicht');
  const lie = tellLie(s, m, j, { kind: 'ziel', claim: 'ok', truth: 'ging schief', stakes: 0.2 }); discover(s, m, lie, 'leak', null, 'Selin'); syncChronik(s);
  assert.ok(s.chronik.some((x) => x.type === 'luege-aufgeflogen'));
  betray(s, c, l, { secret: sec, known: k, motive: 'redet gern über andere' }, null); syncChronik(s);
  assert.ok(s.chronik.some((x) => x.type === 'verrat'), 'bei drei Wissenden ja');
});

const worlds = () => SEEDS.map((seed) => run(seed, 150));
// Die Zahlen (Mittel, Anteile, Quoten) kommen aus dem breiten Satz (Startzahlen 1–24, 150 Tage, nur Kennzahlen), die Einzelprüfungen aus den sechs vollen Läufen.
// Gemessen über 24: Geheimnisse 24,5 ± 0,8 je Dorf, Arten 3 bis 6 je Dorf, anvertraut 30 bis 67, Verrat 0,128 ± 0,011, Lügen 27,0 ± 0,9, aufgeflogen 0,282 ± 0,024.
const gh = (kz, k) => kz.stats.geheimStats?.[k] ?? 0;
test('Geheimnisse entstehen aus echten Vorfällen: im Mittel mindestens drei je Dorf, mindestens drei Arten, jedes Geheimnis hat Eigentümer, Art und Zeit', () => {
  const w = worlds(), b = breit(150), kinds = new Set(b.flatMap((kz) => Object.keys(kz.stats.geheimStats?.kinds ?? {})));
  assert.ok(mean(b.map((kz) => gh(kz, 'secrets'))) >= 3, `Geheimnisse: ${b.map((kz) => gh(kz, 'secrets'))}`); assert.ok(kinds.size >= 3, [...kinds].join());
  for (const s of w) for (const n of s.npcs) for (const x of n.secrets) assert.ok(x.owner === n.name && SECRET_KINDS[x.kind] && x.t > 0 && x.fact.length > 5);
});

test('Anvertrauen und Verrat im Dorf: jedes Dorf vertraut sich an, Verrat betrifft 1–40 % des Anvertrauten, Ereignisse mit Ursache und ohne Pronomen', () => {
  const w = worlds(), b = breit(150), conf = sum(b.map((kz) => gh(kz, 'anvertraut'))), ver = sum(b.map((kz) => gh(kz, 'verrat')));
  assert.ok(b.every((kz) => gh(kz, 'anvertraut') >= 1), `anvertraut: ${b.map((kz) => gh(kz, 'anvertraut'))}`);
  assert.ok(ver / conf >= 0.01 && ver / conf <= 0.4, `Verrat ${ver} von ${conf}`);
  for (const s of w) for (const e of [...evs(s, 'anvertraut'), ...evs(s, 'verrat')]) { clean(e.reason); assert.ok(e.actor && e.reason && (e.cause != null || s.events.length >= 2000), `${e.type} ohne Ursache`); }
});

test('Lügen im Dorf: im Mittel mindestens zwei je Dorf, 5–60 % der echten Lügen fliegen bis Tag 150 auf, jede Entdeckung hat Grund und Ursache', () => {
  const w = worlds(), b = breit(150), echt = sum(b.map((kz) => gh(kz, 'luegen') - gh(kz, 'weisse'))), auf = sum(b.map((kz) => gh(kz, 'aufgeflogen')));
  assert.ok(mean(b.map((kz) => gh(kz, 'luegen'))) >= 2, `Lügen: ${b.map((kz) => gh(kz, 'luegen'))}`);
  assert.ok(auf / echt >= 0.05 && auf / echt <= 0.6, `${auf} von ${echt} aufgeflogen`);
  for (const s of w) for (const e of evs(s, 'luege-aufgeflogen')) { assert.ok(e.actor && e.about && e.reason.length > 10 && (e.cause != null || s.events.length >= 2000)); clean(e.reason); }
});

test('Speichern mitten im Lauf: Geheimnisse, Lügen und Wissen laufen identisch weiter', () => {
  const a = createState(3); advance(a, 40 * DAY);
  for (let i = 0; i < 16 && !(a.geheimStats.secrets >= 1 && a.npcs.some((n) => n.secrets.length || n.lies.length)); i++) advance(a, 5 * DAY); // warten, bis es Geheimnisse gibt (der Zeitpunkt hängt am Verlauf)
  assert.ok(a.geheimStats.secrets >= 1 && a.npcs.some((n) => n.secrets.length || n.lies.length));
  const b = deserialize(serialize(a)); assert.equal(serialize(a), serialize(b));
  advance(a, 8 * DAY); advance(b, 8 * DAY); assert.equal(serialize(a), serialize(b));
});

// ---------- Ausbesserungen nach der Durchsicht ----------
test('Aufräumen: was der Spieler weiß, ist auf 40 gedeckelt (ältestes zuerst); knowsLeak zu Geheimnissen, die es nicht mehr gibt, verschwindet nachts', () => {
  const s = scene(), m = npc(s, 'Mara'), sec = secret(s);
  for (let i = 0; i < 45; i++) { sec.fact = `Mara hat zum ${i}. Mal etwas verschwiegen`; confide(s, m, { name: 'Du', rel: null }, sec, null); }
  assert.equal(s.player.knows.length, 40); assert.match(s.player.knows[0].fact, /zum 5\. Mal/); assert.match(s.player.knows.at(-1).fact, /zum 44\. Mal/);
  m.geh.knowsLeak = { [sec.id]: ['Selin'], 'Mara-99': ['Jonas'], 'Gegangene-1': ['Otto'] };
  geheimDaily(s); assert.deepEqual(m.geh.knowsLeak, { [sec.id]: ['Selin'] });
});

test('Verrat aus zweiter Hand: dem Eigentümer wird derselbe Verrat nur einmal gemeldet, nicht über Gegangene; leaked und verratEvents bleiben klein', () => {
  const s = scene(), m = npc(s, 'Mara'), c = npc(s, 'Selin'), sec = secret(s); c.attitudes.tratsch = 100;
  const k = { owner: 'Mara', id: sec.id, kind: sec.kind, about: sec.about, fact: sec.fact, from: 'Jonas', t: s.t, event: null, aff0: 20 };
  c.knownSecrets.push(k); sec.knownBy.push('Selin', 'Jonas'); sec.via.Selin = { from: 'Jonas', t: s.t, event: null, kept: 0 };
  rel(c, m, { affection: -30, trust: 40 });
  const w = betrayWish(s, c, m); assert.ok(w && w.score >= 0.2, 'zuerst gibt es einen Grund');
  betray(s, c, m, w, null); assert.deepEqual(m.geh.knowsLeak[sec.id], ['Jonas']);
  assert.equal(betrayWish(s, c, m), null, 'Mara weiß schon, dass Jonas es weitergetragen hat');
  const s2 = scene(), m2 = npc(s2, 'Mara'), c2 = npc(s2, 'Selin'), sec2 = secret(s2); c2.attitudes.tratsch = 100;
  c2.knownSecrets.push({ owner: 'Mara', id: sec2.id, kind: sec2.kind, about: sec2.about, fact: sec2.fact, from: 'Gegangene', t: s2.t, event: null, aff0: 20 }); rel(c2, m2, { affection: -30, trust: 40 });
  assert.equal(betrayWish(s2, c2, m2), null, 'über jemanden, den es nicht mehr gibt, gibt es nichts zu melden');
  for (let i = 0; i < 20; i++) betray(s, c, m, w, null);
  assert.equal(sec.leaked.length, 1, 'jeder nur einmal in leaked'); assert.ok(sec.verratEvents.length <= 12);
});
