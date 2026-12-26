// Lernendes Gehirn, weitere Lernwege (kontrolliert und im Dorf): Gefühlslernen mit Löschung und Verallgemeinerung, Entscheiden
// mit Erinnerungen (auch aus einem Mal, in der abgedrifteten Fassung), gelernte Abläufe und eigene Ziele, Lernen durch Sagen
// (Rat prüfen: „Du hattest recht“ / „Bei mir stimmt das nicht“), Einfälle mit Anschluss an Kultur und Dorffrage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance, playerSay } from '../src/core/sim.js';
import { M, D, AKT } from '../src/core/gehirn/erleben.js';
import { konditioniere, farbe, gefuehlNacht } from '../src/core/gehirn/gefuehl.js';
import { merkeEpisode, erinnernStimme } from '../src/core/gehirn/episoden.js';
import { folge, optionBias, lehreAblauf } from '../src/core/gehirn/optionen.js';
import { spielerRat, glaubePruefe, glaubeBias } from '../src/core/gehirn/glauben.js';
import { einfallPruefe, einfallAnlaesse, einfallFrage } from '../src/core/gehirn/einfall.js';
import { gehirnSaetze } from '../src/core/gehirn/sprache.js';
import { anlaesse } from '../src/core/kultur.js';
import { DAY, runAll } from './helpers.js';

const lage = (o, z) => { const x = Array(D).fill(0); x[M.bias] = 1; x[M.ort + o] = 1; x[M.zeit + z] = 1; return x; };
function frisch(seed = 1) { const s = createState(seed); advance(s, 2 * DAY); const n = s.npcs.find((x) => x.gehirn); return { s, n, g: n.gehirn }; }
const K = (s) => ({ state: s, li: { name: 'Otto' }, w: (slot, l) => l[0] });

test('Gefühlslernen: ein Ort wird nach schlechten Erlebnissen unangenehm, Ähnliches erbt etwas, Unbestätigtes verblasst', () => {
  const { s, n, g } = frisch(); g.emo = {};
  const ep = { x: lage(2, 3), a: 3 }; // Marktplatz, abends
  for (let i = 0; i < 12; i++) konditioniere(s, n, g, ep, -0.8);
  const markt = farbe(g, ['o2']), park = farbe(g, ['o1']), haus = farbe(g, ['o0']);
  assert.ok(markt < -0.3, `Marktplatz ${markt}`);
  assert.ok(park < 0 && park > markt, `Park (ähnlich, draußen) erbt einen Teil: ${park}`);
  assert.equal(haus, 0, 'zu Hause bleibt unberührt');
  konditioniere(s, n, g, ep, 0.1); assert.equal(farbe(g, ['o2']), markt, 'Belangloses ändert nichts');
  for (let i = 0; i < 6; i++) konditioniere(s, n, g, ep, 0.6); // Gegenerfahrung
  const nach = farbe(g, ['o2']); assert.ok(nach > markt + 0.15, `Gegenerfahrung ${markt} → ${nach}`);
  for (let i = 0; i < 40; i++) gefuehlNacht(g);
  assert.ok(Math.abs(farbe(g, ['o2'])) < Math.abs(nach) * 0.3, 'ohne Bestätigung verblasst die Farbe');
});

test('Gefühlslernen im Dorf: gelernte Farben wirken auf Gefühle (mit Grund) und sind ein Merkmal der Lage', () => {
  // Gefühle mit gelerntem Grund entstehen tagsüber und klingen abends ab; die Momentaufnahme um Mitternacht wäre leer. Darum mittags gemessen.
  const S = runAll(120).map((s) => { const k = structuredClone(s); advance(k, DAY * 14 / 24); return k; }); let farben = 0, gruende = 0;
  for (const s of S) for (const n of s.npcs) {
    if (Object.keys(n.gehirn?.emo ?? {}).length) farben++;
    for (const c of Object.values(n.feelCause ?? {})) if (/unwohl, seit dort|ist gern |freut sich, wenn|wird unruhig, wenn/.test(c?.why ?? '')) gruende++;
  }
  assert.ok(farben >= S.length * 4, `Bewohner mit gelernten Farben: ${farben}`);
  assert.ok(gruende >= 1, `Gefühle mit gelerntem Grund: ${gruende}`);
});

test('Erinnerungen entscheiden mit: ein einziges starkes Erlebnis reicht, und die Fassung färbt nach', () => {
  const { s, n, g } = frisch(2); g.epi = [];
  const ep = { x: lage(1, 3), a: AKT.indexOf('social'), t: s.t };
  const mem = { id: 99999, t: s.t, kind: 'streit', feeling: -30, who: [], text: 'Im Park gab es Streit.', fassung: { vergessen: [], tOff: 0, farbe: 0, rolle: 0, mix: null } };
  n.mem.episodes.push(mem);
  merkeEpisode(s, n, g, ep, -0.9, mem);
  const v0 = erinnernStimme(s, n, g, lage(1, 3)).social;
  assert.ok(v0 < -0.02, `Stimme gegen Plaudern im Park: ${v0}`);
  assert.match(g.erinnert.text, /^Das letzte Mal im Park ging Plaudern schief\.$/);
  assert.equal(erinnernStimme(s, n, g, lage(4, 0)).social, undefined, 'andere Lage: keine Stimme');
  mem.fassung = { ...mem.fassung, farbe: 1 }; // im Nacherzählen geschönt
  const v1 = erinnernStimme(s, n, g, lage(1, 3)).social;
  assert.ok(v1 > v0, `geschönte Fassung mahnt weniger: ${v0} → ${v1}`);
});

test('Pläne lernen: eine bewährte Abfolge bekommt einen Namen, zieht nach A und B zu C und geht ans Kind', () => {
  const { s, n, g } = frisch(3); g.opt = {}; g.seq = [];
  for (let i = 0; i < 8; i++) for (const a of [2, 5, 4]) { folge(s, n, g, a, a === 4 ? 0.7 : 0.1); s.t += 30; }
  const o = g.opt['2>5>4'];
  assert.ok(o?.name === 'Erst Arbeiten, dann mein Hobby, dann Ausruhen', JSON.stringify(g.opt));
  assert.ok(s.events.some((e) => e.type === 'gehirn-plan' && e.actor === n.name && e.reason));
  g.seq = [2, 5]; g.seqT = s.t;
  assert.ok(optionBias(g, 'relax', s.t) > 0 && optionBias(g, 'eat', s.t) === 0);
  const kind = s.npcs.find((x) => x !== n && x.gehirn); kind.gehirn.opt = {};
  const l = lehreAblauf(s, n, kind);
  assert.equal(l?.name, o.name); assert.equal(l.von, n.name);
});

test('Eigene Ziele im Dorf: aus Gelerntem, mit Ursache; Abläufe werden gefunden', () => {
  const ev = runAll(120).flatMap((s) => s.events.filter((e) => e.type === 'gehirn-ziel' || e.type === 'gehirn-plan'));
  assert.ok(ev.filter((e) => e.type === 'gehirn-ziel').length >= 3, 'eigene Ziele');
  assert.ok(ev.filter((e) => e.type === 'gehirn-plan').length >= 3, 'eigene Abläufe');
  for (const e of ev) assert.ok(e.actor && e.reason && /„.+“/.test(e.text), e.text);
});

test('Lernen durch Sagen: ein Rat wird vorläufig geglaubt, ausprobiert und dann behalten oder verworfen', () => {
  for (const [r, ok] of [[0.6, true], [-0.6, false]]) {
    const { s, n, g } = frisch(4); g.glb = []; g.regeln = []; g.mu = AKT.map(() => 0);
    const b = spielerRat(s, n, 'Abends im Park solltest du spazieren gehen, das tut gut.');
    assert.ok(b && b.von === 'Du' && b.a === AKT.indexOf('wander') && b.s === 1 && b.z === 3 && b.o === 1, JSON.stringify(b));
    assert.ok(glaubeBias(g, lage(1, 3), 'wander') > 0 && glaubeBias(g, lage(0, 0), 'wander') === 0, 'nur in der genannten Lage');
    const c = g.beg[0] ?? { id: -1 };
    for (let i = 0; i < 5; i++) glaubePruefe(s, n, g, { a: b.a, x: lage(1, 3) }, r, c);
    assert.equal(g.glb.length, 0); assert.equal(g.urteil.ok, ok);
    assert.equal(g.regeln.some((x) => x.von === 'Du' && x.geprueft), ok);
    const e = s.events.findLast((x) => x.type === 'rat-geprueft');
    assert.ok(e && e.actor === n.name && /5-mal selbst ausprobiert/.test(e.reason), e?.reason);
    const satz = gehirnSaetze({ sub: 'urteil', ...g.urteil }, K(s)).join(' ');
    assert.match(satz, ok ? /^Du hattest recht: „Abends im Park tut Bummeln gut\.“/ : /^Bei mir stimmt das nicht: „Abends im Park tut Bummeln gut\.“/);
  }
});

test('Lernen durch Sagen im Dorf: Vertraute geben Regeln weiter, geprüft wird an eigener Erfahrung', () => {
  const S = runAll(120), ev = S.flatMap((s) => s.events.filter((e) => e.type === 'rat-geprueft'));
  assert.ok(ev.length >= 6, `geprüfte Ratschläge ${ev.length}`);
  assert.ok(ev.some((e) => /bestätigt/.test(e.text)) && ev.some((e) => /verwirft/.test(e.text)), 'beides kommt vor');
  assert.ok(S.some((s) => s.npcs.some((n) => n.gehirn?.st.nach > 0)), 'Nachahmung gemochter Bewohner');
});

test('Der Spieler gibt einen Rat in freien Worten: der Bewohner merkt sich, von wem', () => {
  const s = createState(5); advance(s, 3 * DAY);
  const n = s.npcs[0]; s.player.x = n.x + 5; s.player.y = n.y;
  const r = playerSay(s, 'plaudern', 'Morgens zu arbeiten tut dir bestimmt gut.');
  assert.equal(r?.npc, n.name);
  assert.ok(n.gehirn.glb.some((b) => b.von === 'Du' && b.a === AKT.indexOf('work') && b.z === 0));
  assert.ok(n.gehirn.du.gel.some((t) => /^Morgens tut Arbeiten gut$/.test(t)), JSON.stringify(n.gehirn.du));
});

test('Einfälle: ausprobiert, bewährt oder verworfen; Bewährtes wird Anlass für Kultur und wiegt bei der Dorffrage', () => {
  const { s, n, g } = frisch(6); g.mu = AKT.map(() => 0); g.ideen = []; g.fehl = [];
  g.idee = { z: 3, o: 1, a: AKT.indexOf('social'), t: s.t, n: 0, d: 0, text: 'Abends im Park: Plaudern' };
  for (let i = 0; i < 4; i++) einfallPruefe(s, n, g, { a: g.idee.a, x: lage(1, 3) }, 0.5);
  assert.equal(g.idee, null); assert.equal(g.ideen.at(-1)?.text, 'Abends im Park: Plaudern');
  assert.ok(s.events.some((e) => e.type === 'einfall' && /bewährt/.test(e.text)));
  const a = einfallAnlaesse(s, n); assert.equal(a[0]?.typ, 'lehre');
  assert.ok(anlaesse(s, n).every((x) => x.l !== 'Abends im Park: Plaudern tut gut'), 'nur einmal je Einfall');
  assert.ok(einfallFrage(n, 'park') > 0 && einfallFrage(n, 'abgabe-hoch') === 0);
  g.idee = { z: 0, o: 0, a: AKT.indexOf('work'), t: s.t, n: 0, d: 0, text: 'Morgens zu Hause: Arbeiten' };
  for (let i = 0; i < 4; i++) einfallPruefe(s, n, g, { a: g.idee.a, x: lage(0, 0) }, -0.4);
  assert.ok(g.fehl.includes('Morgens zu Hause: Arbeiten'), 'Fehlversuch bleibt in Erinnerung');
});

// ---------- Nach der Durchsicht ausgebessert ----------
import { neuesNetz, lerne, beschneide, einheiten, lies, schreibe, nutzFein } from '../src/core/gehirn/netz.js';
import { gruende } from '../src/core/gehirn/schlaf.js';
import { ordne, erfahre, regelBias } from '../src/core/gehirn/begriffe.js';

test('Eigensinn: ungenutzte Einheiten fallen wirklich weg (feine Zählung, die Nutzung bleibt nicht durch Runden hängen)', () => {
  const net = neuesNetz({ z: 5 }, 4, 6, 2), X = [1, 1, 0, 0], Y = [1, 0, 1, 0]; nutzFein(net);
  for (let i = 0; i < 100; i++) for (const x of [X, Y]) for (const a of [0, 1]) lerne(net, x, a, (x === X) === (a === 0) ? 1 : -1, 0.15, 0);
  for (let a = 0; a < 2; a++) { const row = [...lies(net, 'w2', a)]; row[2] = 0; schreibe(net, 'w2', a, row); } // Einheit 2 trägt nichts mehr bei
  for (let i = 0; i < 100; i++) for (const x of [X, Y]) for (const a of [0, 1]) lerne(net, x, a, 0, 0, 0); // weiter erleben, ohne dass sich Gewichte ändern
  const weg = beschneide(net, { minH: 3 });
  assert.ok(weg.includes(2), `die tote Einheit fällt weg (weg: ${weg}, Nutzung: ${net.nutz})`);
  assert.ok(einheiten(net) >= 3);
});

test('Eigensinn: eigene Regeln zählen am Deckel gemessen voll (ohne Eigensinn bleibt die alte Rechnung)', () => {
  const { n, g } = frisch(2); n.lessons = []; delete g.es;
  const r = (id, a) => ({ id, c: 1, a, s: 1, t: 0, text: `r${id}`, w: 0.1 });
  g.regeln = [r(1, 0), r(2, 1)];
  assert.ok(Math.abs(gruende(n, g).eigeneRegeln - (2 / 3) * (2 / 2.5)) < 1e-9, 'ohne Eigensinn wie bisher (Teiler 3)');
  g.es = 1; g.regeln = [r(1, 0), r(2, 1), r(3, 2), r(4, 3)];
  assert.ok(gruende(n, g).eigeneRegeln > 0.85, `Anteil ${gruende(n, g).eigeneRegeln}`);
});

test('Rat des Spielers: „nachmittags“ ist nicht „mittags“, „morgen“ allein keine Tageszeit; Gehörtes hat einen Deckel', () => {
  const { s, n, g } = frisch(3); g.glb = [];
  assert.equal(spielerRat(s, n, 'Nachmittags im Park tut Bummeln gut').z, 2);
  assert.equal(spielerRat(s, n, 'Morgen solltest du lieber arbeiten').z, -1);
  assert.equal(spielerRat(s, n, 'Morgens tut Essen gut').z, 0);
  for (const z of ['morgens', 'mittags', 'nachmittags', 'abends', 'nachts']) for (const a of ['Plaudern', 'Ausruhen']) spielerRat(s, n, `${z} tut ${a} gut`);
  assert.ok(g.du.gel.length <= 6, `Deckel: ${g.du.gel.length}`);
});

test('Eigensinn: ein bewährter Einfall wird eine eigene Regel und wirkt danach auf die Wahl', () => {
  const { s, n, g } = frisch(4); g.regeln = []; g.ideen = []; g.es = 1;
  g.idee = { z: 3, o: 1, a: AKT.indexOf('social'), t: s.t, n: 0, d: 0, text: 'Abends im Park: Plaudern' };
  for (let i = 0; i < 4; i++) einfallPruefe(s, n, g, { a: AKT.indexOf('social'), x: lage(1, 3) }, 0.5, { id: 77 });
  assert.equal(g.idee, null);
  const rg = g.regeln.find((r) => r.text === 'Abends im Park tut mir Plaudern gut.');
  assert.ok(rg && !rg.von, 'Regel entstanden und gilt als eigene');
  assert.ok(regelBias(g, 77, 'social', 1) > 0);
});

test('Eigensinn: eine widerlegte Regel kippt nicht nach wenigen Erlebnissen ins Gegenteil', () => {
  const { s, n, g } = frisch(5); g.beg = []; g.regeln = []; delete g.mu; g.es = 1;
  const c = ordne(g, [0.5, 0.5, 0.5], lage(1, 3), s.t); c.n = 30;
  const a = AKT.indexOf('social'), b = AKT.indexOf('relax');
  for (let i = 0; i < 4; i++) erfahre(s, n, g, c, b, 0, 0, null);
  for (let i = 0; i < 10; i++) erfahre(s, n, g, c, a, 0.5, 0, null);
  assert.equal(g.regeln.filter((r) => r.c === c.id && r.a === a && r.s === 1).length, 1, 'erst entsteht die Regel');
  for (let i = 0; i < 14; i++) erfahre(s, n, g, c, a, -0.5, 0, null);
  assert.equal(g.regeln.filter((r) => r.c === c.id && r.a === a).length, 0, 'verworfen, aber nicht sofort umgedreht');
  s.t += 11 * DAY; erfahre(s, n, g, c, a, -0.5, 0, null);
  assert.equal(g.regeln.filter((r) => r.c === c.id && r.a === a && r.s === -1).length, 1, 'nach der Ruhezeit darf die Gegenregel entstehen');
});

test('Eigensinn: ausgeschaltet kein Feld; eingeschaltet (Standard) vermerkt, abschalten räumt auf', () => {
  const a = createState(8), b = createState(8); a.settings.eigensinn = 'aus'; b.settings.eigensinn = 'an';
  advance(a, 2 * DAY); advance(b, 2 * DAY);
  assert.ok(a.npcs.every((n) => !n.gehirn || n.gehirn.es === undefined), 'aus: kein Feld');
  assert.ok(b.npcs.some((n) => n.gehirn?.es === 1), 'an: vermerkt');
  b.settings.eigensinn = 'aus'; advance(b, DAY);
  assert.ok(b.npcs.every((n) => !n.gehirn || n.gehirn.es === undefined), 'abgeschaltet: Feld wieder weg');
});

// ---------- Eigensinn: Weltmodell mit Lage, eigene Bedürfnisse, gelernte Werte für Entdecktes ----------
import { neueWelt, weltWeiten, lerneWelt, sageVoraus, sageRest, vorstellen } from '../src/core/gehirn/welt.js';
import { M as MM, wohl as wohlG } from '../src/core/gehirn/erleben.js';

test('Weltmodell mit Lage: nach dem Erweitern sagt es dasselbe voraus und lernt danach Ort und Gesellschaft mit', () => {
  const welt = neueWelt(), a = AKT.indexOf('social'), x0 = lage(1, 3), x1 = lage(4, 3);
  for (let i = 0; i < 40; i++) lerneWelt(welt, x0, a, [0, 0, 0.2, 0]);
  const vor = sageVoraus(welt, x0, a);
  weltWeiten(welt); assert.equal(welt.nu, 17);
  assert.deepEqual(sageVoraus(welt, x0, a), vor, 'Erweitern ändert die Vorhersage nicht');
  assert.equal(sageRest(welt, x0, a), 0);
  // im Park (Ort 1) tut Plaudern der Stimmung gut, im Büro (Ort 4) nicht
  for (let i = 0; i < 80; i++) { lerneWelt(welt, x0, a, [0, 0, 0.2, 0], 0.3); lerneWelt(welt, x1, a, [0, 0, 0.2, 0], -0.2); }
  assert.ok(sageRest(welt, x0, a) > 0.15 && sageRest(welt, x1, a) < -0.05, `Park ${sageRest(welt, x0, a)}, Büro ${sageRest(welt, x1, a)}`);
  const needs = [60, 60, 60, 60], [p] = vorstellen(welt, x0, needs, [a]), [b] = vorstellen(welt, x1, needs, [a]);
  assert.ok(p.dw > b.dw, 'die Vorstellung zieht den Park dem Büro vor');
});

test('Eigensinn: ein selbst entdecktes Bedürfnis zählt fürs Wohlbefinden; ohne Eigensinn nicht', () => {
  const { s, n, g } = frisch(6); delete g.es; const w0 = wohlG(s, n, g);
  n.entd = { bed: { k1: { pegel: 0.9, was: 'relax', tag: 0 } } };
  assert.equal(wohlG(s, n, g), w0, 'ohne Eigensinn unverändert');
  g.es = 1; assert.ok(wohlG(s, n, g) < w0 - 0.2, 'mit Eigensinn drückt das ungestillte eigene Bedürfnis');
  n.entd.bed.k1.pegel = 0; assert.equal(wohlG(s, n, g), w0);
});

test('Eigensinn mit Entdecken: Bewohner lernen eigene Werte für selbst Entdecktes; das Feld hat einen Deckel; kein Eigensinn, kein Feld', () => {
  const lauf = (es) => { const s = createState(3); s.settings.entdecken = 'an'; s.settings.eigensinn = es ? 'an' : 'aus'; advance(s, 25 * DAY); return s; };
  const mit = lauf(true), ohne = lauf(false);
  assert.ok(ohne.npcs.every((n) => !n.gehirn || (n.gehirn.ek === undefined && n.gehirn.welt.nu === undefined)), 'ohne Eigensinn kein Feld');
  const G = mit.npcs.filter((n) => n.gehirn).map((n) => n.gehirn);
  assert.ok(G.every((g) => g.welt.nu === 17), 'Weltmodell erweitert');
  assert.ok(G.some((g) => Object.keys(g.ek ?? {}).length > 0), 'eigene Werte gelernt');
  assert.ok(G.every((g) => Object.keys(g.ek ?? {}).length <= 8), 'Deckel 8');
  for (const g of G) for (const e of Object.values(g.ek ?? {})) assert.ok(e.v.length === AKT.length && e.v.every((v) => Number.isInteger(v) && Math.abs(v) <= 100));
  for (const g of G) { assert.deepEqual(JSON.parse(JSON.stringify(g.ek ?? {})), g.ek ?? {}); assert.deepEqual(JSON.parse(JSON.stringify(g.welt)), g.welt, 'neue Felder sind reines JSON'); }
});

// ---------- Eigensinn: Weltmodell Fassung 2 (sorgfältiger Statistiker, Uhrzeit, Treffsicherheit) ----------
import { weltNeu, treffsicher, WELT_MESS } from '../src/core/gehirn/welt.js';

test('Weltmodell Fassung 2: lernt in wenigen Erlebnissen, wie stark Essen den Hunger stillt und wie die Uhrzeit den Schlaf färbt, und schlägt den bloßen Durchschnitt deutlich', () => {
  let z = 12345; const zuf = () => { z = (Math.imul(z, 1103515245) + 12345) >>> 0; return z / 4294967296; }; // fester Zufall nur im Test
  const alt = neueWelt(), neu = neueWelt(); weltWeiten(alt); weltWeiten(neu); weltNeu(neu);
  assert.equal(neu.v, 2); assert.equal(neu.w, undefined, 'die alte Tabelle fällt weg');
  const fehler = { alt: 0, neu: 0, mittel: 0 }, mittel = [0, 0, 0, 0, 0]; let k = 0;
  const eat = AKT.indexOf('eat');
  for (let i = 0; i < 120; i++) {
    const x = lage(Math.floor(zuf() * 5), 0), uh = Math.round(zuf() * 100) / 100, t = Math.floor(zuf() * 1440); x[MM.need] = uh; x[MM.need + 1] = 0.5;
    const echt = [0.9 * uh * uh + 0.05, -0.05, 0, 0.1 * Math.sin((t / 1440) * 2 * Math.PI)], rest = 0.2 * uh;
    if (i >= 40) {
      fehler.alt += Math.abs(sageVoraus(alt, x, eat)[0] - echt[0]) + Math.abs(sageVoraus(alt, x, eat)[3] - echt[3]);
      fehler.neu += Math.abs(sageVoraus(neu, x, eat, t)[0] - echt[0]) + Math.abs(sageVoraus(neu, x, eat, t)[3] - echt[3]);
      fehler.mittel += Math.abs(mittel[0] - echt[0]) + Math.abs(mittel[3] - echt[3]);
    }
    lerneWelt(alt, x, eat, echt, rest); lerneWelt(neu, x, eat, echt, rest, t);
    k++; for (let j = 0; j < 4; j++) mittel[j] += (echt[j] - mittel[j]) / k;
  }
  assert.ok(fehler.neu < 0.4 * fehler.mittel, `Fassung 2 ${fehler.neu.toFixed(2)} gegen Durchschnitt ${fehler.mittel.toFixed(2)}`);
  assert.ok(fehler.neu < 0.6 * fehler.alt, `Fassung 2 ${fehler.neu.toFixed(2)} gegen bisheriges Modell ${fehler.alt.toFixed(2)}`);
  assert.ok(neu.tf[0] < neu.tf[1] && treffsicher(neu) > 0, `Treffsicherheit erkannt: ${JSON.stringify(neu.tf)}, Stufe ${neu.e}`);
  assert.ok(neu.r.every((r) => typeof r === 'string' && r.length === 2 * 5 * 20) && neu.P.every((p) => p.length === 2 * 210), 'feste Größe');
  assert.deepEqual(JSON.parse(JSON.stringify(neu)), neu, 'reines JSON');
  // Schlechte Treffsicherheit: die Stufe fällt wieder
  const e0 = neu.e; for (let i = 0; i < 60; i++) { const x = lage(1, 0); lerneWelt(neu, x, eat, [zuf() - 0.5, zuf() - 0.5, zuf() - 0.5, zuf() - 0.5], zuf() - 0.5, Math.floor(zuf() * 1440)); }
  assert.ok(neu.e < e0, `Stufe fällt bei Unvorhersehbarem: ${e0} → ${neu.e}`);
});

test('Eigensinn im Dorf (30 Tage): Fassung 2 sagt schon früh klar besser voraus als der Durchschnitt je Handlung (bisheriges Modell nach 20 Tagen: etwa 5 %); ohne Eigensinn bleibt alles beim Alten', () => {
  const B = new WeakMap(); let em = 0, eb = 0;
  WELT_MESS.f = (welt, a, p, echt, rp, rest) => {
    if (welt.v !== 2) return;
    let b = B.get(welt); if (!b) { b = { m: AKT.map(() => [0, 0, 0, 0, 0]), k: AKT.map(() => 0) }; B.set(welt, b); }
    const m = b.m[a], y = [...echt, rest]; for (let k = 0; k < 5; k++) { em += Math.abs((k < 4 ? p[k] : rp) - y[k]); eb += Math.abs(m[k] - y[k]); }
    const r = Math.max(0.02, 1 / ++b.k[a]); for (let k = 0; k < 5; k++) m[k] += r * (y[k] - m[k]);
  };
  try {
    const s = createState(3); s.settings.eigensinn = 'an'; s.settings.entdecken = 'an'; advance(s, 30 * DAY);
    const G = s.npcs.filter((n) => n.gehirn).map((n) => n.gehirn);
    assert.ok(G.every((g) => g.welt.v === 2 && g.welt.nu === 17), 'Fassung 2');
    assert.ok(eb > 0 && em < 0.88 * eb, `Fehler ${em.toFixed(1)} gegen Durchschnitt ${eb.toFixed(1)}: ${(100 * (1 - em / eb)).toFixed(0)} % besser`);
    assert.ok(G.some((g) => treffsicher(g.welt) > 0.5), 'erfahrene Bewohner gewinnen Treffsicherheit');
    assert.ok(G.every((g) => g.welt.e >= 0 && g.welt.e <= 1));
    const o = createState(3); advance(o, 3 * DAY); assert.ok(o.npcs.every((n) => !n.gehirn || n.gehirn.welt.v === undefined), 'ohne Eigensinn keine Fassung 2');
  } finally { WELT_MESS.f = null; }
});
