import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance, movePlayer } from '../src/core/sim.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { PLACES, HOMES } from '../src/core/world.js';
import { peekRelation, adjust } from '../src/core/relations.js';
import { rufOf } from '../src/core/village.js';
import { freeHomes } from '../src/core/leben.js';
import { DECAY } from '../src/core/step.js';
import { WAGE, MEAL_COST } from '../src/core/util.js';
import { berufLohn, BERUFE } from '../src/core/beruf-katalog.js';
import { becomeResident, leaveResident, describeDu, duRuf, stepDu } from '../src/core/du.js';
import { duEat, duSleep, duWork, duTakeJob, duHobby, duGive, duBuy, duApologize } from '../src/core/du-tun.js';
import { duBorrow, duRepay, duSchuldenTaeglich } from '../src/core/du-geld.js';
import { duBreakRule, duFaelleTaeglich } from '../src/core/du-recht.js';
import { duCandidate, duCampaign, duDorffrage } from '../src/core/du-amt.js';
import { run, DAY } from './helpers.js';

const NEW_TYPES = ['einzug', 'auszug', 'du-essen', 'du-schlaf', 'du-arbeit', 'du-stelle', 'du-hobby', 'du-geschenk', 'du-kauf', 'du-bitte', 'du-absage', 'du-rueckzahlung', 'du-schuld-ueberfaellig',
  'du-diebstahl', 'du-hilfe', 'du-wahlkampf', 'du-wiedergutmachung'];
const go = (s, p) => { const q = p.door ?? p; s.player.x = q.x; s.player.y = q.y; };
const away = (s, except = []) => { for (const n of s.npcs) if (!except.includes(n)) { n.x = -900; n.y = -900; } }; // niemand in der Nähe
const near = (s, n) => { n.x = s.player.x + 10; n.y = s.player.y; };
const resident = (seed = 3) => { const s = createState(seed); assert.ok(becomeResident(s).ok); return s; };
const mine = (s, from = 0) => s.events.filter((e) => e.id > from && e.actor === 'Du');
const last = (s) => s.events.at(-1);

test('Besucher: 30 Tage, Startzahlen 1–3: du bleibt null, kein Ereignis von Du, keine neuen Ereignisarten', () => {
  for (const seed of [1, 2, 3]) {
    const s = run(seed, 30);
    assert.equal(s.du, null);
    assert.equal(s.events.filter((e) => e.actor === 'Du' || e.about === 'Du' || NEW_TYPES.includes(e.type)).length, 0, `Startzahl ${seed}`);
  }
});

test('Besucher: Taten sind gesperrt, nichts ändert sich', () => {
  const s = createState(2), before = serialize(s);
  for (const r of [duEat(s), duSleep(s), duWork(s), duTakeJob(s, 'Büro'), duHobby(s, 'angeln'), duGive(s), duBuy(s), duApologize(s), duBorrow(s, 'Mara', 20), duRepay(s), duBreakRule(s), duCandidate(s), duCampaign(s), duDorffrage(s, 'park')]) {
    assert.equal(r.ok, false); assert.ok(r.text);
  }
  assert.equal(serialize(s), before);
  assert.equal(leaveResident(s).ok, false);
});

test('Einzug: freies Haus, Startgeld, Ereignis mit Grund; Auszug macht dich wieder zum Besucher', () => {
  const s = createState(3), free = freeHomes(s)[0], before = s.events.length;
  const r = becomeResident(s);
  assert.ok(r.ok); assert.equal(s.du.home, free);
  assert.ok(s.du.money >= 20 && s.du.money <= 45);
  assert.ok(!freeHomes(s).includes(s.du.home), 'dein Haus ist belegt');
  const ev = mine(s, before)[0];
  assert.equal(ev.type, 'einzug'); assert.equal(ev.actor, 'Du'); assert.ok(ev.reason);
  assert.deepEqual([s.player.x, s.player.y], [HOMES[free].door.x, HOMES[free].door.y]);
  assert.equal(becomeResident(s).ok, false);
  assert.ok(describeDu(s).length >= 5);
  assert.ok(leaveResident(s).ok); assert.equal(s.du, null); assert.equal(last(s).type, 'auszug');
});

test('Bedürfnisse sinken wie bei den Bewohnern (gleiche Zahlen), im Schlaf wird Energie aufgefüllt', () => {
  const s = resident(), nd = s.du.needs, before = { ...nd };
  advance(s, 60);
  assert.ok(Math.abs(before.hunger - nd.hunger - DECAY.hunger) < 1e-6);
  assert.ok(Math.abs(before.energy - nd.energy - DECAY.energy) < 1e-6);
  assert.ok(Math.abs(before.social - nd.social - DECAY.social) < 1e-6 && Math.abs(before.fun - nd.fun - DECAY.fun) < 1e-6);
  advance(s, 4 * DAY); // ohne etwas zu tun: nichts bricht, du stirbst nie
  for (const v of Object.values(s.du.needs)) assert.ok(v >= 0 && v <= 100);
});

test('Essen: nur in der Bäckerei, kostet eine Mahlzeit, stillt Hunger; zu wenig Geld und satt werden abgelehnt', () => {
  const s = resident(); s.du.needs.hunger = 20; const money = s.du.money, before = s.events.length;
  assert.deepEqual(duEat(s), { ok: false, text: 'Dafür musst du in der Bäckerei sein.' });
  go(s, PLACES.baeckerei); s.du.money = 5; assert.match(duEat(s).text, /kostet 9 €/);
  s.du.money = money; const r = duEat(s);
  assert.ok(r.ok); assert.ok(Math.abs(s.du.money - (money - MEAL_COST)) < 1e-9); assert.ok(s.du.needs.hunger > 60);
  const ev = mine(s, before)[0]; assert.equal(ev.type, 'du-essen'); assert.ok(ev.reason);
  s.du.needs.hunger = 95; assert.equal(duEat(s).ok, false);
});

test('Schlafen: nur zu Hause, füllt Energie, Zeit vergeht', () => {
  const s = resident(); s.du.needs.energy = 15; const t = s.t;
  go(s, PLACES.platz); assert.equal(duSleep(s).ok, false);
  go(s, HOMES[s.du.home]); const r = duSleep(s);
  assert.ok(r.ok && s.du.needs.energy > 85 && s.t > t + 60 * 5); assert.equal(s.du.schlaf, null);
  assert.equal(duSleep(s).ok, false, 'nicht mehr müde');
});

test('Beruf und Arbeit: Stelle annehmen, am Arbeitsort Stundenlohn des Berufs, am falschen Ort nichts', () => {
  const s = resident();
  assert.equal(duWork(s).text, 'Du hast noch keinen Beruf.');
  assert.equal(duTakeJob(s, 'Quatsch').ok, false);
  assert.ok(duTakeJob(s, 'Bäckerei').ok); assert.equal(s.du.beruf.art, 'baeckerei'); assert.equal(duTakeJob(s, 'baeckerei').ok, false);
  go(s, PLACES.buero); assert.deepEqual(duWork(s), { ok: false, text: 'Dafür musst du in der Bäckerei sein.' });
  go(s, PLACES.baeckerei); const money = s.du.money, r = duWork(s, 3);
  assert.ok(r.ok); assert.ok(Math.abs(s.du.money - money - WAGE * berufLohn(s.du.beruf) * 3) < 0.11);
  assert.equal(mine(s).at(-1).type, 'du-arbeit'); assert.equal(s.du.beruf.stunden, 3);
  for (const n of s.npcs.slice(0, 2)) n.beruf = { ...n.beruf, art: 'baeckerei', eigenes: false };
  assert.equal(duTakeJob(s, 'Gemeindegarten').ok, true); s.du.beruf = null;
  assert.match(duTakeJob(s, 'Bäckerei').text, /keine Stelle frei/);
  assert.equal(BERUFE.baeckerei.platz, 2);
});

test('Hobby: am Ort üben, Können wächst, Spaß steigt; am falschen Ort nicht; Schach braucht ein Gegenüber', () => {
  const s = resident(); s.du.needs.fun = 30;
  go(s, PLACES.platz); assert.deepEqual(duHobby(s, 'angeln'), { ok: false, text: 'Dafür musst du im Park sein.' });
  assert.equal(duHobby(s, 'gibtesnicht').ok, false);
  go(s, PLACES.park); const r = duHobby(s, 'angeln', 2);
  assert.ok(r.ok && s.du.hobbies.angeln.skill > 0 && s.du.hobbies.angeln.tries === 1 && s.du.needs.fun > 30);
  const k = s.du.hobbies.angeln.skill; duHobby(s, 'angeln', 2); assert.ok(s.du.hobbies.angeln.skill > k);
  go(s, PLACES.platz); away(s); assert.match(duHobby(s, 'schach').text, /Gegenüber/);
  assert.equal(mine(s).filter((e) => e.type === 'du-hobby').length, 2);
});

test('Schenken, Kaufen, Entschuldigen: Wirkung auf Geld und Beziehung', () => {
  const s = resident(), n = s.npcs[0]; away(s, [n]); near(s, n);
  const money = s.du.money, nm = n.money, aff = peekRelation(n.rel, 'Du').affection;
  assert.ok(duGive(s, 5).ok); assert.equal(s.du.money, money - 5); assert.equal(n.money, nm + 5); assert.ok(peekRelation(n.rel, 'Du').affection > aff);
  assert.equal(duGive(s, 999).ok, false);
  n.items = [{ name: 'Kuchen', from: n.name, made: true, quality: 60, t: s.t }]; n.attitudes ??= {}; s.du.money = 100;
  const r = duBuy(s); assert.ok(r.ok, r.text); assert.ok(s.du.money < 100 && s.du.items.length === 1 && n.items.length === 0);
  assert.equal(duBuy(s).ok, false);
  const a2 = peekRelation(n.rel, 'Du').affection; adjust(n.rel, 'Du', { affection: -30 }, s.t);
  assert.ok(duApologize(s).ok); assert.ok(peekRelation(n.rel, 'Du').affection > a2 - 30);
  go(s, PLACES.park); s.player.x = 5; s.player.y = 5; assert.equal(duGive(s).ok, false);
});

test('Leihen: wer dir vertraut, verleiht; wer nicht, lehnt ab; Zurückzahlen verbessert das Vertrauen und den Ruf', () => {
  const s = resident(), L = s.npcs[0]; away(s, [L]); near(s, L); L.money = 90;
  adjust(L.rel, 'Du', { affection: 60, trust: 55, familiarity: 50 }, s.t);
  const money = s.du.money, r = duBorrow(s, L.name, 20);
  assert.ok(r.ok, r.text); assert.equal(s.du.money, money + 20); assert.equal(s.du.schulden.length, 1);
  const ev = s.events.filter((e) => e.type === 'leihe').at(-1); assert.equal(ev.actor, L.name); assert.equal(ev.about, 'Du'); assert.ok(ev.reason);
  assert.equal(duBorrow(s, L.name, 20).ok, false, 'schuldet schon');
  const trust = peekRelation(L.rel, 'Du').trust; s.du.money = 5; assert.match(duRepay(s).text, /fehlen noch/);
  s.du.money = 60; assert.ok(duRepay(s).ok); assert.equal(s.du.schulden.length, 0); assert.ok(peekRelation(L.rel, 'Du').trust > trust);
  assert.equal(duRepay(s).ok, false);
  const bad = s.npcs[1]; near(s, bad); bad.action = 'social'; bad.money = 90; adjust(bad.rel, 'Du', { affection: -40, trust: -40 }, s.t);
  const no = duBorrow(s, bad.name, 20); assert.equal(no.ok, false); assert.equal(s.du.schulden.length, 0); assert.ok(s.events.some((e) => e.type === 'du-absage' && e.actor === bad.name && e.reason));
  s.player.x = -300; assert.match(duBorrow(s, L.name, 20).text, /musst du bei/);
});

test('Nicht zurückzahlen: Verzug ärgert den Verleiher, nach drei Wochen sinken Vertrauen und Ruf', () => {
  const s = resident(), L = s.npcs[0]; away(s, [L]); near(s, L); L.money = 90; L.forgive = 1;
  adjust(L.rel, 'Du', { affection: 30, trust: 80, familiarity: 50 }, s.t);
  assert.ok(duBorrow(s, L.name, 20).ok);
  const trust = peekRelation(L.rel, 'Du').trust, ruf = rufOf(s, 'Du', 'verlaesslich');
  s.t += 8 * DAY; duSchuldenTaeglich(s);
  assert.ok(s.du.schulden[0].late); assert.ok(peekRelation(L.rel, 'Du').trust < trust);
  assert.equal(s.events.at(-1).type === 'du-schuld-ueberfaellig' || s.events.some((e) => e.type === 'du-schuld-ueberfaellig'), true);
  const aff = peekRelation(L.rel, 'Du').affection; s.t += 22 * DAY; duSchuldenTaeglich(s);
  assert.equal(s.du.schulden.length, 0);
  assert.ok(rufOf(s, 'Du', 'verlaesslich') < ruf, 'Ruf gesunken');
  assert.ok(peekRelation(L.rel, 'Du').trust < trust && peekRelation(L.rel, 'Du').affection < aff);
  assert.match(duRuf(s).text, /^(Du|Über dich)/);
});

test('Stehlen: ohne Zeugen bleibt es geheim; mit Zeugen merken sich das alle, die es sehen', () => {
  const s = resident(), v = s.npcs[0]; v.money = 40; away(s, [v]); near(s, v);
  const money = s.du.money, vm = v.money, rel = { ...peekRelation(v.rel, 'Du') }, ruf = JSON.stringify(s.ruf.Du), ev0 = s.events.length;
  const r = duBreakRule(s, 'diebstahl');
  assert.ok(r.ok); assert.deepEqual(r.witnesses, []); assert.ok(s.du.money > money && v.money < vm);
  assert.equal(s.du.money - money, vm - v.money);
  assert.deepEqual(peekRelation(v.rel, 'Du'), rel); assert.equal(JSON.stringify(s.ruf.Du), ruf);
  assert.deepEqual(mine(s, ev0).map((e) => e.type), ['du-diebstahl']);
  assert.ok(s.npcs.every((n) => !n.mem.episodes.some((e) => e.kind === 'diebstahl')) && s.du.owes.length === 0 && s.du.faelle.length === 0);
  assert.equal(duBreakRule(s, 'mord').ok, false);
  // mit Zeugen
  const w = s.npcs[1]; near(s, w); w.action = 'social'; v.money = 40; const ev1 = s.events.length;
  const r2 = duBreakRule(s, 'diebstahl'); assert.deepEqual(r2.witnesses, [w.name]);
  assert.ok(w.mem.episodes.some((e) => e.kind === 'diebstahl'), 'der Zeuge merkt es sich');
  assert.ok(peekRelation(w.rel, 'Du').trust < 30 || s.events.slice(ev1).some((e) => e.about === 'Du'));
});

test('Stehlen mit einem redseligen Zeugen: der Bestohlene erfährt es, Zorn, Ruf sinkt, Wiedergutmachung hilft', () => {
  const s = resident(), v = s.npcs[0], w = s.npcs[1]; v.money = 40; away(s, [v, w]); near(s, v); w.x = v.x + 20; w.y = v.y;
  w.attitudes ??= {}; w.attitudes.tratsch = 100; adjust(w.rel, 'Du', { affection: -50 }, s.t); w.action = 'social';
  const aff = peekRelation(v.rel, 'Du').affection, ruf = rufOf(s, 'Du', 'verlaesslich'), r = duBreakRule(s);
  assert.ok(r.ok && r.witnesses.includes(w.name));
  const ev = s.events.find((e) => e.type === 'aufgedeckt');
  assert.ok(ev && ev.actor === w.name && ev.about === 'Du' && ev.reason);
  assert.ok(peekRelation(v.rel, 'Du').affection < aff - 20);
  assert.ok(rufOf(s, 'Du', 'verlaesslich') < ruf);
  assert.equal(s.du.owes.length, 1);
  const bad = peekRelation(v.rel, 'Du').affection; s.du.money = 50; near(s, v);
  const a = duApologize(s); assert.ok(a.ok, a.text); assert.equal(s.du.owes.length, 0); assert.ok(peekRelation(v.rel, 'Du').affection > bad);
  assert.equal(s.events.at(-1).type, 'du-wiedergutmachung');
});

test('Gemeldeter Diebstahl: die Dorfstimme kann eine Buße verlangen (Geld geht in die Dorfkasse)', () => {
  const s = resident(), st = s.npcs[2]; s.macht.stimme = st.name; s.macht.since = s.t; st.attitudes = { arbeit: 100, geben: 100, tratsch: -100 };
  for (let i = 1; i <= 12; i++) s.du.faelle.push({ id: i, harmed: 'Mara', amount: 5, t: s.t, status: 'offen', reportedBy: 'Jonas', eventId: null });
  s.t += 2 * 360; s.du.money = 100; const kasse = s.macht.kasse;
  duFaelleTaeglich(s);
  const san = s.du.faelle.filter((c) => c.status === 'sanktioniert').length;
  assert.ok(san >= 1, 'mindestens eine Sanktion'); assert.ok(s.du.money < 100 && s.macht.kasse > kasse);
  assert.ok(s.events.some((e) => e.type === 'sanktion' && e.about === 'Du' && e.reason) && s.events.some((e) => e.type === 'busse' && e.actor === 'Du'));
  assert.ok(s.du.faelle.every((c) => c.status !== 'offen'));
});

const winner = (rel) => {
  const s = resident(); s.macht.stimme = null;
  for (const n of s.npcs) { adjust(n.rel, 'Du', rel, s.t); }
  return s;
};
test('Kandidatur: am Marktplatz, bei sehr guten Beziehungen gewinnst du und hältst das Amt', () => {
  const s = winner({ affection: 90, trust: 70, familiarity: 60 });
  go(s, PLACES.park); assert.deepEqual(duCandidate(s), { ok: false, text: 'Dafür musst du auf dem Marktplatz sein.' });
  go(s, PLACES.platz); assert.ok(duCandidate(s).ok); assert.equal(duCandidate(s).ok, false); assert.ok(s.du.wahl);
  assert.equal(mine(s).at(-1).type, 'kandidatur');
  const n = s.npcs[0]; near(s, n); const c = duCampaign(s); assert.ok(c.ok); assert.equal(duCampaign(s).ok, false, 'einmal am Tag');
  assert.ok(n.macht.support.Du > 0);
  advance(s, 4 * DAY);
  const wahl = s.events.find((e) => e.type === 'wahl' && e.actor === 'Du'); assert.ok(wahl && /zur Dorfstimme gewählt/.test(wahl.text), wahl?.text);
  assert.ok(s.du.amt && s.du.wahl === null);
  // Amtsentscheidung: eine Dorffrage stellen, das Dorf stimmt ab
  s.dorf.frage = null; s.dorf.lastEnd = null; // die Bewohner hatten in den Tagen vielleicht selbst eine Frage
  const q = duDorffrage(s, 'park'); assert.ok(q.ok, q.text); assert.equal(duDorffrage(s, 'markt').ok, false);
  assert.equal(s.dorf.frage.by, 'Du'); assert.equal(s.du.amt.entscheidungen, 1);
  advance(s, 6 * DAY);
  assert.equal(s.dorf.frage, null);
  const res = s.events.find((e) => e.type === 'dorffrage-ergebnis' && e.actor === 'Du'); assert.ok(res && res.reason);
});

test('Kandidatur: mit schlechten Beziehungen verlierst du; ohne Amt keine Dorffrage', () => {
  const s = winner({ affection: -80, trust: -50, familiarity: 40 });
  go(s, PLACES.platz); assert.ok(duCandidate(s).ok);
  advance(s, 4 * DAY);
  assert.equal(s.du.amt, null); assert.ok(s.du.lostAt != null);
  assert.ok(s.events.some((e) => e.type === 'wahl' && e.actor === 'Du' && /verfehlst/.test(e.text)));
  assert.equal(duDorffrage(s, 'park').text, 'Das kannst du nur als Dorfstimme.');
  assert.match(duCandidate(s).text, /warten/);
});

test('Hunger ganz unten: du läufst langsamer; wer dich mag und in der Nähe ist, gibt dir zu essen', () => {
  const s = resident(), p = s.player; p.tx = null;
  const walk = () => { const x = p.x; movePlayer(s, 1, 0, 0.1); const d = p.x - x; p.x = x; return d; };
  const fast = walk(); s.du.needs.hunger = 5; const slow = walk(); assert.ok(slow < fast && Math.abs(slow - fast / 2) < 1e-9);
  const n = s.npcs[0]; away(s, [n]); near(s, n); n.money = 50; n.action = 'social'; adjust(n.rel, 'Du', { affection: 50, trust: 50 }, s.t);
  s.du.lastHour = -1; const m = n.money; stepDu(s, 1);
  const ev = s.events.find((e) => e.type === 'du-hilfe'); assert.ok(ev && ev.actor === n.name && ev.about === 'Du' && ev.reason);
  assert.ok(s.du.needs.hunger > 30 && n.money < m);
  s.du.needs.hunger = 5; s.du.lastHour = -1; stepDu(s, 1); assert.ok(s.du.needs.hunger < 10, 'nicht zweimal am selben Tag vom selben Bewohner');
  const fremd = resident(2); fremd.du.needs.hunger = 3; for (const o of fremd.npcs) { o.x = fremd.player.x + 10; o.y = fremd.player.y; adjust(o.rel, 'Du', { affection: -50 }, 0); }
  fremd.du.lastHour = -1; stepDu(fremd, 1); assert.ok(!fremd.events.some((e) => e.type === 'du-hilfe'));
});

test('Speichern: Fassung 15, Rundreise im Bewohner-Modus läuft gleich weiter; alter Stand (Fassung 14) lädt als Besucher', () => {
  assert.ok(SAVE_VERSION >= 15);
  const s = resident(4); go(s, PLACES.baeckerei); s.du.needs.hunger = 20; duEat(s); duTakeJob(s, 'Büro'); advance(s, DAY);
  const back = deserialize(serialize(s));
  assert.deepEqual(back.du, s.du); advance(s, 2 * DAY); advance(back, 2 * DAY);
  assert.equal(JSON.stringify(back), JSON.stringify(s));
  const old = JSON.parse(serialize(createState(5))); old.version = 14; delete old.state.du;
  const loaded = deserialize(JSON.stringify(old)); assert.equal(loaded.du, null); advance(loaded, DAY);
  assert.ok(becomeResident(loaded).ok);
});

test('Deterministisch: dieselbe Startzahl und dieselben Taten ergeben denselben Stand', () => {
  const play = () => {
    const s = resident(6); go(s, PLACES.baeckerei); s.du.needs.hunger = 30; duEat(s); duTakeJob(s, 'Büro'); go(s, PLACES.buero); duWork(s, 2);
    go(s, PLACES.park); duHobby(s, 'zeichnen', 2); advance(s, DAY); const n = s.npcs[0]; near(s, n); duGive(s, 4); duBreakRule(s); advance(s, DAY);
    return serialize(s);
  };
  assert.equal(play(), play());
});

test('Schenken: Betrag wird ganzzahlig geprüft; Stunden müssen Zahlen sein', () => {
  const s = resident(), n = s.npcs[0]; away(s, [n]); near(s, n);
  const money = s.du.money, nm = n.money, ev = s.events.length;
  for (const a of [-100, NaN, 0.4, 0, Infinity, 'x']) assert.equal(duGive(s, a).ok, false, `Betrag ${a}`);
  assert.equal(s.du.money, money); assert.equal(n.money, nm); assert.equal(s.events.length, ev);
  s.du.money = 4.7; assert.equal(duGive(s, 4.6).ok, false, 'gerundet 5 € bei 4,7 € Guthaben'); assert.equal(s.du.money, 4.7);
  s.du.money = 20; assert.ok(duGive(s, 4.6).ok); assert.equal(s.du.money, 15);
  go(s, PLACES.home ?? PLACES.park); for (const f of [() => duSleep(s, NaN), () => duWork(s, NaN), () => duHobby(s, 'angeln', NaN)]) assert.equal(f().ok, false);
});
