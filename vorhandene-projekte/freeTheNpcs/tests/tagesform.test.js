import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { initWetter, WETTER, MAX_LAUF, SCHLECHT, GUT, wetterDaily, formDaily, formScores, formHour, formLeistung, formText, aussenFaktor, schlechterTag } from '../src/core/tagesform.js';
import { m2Leistung } from '../src/core/menschlich2.js';
import { launeDaily, launeScores, launeStunde } from '../src/core/laune.js';
import { m2Choice, m2Alt, afterM2, m2Scores } from '../src/core/talk-mensch2.js';
import { serialize, deserialize, SAVE_VERSION } from '../src/core/save.js';
import { emit, causeChain, findEvent, URHEBER_NATUR } from '../src/core/events.js';
import { mx } from '../src/core/m2-basis.js';
import { rnd } from '../src/core/rng.js';
import { runAll, kennzahlen, DAY } from './helpers.js';

const GENDERED = [' ihn', ' sie ', ' ihr', ' sein', ' er ', ' ihm'];
const clean = (text) => { for (const g of GENDERED) assert.ok(!` ${text} `.includes(g), `Pronomen "${g}" in: ${text}`); };
const npc = (s, name) => s.npcs.find((n) => n.name === name);
const frei = (n) => { n.marotten = []; n.peinlich = null; n.langeweile = 0; };

test('Das Wetter gehört der Natur: Ereignis nur beim Wechsel, mit Urheber Natur und Grund', () => {
  const s = createState(2);
  assert.ok(WETTER.includes(s.wetter.art) && s.wetter.seit === s.t);
  let wechsel = 0;
  for (let i = 0; i < 40; i++) {
    const vor = s.wetter.art, n0 = s.events.length; s.t += DAY; wetterDaily(s);
    const neu = s.events.slice(n0).filter((e) => e.type === 'wetter');
    assert.equal(neu.length, vor === s.wetter.art ? 0 : 1);
    if (neu.length) { wechsel++; assert.equal(neu[0].actor, URHEBER_NATUR); assert.ok(neu[0].reason && neu[0].text.includes('Wetter')); clean(neu[0].text); }
  }
  assert.ok(wechsel >= 10 && wechsel < 40, `Wechsel ${wechsel}`);
});

test('Nach höchstens fünf Tagen wechselt das Wetter zwangsläufig', () => {
  const s = createState(3);
  for (let k = 0; k < 20; k++) { s.wetter = { art: 'regen', seit: s.t - MAX_LAUF * DAY }; wetterDaily(s); assert.notEqual(s.wetter.art, 'regen'); }
});

test('Die Tagesform entsteht aus Schlaf, Hunger, Gesundheit, Gefühl von gestern und Wetter; sie nennt ihre Gründe', () => {
  const s = createState(1), n = npc(s, 'Otto'); frei(n); n.m2.basis = 0;
  n.m2.schlaf = 3; n.needs.hunger = 10; n.gesund.krank = { art: 'Grippe', schwere: 2 }; n.m2.gefMax = { f: 'aerger', v: 80 }; s.wetter = { art: 'sturm', seit: s.t };
  formDaily(s, n);
  assert.ok(n.form.wert <= SCHLECHT && schlechterTag(n), `Form ${n.form.wert}`);
  assert.ok(n.form.gruende.length >= 2 && n.form.gruende.length <= 3 && n.form.gruende.includes('krank'));
  assert.ok(formText(n).startsWith('Heute nicht gut drauf: ') && formText(n).includes(n.form.gruende[0])); clean(formText(n));
  assert.ok(n.form.event != null && findEvent(s, n.form.event).type === 'tagesform' && findEvent(s, n.form.event).actor === 'Otto');
  const m = n.m2.schlecht; assert.equal(m, 1);
  n.gesund.krank = null; n.needs.hunger = 80; n.m2.schlaf = 9; n.m2.gefMax = null; n.lieblingswetter = 'sonnig'; n.wetterfuehlig = 1; s.wetter = { art: 'sonnig', seit: s.t }; n.m2.streu = 0.04;
  formDaily(s, n); assert.ok(n.form.wert >= GUT, `Form ${n.form.wert}`); assert.ok(formText(n).startsWith('Heute bestens in Form'));
});

test('Wetterfühligkeit und Lieblingswetter: dasselbe Wetter trifft die Bewohner verschieden', () => {
  const s = createState(1), a = npc(s, 'Mara'), b = npc(s, 'Jonas');
  a.wetterfuehlig = 1; b.wetterfuehlig = 0.1; a.lieblingswetter = b.lieblingswetter = 'sonnig'; frei(a); frei(b);
  assert.ok(aussenFaktor(a, 'regen') < aussenFaktor(b, 'regen') && aussenFaktor(b, 'regen') < 1 && aussenFaktor(a, 'sonnig') > 1);
  a.lieblingswetter = 'regen'; assert.ok(aussenFaktor(a, 'regen') > 0.85, 'Lieblingswetter Regen: kaum Wirkung'); a.lieblingswetter = 'sonnig';
  a.marotten = [{ id: 'regenfreund' }]; assert.ok(aussenFaktor(a, 'regen') > 0.85);
});

test('Regen und Sturm halten drinnen: Park und Marktplatz werden schwächer bewertet, Arbeit und Essen nicht', () => {
  const s = createState(1), n = npc(s, 'Selin'); frei(n); n.wetterfuehlig = 0.8; n.lieblingswetter = 'sonnig'; n.marotten = []; n.hobbyPick = null; n.form = { wert: 0, gruende: [] };
  const roh = () => ({ relax: 0.6, social: 0.5, work: 0.5, eat: 0.4, sleep: 0.1 });
  s.wetter = { art: 'sonnig', seit: 0 }; const sonne = roh(); formScores(s, n, sonne);
  s.wetter = { art: 'regen', seit: 0 }; const regen = roh(); formScores(s, n, regen);
  s.wetter = { art: 'sturm', seit: 0 }; const sturm = roh(); formScores(s, n, sturm);
  assert.ok(regen.relax < sonne.relax && regen.social < sonne.social && sturm.relax < regen.relax);
  assert.equal(regen.work, 0.5); assert.equal(regen.eat, 0.4); assert.equal(sturm.sleep, 0.1);
});

test('Schlechte Laune: weniger Gedränge, weniger Lust zur Arbeit, langsamer, gereizter im Gespräch (klagen, sticheln), weniger Lob', () => {
  const s = createState(1), n = npc(s, 'Mara'), o = npc(s, 'Otto'); frei(n); s.wetter = { art: 'bewoelkt', seit: 0 }; n.form = { wert: -0.6, gruende: ['Hunger'] }; o.arrived = true; o.action = 'social';
  const roh = { social: 0.6, relax: 0.5, work: 0.5 }; formScores(s, n, roh);
  assert.ok(roh.social < 0.5 && roh.work < 0.5 && roh.relax === 0.5);
  assert.equal(formLeistung(n), 0.9); n.form.wert = 0.5; assert.ok(formLeistung(n) > 1); n.form.wert = 0; assert.equal(formLeistung(n), 1);
  n.marotten = [{ id: 'ordentlich' }]; assert.ok(m2Leistung(n) > 1);
  const gut = { klagen: 0.1, spott: 0, kompliment: 0.5, plaudern: 0.3, entschuldigung: 0 }, schlecht = { ...gut };
  n.form = { wert: 0.1, gruende: [] }; m2Scores(s, n, o, gut); n.form = { wert: -0.6, gruende: [] }; m2Scores(s, n, o, schlecht);
  assert.ok(schlecht.klagen > gut.klagen + 0.1 && schlecht.kompliment < gut.kompliment && schlecht.spott > gut.spott);
});

test('Ein schlechter Tag ist in der Sprechblase sichtbar, einmal am Tag', () => {
  const s = createState(1), n = npc(s, 'Bertram'); n.form = { wert: -0.5, gruende: ['schlecht geschlafen', 'Regen'] }; n.action = 'work'; n.bubble = null;
  formHour(s, n); assert.match(n.bubble.txt, /nicht (gut drauf|mein Tag).*(schlecht geschlafen|Nacht war kurz|Regen)/); // Sprachkern: Wortlaut frei, Grund genannt
  n.bubble = null; formHour(s, n); assert.equal(n.bubble, null, 'nicht noch einmal am selben Tag');
});

test('Regen ist Gesprächsstoff (Wetter-Thema), ohne Pronomen', () => {
  const s = createState(1), a = npc(s, 'Jonas'), b = npc(s, 'Mara'); frei(a); a.wetterfuehlig = 0.9; s.wetter = { art: 'regen', seit: s.t - DAY };
  let topic = null; for (let i = 0; i < 60 && !topic; i++) { const c = m2Choice(s, a, b, 'plaudern'); if (c?.topic.kind === 'wetter') topic = c.topic; }
  assert.ok(topic && topic.art === 'regen');
  const text = m2Alt(s, a, b, topic); assert.ok(text.includes('Mara')); clean(text);
});

// ---------- Überraschung ----------
function launeBereit(s, n, grund) {
  frei(n); n.launeNext = 0; n.laune = null; n.launeLast = null; n.plan = null; n.invites = []; n.gesund.krank = null; s.t = 10 * DAY; // Tag 10 ist ein Donnerstag
  if (grund === 'langeweile') n.langeweile = 80;
  if (grund === 'traum') n.traum = { t: s.t - 300, text: 'Ich flog über Kleinfeld.', about: null, feeling: 'freude', told: [] };
  if (grund === 'topform') n.form = { wert: 0.7, gruende: [], event: emit(s, { type: 'tagesform', actor: n.name, reason: 'ist heute bestens in Form', text: `${n.name} hat einen richtig guten Tag` }) };
}
test('Laune: Anlass, Ereignis mit Grund und Ursachenkette, Erinnerung, Plan oder Tagesprogramm', () => {
  for (const grund of ['traum', 'langeweile', 'topform']) {
    const s = createState(4), n = npc(s, 'Bertram'); launeBereit(s, n, grund); n.w.social = 0.5;
    for (const o of s.npcs) if (o !== n) { const r = (n.rel[o.name] ??= { affection: 0, trust: 30, familiarity: 0, lastContact: null, since: null, milestones: [] }); r.affection = 30; r.familiarity = 30; }
    launeDaily(s, n);
    const ev = s.events.find((e) => e.type === 'laune' && e.actor === 'Bertram'); assert.ok(ev, grund);
    assert.ok(ev.reason.length > 10 && ev.cause != null && causeChain(s, ev.id).length >= 2, 'Ursachenkette'); clean(ev.reason); clean(ev.text);
    assert.equal(n.launeLast.grund, grund); assert.ok(n.launeNext > 10 + 13, 'nächste Laune erst in Wochen');
    assert.ok(n.mem.episodes.some((e) => e.kind === 'laune' && e.event === ev.id && e.text.includes('spontan')));
    assert.equal(n.launeLast.art, 'einladen', 'der Schüchterne lädt jemanden ein'); assert.equal(n.plan.kind, 'treffen'); assert.equal(n.plan.events[0].type, 'vorhaben');
    const v = s.events.find((e) => e.type === 'vorhaben' && e.actor === 'Bertram'); assert.equal(v.cause, ev.id);
    launeDaily(s, n); assert.equal(s.events.filter((e) => e.type === 'laune').length, 1, 'nur eine Laune auf einmal');
  }
});
test('Ohne echten Anlass gibt es keine Laune; der Fleißige nimmt sich einen Werktag frei; der Ausflug führt in den Park', () => {
  const s = createState(4), n = npc(s, 'Mara'); launeBereit(s, n, null); n.form = { wert: 0, gruende: [] }; n.traum = null; n.zwiespalt = undefined;
  launeDaily(s, n); assert.equal(n.laune, null, 'kein Anlass, keine Laune');
  launeBereit(s, n, 'langeweile'); n.money = 10; launeDaily(s, n);
  assert.equal(n.launeLast.art, 'freinehmen'); s.t = 10 * DAY + 10 * 60;
  const roh = { work: 0.9, relax: 0.1, social: 0.2 }; assert.ok(launeScores(s, n, roh) && roh.work < 0.1 && roh.relax > 0.5);
  const t = createState(5), o = npc(t, 'Selin'); launeBereit(t, o, 'traum'); o.w.work = 0.8; o.w.social = 1.2; o.money = 5;
  for (const x of t.npcs) if (x !== o) x.age = 8; // niemand zum Einladen
  launeDaily(t, o); assert.equal(o.launeLast.art, 'ausflug'); t.t += 10 * 60; const r2 = { relax: 0.1 }; assert.ok(launeScores(t, o, r2) && r2.relax > 0.5);
});
test('Andere bemerken die Laune und sind überrascht: ihre Vermutung gerät ins Wanken', () => {
  const s = createState(4), n = npc(s, 'Bertram'), z = npc(s, 'Otto'); launeBereit(s, n, 'traum'); launeDaily(s, n);
  n.arrived = true; n.action = 'relax'; z.arrived = true; z.action = 'relax'; z.x = n.x + 20; z.y = n.y; s.t += 7 * 60;
  z.vermutung.Bertram = { mag: 0.5, will: 'ruhe', sicher: 0.8, t: 0 };
  launeStunde(s, n);
  assert.equal(z.vermutung.Bertram.will, 'ueberraschung'); assert.ok(z.vermutung.Bertram.sicher < 0.6);
  assert.ok(z.mem.episodes.some((e) => e.kind === 'ueberraschung' && e.text.includes('Bertram'))); assert.ok(n.laune.gesehen && s.m2Stats.ueberrascht >= 1);
});
test('Auf Nachfrage erklärt die Person die Laune im Gespräch (Anlass im Text), einmal je Zuhörer', () => {
  const s = createState(4), n = npc(s, 'Bertram'), z = npc(s, 'Otto'); launeBereit(s, n, 'langeweile'); launeDaily(s, n);
  let topic = null; for (let i = 0; i < 80 && !topic; i++) { const c = m2Choice(s, n, z, 'plaudern'); if (c?.topic.kind === 'laune') topic = c.topic; }
  assert.ok(topic); const text = m2Alt(s, n, z, topic); assert.ok(text.includes('eintönig') && text.includes('Otto')); clean(text);
  afterM2(s, { event: null, who: ['Bertram', 'Otto'], turns: [{ speaker: 'Bertram', listener: 'Otto', intent: 'plaudern', topic }] });
  assert.deepEqual(n.launeLast.told, ['Otto']); for (let i = 0; i < 50; i++) assert.notEqual(m2Choice(s, n, z, 'plaudern')?.topic.kind, 'laune');
});

// ---------- Allgemeines ----------
test('Gleiche Startzahl, gleiches Wetter und gleiche Tagesform', () => {
  const x = createState(5), y = createState(5); advance(x, 12 * DAY); advance(y, 12 * DAY);
  assert.deepEqual(x.wetter, y.wetter); assert.deepEqual(x.m2Stats, y.m2Stats);
  assert.deepEqual(x.npcs.map((n) => [n.form, n.marotten, n.langeweile, n.launeNext]), y.npcs.map((n) => [n.form, n.marotten, n.langeweile, n.launeNext]));
});

test('Speichern und Laden: danach läuft alles identisch weiter; ein alter Stand (Fassung 16) lädt mit Standardwerten', () => {
  assert.ok(SAVE_VERSION >= 17);
  const s = createState(3); advance(s, 6 * DAY); const text = serialize(s), back = deserialize(text);
  assert.equal(JSON.stringify(back), JSON.stringify(s), 'Zustand ist reines JSON'); advance(s, 4 * DAY); advance(back, 4 * DAY);
  const proj = (x) => JSON.stringify([x.wetter, x.m2Stats, x.m2Cursor, x.m2rng, x.npcs.map((n) => [n.form, n.marotten, n.kenntMarotte, n.vermutung, n.langeweile, n.peinlich, n.laune, n.launeLast, n.missv, n.menschenkenntnis]), x.events.length]);
  assert.equal(proj(back), proj(s));
  const old = JSON.parse(serialize(createState(2))); old.version = 16;
  for (const k of ['wetter', 'm2Stats', 'm2Cursor', 'm2Stunde']) delete old.state[k];
  for (const n of old.state.npcs) for (const k of ['form', 'wetterfuehlig', 'lieblingswetter', 'marotten', 'kenntMarotte', 'vermutung', 'vermutRuf', 'menschenkenntnis', 'langeweile', 'peinlich', 'launeNext', 'laune', 'launeLast', 'missv', 'm2']) delete n[k];
  const l = deserialize(JSON.stringify(old));
  assert.ok(WETTER.includes(l.wetter.art)); assert.ok(l.npcs.every((n) => n.marotten.length >= 2 && n.marotten.length <= 3 && n.menschenkenntnis >= 0.1 && n.wetterfuehlig >= 0.1 && n.langeweile === 0 && n.peinlich === null && Object.keys(n.vermutung).length === 0 && n.laune === null));
  advance(l, 4 * DAY); assert.ok(l.m2Stats.wetterwechsel >= 1 && l.npcs.every((n) => n.form.t > 0));
});

test('Bilanz über sechs Startzahlen und 90 Tage: Wetter, Tagesform, Regen hält drinnen, Launen mit Ursache', () => {
  const states = runAll(90);
  let regenStd = 0, regenTage = 0, sonneStd = 0, sonneTage = 0, sturmStd = 0, sturmTage = 0;
  console.log('Wetter je Startzahl (Tage sonnig/bewölkt/Regen/Sturm/Nebel | längste Folge | Stunden draußen je Tag Sonne/Regen):', states.map((s) => `${WETTER.map((k) => s.m2Stats.tage[k] || 0).join('/')} | ${longest(s)} | ${(s.m2Stats.aussen.sonnig / s.m2Stats.tage.sonnig).toFixed(1)}/${(s.m2Stats.aussen.regen / s.m2Stats.tage.regen).toFixed(1)}`).join('  '));
  for (const s of states) {
    for (const k of WETTER) assert.ok((s.m2Stats.tage[k] || 0) >= 1, `Wetter ${k} fehlt`);
    assert.ok(longest(s) <= 6, `Wetter hält ${longest(s)} Tage`);
    const kz = kennzahlen(s.seed, 90); // Anzahl über den ganzen Lauf (Kennzahlen), Urheber und Grund an den behaltenen Ereignissen
    const ev = s.events.filter((e) => e.type === 'wetter'); assert.ok((kz.ev.wetter ?? 0) >= 20 && ev.every((e) => e.actor === URHEBER_NATUR && e.reason));
    regenStd += s.m2Stats.aussen.regen; regenTage += s.m2Stats.tage.regen; sonneStd += s.m2Stats.aussen.sonnig; sonneTage += s.m2Stats.tage.sonnig;
    sturmStd += s.m2Stats.aussen.sturm || 0; sturmTage += s.m2Stats.tage.sturm;
    for (const n of s.npcs.filter((x) => x.m2?.tage >= 40)) { const p = n.m2.schlecht / n.m2.tage; assert.ok(p >= 0.03 && p <= 0.4, `${n.name}: ${(p * 100).toFixed(0)} % schlechte Tage`); }
    const lau = s.events.filter((e) => e.type === 'laune'), lz = kz.ev.laune ?? 0; assert.ok(lz >= 4 && lz <= 40, `Launen ${lz}`); // gemessen (BREIT, 90 Tage): 22 bis 28 je Dorf
    for (const e of lau) { assert.ok(e.cause != null && findEvent(s, e.cause), 'Ursache'); assert.ok(e.reason); clean(e.text); clean(e.reason); }
  }
  assert.ok(sturmStd / sturmTage < 0.85 * (sonneStd / sonneTage), 'Sturm: deutlich weniger draußen als bei Sonne');
  assert.ok(regenStd / regenTage < 0.95 * (sonneStd / sonneTage), `draußen bei Regen ${(regenStd / regenTage).toFixed(1)} h, bei Sonne ${(sonneStd / sonneTage).toFixed(1)} h je Tag`);
  const gute = states.reduce((a, s) => a + (s.m2Stats.guteTage || 0), 0), schlechte = states.reduce((a, s) => a + (s.m2Stats.schlechteTage || 0), 0);
  assert.ok(gute > 100 && schlechte > 100, `gute ${gute}, schlechte ${schlechte}`);
});
function longest(s) { // längste Folge gleichen Wetters aus den Wechselereignissen (Tage)
  const t = s.events.filter((e) => e.type === 'wetter').map((e) => e.t); let max = 0, last = s.events[0]?.id > 1 ? (t[0] ?? s.t) : 0; // ist der Anfang des Protokolls (Deckel 2000) schon weg, zählt erst ab dem ersten erhaltenen Wechsel
  for (const x of [...t, s.t]) { max = Math.max(max, Math.round((x - last) / DAY)); last = x; }
  return max;
}

test('mx verschachtelt: der innere Zug ist vom äußeren verschieden, der Hauptstrom bleibt, gleicher Start gibt gleichen Verlauf', () => {
  const zug = () => { const s = createState(7), haupt = s.rng; const r = mx(s, () => { const a = rnd(s, 0, 1), i = mx(s, () => rnd(s, 0, 1)), b = rnd(s, 0, 1); return [a, i, b]; }); return { r, haupt, danach: s.rng }; };
  const { r: [a, i, b], haupt, danach } = zug();
  assert.ok(a !== i && i !== b && a !== b, `gleiche Würfe: ${[a, i, b]}`);
  assert.equal(haupt, danach, 'Hauptstrom unberührt');
  assert.deepEqual(zug().r, [a, i, b]);
  const s1 = createState(7), s2 = createState(7); // zwei getrennte Aufrufe ziehen im selben Strom weiter
  assert.deepEqual([mx(s1, () => rnd(s1, 0, 1)), mx(s1, () => rnd(s1, 0, 1))], mx(s2, () => [rnd(s2, 0, 1), rnd(s2, 0, 1)]));
});

test('initWetter zählt Wetter-Tage nur beim ersten Anlegen, nicht bei jedem weiteren Aufruf', () => {
  const s = createState(4), vor = JSON.stringify(s.m2Stats.tage);
  initWetter(s); initWetter(s);
  assert.equal(JSON.stringify(s.m2Stats.tage), vor);
  assert.equal(Object.values(s.m2Stats.tage).reduce((a, b) => a + b, 0), 1);
});
