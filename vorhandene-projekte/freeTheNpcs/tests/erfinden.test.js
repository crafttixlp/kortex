// Erfinden aus Bausteinen: Schalter aus = bitgleich, mit 'an' entstehen Erfindungen mit gültiger Form, Erfinder, Grund und Ereignis,
// sie werden ausgeübt, weitergegeben, verbessert oder aufgegeben; der Hauptzufallsstrom bleibt unberührt.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createState, advance } from '../src/core/sim.js';
import { serialize, deserialize } from '../src/core/save.js';
import { pruefeErfindung } from '../src/core/erfindung-form.js';
import { activity } from '../src/core/hobbies.js';
import { BAUSTEINE, kombinationen, erfinde, nimmErfindung, uebeErfindung, erfindenDaily, describeErfindungen, erfindungBericht, findeErfindung, kernVon, ERF_DECKEL } from '../src/core/erfinden.js';

const DAY = 1440;
const hash = (s) => crypto.createHash('sha1').update(JSON.stringify(s)).digest('hex');
const PRONOMEN = /(^| )(er|sie|ihn|ihm|ihr|sein|seine|seinen|seinem|ihre|ihren|ihrem)( |$)/i;
const an = (seed) => { const s = createState(seed); s.settings.erfinden = 'an'; return s; };

test("Schalter aus (ohne Angabe oder 'aus') ist bitgleich: kein Feld, kein Ereignis, kein Zufall", () => {
  const ohne = createState(1), aus = createState(1); aus.settings.erfinden = 'aus';
  for (const s of [ohne, aus]) advance(s, 20 * DAY);
  delete aus.settings.erfinden;
  assert.equal(hash(aus), hash(ohne));
  assert.equal(ohne.erfindungen, undefined);
  assert.ok(ohne.npcs.every((n) => n.erfinden === undefined));
  assert.ok(!ohne.events.some((e) => e.type.startsWith('erfindung')));
});

test('Der Hauptzufallsstrom bleibt gleich: ein Tag mit an und aus, und Erfinden selbst zieht nur aus dem eigenen Strom', () => {
  const a = an(2), b = createState(2);
  advance(a, DAY); advance(b, DAY);
  assert.equal(a.rng, b.rng);
  const n = a.npcs.find((x) => x.name === 'Selin'), vorher = a.rng, xvorher = a.xrng;
  const erf = erfinde(a, n, 'ist neugierig');
  assert.ok(erf, 'eine Erfindung entsteht');
  erfindenDaily(a);
  assert.equal(a.rng, vorher, 'state.rng unberührt');
  assert.notEqual(a.xrng, xvorher, 'der Zufall kam aus dem eigenen Strom');
});

test('Baukasten: genug Bausteine, mehrere hundert gültige Kombinationen, eindeutige Namen, Verben ohne Pronomen', () => {
  assert.ok(BAUSTEINE.stoffe.length >= 12, 'Stoffe');
  assert.ok(BAUSTEINE.griffe.filter((g) => g.mit).length >= 12, 'Handgriffe');
  assert.ok(BAUSTEINE.anlaesse.length >= 8 && BAUSTEINE.orte.length >= 4);
  const k = kombinationen();
  assert.ok(k.length >= 300, `Kombinationen: ${k.length}`);
  assert.ok(new Set(k.map((x) => x.name)).size >= 300, 'verschiedene Namen');
  for (const x of k) {
    const p = pruefeErfindung(x);
    assert.ok(p.ok, `${x.name}: ${p.fehler}`);
    assert.ok(!PRONOMEN.test(x.verb), x.verb);
    assert.ok(x.teile.length >= 2 && x.teile.length <= 3, `${x.name}: ${x.teile}`);
  }
  for (const art of ['hobby', 'rezept', 'brauch', 'spiel', 'handwerk']) assert.ok(k.some((x) => x.art === art), art);
});

test("Mit 'an': in 30 Tagen je Startzahl mindestens 2 Erfindungen, nach 60 Tagen ausgeübt und weitergegeben", () => {
  let geteilt = 0;
  for (const seed of [1, 2, 3]) {
    const s = an(seed);
    advance(s, 30 * DAY);
    const l = s.erfindungen;
    assert.ok(l.length >= 2, `Startzahl ${seed}: ${l.length} Erfindungen`);
    assert.ok(erfindungBericht(s).proWoche <= 4, 'höchstens etwa 4 je Woche');
    assert.equal(new Set(l.map((e) => e.name.toLowerCase())).size, l.length, 'Namen eindeutig');
    for (const e of l) {
      assert.ok(pruefeErfindung(e).ok, `${e.name}: Form`);
      assert.ok(!PRONOMEN.test(e.verb), e.verb);
      assert.equal(e.quelle, 'bausteine');
      assert.ok(e.erfinder && e.grund && e.kenner.includes(e.erfinder));
      const ev = s.events.find((x) => x.id === e.ereignis);
      assert.ok(ev && ev.type === 'erfindung' && ev.actor === e.erfinder && ev.reason, `${e.name}: Ereignis`);
    }
    // keine Erfindung von Kindern
    for (const e of l) { const n = s.npcs.find((x) => x.name === e.erfinder); if (n) assert.ok((n.age ?? 30) >= 14); }
    advance(s, 30 * DAY);
    geteilt += s.erfindungen.filter((e) => e.uebungen > 0 && e.kenner.some((k) => k !== e.erfinder && s.npcs.find((n) => n.name === k)?.erfinden?.kann?.[e.id]?.tries > 0)).length;
    assert.ok(s.events.some((e) => e.type === 'erfindung-gelernt' && e.actor && e.reason && e.about));
  }
  assert.ok(geteilt >= 1, `ausgeübt und von anderen gelernt und geübt: ${geteilt}`);
});

test('nimmErfindung: prüft fremde Erfindungen, nimmt Gültiges auf und lehnt Ungültiges ab', () => {
  const s = an(4), n = s.npcs[0];
  const gut = { art: 'spiel', name: 'Floßrennen', verb: 'lässt Flöße um die Wette treiben', ort: 'relax', solo: false, wirkung: { fun: 18, social: 5 }, ware: null, grund: 'hatte Lust auf ein Rennen' };
  assert.equal(nimmErfindung(createState(4), n, gut, { quelle: 'modell' }).ok, false, 'Schalter aus: nichts');
  assert.equal(nimmErfindung(s, n, { ...gut, art: 'zauber' }, { quelle: 'modell' }).ok, false);
  assert.equal(nimmErfindung(s, n, { ...gut, verb: 'baut seine Flöße' }, { quelle: 'modell' }).ok, false);
  assert.equal(nimmErfindung(s, n, { ...gut, wirkung: { fun: -2 } }, { quelle: 'modell' }).ok, false);
  assert.equal(nimmErfindung(s, n, { ...gut, name: 'Angeln' }, { quelle: 'modell' }).ok, false, 'Name eines Hobbys');
  assert.equal(s.erfindungen, undefined, 'Ungültiges hinterlässt nichts');
  const r = nimmErfindung(s, n, gut, { quelle: 'modell', teile: ['holz'] });
  assert.ok(r.ok);
  assert.equal(r.erf.erfinder, n.name); assert.deepEqual(r.erf.kenner, [n.name]);
  assert.ok(s.events.some((e) => e.type === 'erfindung' && e.actor === n.name && e.reason === gut.grund));
  assert.ok(n.mem.episodes.some((e) => e.kind === 'erfindung'));
  assert.equal(activity(r.erf.id).label, 'Floßrennen', 'als Tätigkeit bekannt');
  const dup = nimmErfindung(s, s.npcs[1], { ...gut, name: 'floßrennen' }, { quelle: 'modell' });
  assert.ok(!dup.ok && dup.fehler.includes('name vergeben'));
});

test('Ausüben, verbessern, aufgeben und vergessen', () => {
  const s = an(5), n = s.npcs.find((x) => x.name === 'Mara');
  for (const o of s.npcs) if (o !== n) { o.x = n.x + 400; o.y = n.y; } // niemand schaut zu
  const erf = erfinde(s, n, 'langweilte sich'), a = activity(erf.id), r = n.erfinden.kann[erf.id];
  const vorher = { ...erf.wirkung }, fun = (n.needs.fun = 20);
  uebeErfindung(s, n, a, 1);
  assert.equal(r.tries, 1); assert.ok(r.skill > 0);
  assert.ok(n.needs.fun > fun, 'tut gut');
  r.tries = 5; r.liking = 70; r.skill = 40;
  for (let i = 0; i < 60 && !erf.verbessert; i++) { s.t += 3 * DAY; uebeErfindung(s, n, a, 1); }
  assert.ok(erf.verbessert >= 1, 'verbessert');
  const diff = Object.keys(vorher).map((k) => erf.wirkung[k] - vorher[k]).filter((d) => d !== 0);
  assert.ok(diff.length === 1 && diff[0] >= 1 && diff[0] <= 3, `Änderung ${diff}`);
  assert.ok(pruefeErfindung(erf).ok, 'bleibt in der Form');
  assert.ok(s.events.some((e) => e.type === 'erfindung-verbessert' && e.actor === n.name));
  r.liking = -40; s.t += DAY; uebeErfindung(s, n, a, 1);
  assert.ok(r.aufgegeben, 'aufgegeben');
  assert.ok(erf.vergessen, 'kennt niemand mehr gern: vergessen');
  assert.ok(findeErfindung(s, erf.id), 'bleibt gespeichert');
  assert.ok(describeErfindungen(s, n).some((x) => x.includes(erf.name)));
});

test('Spielstand: Erfindungen bleiben erhalten und sind nach dem Laden wieder Tätigkeiten', () => {
  const s = an(6), n = s.npcs[4], erf = erfinde(s, n, 'ist neugierig');
  const t = deserialize(serialize(s));
  assert.deepEqual(t.erfindungen, s.erfindungen);
  advance(t, 60);
  assert.equal(activity(erf.id).label, erf.name);
  assert.ok(describeErfindungen(t, t.npcs[4]).length >= 1);
});

const idee = (name, extra = {}) => ({ art: 'spiel', name, verb: 'lässt Flöße um die Wette treiben', ort: 'relax', solo: false, wirkung: { fun: 18, social: 5 }, ware: null, grund: 'hatte Lust', ...extra });

test('Pronomen-Filter: gebeugte Formen, Groß/Klein, und auch grund und name werden geprüft', () => {
  for (const verb of ['pflegt seinen Garten', 'hilft ihnen beim Backen', 'Spielt mit IHREM Hund', 'sammelt seiner Oma Beeren', 'liest ihres Vaters Buch', 'zeigt ihr den Weg']) {
    assert.ok(!pruefeErfindung(idee('Gartenspiel', { verb })).ok, verb);
  }
  assert.ok(pruefeErfindung(idee('Gartenspiel', { verb: 'pflegt den Garten am Teich' })).ok);
  assert.ok(pruefeErfindung(idee('Gartenspiel', { verb: 'sieht Wasserpflanzen und Hunde' })).ok, 'Teile von Wörtern zählen nicht');
  assert.deepEqual(pruefeErfindung(idee('Gartenspiel', { grund: 'wollte seinen Garten schöner machen' })).fehler, ['grund']);
  assert.deepEqual(pruefeErfindung(idee('Ihr Spiel')).fehler, ['name']);
});

test('Modell-Erfindungen unterliegen Tempo und Pause wie der Bausteine-Weg', () => {
  const s = an(7), [a, b, c, d, e] = s.npcs;
  assert.ok(nimmErfindung(s, a, idee('Floßrennen'), { quelle: 'modell' }).ok);
  const nochmal = nimmErfindung(s, a, idee('Wellenreiten'), { quelle: 'modell' });
  assert.deepEqual(nochmal.fehler, ['pause'], 'derselbe Bewohner: Pause von 6 Tagen');
  assert.ok(nimmErfindung(s, b, idee('Wellenreiten'), { quelle: 'modell' }).ok);
  assert.ok(nimmErfindung(s, c, idee('Muschelwerfen'), { quelle: 'modell' }).ok);
  assert.ok(nimmErfindung(s, d, idee('Sandburgen'), { quelle: 'modell' }).ok);
  assert.deepEqual(nimmErfindung(s, e, idee('Wolkenzählen'), { quelle: 'modell' }).fehler, ['tempo'], 'schon 4 in dieser Woche');
  assert.equal(s.erfindungen.length, 4);
  s.t += 7 * DAY;
  assert.ok(nimmErfindung(s, a, idee('Wolkenzählen'), { quelle: 'modell' }).ok, 'nach der Woche wieder möglich');
});

test('Deckel: state.erfindungen bleibt bei 80; Vergessenes geht zuerst und samt Übungsständen, Gekanntes bleibt', () => {
  const s = an(8), [a, b] = s.npcs, kenner = (id) => s.npcs.filter((o) => o.erfinden?.kann?.[id]);
  s.erfindungen = [];
  for (let i = 1; i <= ERF_DECKEL.erfindungen; i++) s.erfindungen.push({ id: `erf-${i}`, ...idee(`Spiel ${i}`), erfinder: b.name, t: i, quelle: 'modell', teile: [], kenner: [], uebungen: 0, stunden: 0, verbessert: 0, vergessen: i === 3 ? 5 : null, ereignis: null });
  const bF = (b.erfinden ??= { lust: 0, antrieb: null, zuletzt: null, frei: null, lehre: {}, kann: {} });
  for (const e of s.erfindungen) if (e.id !== 'erf-3' && e.id !== 'erf-1') { bF.kann[e.id] = { tries: 0, liking: null, skill: 0, xp: 0, last: null, seit: 0, aufgegeben: null }; e.kenner.push(b.name); }
  bF.kann['erf-3'] = { tries: 1, liking: -50, skill: 0, xp: 0, last: 1, seit: 0, aufgegeben: 5 }; // aufgegeben, von niemandem mehr gekonnt
  const r = nimmErfindung(s, a, idee('Neues Spiel'), { quelle: 'bausteine' });
  assert.ok(r.ok);
  assert.equal(s.erfindungen.length, ERF_DECKEL.erfindungen);
  assert.ok(!findeErfindung(s, 'erf-1'), 'die älteste, die niemand kann, ist weg');
  assert.ok(findeErfindung(s, 'erf-2'), 'was jemand kann, bleibt (auch nie geübt)');
  assert.equal(new Set(s.erfindungen.map((e) => e.id)).size, ERF_DECKEL.erfindungen, 'Kennungen bleiben eindeutig');
  assert.equal(r.erf.id, 'erf-81');
  assert.equal(kenner('erf-1').length, 0, 'keine hängenden Übungsstände');
  // Kann es niemand entfernen (alle gekannt), wird die neue abgelehnt statt den Deckel zu sprengen
  bF.kann['erf-3'].aufgegeben = null;
  for (const e of s.erfindungen) bF.kann[e.id] ??= { tries: 0, liking: null, skill: 0, xp: 0, last: null, seit: 0, aufgegeben: null };
  assert.deepEqual(nimmErfindung(s, b, idee('Noch ein Spiel'), { quelle: 'bausteine' }).fehler, ['voll']);
  assert.equal(s.erfindungen.length, ERF_DECKEL.erfindungen);
});

test('Deckel: höchstens 12 Übungsstände je Bewohner, Aufgegebenes und am längsten Ungeübtes zuerst, Verweise bleiben sauber', () => {
  const s = an(9), n = s.npcs[0], f = (n.erfinden = { lust: 0, antrieb: null, zuletzt: null, frei: null, lehre: {}, kann: {} });
  s.erfindungen = [];
  for (let i = 1; i <= ERF_DECKEL.kannJe; i++) {
    s.erfindungen.push({ id: `erf-${i}`, ...idee(`Spiel ${i}`), erfinder: 'Fremd', t: i, quelle: 'modell', teile: [], kenner: [n.name], uebungen: 1, stunden: 1, verbessert: 0, vergessen: null, ereignis: null });
    f.kann[`erf-${i}`] = { tries: 2, liking: 30, skill: 5, xp: 1, last: 100 + i * 10, seit: 0, aufgegeben: null };
  }
  f.kann['erf-5'].last = 50; // am längsten nicht geübt
  f.kann['erf-9'].aufgegeben = 200; // aufgegeben: geht zuerst
  n.doing = 'erf-1'; f.kann['erf-1'].last = 1; // wird gerade ausgeübt: bleibt
  assert.ok(nimmErfindung(s, n, idee('Neues Spiel'), { quelle: 'bausteine' }).ok);
  assert.equal(Object.keys(f.kann).length, ERF_DECKEL.kannJe);
  assert.ok(!f.kann['erf-9'], 'Aufgegebenes zuerst'); assert.ok(f.kann['erf-1'], 'laufende bleibt'); assert.ok(f.kann['erf-5'] && f.kann['erf-6'], 'noch drin');
  assert.ok(!findeErfindung(s, 'erf-9').kenner.includes(n.name), 'nicht mehr unter den Kennern');
  assert.ok(findeErfindung(s, 'erf-9').vergessen, 'kennt niemand: vergessen');
  assert.ok(Object.keys(f.kann).every((id) => findeErfindung(s, id)));
});

test('kernVon: Teigfigur hat einen Kern, Erfindungen ohne Kern gelten nie als gleich', () => {
  assert.equal(kernVon(['mehl', 'formen', 'sleep']), 'formen:mehl');
  assert.equal(kernVon(['mehl', 'beeren', 'backen-brot']), 'backen-brot:beeren');
  assert.equal(kernVon([]), null);
  const s = an(10), n = s.npcs[0];
  const teig = (k) => kernVon(k.teile) === 'formen:mehl';
  s.erfindungen = [{ id: 'erf-1', ...idee('Modellspiel'), erfinder: 'Fremd', t: 0, quelle: 'modell', teile: [], kenner: [], uebungen: 0, stunden: 0, verbessert: 0, vergessen: null, ereignis: null }];
  s.erfindungen.push(...kombinationen().filter((k) => !teig(k)).map((k, i) => ({ id: `erf-${i + 2}`, ...idee(k.name), erfinder: 'Fremd', t: 0, quelle: 'bausteine', teile: k.teile, kenner: [], uebungen: 0, stunden: 0, verbessert: 0, vergessen: null, ereignis: null })));
  const erf = erfinde(s, n, 'ist neugierig');
  assert.ok(erf && /^Teigfiguren/.test(erf.name), 'trotz Modell-Erfindung ohne Kern bleibt die Teigfigur neu');
  assert.equal(kernVon(erf.teile), 'formen:mehl');
});
