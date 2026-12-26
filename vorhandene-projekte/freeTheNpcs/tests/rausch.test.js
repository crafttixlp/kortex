// Rauschmittel (Etappe „Rauschmittel“): Einheitentests je Mechanismus mit gesetzten Werten. Die Dorfläufe über mehrere Startzahlen stehen in sucht.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance, score } from '../src/core/sim.js';
import { getRelation, peekRelation } from '../src/core/relations.js';
import { serialize, deserialize, SAVE_VERSION, SAVE_FORMAT } from '../src/core/save.js';
import { findEvent } from '../src/core/events.js';
import { PLACES } from '../src/core/world.js';
import { becomeResident } from '../src/core/du.js';
import { RULE_KINDS, proposalWish, note, activeRules } from '../src/core/recht.js';
import { MITTEL, IDS, gesamt, abhaengig, initRauschVillager } from '../src/core/rausch-daten.js';
import { lust, konsum, kaufen, herstellungDaily } from '../src/core/rausch-nutz.js';
import { rauschLeistung, rauschNacht as nachtKater, wirkung } from '../src/core/rausch-wirkung.js';
import { enthemmt, plaudert, laerm, zeugen } from '../src/core/rausch-folgen.js';
import { begleitungDaily, begleitenStunde } from '../src/core/rausch-hilfe.js';
import { stepRausch, rauschNacht, rauschBias, rauschAn, describeRausch, rauschBericht } from '../src/core/rausch.js';
import { sorgeGrund, afterRausch, rauschAlt } from '../src/core/talk-rausch.js';
import { extraChoice, extraScores, isExtra } from '../src/core/talk-extra.js';
import { duDrink } from '../src/core/du-rausch.js';
import { biography } from '../src/core/story.js';

const DAY = 1440;
const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const clean = (text) => { for (const g of GENDERED) assert.ok(!` ${text} `.includes(g), `Pronomen "${g}" in: ${text}`); };
const npc = (s, name) => s.npcs.find((n) => n.name === name);
const total = (s) => s.npcs.reduce((a, n) => a + n.money, 0);
const bond = (a, b, d) => { for (const [x, y] of [[a, b], [b, a]]) Object.assign(getRelation(x.rel, y.name), { affection: 70, trust: 70, familiarity: 80, lastContact: 0, ...d }); };
const at = (n, action, x, y) => { Object.assign(n, { action, arrived: true, x, y, lock: 0 }); return n; };
// Abend, 65 Tage: alle erwachsen, gesund, satt; alle schlafen weit weg (nichts stört die Szene)
function scene(seed = 3) {
  const s = createState(seed); s.t = 65 * DAY + 19 * 60;
  for (const n of s.npcs) { n.age = 30; n.needs = { hunger: 80, energy: 80, social: 60, fun: 60 }; n.gesund.wert = 90; n.gesund.erschoepft = 0; n.money = 60; Object.assign(n, { action: 'sleep', arrived: true, x: 10, y: 590 }); }
  return { s, mara: npc(s, 'Mara'), otto: npc(s, 'Otto'), ilka: npc(s, 'Ilka'), jonas: npc(s, 'Jonas'), selin: npc(s, 'Selin'), bertram: npc(s, 'Bertram') };
}
const hours = (s, h) => { for (let i = 0; i < h; i++) { s.t += 60; stepRausch(s); } };
const types = (s) => s.events.map((e) => e.type);

test('Drei Mittel als Daten: Wein mild und angesehen, Kraut dazwischen, Mondtau stark, riskant und kaum angesehen', () => {
  assert.deepEqual(IDS, ['wein', 'kraut', 'mondtau']);
  const [w, k, m] = IDS.map((i) => MITTEL[i]);
  for (const key of ['preis', 'staerke', 'sucht', 'schaden', 'gewoehnung']) assert.ok(w[key] < k[key] && k[key] < m[key], key);
  assert.ok(w.ansehen > k.ansehen && k.ansehen > m.ansehen && w.abbau > m.abbau);
  assert.deepEqual([w.name, k.name, m.name], ['Dorfwein', 'Rauchkraut', 'Mondtau']);
  for (const x of [w, k, m]) { clean(x.name); assert.ok(x.preis > 0 && x.staerke > 0 && x.staerke <= 1 && x.ort.length >= 1); }
});

test('Start: jeder hat Neigung und Haltung aus dem Namen (ohne Zufall), manche rühren nie etwas an, viele nie etwas Stärkeres als Wein; Zustand ist reines JSON', () => {
  for (const seed of [1, 4]) {
    const s = createState(seed), t = createState(seed);
    assert.equal(JSON.stringify(s), JSON.stringify(t), 'deterministisch');
    assert.equal(s.settings.rausch, true); assert.deepEqual(s.rauschStats, {});
    for (const n of s.npcs) { const r = n.rausch; assert.ok(r.neigung >= 0 && r.neigung <= 1 && r.anfaellig > 0 && IDS.every((m) => r.pegel[m] === 0 && r.sucht[m] === 0 && r.gewoehnung[m] === 0) && r.entzug === null && r.haltung.wein > -1.01); }
    assert.equal(JSON.stringify(JSON.parse(JSON.stringify(s))), JSON.stringify(s), 'reines JSON');
    const h = (name) => npc(s, name).rausch.haltung;
    assert.ok(h('Bertram').wein <= 0 && h('Bertram').kraut < 0 && h('Bertram').mondtau < 0, 'Bertram trinkt nie');
    assert.ok(h('Jonas').wein > 0 && h('Jonas').kraut < 0 && h('Jonas').mondtau < 0, 'Jonas nur Wein');
    assert.ok(s.npcs.some((n) => n.rausch.haltung.mondtau > 0.2) && s.npcs.filter((n) => n.rausch.haltung.kraut <= 0).length >= 3, 'wenige offen für Stärkeres');
  }
});

test('Lust entsteht aus eigenen Zahlen: Kummer, Fest, Freunde, Neugier, Gewohnheit; Einsicht und Begleitung bremsen; wer ablehnt, will nie', () => {
  const { s, mara, ilka, bertram, selin, jonas } = scene();
  at(mara, 'social', 400, 300); at(ilka, 'social', 410, 300); at(bertram, 'social', 380, 300);
  const L = (n, m = 'wein', h = 20) => lust(s, n, n.rausch, m, h);
  assert.equal(L(bertram), null, 'wer ablehnt, will nicht');
  const base = L(mara).d;
  mara.feelings.trauer = 80; mara.feelings.einsamkeit = 60; const sad = L(mara); assert.ok(sad.d > base && sad.grund === 'kummer', JSON.stringify(sad));
  mara.feelings.trauer = 0; mara.feelings.einsamkeit = 0;
  bond(mara, ilka, { affection: 60 }); ilka.rausch.letzte.wein = s.t - 30; const peer = L(mara); assert.ok(peer.d > base && peer.mate === 'Ilka', JSON.stringify(peer));
  ilka.rausch.letzte.wein = -1e9;
  s.plans.push({ id: 99, kind: 'fest', owner: 'Jonas', status: 'läuft', guests: ['Mara'] }); at(jonas, 'social', 400, 300);
  const fest = L(mara); assert.equal(fest.grund, 'fest'); s.plans.pop();
  assert.equal(L(mara, 'kraut'), null, 'Mara lehnt Kraut ab');
  at(selin, 'social', 700, 400); const neu = L(selin, 'mondtau', 20); at(selin, 'relax', 700, 400); const n1 = L(selin, 'mondtau'), n2 = lust(s, ilka, ilka.rausch, 'mondtau', 20); at(ilka, 'relax', 700, 380);
  assert.ok(n1.d > 0 && n1.grund === 'neugier' && neu === null, 'Neugier, aber nur am passenden Ort ' + JSON.stringify([neu, n1, selin.curious, selin.rausch.haltung]));
  assert.ok(n2 === null, 'Ilka steht am Marktplatz');
  mara.rausch.sucht.wein = 0.6; const hab = L(mara); assert.ok(hab.grund === 'gewohnheit' && hab.d > sad.d, JSON.stringify(hab));
  mara.rausch.einsicht = 1; mara.rausch.stoppt = { mittel: 'wein', seit: s.t }; assert.ok(L(mara).d < hab.d * 0.2, 'Einsicht bremst stark');
  mara.rausch.stoppt = null; mara.rausch.einsicht = 0; mara.rausch.pegel.wein = 0.8; assert.equal(L(mara), null, 'wer sehr betrunken ist, trinkt nicht weiter');
});

test('Konsum von Wein: echtes Geld nach draußen (Buchführung stimmt), Pegel und Gewöhnung steigen, Toleranz schwächt die Wirkung, erstes Mal als Ereignis mit Grund', () => {
  const { s, ilka } = scene(); at(ilka, 'social', 400, 300); ilka.lastActionEvent = s.events[0].id;
  const before = total(s), ext = s.econStats.external, r = ilka.rausch, l = { grund: 'gesellig' };
  konsum(s, ilka, r, 'wein', l, { typ: 'bar' });
  assert.equal(Math.round(total(s) - before), -MITTEL.wein.preis); assert.equal(Math.round(s.econStats.external - ext), -MITTEL.wein.preis, 'über flow gebucht');
  const p1 = r.pegel.wein, ev = s.events.find((e) => e.type === 'rausch-erstes-mal');
  assert.ok(p1 === MITTEL.wein.staerke && r.gewoehnung.wein > 0 && r.heute.wein === 1 && s.rauschStats.wein === 1);
  assert.ok(ev && ev.actor === 'Ilka' && ev.cause === s.events[0].id && /Glas Dorfwein/.test(ev.reason)); clean(ev.reason); clean(ev.text);
  r.pegel.wein = 0; r.gewoehnung.wein = 0.8; konsum(s, ilka, r, 'wein', l, { typ: 'bar' });
  assert.ok(r.pegel.wein < p1 * 0.7, `Toleranz: ${r.pegel.wein} gegen ${p1}`);
  assert.equal(s.events.filter((e) => e.type === 'rausch-erstes-mal').length, 1, 'nur das erste Mal');
});

test('Rausch wirkt: Stimmung hoch, Arbeit schlechter, Pegel klingt ab; am nächsten Morgen ein Kater mit Ereignis, Energie, Spaß und Gesundheit fallen', () => {
  const { s, mara } = scene(); at(mara, 'social', 400, 300);
  const mood0 = mara.mood ?? 0; mara.rausch.pegel.wein = 0.6; mara.rausch.tagMax = 0.6;
  assert.ok(rauschLeistung(mara) < 0.8);
  wirkung(s, mara, mara.rausch, 20); assert.ok(mara.mood > mood0 + 3, 'Stimmung steigt'); assert.ok(mara.rausch.pegel.wein < 0.6, 'Pegel sinkt');
  const bevor = { e: 60, f: 60 }; mara.needs.energy = bevor.e; mara.needs.fun = bevor.f; const g0 = mara.gesund.wert;
  mara.rausch.heute.wein = 4; mara.rausch.tagMax = 0.85; mara.rausch.lastEv = s.events[0].id; s.t = 66 * DAY; rauschNacht(s, mara);
  assert.ok(mara.rausch.kater && mara.rausch.kater.s > 0.3);
  s.t = 66 * DAY + 7 * 60; wirkung(s, mara, mara.rausch, 7);
  assert.ok(mara.needs.energy < bevor.e - 5 && mara.needs.fun < bevor.f - 3 && mara.gesund.wert < g0, 'Kater');
  const ev = s.events.find((e) => e.type === 'kater'); assert.ok(ev && ev.actor === 'Mara' && ev.cause === s.events[0].id); clean(ev.reason);
  const sc = score(s, mara); assert.ok(sc.sleep > 0, 'verkatert'); assert.ok(rauschBias(s, mara, 'work') < -0.1 && rauschBias(s, mara, 'sleep') > 0.05);
  s.t = 66 * DAY + 20 * 60; wirkung(s, mara, mara.rausch, 20); assert.equal(mara.rausch.kater, null, 'der Kater vergeht');
});

test('Enthemmt: im Rausch mehr Streit mit dem, den man nicht mag, mehr Wärme mit Freunden; ein Geheimnis rutscht heraus (anvertraut, mit Ursache)', () => {
  const { s, mara, otto, jonas } = scene(); at(mara, 'social', 400, 300); at(otto, 'social', 410, 300); at(jonas, 'social', 405, 305);
  Object.assign(getRelation(mara.rel, 'Otto'), { affection: -40 }); bond(mara, jonas, { affection: 50 });
  const aff = peekRelation(mara.rel, 'Jonas').affection, ottoAff = peekRelation(otto.rel, 'Mara').affection, jonasAlt = jonas.action; otto.action = 'social';
  jonas.action = 'wander'; // Jonas steht dabei, ist aber nicht am selben Ort: nur Otto kommt für den Streit in Frage
  for (let i = 0; i < 300 && !s.events.some((e) => e.type === 'rausch' && /aneinander/.test(e.text)); i++) { mara.rausch.ereignisAt = {}; enthemmt(s, mara, 0.9); }
  const st = s.events.find((e) => /aneinander/.test(e.text)); assert.ok(st && st.actor === 'Mara' && st.about === 'Otto' && /Zuneigung/.test(st.reason)); clean(st.reason);
  assert.ok(peekRelation(otto.rel, 'Mara').affection < ottoAff && otto.feelings.aerger > 10, JSON.stringify([ottoAff, peekRelation(otto.rel, 'Mara').affection, otto.feelings.aerger]));
  otto.action = 'wander'; jonas.action = jonasAlt; mara.action = 'social';
  for (let i = 0; i < 200; i++) { mara.rausch.ereignisAt = {}; enthemmt(s, mara, 0.9); }
  assert.ok(peekRelation(mara.rel, 'Jonas').affection > aff, 'Wärme unter Freunden'); assert.ok(s.rauschStats.waerme >= 1);
  const sec = { id: 'Mara-1', owner: 'Mara', kind: 'schulden', about: null, fact: 'Mara hat Schulden', t: s.t, eventId: null, knownBy: [], weight: 0.6, via: {}, leaked: [], verratEvents: [] };
  mara.secrets.push(sec);
  for (let i = 0; i < 300 && !sec.knownBy.length; i++) { mara.rausch.ereignisAt = {}; plaudert(s, mara, 0.7); }
  const e = s.events.find((x) => /plaudert im Rausch/.test(x.text)), a = s.events.find((x) => x.type === 'anvertraut' && x.cause === e?.id);
  assert.ok(sec.knownBy.length === 1 && e && a, 'das Geheimnis ist heraus ' + JSON.stringify([sec.knownBy, !!e, !!a])); clean(e.reason);
  assert.ok(npc(s, sec.knownBy[0]).knownSecrets.some((k) => k.id === sec.id));
});

test('Kinder und Jugendliche nehmen nie etwas, und niemand verkauft ihnen etwas', () => {
  const { s, mara, ilka } = scene(); at(ilka, 'social', 400, 300);
  ilka.rausch.lager.mondtau = 5; mara.rausch.lager.kraut = 5;
  const kid = npc(s, 'Selin'); kid.age = 10; const teen = npc(s, 'Otto'); teen.age = 16;
  for (const k of [kid, teen]) { at(k, 'relax', 700, 400); at(mara, 'relax', 705, 400); k.money = 100; k.feelings.trauer = 100; k.rausch.haltung = { wein: 1, kraut: 1, mondtau: 1 }; k.rausch.sucht.wein = 0.9; }
  hours(s, 200);
  for (const k of [kid, teen]) { assert.ok(IDS.every((m) => !k.rausch.erstes[m] && k.rausch.pegel[m] === 0 && k.rausch.vorrat[m] === 0), k.name); assert.equal(k.money, 100); }
  assert.equal(rauschBias(s, kid, 'social'), 0); assert.equal(rauschLeistung(kid), 1);
  assert.deepEqual(describeRausch(s, kid), ['Kinder und Jugendliche nehmen nie etwas.']);
});

test('Herstellung: wer kann und Geldnot oder Neugier hat, fängt von selbst an (Ereignis, Urheber, Grund); Mondtau beginnt als Geheimnis', () => {
  const { s, ilka, mara } = scene(); s.t = 70 * DAY;
  for (const n of s.npcs) { n.hobbies = {}; n.rausch.herstellt = {}; n.money = 200; }
  ilka.hobbies.gaertnern = { tries: 20, liking: 60, skill: 60, xp: 0, last: null, first: null }; ilka.money = 15; ilka.lastActionEvent = s.events[0].id;
  for (let d = 0; d < 400 && !ilka.rausch.herstellt.mondtau; d++) { s.t += DAY; herstellungDaily(s); }
  const ev = s.events.find((e) => e.type === 'rausch-herstellung' && /Mondtau/.test(e.text)) ?? s.events.find((e) => e.type === 'rausch-herstellung');
  assert.ok(ev && ev.actor === 'Ilka' && /knapp bei Kasse/.test(ev.reason) && ev.cause === s.events[0].id, JSON.stringify(ev)); clean(ev.reason); clean(ev.text);
  assert.ok(Object.keys(ilka.rausch.herstellt).length >= 1 && Object.values(ilka.rausch.lager).some((v) => v >= 2));
  assert.ok(mara.rausch.lager.kraut === 0 && !types(s).some((t, i) => t === 'rausch-herstellung' && s.events[i].actor === 'Mara'), 'ohne Können und Motiv keine Herstellung');
  if (ilka.rausch.herstellt.mondtau) assert.ok(ilka.secrets.every((x) => x.kind === 'rausch'));
});

test('Verkauf zwischen Bewohnern: echtes Geld wechselt den Besitzer (kein Geld nach draußen), Vorrat wandert; Mondtau-Verkauf hat Zeugen und kann gegen die Regel verstoßen', () => {
  const { s, mara, ilka, otto } = scene(); at(ilka, 'relax', 700, 400); at(mara, 'relax', 710, 400); at(otto, 'relax', 720, 405);
  ilka.rausch.lager.mondtau = 4; ilka.rausch.herstellt.mondtau = { seit: s.t, event: null, motiv: 'geld' };
  s.recht.rules.push({ id: ++s.recht.seq, kind: 'kein-mondtau', since: s.t, by: 'Otto', votes: '3:1', eventId: null, active: true, calledBy: 'Otto', proposalId: 0 });
  const before = total(s), ext = s.econStats.external, ilkaGeld = ilka.money, maraGeld = mara.money;
  kaufen(s, mara, mara.rausch, 'mondtau', ilka);
  assert.equal(total(s), before); assert.equal(s.econStats.external, ext, 'nur zwischen Bewohnern');
  assert.equal(ilka.money, ilkaGeld + 2 * MITTEL.mondtau.preis); assert.equal(mara.money, maraGeld - 2 * MITTEL.mondtau.preis);
  assert.equal(ilka.rausch.lager.mondtau, 2); assert.equal(mara.rausch.vorrat.mondtau, 2);
  assert.ok(ilka.rausch.kennt.Mara && ilka.rausch.kennt.Otto, 'Käuferin und Zeuge wissen es');
  assert.equal(countOf(otto, 'mondtau'), 1, 'Otto merkt es sich');
  const c = s.recht.cases.find((x) => x.kind === 'kein-mondtau'); assert.ok(c && c.offender === 'Ilka' && c.witnesses.includes('Otto'), 'Verstoß mit Zeugen'); clean(findEvent(s, c.eventId).reason);
  mara.money = 3; ilka.money = 10; assert.equal(lust(s, mara, mara.rausch, 'kraut', 20), null);
});
const countOf = (n, key) => (n.recht?.log?.[key] ?? []).length;

test('Das Dorf redet: Zeugen merken es sich, urteilen und erzählen weiter (Ruf sinkt); Wein in Maßen bleibt unbeachtet', () => {
  const { s, mara, otto, jonas } = scene(); at(mara, 'relax', 700, 400); at(otto, 'relax', 710, 400); at(jonas, 'relax', 715, 405);
  bond(otto, jonas, { affection: 60, trust: 90 }); otto.attitudes.tratsch = 100;
  mara.rausch.pegel.kraut = 0.8;
  const w = zeugen(s, mara, 'wein', null, false); assert.equal(w.length, 2); assert.ok(!otto.mem.episodes.some((e) => e.kind === 'rausch'), 'Wein in Maßen: kein Urteil');
  mara.rausch.kennt = {};
  for (let i = 0; i < 60; i++) { mara.rausch.kennt = {}; zeugen(s, mara, 'kraut', s.events[0].id, true); }
  assert.ok(otto.mem.episodes.some((e) => e.kind === 'rausch' && e.dim === 'verlaesslich' && e.feeling < 0), 'Urteil wird erinnert');
  assert.ok(s.rauschStats.weitererzaehlt >= 1 && s.ruf.Mara.verlaesslich < 0, `Ruf sinkt: ${s.ruf.Mara.verlaesslich}`);
  assert.ok(mara.rausch.kennt.Otto && mara.rausch.kennt.Jonas);
});

test('Dorfregeln: zwei neue Regelarten; wer vom Lärm geweckt wird oder Mondtau erlebt, schlägt sie vor; Verstoß braucht Zeugen; nachts trinkt am Marktplatz nur, wer sich nicht daran hält', () => {
  for (const k of ['kein-mondtau', 'platz-trunk']) { const d = RULE_KINDS[k]; assert.ok(d.beschluss.length > 10 && d.need >= 1 && d.att.length === 2 && d.sanction === 'busse'); clean(d.beschluss); clean(d.why(3)); }
  const { s, mara, otto, ilka, jonas } = scene();
  for (const [kind, log] of [['kein-mondtau', 'mondtau'], ['platz-trunk', 'rauschlaerm']]) {
    for (const n of s.npcs) n.recht.log = {};
    for (let i = 0; i < RULE_KINDS[kind].need; i++) note(otto, log, s.t - i * DAY, null);
    const w = proposalWish(s, otto); assert.ok(w && w.kind === kind, `${kind}: ${JSON.stringify(w)}`); clean(w.reason);
  }
  // Verstoß: nachts am Marktplatz berauscht; ohne Zeugen oder Geschädigte kein Fall, mit Schläfer in Hörweite ein Fall
  s.t = 66 * DAY + 23 * 60; at(ilka, 'social', 470, 295); mara.action = 'sleep'; Object.assign(mara, { x: 480, y: 300 });
  s.recht.rules.push({ id: ++s.recht.seq, kind: 'platz-trunk', since: s.t, by: 'Otto', votes: '3:1', eventId: null, active: true, calledBy: 'Otto', proposalId: 0 });
  laerm(s, ilka, 0.5);
  const c = s.recht.cases.find((x) => x.kind === 'platz-trunk'); assert.ok(c && c.offender === 'Ilka' && c.harmed === 'Mara', 'Schläfer wurde geweckt');
  assert.equal(countOf(mara, 'rauschlaerm'), 1); assert.equal(countOf(ilka, 'trunkenheit'), 1);
  // die Regel bremst, wer sich daran hält
  jonas.attitudes.arbeit = 100; at(jonas, 'social', 470, 295); jonas.rausch.haltung.wein = 1; jonas.rausch.sucht.wein = 0.4;
  const nachts = lust(s, jonas, jonas.rausch, 'wein', 23).d; s.recht.rules.at(-1).active = false; const frei = lust(s, jonas, jonas.rausch, 'wein', 23).d;
  assert.ok(nachts < frei, `Regel bremst: ${nachts} gegen ${frei}`); assert.ok(activeRules(s).length === 0);
});

test('Sorge ansprechen: eigener Gesprächsstoff (talk.js bleibt unberührt); wer es merkt und mag, spricht an; das weckt Einsicht; ein Genesener wirkt stärker; wer etwas zu verbergen hat, lügt womöglich', () => {
  const { s, mara, otto, jonas } = scene(); at(mara, 'social', 400, 300); at(otto, 'social', 410, 300); at(jonas, 'social', 405, 300);
  const r = mara.rausch; r.sucht.kraut = 0.6; bond(otto, mara, { affection: 60 }); bond(jonas, mara, { affection: 60 });
  assert.equal(sorgeGrund(s, otto, mara), null, 'Otto hat nichts bemerkt');
  r.kennt.Otto = { t: s.t, mittel: 'kraut' }; r.kennt.Jonas = { t: s.t, mittel: 'kraut' };
  const g = sorgeGrund(s, otto, mara); assert.ok(g && g.m === 'kraut');
  const sc = {}; for (const k of ['ueberzeugen', 'spott', 'plaudern']) sc[k] = 0; extraScores(s, otto, mara, sc); assert.ok(sc.ueberzeugen >= 0.6);
  const ch = extraChoice(s, otto, mara, 'ueberzeugen'); assert.ok(ch && ch.topic.kind === 'sorge' && isExtra(ch.topic) && /Sorgen/.test(ch.reason)); clean(ch.reason);
  const phr = rauschAlt(s, otto, mara, ch.topic); assert.ok(phr.includes('Mara') && /Kraut/.test(phr)); clean(phr);
  assert.equal(extraChoice(s, otto, mara, 'klagen')?.topic?.kind === 'sorge', false);
  const gesprEv = s.nextEventId; s.events.push({ id: gesprEv, t: s.t, type: 'gespraech', actor: 'Otto', reason: 'x', text: 'x', cause: null, about: 'Mara' }); s.nextEventId++;
  const rec = { event: gesprEv, turns: [{ speaker: 'Otto', listener: 'Mara', intent: 'ueberzeugen', topic: ch.topic, text: phr, reason: ch.reason }] };
  afterRausch(s, rec);
  const ev = s.events.find((e) => e.type === 'sorge'); assert.ok(ev && ev.actor === 'Otto' && ev.about === 'Mara' && ev.cause === gesprEv); clean(ev.reason); clean(ev.text);
  assert.ok(r.einsicht > 0.1 && mara.mem.episodes.some((e) => e.kind === 'rausch' && e.event === ev.id), 'Einsicht wächst'); assert.equal(sorgeGrund(s, otto, mara), null, 'nicht gleich nochmal');
  const e1 = r.einsicht; r.einsicht = 0; jonas.rausch.frei.push({ mittel: 'kraut', t: s.t });
  afterRausch(s, { event: gesprEv, turns: [{ speaker: 'Jonas', listener: 'Mara', intent: 'ueberzeugen', topic: ch.topic }] });
  assert.ok(r.einsicht > e1 * 1.2, 'ein Genesener erreicht mehr');
  // Lüge: wer ein Geheimnis um den eigenen Rausch hat und sich schämt, weicht aus
  const { s: s2, mara: m2, otto: o2 } = scene(); m2.rausch.sucht.kraut = 0.6; m2.feelings.trauer = 100; bond(o2, m2, { affection: 60, trust: 30 });
  m2.secrets.push({ id: 'Mara-1', owner: 'Mara', kind: 'rausch', about: null, fact: 'Mara kommt vom Kraut nicht los', t: s2.t, eventId: null, knownBy: [], weight: 0.6, via: {}, leaked: [], verratEvents: [] });
  const rec2 = { event: null, turns: [{ speaker: 'Otto', listener: 'Mara', intent: 'ueberzeugen', topic: { kind: 'sorge', m: 'kraut' } }] };
  afterRausch(s2, rec2);
  assert.ok(m2.lies.some((l) => l.kind === 'konsum' && l.to === 'Otto') && rec2.turns.length === 2 && /kaum/.test(rec2.turns[1].text), 'Mara lügt');
});

test('Begleitung: ein Freund begleitet jemanden durch den Entzug (Ereignis), Besuche vertiefen die Beziehung, am Ende endet die Begleitung', () => {
  const { s, mara, otto, jonas } = scene(); at(mara, 'social', 400, 300); at(otto, 'social', 410, 300); bond(otto, mara, { affection: 60, trust: 50 }); getRelation(jonas.rel, 'Mara').affection = 0;
  const r = mara.rausch; r.entzug = { mittel: 'mondtau', seit: s.t, schwere: 0.6, tage: 5, event: s.events[0].id, jetzt: 0.6 }; r.kennt.Otto = { t: s.t, mittel: 'mondtau' };
  for (let d = 0; d < 30 && !r.begleiter; d++) begleitungDaily(s);
  assert.equal(r.begleiter, 'Otto'); assert.equal(otto.rausch.begleitet, 'Mara');
  const ev = s.events.find((e) => e.type === 'sorge' && /begleitet/.test(e.text)); assert.ok(ev && ev.actor === 'Otto' && ev.about === 'Mara' && ev.cause === s.events[0].id); clean(ev.reason);
  const aff = peekRelation(mara.rel, 'Otto').affection; begleitenStunde(s, mara, r);
  assert.ok(peekRelation(mara.rel, 'Otto').affection > aff && s.rauschStats.besuch === 1);
  mara.action = 'wander'; at(otto, 'social', 400, 300); const bias = rauschBias(s, otto, 'social'); at(mara, 'social', 400, 300); assert.ok(rauschBias(s, otto, 'social') >= bias + 0.2, 'der Begleiter sucht die Nähe ' + JSON.stringify([bias, rauschBias(s, otto, 'social'), otto.action, mara.action, mara.arrived]));
  r.entzug = null; begleitungDaily(s); assert.equal(r.begleiter, null); assert.equal(otto.rausch.begleitet, null);
});

test('Anzeige in Worten: Inspektor, Lebensgeschichte, Bericht', () => {
  const { s, ilka, mara } = scene();
  assert.ok(describeRausch(s, mara)[0].startsWith('Haltung:') && describeRausch(s, mara).at(-1) === 'Hat bisher nichts genommen.');
  const r = ilka.rausch; r.erstes.mondtau = s.t - DAY; r.letzte.mondtau = s.t - DAY; r.sucht.mondtau = 0.6; r.gewoehnung.mondtau = 0.5; r.einsicht = 0.6; r.herstellt.mondtau = { seit: s.t }; r.lager.mondtau = 3;
  r.entzug = { mittel: 'mondtau', seit: s.t, schwere: 0.5, tage: 4, event: null, jetzt: 0.5 }; r.begleiter = 'Otto';
  const lines = describeRausch(s, ilka).join(' | ');
  for (const w of ['Mondtau: deutlich gewöhnt, abhängig', 'Im Entzug von Mondtau', 'begleitet von Otto', 'will aufhören', 'Stellt Mondtau her']) assert.ok(lines.includes(w), `${w} in ${lines}`);
  clean(lines);
  r.sauber = { mittel: 'mondtau', seit: s.t, tage: 22, frei: true }; r.entzug = null; r.frei.push({ mittel: 'mondtau', t: s.t });
  assert.ok(biography(s, ilka).lines.some((l) => /frei von Mondtau/.test(l)), 'Lebensgeschichte'); clean(biography(s, ilka).lines.join(' '));
  const bericht = rauschBericht(s); assert.ok(bericht.length >= 5 && bericht.every((l) => typeof l === 'string')); clean(bericht.join(' '));
});

test('Du als Bewohner: Wein am Marktplatz kostet Geld und wirkt auf deine Bedürfnisse, am nächsten Morgen ein Kater; Mondtau nur von einem Verkäufer in der Nähe; Besucher können nicht', () => {
  const { s, ilka } = scene(); assert.equal(duDrink(s, 'wein').ok, false);
  assert.ok(becomeResident(s).ok); const d = s.du; d.money = 30; d.needs = { hunger: 70, energy: 70, social: 40, fun: 40 };
  s.player.x = 10; s.player.y = 10; assert.equal(duDrink(s, 'wein').ok, false, 'nicht am Verkaufsort');
  s.player.x = PLACES.platz.x + 100; s.player.y = PLACES.platz.y + 70;
  const ext = s.econStats.external, r = duDrink(s, 'wein'); assert.ok(r.ok, r.text);
  assert.equal(d.money, 30 - MITTEL.wein.preis); assert.equal(s.econStats.external - ext, -MITTEL.wein.preis);
  assert.ok(d.needs.fun > 40 && d.needs.social > 40 && d.needs.energy < 70);
  assert.equal(duDrink(s, 'wein').ok, false, 'nicht gleich nochmal');
  assert.equal(duDrink(s, 'mondtau').ok, false);
  at(ilka, 'social', s.player.x + 10, s.player.y); ilka.rausch.lager.mondtau = 2; s.t += 200;
  const e0 = d.needs.energy; assert.ok(duDrink(s, 'mondtau').ok); assert.equal(ilka.rausch.lager.mondtau, 1); assert.ok(d.money < 30 - MITTEL.wein.preis && ilka.money > 60);
  const fun = d.needs.fun; s.t = d.rausch.morgen; stepRausch(s); assert.ok(d.needs.fun < fun && d.needs.energy < e0, 'Kater am Morgen'); assert.ok(types(s).includes('rausch'));
});

test('Schalter: mit settings.rausch = false läuft nichts davon (keine Ereignisse, keine Zähler, kein Rausch, kein Verlangen in den Nutzenwerten)', () => {
  assert.equal(rauschAn(createState(1)), true);
  const s = createState(2); s.settings.rausch = false;
  advance(s, 70 * DAY);
  assert.ok(!s.events.some((e) => /^(rausch|kater|sucht|entzug|rueckfall|sorge)/.test(e.type)), 'keine Ereignisse');
  assert.deepEqual(s.rauschStats, {}); assert.ok(s.npcs.every((n) => !n.rausch || IDS.every((m) => n.rausch.pegel[m] === 0 && n.rausch.sucht[m] === 0 && !n.rausch.erstes[m]))); // (wer erst während des Laufs zuzieht oder geboren wird, hat ohne Schalter gar keinen Rauschzustand)
  const snap = JSON.stringify(s);
  const n = s.npcs[0]; n.rausch.sucht.wein = 0.9; n.rausch.kater = { s: 1, bis: s.t + 99999, da: true, stoff: 'wein' }; assert.equal(rauschBias(s, n, 'work'), 0); assert.equal(describeRausch(s, n)[0], 'Rauschmittel sind im Dorf abgeschaltet.');
  const t = createState(2); t.settings.rausch = false; advance(t, 70 * DAY); assert.equal(JSON.stringify(t), snap, 'deterministisch');
});

test('Speichern: Fassung 18, Rundreise läuft gleich weiter (mit Rausch mittendrin), ein alter Stand (Fassung 16) bekommt Standardwerte', () => {
  assert.ok(SAVE_VERSION >= 19);
  const s = createState(5); advance(s, 20 * DAY); s.npcs[0].rausch.sucht.wein = 0.3; s.npcs[0].rausch.pegel.wein = 0.5;
  const back = deserialize(serialize(s)); advance(s, 8 * DAY); advance(back, 8 * DAY);
  assert.equal(JSON.stringify(back), JSON.stringify(s), 'Rundreise');
  const old = JSON.parse(serialize(createState(4))); old.version = 16; delete old.state.settings; delete old.state.rauschStats; for (const n of old.state.npcs) delete n.rausch;
  const loaded = deserialize(JSON.stringify(old));
  assert.equal(loaded.settings.rausch, true); assert.deepEqual(loaded.rauschStats, {});
  for (const n of loaded.npcs) { assert.ok(n.rausch.neigung >= 0 && n.rausch.entzug === null && abhaengig(n) === null && gesamt(n) === 0, n.name); initRauschVillager(n); }
  advance(loaded, 5 * DAY);
  assert.throws(() => deserialize(JSON.stringify({ format: SAVE_FORMAT, version: SAVE_VERSION + 1, state: {} })), /neueren/);
});

test('Begleitung: stirbt der Begleitete, wird begleitet beim Begleiter allein durch die Nachtschleife zurückgesetzt', () => {
  const { s } = scene(), otto = s.npcs.find((n) => n.name === 'Otto');
  otto.rausch.begleitet = 'Verstorbene'; begleitungDaily(s);
  assert.equal(otto.rausch.begleitet, null);
});
