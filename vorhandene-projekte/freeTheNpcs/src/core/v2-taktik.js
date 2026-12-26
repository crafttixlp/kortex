// Vertiefung Taktiken (14c): Wer überreden will, wählt eine Taktik; jede wirkt bei bestimmten Charakteren und hat einen Preis.
// Bestehendes bleibt (influence.js: persuade rechnet Haltung, Reaktanz und Abnutzung nach Zahlen, social.js trägt Wendepunkte ein). Hier kommt nur Zusätzliches:
// 1. Taktikwahl nach einem Überzeugungsversuch (sachlich, schmeicheln, Gegenleistung, Freundschaft, Mitleid, andere, Druck), kleine Zusatzwirkung samt Preis.
// 2. Durchschauen (Misstrauische erkennen Schmeichelei und warnen andere), Trotz im selben Gespräch (jeder weitere Versuch wirkt gegenteilig).
// 3. Nachts: Meinungsführer, Gruppendruck, stille Wirkung durch Taten (und die Gefallen dahinter), Vermitteln durch einen Dritten, Aushandeln mit zwei Versprechen.
// Alles aus Zahlen der Beteiligten; Zufall nur über festen Hash. Jedes Ereignis mit Akteur, Grund und Ursache.
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { stir } from './inner.js';
import { TOPICS, standing, feel, topicOf } from './influence.js';
import { rufScore, RUF_STEP } from './village.js';
import { erwachsen } from './leben.js';
import { v2Zustand, v2Stat, zufall01, clamp, nv, npcByName, sortiert, tagVon, decke, hat, DAY } from './v2-basis.js';

export const TAKTIKEN = ['sachlich', 'schmeicheln', 'gegenleistung', 'freundschaft', 'mitleid', 'verweisen', 'druck'];
export const TAKTIK_NAME = { sachlich: 'sachlich begründen', schmeicheln: 'Schmeicheln', gegenleistung: 'eine Gegenleistung anbieten', freundschaft: 'an die Freundschaft erinnern', mitleid: 'Mitleid wecken', verweisen: 'auf andere verweisen', druck: 'Druck machen' };
export const TAKTIK_PAUSE = 6 * DAY, FUEHRER_MIN = 3, HILFE_FENSTER = 14 * DAY;
const att = (n, id) => n.attitudes?.[id] ?? 0;
const aff = (a, b) => peekRelation(a.rel, b.name).affection;
const trust = (a, b) => peekRelation(a.rel, b.name).trust;
const freunde = (state, n, min = 30) => state.npcs.filter((o) => o !== n && erwachsen(o) && aff(n, o) >= min);

// Wesenszüge als Zahlen (nichts Zufälliges): wem welche Taktik liegt
const nuechtern = (n) => (n.w?.work ?? 1) >= 1.2;
const stolz = (n) => hat(n, 'stolz') || (n.grudge ?? 1) >= 1.3 || zufall01('v2-stolz', n.name) < 0.25;
const gierig = (n) => n.money < 15 || (n.w?.eat ?? 1) >= 1.5;
const gutmuetig = (n) => hat(n, 'gutmütig') || (n.forgive ?? 1) >= 1.5;
// Haltungen dürfen durch Dorfdruck (Meinungsführer, Gruppendruck) nicht verschmelzen: je Bewohner und Thema höchstens DRUCK_MAX Punkte je Jahr; Sture und Einzelgänger lassen sich vom Meinungsführer gar nicht ziehen
export const DRUCK_MAX = 6, DRUCK_JAHR = 365 * DAY, FUEHRER_RATE = 0.004;
function druckPlatz(state, n, tid) { const b = ((nv(n).druck ??= {})[tid] ??= { t: Math.round(state.t), s: 0 }); if (state.t - b.t >= DRUCK_JAHR) { b.t = Math.round(state.t); b.s = 0; } return Math.max(0, DRUCK_MAX - b.s); }
function druckSchritt(state, n, tid, ziel, rate, fest = null) { // bewegt n.attitudes[tid] ein Stück zu ziel, begrenzt durch das Jahresbudget
  const platz = druckPlatz(state, n, tid); if (platz <= 0) return 0;
  const d = fest != null ? Math.sign(ziel - att(n, tid)) * fest : (ziel - att(n, tid)) * rate, step = Math.sign(d) * Math.min(Math.abs(d), platz);
  n.attitudes[tid] = clamp(att(n, tid) + step, -100, 100); nv(n).druck[tid].s += Math.abs(step); return Math.abs(step);
}
const gesellig = (n) => (n.w?.social ?? 1) >= 1.2, einzel = (n) => (n.w?.social ?? 1) < 0.6;
const aengstlich = (n) => (n.feelings?.angst ?? 0) >= 15 || zufall01('v2-aengstlich', n.name) < 0.25;
const misstrauisch = (n) => (n.grudge ?? 1) >= 1.3 || (n.curious && zufall01('v2-durchschau', n.name) < 0.3);
const inNot = (n) => n.money < 8 || (n.mood ?? 0) < -30 || (nv(n).stress ?? 0) >= 60;

export function taktikWahl(state, S, L, topic) {
  const r = peekRelation(L.rel, S.name), tag = tagVon(state);
  const fit = { sachlich: nuechtern(L) ? 0.5 : 0.2, schmeicheln: stolz(L) ? 0.55 : 0.15, gegenleistung: gierig(L) ? 0.6 : 0.1, freundschaft: r.affection >= 50 ? 0.7 : 0, mitleid: inNot(S) ? (gutmuetig(L) ? 0.65 : 0.3) : 0, verweisen: einzel(L) ? 0 : gesellig(L) ? 0.5 : 0.15, druck: aengstlich(L) ? 0.5 : 0.05 };
  fit.druck += ((S.grudge ?? 1) >= 1.3 ? 0.2 : 0); fit.schmeicheln += (gesellig(S) ? 0.1 : 0);
  let best = null;
  for (const k of TAKTIKEN) { const v = fit[k] + 0.3 * zufall01('v2-tk', S.name, L.name, topic, tag, k); if (fit[k] > 0 && (!best || v > best.v)) best = { k, v }; }
  return best?.k ?? 'sachlich';
}

// Nach einem Gespräch: jeder Überzeugungsversuch (rec.influence) trägt eine Taktik; kleine Zusatzwirkung, nie ein Ersatz der bestehenden Rechnung
export function taktikNach(state, rec) {
  if (!v2Zustand(state)) return;
  const zaehl = {};
  for (const inf of rec.influence ?? []) {
    const S = npcByName(state, inf.from), L = npcByName(state, inf.to); if (!S || !L || !TOPICS.some((t) => t.id === inf.topic)) continue;
    const key = `${S.name}>${L.name}`; zaehl[key] = (zaehl[key] || 0) + 1;
    const dir = Math.sign(att(S, inf.topic) - att(L, inf.topic)) || 1;
    if (zaehl[key] >= 2) { // Trotz: wer weiter bedrängt wird, stellt sich quer
      const k = zaehl[key] - 1;
      L.attitudes[inf.topic] = clamp(att(L, inf.topic) - dir * 1.5 * k, -100, 100); adjust(L.rel, S.name, { affection: -0.5 * k }, state.t); v2Stat(state, 'trotzImGespraech');
      continue;
    }
    const k = taktikWahl(state, S, L, inf.topic); v2Stat(state, `tk-${k}`);
    const push = wirkung(state, rec, S, L, inf, k);
    if (push) L.attitudes[inf.topic] = clamp(att(L, inf.topic) + dir * push, -100, 100);
    const h = [...(L.influences ?? [])].reverse().find((x) => x.from === S.name && x.topic === inf.topic); if (h) h.taktik = k;
    (nv(L).herkunft ??= {})[inf.topic] = { von: S.name, taktik: k, t: Math.round(state.t) };
  }
}
function gefallenEinloesen(state, S, L) { const s = nv(L).schuld; if (!s?.[S.name]) return 0; s[S.name]--; if (!s[S.name]) delete s[S.name]; v2Stat(state, 'gefallenEingeloest'); return 1.5; }
function wirkung(state, rec, S, L, inf, k) {
  const c = nv(S), t = Math.round(state.t), pa = (c.tkT ??= {}), erst = t - (pa[L.name] ?? -Infinity) >= TAKTIK_PAUSE;
  const meld = (type, reason, text, extra = {}) => { if (!erst) return; pa[L.name] = t; emit(state, { type, actor: extra.actor ?? S.name, about: extra.about ?? L.name, cause: rec.event ?? null, reason, text }); };
  switch (k) {
    case 'sachlich': return nuechtern(L) ? 2 : 0.5;
    case 'schmeicheln': {
      if (misstrauisch(L)) { // durchschaut: das kostet Vertrauen, und andere werden gewarnt
        adjust(L.rel, S.name, { trust: -3 }, state.t); v2Stat(state, 'durchschaut');
        for (const o of freunde(state, L).filter((x) => x !== S).slice(0, 2)) adjust(o.rel, S.name, { trust: -1 }, state.t);
        emit(state, { type: 'durchschaut', actor: L.name, about: S.name, cause: rec.event ?? null, reason: `traut ${S.name} nicht und hat die Schmeichelei erkannt, und warnt Freunde`, text: `${L.name} durchschaut die Schmeichelei von ${S.name}` });
        return 0;
      }
      if (stolz(L)) { feel(L, 2, `wurde von ${S.name} gelobt`, state.t); adjust(L.rel, S.name, { affection: 0.5 }, state.t); return 2; }
      return 0.3;
    }
    case 'gegenleistung': {
      const p = (gierig(L) ? 2.5 : 0.8) + gefallenEinloesen(state, S, L);
      adjust(L.rel, S.name, { affection: -0.4 }, state.t); // aus der Beziehung wird ein Geschäft
      meld('taktik', `bot ${L.name} etwas dafür an, dass ${L.name} die Sache anders sieht, und machte die Freundschaft damit ein Stück zum Geschäft`, `${S.name} bietet ${L.name} eine Gegenleistung an`);
      return p;
    }
    case 'freundschaft': { // nutzt sich bei Häufung ab
      const bm = (c.bm ??= {}), n = bm[L.name] ?? { n: 0, t: 0 }; if (t - n.t > 20 * DAY) n.n = 0;
      const p = Math.max(0, 2.5 - 0.8 * n.n) + gefallenEinloesen(state, S, L); bm[L.name] = { n: n.n + 1, t };
      if (p === 0) meld('taktik', `erinnert ${L.name} schon wieder an die Freundschaft, aber das zieht nicht mehr`, `${S.name} beruft sich zu oft auf die Freundschaft`);
      return p;
    }
    case 'mitleid': return inNot(S) ? (gutmuetig(L) ? 2.5 : 0.8) : 0; // wirkt nur bei echter Not
    case 'verweisen': {
      const dafuer = freunde(state, L).filter((o) => o !== S && Math.sign(att(o, inf.topic)) === Math.sign(att(S, inf.topic)) && Math.abs(att(o, inf.topic)) >= 30).length;
      return dafuer >= 1 ? 2 : 0;
    }
    default: { // Druck: wirkt bei Ängstlichen, senkt Zuneigung deutlich und erzeugt Groll
      adjust(L.rel, S.name, { affection: -3 }, state.t); stir(L, 'aerger', 8, { about: S.name, why: `${S.name} hat Druck gemacht`, t: state.t });
      meld('taktik', `machte ${L.name} Druck, damit ${L.name} nachgibt, und erntet dafür Groll`, `${S.name} setzt ${L.name} unter Druck`);
      return aengstlich(L) ? 3 : 1;
    }
  }
}

// ---------- nachts ----------
export function taktikNacht(state) {
  const V = v2Zustand(state); if (!V) return;
  scanHilfe(state); fuehrer(state); gruppendruck(state); stilleWirkung(state); schnorrer(state); vermitteln(state); aushandeln(state);
}
const HILFE = new Set(['hilfe', 'beistand', 'geschenk', 'koerper-hilfe']);
function scanHilfe(state) { // jede Hilfe wird als offener Gefallen vermerkt
  const V = state.v2;
  for (const e of state.events) {
    if (e.id < V.ev || !HILFE.has(e.type) || !e.about) continue;
    const a = npcByName(state, e.actor), b = npcByName(state, e.about); if (!a || !b) continue;
    (V.hilfe[e.actor] ??= []).push({ to: e.about, t: Math.round(e.t), ev: e.id }); decke(V.hilfe[e.actor], 24);
    const s = (nv(b).schuld ??= {}); s[e.actor] = Math.min(6, (s[e.actor] || 0) + 1);
    (nv(b).genommen ??= []).push({ von: e.actor, t: Math.round(e.t) }); decke(nv(b).genommen, 12);
  }
  V.ev = state.nextEventId;
}
// Meinungsführer: hohes Ansehen und viele Freunde prägen die Meinung im Dorf
function fuehrer(state) {
  const V = state.v2;
  const wert = (n) => (freunde(state, n, 25).length >= FUEHRER_MIN ? 100 * standing(state, n) + rufScore(state, n.name) / 2 : -1);
  let best = null; for (const n of sortiert(state)) { if (!erwachsen(n)) continue; const v = wert(n); if (v > 0 && (!best || v > best.v)) best = { n, v }; }
  const cur = V.fuehrer && npcByName(state, V.fuehrer), cv = cur ? wert(cur) : -1;
  if (best && best.n.name !== V.fuehrer && (cv < 0 || best.v > cv + 8) && best.v >= 20) {
    V.fuehrer = best.n.name; v2Stat(state, 'fuehrerWechsel');
    emit(state, { type: 'meinungsfuehrer', actor: best.n.name, reason: `ist bei vielen im Dorf beliebt und angesehen, auf das eigene Wort wird gehört`, text: `${best.n.name} prägt jetzt die Meinung im Dorf` });
  } else if (!cur || cv < 0) V.fuehrer = cur && cv >= 0 ? V.fuehrer : null;
  const f = V.fuehrer && npcByName(state, V.fuehrer); if (!f) return;
  for (const n of state.npcs) { // wer die Meinungsführung mag, rückt ein Stück an ihre Haltung heran
    if (n === f || !erwachsen(n) || aff(n, f) < 25 || (n.grudge ?? 1) >= 1.4 || einzel(n)) continue;
    for (const t of TOPICS) druckSchritt(state, n, t.id, att(f, t.id), FUEHRER_RATE);
    v2Stat(state, 'fuehrerWirkung');
  }
}
// Gruppendruck: denkt die Mehrheit der Freunde anders, zieht das mit; Sture und Einzelgänger widerstehen
function gruppendruck(state) {
  const tag = tagVon(state);
  for (const n of sortiert(state)) {
    if (!erwachsen(n) || (n.grudge ?? 1) >= 1.4 || einzel(n) || tag - (nv(n).gdT ?? -99) < 10) continue;
    const fr = freunde(state, n, 30); if (fr.length < 3) continue;
    for (const t of TOPICS) {
      const mine = att(n, t.id), gegen = fr.filter((o) => Math.abs(att(o, t.id)) >= 30 && Math.sign(att(o, t.id)) !== Math.sign(mine));
      const mittel = gegen.length ? gegen.reduce((s, o) => s + att(o, t.id), 0) / gegen.length : 0;
      if (gegen.length / fr.length < 0.6 || Math.abs(mittel - mine) < 40 || zufall01('v2-gd', n.name, t.id, tag) >= 0.25) continue;
      if (!druckSchritt(state, n, t.id, mittel, 0, 2)) continue;
      nv(n).gdT = tag; v2Stat(state, 'gruppendruck');
      emit(state, { type: 'gruppendruck', actor: n.name, about: gegen[0].name, reason: `sieht, dass die meisten Freunde bei ${topicOf(t.id).label} anders denken, und gibt ein Stück nach`, text: `${n.name} schließt sich bei ${topicOf(t.id).label} den Freunden an` });
      break;
    }
  }
}
// Stille Wirkung: wer regelmäßig hilft, überzeugt mehr als jeder Satz
function stilleWirkung(state) {
  const V = state.v2, tag = tagVon(state);
  for (const [name, liste] of Object.entries(V.hilfe)) {
    const h = npcByName(state, name); if (!h) continue;
    const jung = liste.filter((x) => state.t - x.t < HILFE_FENSTER), an = [...new Set(jung.map((x) => x.to))];
    if (jung.length < 3 || an.length < 2 || tag - (nv(h).swT ?? -99) < 40) continue;
    nv(h).swT = tag; v2Stat(state, 'stilleWirkung');
    let letzter = null;
    for (const to of an) { const m = npcByName(state, to); if (!m) continue; adjust(m.rel, name, { trust: 1 }, state.t); m.attitudes.geben = clamp(att(m, 'geben') + (att(h, 'geben') > 20 ? 2 : 0.5), -100, 100); letzter = jung.find((x) => x.to === to).ev; }
    emit(state, { type: 'stille-wirkung', actor: name, about: an[0], cause: letzter, reason: `hilft seit Wochen immer wieder, ${an.length} im Dorf haben es erlebt, und das überzeugt mehr als jedes Wort`, text: `${name} überzeugt durch Taten statt durch Worte` });
  }
}
// Wer oft nimmt und nie gibt, verliert Ansehen
function schnorrer(state) {
  const tag = tagVon(state);
  for (const m of sortiert(state)) {
    const g = nv(m).genommen; if (!g || tag - (nv(m).snT ?? -99) < 20) continue;
    const jung = g.filter((x) => state.t - x.t < 30 * DAY); if (jung.length < 4) continue;
    if ((state.v2.hilfe[m.name] ?? []).some((x) => state.t - x.t < 30 * DAY)) continue;
    nv(m).snT = tag; v2Stat(state, 'nimmtNur');
    const wer = npcByName(state, jung[0].von); if (!wer) continue;
    if (state.ruf?.[m.name]) state.ruf[m.name].verlaesslich = clamp(state.ruf[m.name].verlaesslich - RUF_STEP, -100, 100);
    emit(state, { type: 'nimmt-nur', actor: wer.name, about: m.name, reason: `hat ${m.name} ${jung.length}-mal geholfen und nie etwas zurückbekommen, und sagt das auch anderen`, text: `${m.name} nimmt nur und gibt nichts zurück` });
  }
}
// Vermitteln: ein Dritter, dem beide trauen, schlichtet einen Streit; gelingt es, gewinnt er Ansehen (die Dorfstimme schlichtet in schlichtung.js)
function vermitteln(state) {
  const V = state.v2, tag = tagVon(state), ns = sortiert(state).filter(erwachsen);
  for (const a of ns) for (const b of ns) {
    if (a.id >= b.id || aff(a, b) > -20 || aff(b, a) > -20 || tag - (nv(a).vmT?.[b.name] ?? -99) < 12) continue;
    const d = ns.filter((x) => x !== a && x !== b && trust(a, x) >= 40 && trust(b, x) >= 40 && aff(a, x) >= 10 && aff(b, x) >= 10).sort((x, y) => trust(a, y) + trust(b, y) - trust(a, x) - trust(b, x))[0];
    if (!d || zufall01('v2-vm', a.name, b.name, tag) >= 0.2) continue;
    (nv(a).vmT ??= {})[b.name] = tag;
    const chance = clamp((trust(a, d) + trust(b, d)) / 200 - 0.2 * ((a.grudge ?? 1) + (b.grudge ?? 1) - 2) + (d.curious ? 0.05 : 0) + 0.2, 0.15, 0.8), ok = zufall01('v2-vm-ok', a.name, b.name, d.name, tag) < chance;
    if (ok) {
      for (const [x, y] of [[a, b], [b, a]]) adjust(x.rel, y.name, { affection: 6, trust: 2 }, state.t);
      if (state.ruf?.[d.name]) state.ruf[d.name].freundlich = clamp(state.ruf[d.name].freundlich + RUF_STEP, -100, 100);
      stir(d, 'stolz', 8, { about: a.name, why: `hat den Streit zwischen ${a.name} und ${b.name} beigelegt`, t: state.t }); v2Stat(state, 'vermittelt');
    } else { adjust(d.rel, a.name, { affection: -0.5 }, state.t); adjust(d.rel, b.name, { affection: -0.5 }, state.t); v2Stat(state, 'vermittlungGescheitert'); }
    emit(state, { type: ok ? 'vermittlung' : 'vermittlung-gescheitert', actor: d.name, about: a.name, reason: `${a.name} und ${b.name} trauen beide ${d.name} und streiten sich; ${d.name} geht dazwischen`, text: ok ? `${d.name} legt den Streit zwischen ${a.name} und ${b.name} bei` : `${d.name} kann den Streit zwischen ${a.name} und ${b.name} nicht beilegen` });
    return; // höchstens ein Fall pro Nacht
  }
}
// Aushandeln: Bitte und Gegenbitte werden ein Handel; beide Seiten speichern ein Versprechen
const KANN = (n, id) => n.hobbies?.[id]?.skill ?? 0;
function aushandeln(state) {
  const V = state.v2, tag = tagVon(state);
  for (const z of [...V.zusagen]) { // fällige Versprechen einlösen
    if (state.t < z.bis) continue;
    V.zusagen.splice(V.zusagen.indexOf(z), 1);
    const a = npcByName(state, z.a), b = npcByName(state, z.b); if (!a || !b) continue;
    const bricht = zufall01('v2-zusage', z.id) < 0.12 ? z.a : null;
    for (const nm of [z.a, z.b]) { const x = npcByName(state, nm); x.v2.zusagen = (x.v2.zusagen ?? []).filter((q) => q.id !== z.id); }
    if (bricht) { const gb = npcByName(state, z.b); adjust(gb.rel, z.a, { trust: -5, affection: -2 }, state.t); v2Stat(state, 'zusageGebrochen'); emit(state, { type: 'zusage-gebrochen', actor: z.a, about: z.b, cause: z.ev, reason: `hat ${z.b} versprochen, im Tausch bei ${z.ha} zu helfen, und die Zeit dafür nicht gefunden`, text: `${z.a} bricht die Abmachung mit ${z.b}` }); continue; }
    lehre(a, z.hb, 3); lehre(b, z.ha, 3);
    for (const [x, y] of [[a, b], [b, a]]) adjust(x.rel, y.name, { trust: 3, affection: 1 }, state.t);
    v2Stat(state, 'zusageErfuellt');
    emit(state, { type: 'zusage-erfuellt', actor: z.b, about: z.a, cause: z.ev, reason: `hat sich an die Abmachung gehalten: ${z.a} half bei ${z.ha}, ${z.b} bei ${z.hb}`, text: `${z.a} und ${z.b} haben den Handel gehalten` });
  }
  if (V.zusagen.length >= 2 || tag - (V.letzteZusage ?? -99) < 4) return;
  const ns = sortiert(state).filter((n) => erwachsen(n) && !n.reise);
  for (const a of ns) for (const b of ns) {
    if (a.id >= b.id || aff(a, b) < 15 || aff(b, a) < 15 || V.zusagen.some((z) => z.a === a.name || z.b === a.name || z.a === b.name || z.b === b.name)) continue;
    const ha = Object.keys(a.hobbies ?? {}).find((h) => KANN(a, h) >= 35 && KANN(b, h) < 15), hb = Object.keys(b.hobbies ?? {}).find((h) => KANN(b, h) >= 35 && KANN(a, h) < 15);
    if (!ha || !hb || zufall01('v2-aus', a.name, b.name, tag) >= 0.15) continue;
    const z = { id: ++V.seq, a: a.name, b: b.name, ha, hb, bis: Math.round(state.t + (3 + 4 * zufall01('v2-aus-t', a.name, b.name, tag)) * DAY), ev: null };
    z.ev = emit(state, { type: 'aushandeln', actor: a.name, about: b.name, reason: `bietet ${b.name} Hilfe bei ${ha} an, wenn ${b.name} dafür bei ${hb} hilft, und beide sagen zu`, text: `${a.name} und ${b.name} handeln einen Tausch von Hilfe aus` });
    V.zusagen.push(z); V.letzteZusage = tag; v2Stat(state, 'ausgehandelt');
    for (const [x, y, g, e] of [[a, b, ha, hb], [b, a, hb, ha]]) { (nv(x).zusagen ??= []).push({ id: z.id, mit: y.name, gibt: g, bekommt: e }); decke(nv(x).zusagen, 3); }
    return;
  }
}
function lehre(n, id, d) { const r = n.hobbies?.[id]; if (r) r.skill = clamp(r.skill + d * (1 - r.skill / 100), 0, 100); } // Können wächst um ein Stück (kein Zufall)

export const describeTaktik = (state, n) => {
  const v = n.v2 ?? {}, out = [];
  for (const [id, h] of Object.entries(v.herkunft ?? {})) out.push(`Meinung zu ${topicOf(id).label}: zuletzt von ${h.von} durch ${TAKTIK_NAME[h.taktik]} geprägt`);
  if (state.v2?.fuehrer === n.name) out.push('Meinungsführer im Dorf');
  for (const z of v.zusagen ?? []) out.push(`Abgemacht mit ${z.mit}: Hilfe bei ${z.gibt} gegen Hilfe bei ${z.bekommt}`);
  return out;
};
