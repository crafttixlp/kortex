// Das lernende Gehirn bei der Entscheidung: gelernte Verschiebung der Nutzenwerte (der Instinkt bleibt die Grundlage),
// eigene Regeln, Erinnerungen, gelernte Abfolgen, Ratschläge, Einfälle, Neugier und Vorstellung; nach jeder Handlung das Lernen
// aus dem Erlebten (TD-Fehler über mehrere Schritte), Gefühlsfarbe, Überraschung und Nachahmung.
import { rnd } from '../rng.js';
import { emit } from '../events.js';
import { withX } from '../util.js';
import { addEpisode } from '../memory.js';
import { stir, habitBias } from '../inner.js';
import { peekRelation } from '../relations.js';
import { hourOf } from '../world.js';
import { phase } from '../leben.js';
import { neuesNetz, vorwaerts, lerne, neueEinheit, einheiten, zufall, R2, R4, alsText, alsZahlen, alsLage , nutzFein } from './netz.js';
import { AKT, AKT_NOM, NEEDS, D, M, merkmale, wohl, erlebt, bedWohl } from './erleben.js';
import { naechster, ordne, erfahre, regelBias, begriffeWachsen, name, mittelJe, regelAufnehmen, maxRegeln } from './begriffe.js';
import { neueWelt, neuesIch, sageVoraus, lerneWelt, vorstellen, unsicherheit, lerneIch , weltWeiten, weltNeu, treffsicher, hungerTief } from './welt.js';
import { notiere, sicherheit } from './bewusst.js';
import { konditioniere } from './gefuehl.js';
import { merkeEpisode, erinnernStimme } from './episoden.js';
import { folge, optionBias, wunschBias, wunschGegen, lehreAblauf } from './optionen.js';
import { tagSammeln, wocheZaehlen } from './zeit.js';
import { glaubeBias, glaubePruefe } from './glauben.js';
import { einfallBias, einfallPruefe } from './einfall.js';
import { zeichen } from './protokoll.js';
import { vorhabenBias } from './vorhaben.js';

const GAMMA = 0.2, CAP = 0.22, ANTEIL = 0.6, ES_CAP = 0.2, ES_ANTEIL = 3, ES_SATT = 40, NEU_PAUSE = 2 * 1440, NSTEP = 2;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), R3 = (v) => Math.round(v * 1000) / 1000 + 0;
const pack = (x) => alsLage(x), unpack = (p) => alsZahlen(p, 100); // Lagen im Spielstand als Text (ein Zeichen je Merkmal; alte Stände: Hundertstel)
// Erlebtes je Stunde (wie sehr es pro Zeit guttat): lange und kurze Handlungen werden vergleichbar
const rate = (e, min) => clamp((e * 1.5) / Math.sqrt(Math.max(1, min / 60)), -1, 1);
const PH = { kind: [2, 1.5], jugend: [1.5, 1.2], erwachsen: [1, 0.9], alt: [0.7, 0.5] }; // [Lernrate, Plastizität der verborgenen Schicht]
export const lernrate = (n, g) => 0.2 * g.temp.lern * PH[phase(n)][0] * (0.05 + 0.95 * 40 / (40 + g.n)); // mit der Erfahrung ruhiger
export const plastisch = (n) => PH[phase(n)][1];
// Mit Eigensinn wächst das Netz ohne festen Deckel (Kinder weiter mit dem Alter); ungenutzte Einheiten fallen im Schlaf weg.
export const maxEinheiten = (n, g) => { const kap = g.es ? Infinity : g.temp.kap; return Math.min(kap, phase(n) === 'kind' ? 2 + Math.floor((n.age ?? 0) / 2) : kap); };

// Ein neues Gehirn: Anlage (Temperament) von den Eltern gemischt und leicht verändert, nie deren Gelerntes
export function erschaffe(state, n) {
  const z = withX(state, () => Math.floor(rnd(state, 0, 4294967296))) >>> 0, g = { v: 2, z };
  const el = (n.eltern ?? []).map((x) => state.npcs.find((o) => o.name === x)?.gehirn?.temp).filter(Boolean);
  const mix = (k, lo, hi, def) => clamp(el.length ? el.reduce((s, t) => s + t[k], 0) / el.length + (zufall(g) - 0.5) * (hi - lo) * 0.2 : def(), lo, hi);
  g.temp = { neugier: R2(mix('neugier', 0.1, 0.9, () => (n.curious ? 0.65 : 0.25) + zufall(g) * 0.2)), lern: R2(mix('lern', 0.7, 1.3, () => 0.85 + zufall(g) * 0.3)),
    kap: Math.round(mix('kap', 6, 8, () => 6 + zufall(g) * 2)), phant: R2(mix('phant', 0.2, 1, () => 0.4 + zufall(g) * 0.4)), ws: n.curious ? 4 : 3 };
  if (el.length && zufall(g) < 0.3) g.temp.ws = 7 - g.temp.ws;
  const kind = phase(n) === 'kind';
  g.net = neuesNetz(g, D, kind ? 4 : Math.min(g.temp.kap, 6), AKT.length);
  Object.assign(g, { welt: neueWelt(), ich: neuesIch(), per: {}, seen: {}, slots: [], beg: [], cid: 0, regeln: [], rid: 0, ep: null, spur: [], tag: [], kette: [],
    ws: [], bem: [], nahAlt: [], strom: [], tGed: -99, vor: null, vorF: 0.3, vorN: 0, mk: {}, err: 0.25, base: 0.25, n: 0, staunen: 0, eigen: 0, stufe: 1, mq: AKT.map(() => 0),
    st: { ent: 0, gea: 0, eins: 0, neu: 0, weg: 0, irr: 0, nach: 0, g2: 0, vor: 0 }, verlauf: [], vs: 1, heute: [0, 0, 0], log: [], meil: [], tagA: AKT.map(() => 0), tagP: AKT.map(() => 0), b: {}, geboren: state.t });
  n.gehirn = g;
  return g;
}
// Vertrauen ins Gelernte: um wie viel besser die Vorhersage ist als gar kein Wissen (Fehler gegen die Größe der Ziele)
export const vertrauen = (g) => clamp((g.base - g.err) / (0.4 * g.base), 0, 1) * Math.min(1, g.n / 120);

// Bei der Entscheidung (nicht beschäftigt): gelernte Verschiebung zu den Nutzenwerten addieren.
// g.lz: Lage und Vorwärtsrechnung der letzten Minuten (im Spielstand, damit Laden den Verlauf nicht ändert; nach dem Lernen verworfen)
const LZ = 60; // so lange (Minuten) gilt eine gesehene Lage
const AKT_I = Object.fromEntries(AKT.map((k, a) => [k, a]));
const SUMME = new WeakMap(); // je Lage: Verschiebung und Vorstellung zusammengezählt (nur abgeleitet, nicht im Spielstand)
// Eigene Entdeckungen im Gehirn (nur mit Eigensinn und eingeschaltetem Entdecken): je selbst entdecktem Konzept, das der Bewohner in
// dieser Stunde wiedererkannt hat (n.entd.akt), lernt er, welche Handlung ihm dabei guttut. g.ek = { Konzept: { v: [Hundertstel je Handlung], n, t } },
// höchstens EK_MAX Konzepte. So wirkt Entdecktes nicht nur über feste kleine Regeln, sondern über eigene Erfahrung.
const EK_MAX = 8, EK_W = 0.4, EK_CAP = 0.08;
const aktive = (state, n) => { const K = state.entdeckungen, o = []; if (K) for (const id of n.entd?.akt ?? []) { if (K[id]?.kenner[n.name]?.eigen) o.push(id); if (o.length >= 3) break; } return o; };
function ekBias(state, n, g, a) {
  if (!g.es || !g.ek) return 0;
  let v = 0; for (const id of aktive(state, n)) { const e = g.ek[id]; if (e && e.n >= 3) v += e.v[a] / 100; }
  return clamp(EK_W * v, -EK_CAP, EK_CAP);
}
function ekLerne(state, n, g, ep, r) {
  if (!ep.ek?.length) return;
  const E = (g.ek ??= {}), vorteil = r - (mittelJe(g)[ep.a] ?? 0); // gelernt wird, ob die Handlung hier besser ausgeht als sonst (nicht, ob sie überhaupt guttut)
  for (const id of ep.ek) {
    const kon = state.entdeckungen?.[id]; if (!kon?.kenner[n.name]) { delete E[id]; continue; }
    const e = (E[id] ??= { v: AKT.map(() => 0), n: 0, t: state.t });
    e.v[ep.a] = Math.round(e.v[ep.a] + 0.2 * (100 * vorteil - e.v[ep.a])) + 0; e.n = Math.min(999, e.n + 1); e.t = state.t;
    // Einmal je Konzept wird es dem Bewohner selbst klar (Ereignis mit Urheber und Grund, Erinnerung)
    if (!e.g && e.n >= 6 && e.v[ep.a] >= 12) {
      e.g = 1;
      const id2 = emit(state, { type: 'einsicht', actor: n.name, cause: n.lastActionEvent ?? null, reason: `hat mehrmals erlebt, wie es bei „${kon.wort}“ mit ${AKT_NOM[AKT[ep.a]]} ausgeht`, text: `${n.name} hat für sich gemerkt: Bei „${kon.wort}“ tut ${AKT_NOM[AKT[ep.a]]} besonders gut.` });
      addEpisode(n.mem, { t: state.t, kind: 'einsicht', feeling: 12, importance: 5, text: `Bei „${kon.wort}“ tut mir ${AKT_NOM[AKT[ep.a]]} besonders gut. Das habe ich selbst gemerkt.`, event: id2 });
      g.st.eins = (g.st.eins ?? 0) + 1;
    }
  }
  const ids = Object.keys(E); if (ids.length > EK_MAX) { ids.sort((p, q) => E[p].t - E[q].t); for (const id of ids.slice(0, ids.length - EK_MAX)) delete E[id]; }
}
// Eigene Tätigkeiten im Gehirn (nur mit Eigensinn): je Tätigkeit, die der Bewohner als „Hobby“ ausgeführt hat, lernt er, ob sie ihm besser
// bekommt als Freizeit sonst. g.eh = { Tätigkeit: { v: Hundertstel, n, t } }, höchstens EH_MAX. eigentat.js lässt damit eigene Tätigkeiten
// selbst gegen die festen Handlungen antreten.
const EH_MAX = 8, HOBBY = AKT.indexOf('hobby');
function ehLerne(state, g, ep, r) {
  if (ep.tat == null || ep.a !== HOBBY) return;
  const E = (g.eh ??= {}), e = (E[ep.tat] ??= { v: 0, n: 0, t: state.t });
  e.v = clamp(Math.round(e.v + 0.2 * (100 * (r - (mittelJe(g)[HOBBY] ?? 0)) - e.v)), -100, 100) + 0; e.n = Math.min(999, e.n + 1); e.t = state.t;
  const ids = Object.keys(E); if (ids.length > EH_MAX) { ids.sort((p, q) => E[p].t - E[q].t); for (const id of ids.slice(0, ids.length - EH_MAX)) delete E[id]; }
}
export const tatWert = (g, id) => { const e = g?.es ? g.eh?.[id] : null; return e && e.n >= 2 ? e.v / 100 : 0; };
export const guteTaten = (g) => (g?.es && g.eh ? Object.keys(g.eh).filter((id) => g.eh[id].n >= 3 && g.eh[id].v >= 8).sort((p, q) => g.eh[q].v - g.eh[p].v || (p < q ? -1 : 1)) : []);
// Eigensinn (state.settings.eigensinn = 'an'): das Gelernte darf deutlich stärker umordnen (die Schutzregeln für Not bleiben).
// Ohne den Schalter entsteht kein Feld und nichts ändert sich.
const eigensinn = (state, g) => { if (state.settings?.eigensinn === 'an') { if (!g.es) { g.es = 1; delete g.lz; } } else if (g.es) { delete g.es; delete g.lz; delete g.ek; delete g.eh; delete g.vh; } };
export function waehle(state, n, g) {
  eigensinn(state, g); if (g.es) { weltWeiten(g.welt); nutzFein(g.net); }
  const s = n.scores;
  let l = g.lz;
  if (!(l && state.t - l.t < LZ && l.akt === n.action && l.da === n.arrived)) {
    const x = merkmale(state, n, g), f = vorwaerts(g.net, x);
    l = g.lz = { t: state.t, x: pack(x), q: alsText(f.q, 500), c: naechster(g, f.h)?.id ?? null, akt: n.action, da: n.arrived, key: -1, b: null, vb: {} };
  }
  let key = 0, alt = 'wander', av = -1;
  for (let i = 0; i < NEEDS.length; i++) if (n.needs[NEEDS[i]] < 20) { key = 1; break; }
  for (const k in s) { const v = s[k]; if (v > av) { av = v; alt = k; } const a = AKT_I[k]; if (a !== undefined && v > 0) key |= 2 << a; }
  let D = SUMME.get(l);
  if (l.key !== key) { const v = verschiebung(state, n, g, l, key); l.b = {}; for (const k in v) { const r = R3(v[k]); if (r) l.b[k] = r; } l.key = key; D = null; }
  if (state.t - (g.vor?.t ?? -99) >= 30 && g.n >= 20 && !l.vp) { l.vp = true; vorstellung(state, n, g, l); D = null; } // höchstens einmal je frischer Lage
  if (!D) { D = []; for (const k of AKT) { const d = (l.b[k] ?? 0) + (l.vb[k] ?? 0); if (d) D.push(k, d); } SUMME.set(l, D); }
  let neu = alt, nv = -1;
  for (let i = 0; i < D.length; i += 2) if (D[i] in s) s[D[i]] = Math.max(0, s[D[i]] + D[i + 1]);
  if (D.length) { neu = 'wander'; for (const k in s) if (s[k] > nv) { nv = s[k]; neu = k; } }
  g.st.ent++; if (alt !== neu) { g.st.gea++; g.anders = { t: state.t, alt, neu }; wunschGegen(g, l.c, alt, neu); }
}
// Die Verschiebung je verfügbarer Handlung. Der Instinkt kennt schon, wie gut eine Handlung im Allgemeinen ist: das Gelernte zählt nur,
// wo sie hier besser oder schlechter ist als sonst (Abweichung vom eigenen Mittel g.mq). Dazu Regeln, Erinnerungen, Abfolgen, Rat, Einfälle.
// Eigensinn: wie viel mehr das Gelernte umordnen darf (0..1). Wächst mit der nachgewiesenen Treffsicherheit des Weltmodells (welt.js).
// Das Mehr gilt nur, wenn das Weltmodell bei keiner der möglichen Handlungen vorhersieht, dass man darüber hungrig würde: so verdrängt
// die größere Freiheit keine Mahlzeit. Welche Handlung gewinnt, entscheidet weiter die Verschiebung selbst (keine Bremse für Arbeit
// oder Gesellschaft).
function mehrEinfluss(state, n, g, avail, l) {
  const ts = treffsicher(g.welt); if (!ts || n.needs.hunger <= ES_SATT) return 0;
  const tief = hungerTief(g.welt, unpack(l.x), avail.filter((k) => k !== 'eat').map((k) => AKT_I[k]), state.t, n.needs.hunger);
  return ts * clamp((tief - ES_SATT) / 20, 0, 1); // voll erst, wenn man nach jeder Möglichkeit noch über 60 läge
}
function verschiebung(state, n, g, l, key) {
  const avail = AKT.filter((_, a) => key & (2 << a)), q = alsZahlen(l.q, 500), mean = avail.reduce((m, k) => m + q[AKT.indexOf(k)], 0) / (avail.length || 1);
  // Eigensinn: je nachweislich treffsicherer das Weltmodell (welt.js, Stufe 0..1), desto mehr darf das Gelernte umordnen (Deckel 0,4 bis 0,6)
  const ts = g.es ? mehrEinfluss(state, n, g, avail, l) : 0, share = (g.es ? 0.9 + ES_ANTEIL * ts : ANTEIL) * vertrauen(g), cap = g.es ? 0.4 + ES_CAP * ts : CAP, not = key & 1, h = hourOf(state.t), b = {}, mq = [...mittelJe(g, 'mq')];
  while (mq.length < AKT.length) mq.push(0);
  const sicher = NEEDS.every((k) => n.needs[k] >= 30) && h >= 7 && h < 22, x = unpack(l.x), stimme = erinnernStimme(state, n, g, x);
  for (const k of avail) {
    const a = AKT.indexOf(k), rel = q[a] - mean;
    let v = share * clamp(rel - mq[a], -cap, cap) + (l.c != null ? regelBias(g, l.c, k, g.stufe) : 0);
    mq[a] = R3(mq[a] * 0.98 + rel * 0.02);
    v += (stimme[k] ?? 0) + optionBias(g, k, state.t) + wunschBias(g, l.c, k) + glaubeBias(g, x, k) + einfallBias(g, x, k) + ekBias(state, n, g, a);
    if (g.es && g.vh) v += vorhabenBias(g, k, x); // Vorhaben über mehrere Tage (vorhaben.js): kleiner Zuschlag mit Deckel, danach Nullsumme und Dämpfung in Not wie alles
    if (sicher) v += 0.03 * g.temp.neugier * (1 + 0.3 * (g.stufe - 1)) * unsicherheit(g.welt, a); // Neugier, nur wenn nichts drängt
    if (g.stufe >= 4) v -= habitBias(n, h, k) * (g.stufe - 3) / 4; // Routinen hinterfragen (vorsichtig)
    b[k] = not ? v * 0.3 : v;
  }
  g.mq = alsText(mq, 1000); // Mittel je Handlung im Spielstand als Text (Tausendstel)
  // Das Gelernte ordnet nur um: im Mittel über die möglichen Handlungen ist die Verschiebung null (es macht nichts insgesamt attraktiver)
  const mitte = avail.reduce((m, k) => m + b[k], 0) / (avail.length || 1);
  for (const k of avail) b[k] -= mitte;
  // Not schützt: was ein drängendes Bedürfnis stillt, wird vom Gelernten nie gebremst (der Instinkt bleibt).
  if (n.needs.hunger < 25 && b.eat < 0) b.eat = 0;
  if (n.needs.energy < 30 && b.sleep < 0) b.sleep = 0;
  if (b.pflege < 0) b.pflege = 0; // Beistand für Kranke wird nie abgelernt
  if (n.needs.social < 30 && b.social < 0) b.social = 0;
  if (b.work < 0) b.work = (n.money ?? 0) < 25 ? 0 : (n.money ?? 0) < 150 ? Math.max(b.work, -0.03) : b.work; // Geld für morgen sieht der kurze Blick nicht
  // Satt und gesellig genug: das Gelernte lockt dann nicht zusätzlich zu Essen oder Plaudern (das verdrängte sonst die Arbeit).
  if (n.needs.hunger >= 30 && b.eat > 0) b.eat = 0;
  if (n.needs.social >= 60 && b.social > 0) b.social = 0;
  return b;
}
// Vorstellung: vor wichtigen Entscheidungen (knapp oder drängend) zwei bis drei Möglichkeiten mit dem Weltmodell durchspielen
function vorstellung(state, n, g, l) {
  const s = n.scores, opts = AKT.filter((k) => s[k] > 0).sort((p, q) => s[q] + (l.b[q] ?? 0) - s[p] - (l.b[p] ?? 0));
  if (opts.length < 2) return;
  const knapp = s[opts[0]] + (l.b[opts[0]] ?? 0) - s[opts[1]] - (l.b[opts[1]] ?? 0) < 0.1, draengt = NEEDS.some((k) => n.needs[k] < 25);
  if (!knapp && !draengt) return;
  const vs = vorstellen(g.welt, unpack(l.x), NEEDS.map((k) => n.needs[k]), opts.slice(0, 3).map((k) => AKT.indexOf(k)), state.t);
  const m = vs.reduce((a, v) => a + v.dw, 0) / vs.length, w = 0.6 * g.temp.phant * sicherheit(g, 'koerper');
  l.vb = {}; for (const v of vs) l.vb[AKT[v.a]] = clamp(w * (v.dw - m), -0.08, 0.08); // gilt, solange die Lage frisch ist
  g.vor = { t: state.t, o: vs.map((v) => ({ a: AKT[v.a], dw: v.dw })), a: null, echt: null };
  g.st.vor++;
}

// Wenn eine neue Handlung beginnt: die vorige auswerten und lernen, dann die neue merken
export function wechsel(state, n, g, best) {
  const l = g.lz && state.t - g.lz.t < LZ ? g.lz : null, x = l ? unpack(l.x) : merkmale(state, n, g), q = l ? alsZahlen(l.q, 500) : vorwaerts(g.net, x).q;
  delete g.lz; // nach dem Lernen gilt das alte Netz nicht mehr
  const w1 = wohl(state, n, g), bi = AKT.indexOf(best);
  if (g.ep && g.ep.a >= 0) auswerten(state, n, g, w1, bi >= 0 ? q[bi] : 0, x);
  // Selbstmodell: hätte ich das von mir gedacht?
  if (bi >= 0) {
    const p = lerneIch(g.ich, x, bi), top = p.indexOf(Math.max(...p));
    notiere(g, 'ich', p[top], top === bi);
    g.tagA[bi]++; p.forEach((v, i) => { g.tagP[i] = R2(g.tagP[i] + v); });
    if (top !== bi && p[top] > 0.6) { g.wunder = { t: state.t, text: `Das hätte ich nicht von mir gedacht: ${AKT_NOM[best]} statt ${AKT_NOM[AKT[top]]}.` }; zeichen(state, n, g, 'selbstueberraschung', `erwartet ${AKT_NOM[AKT[top]]} (${Math.round(p[top] * 100)} %), getan ${AKT_NOM[best]}`); }
    if ((best === 'social') && (n.feelings?.angst ?? 0) >= 25) { stir(n, 'stolz', 8, { why: 'hat sich trotz Angst unter Leute getraut', t: state.t }); g.gef2 = { t: state.t, f: 'stolz', text: 'Ich bin stolz, dass ich mich trotz der Angst getraut habe.' }; g.st.g2++; }
  }
  if (g.vor && g.vor.a == null && state.t - g.vor.t < 3) {
    g.vor.a = best;
    const top = [...g.vor.o].sort((a, b) => b.dw - a.dw)[0];
    if (top && top.a !== best && g.anders?.t === state.t) zeichen(state, n, g, 'vorstellung-anders', `vorgestellt: ${AKT_NOM[top.a]} am besten (${top.dw.toFixed(2)}), gewählt: ${AKT_NOM[best]}`);
  }
  g.ep = { x: pack(x), a: bi, w: R3(w1), t: state.t, n0: NEEDS.map((k) => Math.round(n.needs[k])), c: l?.c ?? null, ws: g.ws.some((it) => it.a === 'staunen' || it.a === 'tun' || it.a === 'bedarf') ? 1 : 0 };
  if (g.es) { const ek = aktive(state, n); if (ek.length) g.ep.ek = ek; if (bi === HOBBY && n.doing != null) g.ep.tat = n.doing; }
}

function auswerten(state, n, g, w1, qNeu, xJetzt) {
  const ep = { ...g.ep, x: unpack(g.ep.x) }, r = rate(erlebt(ep.w, w1), state.t - ep.t), lr0 = lernrate(n, g), echt = NEEDS.map((k, i) => (n.needs[k] - ep.n0[i]) / 100);
  // Weltmodell: Vorhersage gegen das Erlebte, daraus Überraschung
  const rest = g.es ? clamp((w1 - ep.w) - (bedWohl(NEEDS.map((k) => n.needs[k])) - bedWohl(ep.n0)), -1, 1) : null; // Änderung des übrigen Wohlbefindens (ohne Bedürfnisse)
  if (g.es) weltNeu(g.welt); // Eigensinn: Weltmodell Fassung 2 (welt.js), das die Uhrzeit des Beginns mitbekommt
  const werr = lerneWelt(g.welt, ep.x, ep.a, echt, rest, ep.t);
  if (g.es) { ekLerne(state, n, g, ep, r); ehLerne(state, g, ep, r); }
  notiere(g, 'koerper', 1 - Math.min(1, g.welt.f[ep.a] / 0.15), werr < 0.06);
  const fz = vorwaerts(g.net, ep.x), q0 = fz.q[ep.a], ziel = r + GAMMA * qNeu;
  const staunen = clamp(werr * 4 + Math.abs(ziel - q0), 0, 1);
  g.staunen = R2(Math.max(g.staunen, staunen));
  const lr = lr0 * (1 + staunen) * (ep.ws ? 1.3 : 1); // Überraschendes und Beachtetes wird stärker gelernt
  const d = lerne(g.net, ep.x, ep.a, ziel, lr, lr * plastisch(n));
  // Mehrschrittige Rückgabe: auch die beiden vorigen Handlungen bekommen ihren Anteil am jetzt Erlebten (langsame Belohnungen)
  let G = ziel;
  for (let i = g.kette.length - 1; i >= 0; i--) { const k = g.kette[i]; G = k.r + GAMMA * G; lerne(g.net, unpack(k.x), k.a, G, lr * 0.4, 0); }
  g.kette.push({ x: pack(ep.x), a: ep.a, r: R3(r) }); if (g.kette.length > NSTEP) g.kette.shift();
  g.mittel = R3((g.mittel ?? 0) * 0.98 + r * 0.02); tagSammeln(g, r); wocheZaehlen(g, ep.a);
  g.err = R3(g.err * 0.97 + Math.abs(d) * 0.03); g.base = R3(g.base * 0.97 + Math.abs(ziel) * 0.03); g.n++;
  // Mittelwerte je Handlung: mz (Ziel) ist der Vergleich für den Fehlerverlauf, mu (Erlebtes) der Maßstab für „besser als sonst“
  const rk = Math.max(0.05, 1 / g.welt.k[ep.a]), mz = [...mittelJe(g, 'mz')], mu = [...mittelJe(g, 'mu')];
  while (mz.length < AKT.length) mz.push(0); while (mu.length < AKT.length) mu.push(0);
  const bd = Math.abs(ziel - mz[ep.a]);
  mz[ep.a] = R3(mz[ep.a] + (ziel - mz[ep.a]) * rk); mu[ep.a] = R3(mu[ep.a] + (r - mu[ep.a]) * rk); g.mz = alsText(mz, 1000); g.mu = alsText(mu, 1000);
  g.heute[0] = R3(g.heute[0] + Math.abs(d)); g.heute[1]++; g.heute[2] = R3((g.heute[2] ?? 0) + bd);
  notiere(g, 'handeln', vertrauen(g), Math.abs(d) < 0.1);
  if (d < -0.2 && vertrauen(g) > 0.4 && q0 > 0.05) { // eigener Fehler bemerkt; war die Sicherheit gering, war der Zweifel berechtigt
    g.irrtum = { t: state.t, text: `${AKT_NOM[AKT[ep.a]]} hat mir nicht so gutgetan, wie ich dachte.` }; g.st.irr++;
    if (sicherheit(g, 'handeln') < 0.45) zeichen(state, n, g, 'zweifel', `Sicherheit ${Math.round(sicherheit(g, 'handeln') * 100)} %, Erwartung ${q0.toFixed(2)}, erlebt ${ziel.toFixed(2)}`);
  }
  // Begriff und eigene Regel; anhaltend hoher Fehler in einer Gegend lässt eine Einheit wachsen
  const c = ordne(g, fz.h, ep.x, state.t);
  erfahre(state, n, g, c, ep.a, r, d, n.lastActionEvent);
  if (c.e > 0.16 && c.n > 25 && einheiten(g.net) < maxEinheiten(n, g) && state.t - (g.tNeu ?? -1e9) > NEU_PAUSE) {
    neueEinheit(g, g.net, ep.x); begriffeWachsen(g); g.tNeu = state.t; g.st.neu++; c.e = 0.1;
    g.log.push({ t: state.t, text: `Neue Einheit (${einheiten(g.net)}): ${name(g, c) ?? 'eine Lage'} wurde immer wieder falsch eingeschätzt.` });
  }
  if (g.vor?.a === AKT[ep.a] && g.vor.echt == null) { // Vorstellung gegen Wirklichkeit
    const dwEcht = R3(NEEDS.reduce((s, k, i) => { const u0 = 1 - ep.n0[i] / 100, u1 = 1 - n.needs[k] / 100; return s + u0 * u0 - u1 * u1; }, 0));
    g.vor.echt = dwEcht; const v = g.vor.o.find((o) => o.a === g.vor.a);
    if (v) { g.vorF = R3(g.vorF * 0.9 + Math.abs(v.dw - dwEcht) * 0.1); g.vorN = Math.min(999, g.vorN + 1); }
    g.vor.o = v ? [v] : []; // geprüft: nur die gewählte Möglichkeit bleibt
  }
  // Spur für den längeren Blick: was ist sechs Stunden später daraus geworden?
  g.spur.push({ x: pack(ep.x), a: ep.a, w: ep.w, t: ep.t });
  while (g.spur.length && (state.t - g.spur[0].t >= 360 || g.spur.length > 3)) { const s = g.spur.shift(); if (state.t - s.t >= 360) langeSicht(g, s, rate(erlebt(s.w, w1), state.t - s.t)); }
  // Für die Nacht merken: die stärksten Erlebnisse des Tages
  g.tag.push({ x: pack(ep.x), a: ep.a, z: R3(ziel), s: R3(Math.abs(d) + Math.abs(r)) }); g.tag.sort((p, q) => q.s - p.s); if (g.tag.length > 3) g.tag.length = 3;
  let erinnerung = null;
  if (staunen > 0.6 && g.ws.some((it) => it.a === 'staunen') && state.t - (g.tMerk ?? -1e9) > 1440 && n.mem.episodes.length < 190) { // starke Überraschung prägt sich ein
    g.tMerk = state.t;
    erinnerung = addEpisode(n.mem, { t: state.t, who: [], kind: 'erkenntnis', feeling: r > 0 ? 15 : -15, importance: 4, text: `Das hat mich überrascht: ${AKT_NOM[AKT[ep.a]]} ${r > 0 ? 'tat mir viel besser' : 'tat mir viel schlechter'} als gedacht.` });
  }
  // Weitere Lernwege: Gefühlsfarbe, Erinnerungen, Abfolgen, Rat und Einfälle prüfen, Rausch, Nachahmung
  konditioniere(state, n, g, ep, r);
  merkeEpisode(state, n, g, ep, r - (mittelJe(g)[ep.a] ?? 0), erinnerung); // stark heißt: viel besser oder schlechter als sonst
  folge(state, n, g, ep.a, r);
  glaubePruefe(state, n, g, ep, r, c);
  einfallPruefe(state, n, g, ep, r, c);
  rauschLernen(g, ep.x, xJetzt, r);
  nachahmen(state, n, ep.a, r);
}

// Der längere Blick färbt die Wertung des Begriffs, in dem es geschah (der Netzwert bleibt beim kurzen Blick)
function langeSicht(g, s, r) { const c = naechster(g, vorwaerts(g.net, unpack(s.x)).h); if (c) c.lang = R2((c.lang ?? 0) * 0.9 + r * 0.1); }

// Rausch: das Hochgefühl kommt sofort, Kater und Entzug später. Aus beidem wächst Maß halten (g.mass > 0) oder eine Gewohnheit (< 0).
function rauschLernen(g, x0, x1, r) {
  const rausch = x0[M.rausch], nach = x1[M.kater] - x0[M.kater];
  if (rausch < 0.1 && nach <= 0.05) return;
  const sp = (g.rsp ??= [0, 0]); // gleitend: Freude im Rausch, Leid danach
  if (rausch >= 0.1) sp[0] = R3(sp[0] * 0.9 + Math.max(0, r) * rausch * 0.1);
  if (nach > 0.05) sp[1] = R3(sp[1] * 0.9 + nach * 0.1);
  g.mass = R3(clamp((g.mass ?? 0) + 0.05 * (sp[1] - sp[0]), -0.3, 0.6));
}

// Soziales Lernen: wer bemerkt, wie es einer gemochten Person mit einer Handlung ergeht, lernt ein wenig mit
function nachahmen(state, n, a, r) {
  if (Math.abs(r) < 0.05) return;
  for (const m of state.npcs) {
    const mg = m.gehirn; if (m === n || !mg || !mg.bem.includes(n.name)) continue;
    const aff = peekRelation(m.rel, n.name).affection, kind = (m.eltern ?? []).includes(n.name), vorbild = m.vorbild === n.name || aff >= 60;
    if (aff < 30 && !vorbild && !kind) continue;
    const xm = merkmale(state, m, mg), q = vorwaerts(mg.net, xm).q[a], rat = sicherheit(mg, 'handeln') < 0.4 ? 2 : 1; // wer unsicher ist, hört mehr auf andere
    lerne(mg.net, xm, a, q + 0.5 * r, lernrate(m, mg) * 0.3 * rat * (kind ? 1.5 : vorbild ? 1.3 : 1), 0); mg.st.nach++;
    if (kind && r > 0.05) { // Lehren: eine eigene Regel zu dieser Handlung geht ans Kind über
      const rg = n.gehirn.regeln.find((x) => x.a === a && x.s > 0 && !x.von);
      if (rg && !mg.regeln.some((x) => x.text === rg.text) && mg.regeln.length < maxRegeln(mg)) { regelAufnehmen(mg, { id: ++mg.rid, c: -1, a, s: 1, t: state.t, text: rg.text, von: n.name, w: 0.05 }); mg.log.push({ t: state.t, text: `Von ${n.name} gelernt: „${rg.text}“` }); }
      else lehreAblauf(state, n, m);
    }
  }
}
