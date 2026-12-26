// Weitere Ideen zum Zusammenleben (14a): Stammtisch (Freitag 19 Uhr am Marktplatz: die Neuigkeiten des Tages machen die Runde), Dorfdienste (reihum übernimmt jeder
// eine Aufgabe für alle, wer sich drückt, fällt auf), Willkommen und Abschied (Zugezogene werden vorgestellt, Reisende ins Nachbardorf verabschiedet und zurück begrüßt;
// wie herzlich, zeigt den Zustand des Dorfes). Ein Wegziehen für immer gibt es im Kern nicht; Abschied von Verstorbenen ist die Trauerfeier (abschied.js), nicht doppelt gebaut.
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { adjust } from './relations.js';
import { stir } from './inner.js';
import { spreadRuf } from './village.js';
import { gewissen } from './gewissen.js';
import { hourOf } from './world.js';
import { zusZustand, zusStat, zufall01, clamp, aff, namen, tagVon, wochentag, npcByName, sortiert, zn, da, decke, MAX_HIST, DAY } from './zus-basis.js';
import { aushaengen } from './zus-brett.js';
import { erwachsen } from './leben.js';

const sozial = (n) => clamp(((n.w?.social ?? 1) - 0.35) / 1.35, 0, 1);
export const STAMM_TAG = 4, STAMM_H = 19; // Freitag, 19 Uhr
export const DIENSTE = [
  { was: 'den Marktplatz fegen', fertig: 'den Marktplatz gefegt' }, { was: 'die Bänke im Park streichen', fertig: 'die Bänke im Park gestrichen' },
  { was: 'den Weg zur Bäckerei ausbessern', fertig: 'den Weg zur Bäckerei ausgebessert' }, { was: 'die Laternen am Marktplatz putzen', fertig: 'die Laternen am Marktplatz geputzt' },
];
export const NEUIGKEITEN = new Set(['verein-gegruendet', 'hilfe-geleistet', 'dorf-hilfe', 'wettbewerb', 'fest', 'zuzug', 'willkommen', 'verein-vorsitz', 'rivalitaet', 'weitergabe', 'dorfdienst-erledigt', 'kreis']);

export function dorfDaily(state) {
  const Z = zusZustand(state); if (!Z) return;
  willkommenDaily(state, Z);
}
// Alle 30 Spielminuten (nur zur ersten Hälfte einer Stunde): Stammtisch am Freitag, Dienste am Montag und Sonntag
export function dorfTakt(state) {
  const Z = state.zus, h = Math.floor(hourOf(state.t)), tag = tagVon(state), wt = wochentag(state);
  if (state.t % 60 >= 30) return;
  if (wt === STAMM_TAG && h === STAMM_H && Z.stamm.tag !== tag) { Z.stamm.tag = tag; stammtisch(state, Z, tag); }
  if (wt === 0 && h === 8 && Z.dienst.tag !== tag) { Z.dienst.tag = tag; zuteilen(state, Z, tag); }
  if (wt === 6 && h === 20 && Z.dienst.wer && Z.dienst.status === 'offen') abrechnen(state, Z, tag);
}

// ---------- Stammtisch ----------
function stammtisch(state, Z, tag) {
  const gaeste = sortiert(state).filter((n) => da(n) && (n.needs?.energy ?? 100) >= 20 && zufall01('zus-stamm', n.name, tag) < 0.25 + 0.5 * sozial(n) + (zn(n).stammT === tag - 7 ? 0.15 : 0));
  if (gaeste.length < 3) return;
  const wirt = [...gaeste].sort((a, b) => sozial(b) - sozial(a) || a.id - b.id)[0];
  const neu = state.events.filter((e) => NEUIGKEITEN.has(e.type) && state.t - e.t <= DAY && e.t <= state.t).slice(-3);
  const id = emit(state, { type: 'stammtisch', actor: wirt.name, cause: Z.stamm.ev ?? null, reason: `ist gesellig und sitzt jeden Freitag um ${STAMM_H} Uhr am Marktplatz, wo die Neuigkeiten des Tages die Runde machen`, text: `Am Stammtisch am Marktplatz sitzen ${namen(gaeste.map((n) => n.name))}${neu.length ? `, ${neu.length} Neuigkeit${neu.length > 1 ? 'en' : ''} machen die Runde` : ''}` });
  Z.stamm.ev = id; Z.stamm.n++; zusStat(state, 'stammtisch'); zusStat(state, 'stammGaeste', gaeste.length);
  for (const n of gaeste) {
    zn(n).stammT = tag;
    for (const o of gaeste) if (o !== n) adjust(n.rel, o.name, { affection: 0.1, familiarity: 0.4 }, state.t);
    stir(n, 'freude', 3, { about: wirt.name, why: 'war am Stammtisch', t: state.t });
    for (const e of neu) {
      if (e.actor === n.name || n.mem.episodes.some((x) => x.event === e.id)) continue;
      addEpisode(n.mem, { t: state.t, who: [e.actor], kind: 'stammtisch', feeling: 2, importance: 2, source: wirt.name, event: e.id, text: `Am Stammtisch habe ich gehört: ${e.text}.` });
      zusStat(state, 'stammNeuigkeit');
    }
  }
  for (const e of neu) { // wer geholfen hat, dessen Ansehen wächst: der Betroffene erzählt es der Runde
    if (e.type !== 'hilfe-geleistet' || !e.about) continue;
    const teller = gaeste.find((n) => n.name === e.about) ?? wirt;
    for (const L of gaeste.filter((n) => n !== teller && n.name !== e.actor).slice(0, 2)) spreadRuf(state, { teller: teller.name, listener: L.name, about: e.actor, dim: 'grosszuegig', sign: 1 }, id);
  }
}

// ---------- Dorfdienste ----------
function zuteilen(state, Z, tag) {
  const D = Z.dienst, rota = sortiert(state).filter((n) => erwachsen(n) && !n.reise).map((n) => n.name); if (rota.length < 3) return;
  const prev = D.wer, idx = prev ? rota.indexOf(prev) : -1, wer = npcByName(state, rota[(idx + 1) % rota.length]);
  if (!wer) return;
  D.art = (D.art + 1) % DIENSTE.length; D.wer = wer.name; D.status = 'offen'; D.woche = tag;
  const id = emit(state, { type: 'dorfdienst-zugeteilt', actor: wer.name, about: prev ?? null, cause: D.ev ?? null, reason: `ist reihum an der Reihe${prev ? ` (davor war ${prev} dran)` : ''}, damit jeder im Dorf einmal eine Aufgabe für alle übernimmt: ${DIENSTE[D.art].was}`, text: `${wer.name} ist diese Woche mit Dorfdienst dran: ${DIENSTE[D.art].was}` });
  D.ev = id; zusStat(state, 'dienstZugeteilt');
  aushaengen(state, Z, { art: 'ankuendigung', von: wer.name, was: 'dienst', text: `Dorfdienst diese Woche: ${DIENSTE[D.art].was}`, ref: { dienst: D.art }, cause: id, reason: `ist mit dem Dorfdienst dran und macht das am Marktplatz bekannt` });
}
function abrechnen(state, Z, tag) {
  const D = Z.dienst, n = npcByName(state, D.wer); D.status = 'vorbei'; D.hist ??= []; if (!n) return;
  const g = gewissen(state, n), d = DIENSTE[D.art];
  if (n.gesund?.krank || n.reise) { D.ev = emit(state, { type: 'dorfdienst-entschuldigt', actor: n.name, cause: D.ev, reason: `ist ${n.reise ? 'im Nachbardorf' : `krank (${n.gesund.krank.art})`} und kann ${d.was} diese Woche nicht übernehmen`, text: `${n.name} ist beim Dorfdienst entschuldigt` }); zusStat(state, 'dienstEntschuldigt'); return; }
  const p = 0.4 + 0.5 * g - (/faul/.test(n.trait ?? '') ? 0.2 : 0) - ((n.mood ?? 0) < -15 ? 0.15 : 0);
  if (zufall01('zus-dienst', n.name, tag) < p) {
    D.ev = emit(state, { type: 'dorfdienst-erledigt', actor: n.name, cause: D.ev, reason: `war reihum an der Reihe und hat ${d.fertig}, weil Verlässlichkeit zählt (Gewissen ${Math.round(g * 100)} Prozent)`, text: `${n.name} hat den Dorfdienst erledigt: ${d.fertig}` });
    D.ok++; zn(n).dienste = (zn(n).dienste ?? 0) + 1; stir(n, 'stolz', 5, { why: `habe ${d.fertig}`, t: state.t });
    addEpisode(n.mem, { t: state.t, who: [], kind: 'dorfdienst', feeling: 10, importance: 3, event: D.ev, dim: 'verlaesslich', text: `Ich habe für alle ${d.fertig}.` });
    const freund = sortiert(state).filter((x) => x !== n && !x.reise).sort((a, b) => aff(b, n) - aff(a, n) || a.id - b.id), teller = freund[0];
    if (teller) for (const L of freund.slice(1, 3)) spreadRuf(state, { teller: teller.name, listener: L.name, about: n.name, dim: 'verlaesslich', sign: 1 }, D.ev);
    zusStat(state, 'dienstErledigt');
  } else {
    D.ev = emit(state, { type: 'dorfdienst-gedrueckt', actor: n.name, cause: D.ev, reason: `war reihum an der Reihe, hat aber ${d.was} nicht getan (Gewissen ${Math.round(g * 100)} Prozent, Stimmung ${Math.round(n.mood ?? 0)})`, text: `${n.name} hat sich vor dem Dorfdienst gedrückt: ${d.was}` });
    D.nein++; if (g >= 0.5) stir(n, 'trauer', 3, { why: `habe ${d.was} nicht geschafft`, t: state.t });
    const sehen = sortiert(state).filter((x) => x !== n && da(x) && zufall01('zus-auf', x.name, n.name, tag) < 0.5).slice(0, 3);
    for (const o of sehen) { adjust(o.rel, n.name, { affection: -0.8, trust: -0.3 }, state.t); addEpisode(o.mem, { t: state.t, who: [n.name], kind: 'dorfdienst', feeling: -8, importance: 3, event: D.ev, dim: 'verlaesslich', text: `${n.name} hat sich vor dem Dorfdienst gedrückt.` }); }
    if (sehen.length) { const auf = emit(state, { type: 'dorfdienst-aufgefallen', actor: sehen[0].name, about: n.name, cause: D.ev, reason: `hat gesehen, dass ${d.was} liegen geblieben ist, obwohl ${n.name} an der Reihe war`, text: `${sehen[0].name} fällt auf, dass ${n.name} den Dorfdienst nicht gemacht hat` }); for (const L of sortiert(state).filter((x) => x !== n && x !== sehen[0] && !x.reise).slice(0, 2)) spreadRuf(state, { teller: sehen[0].name, listener: L.name, about: n.name, dim: 'verlaesslich', sign: -1 }, auf); }
    zusStat(state, 'dienstGedrueckt');
  }
}

// ---------- Willkommen und Abschied ----------
const stimmung = (state) => { const e = state.npcs.filter((n) => erwachsen(n)); return e.length ? e.reduce((s, n) => s + (n.mood ?? 0), 0) / e.length : 0; };
function willkommenDaily(state, Z) {
  const von = Z.evSeen ?? (Z.evSeen = state.events.length ? state.events.at(-1).id : 0);
  const neu = state.events.filter((e) => e.id > von); if (!neu.length) return;
  Z.evSeen = neu.at(-1).id;
  for (const e of neu) {
    if (e.type === 'zuzug') willkommen(state, Z, e);
    else if (e.type === 'reise' || e.type === 'reise-zurueck') abschied(state, Z, e);
  }
}
const herzWort = (h) => (h >= 0.6 ? 'herzlich' : h >= 0.45 ? 'freundlich' : 'zurückhaltend');
function willkommen(state, Z, e) {
  const N = npcByName(state, e.actor); if (!N) return;
  const kand = sortiert(state).filter((n) => n !== N && erwachsen(n) && !n.reise); if (!kand.length) return;
  const W = [...kand].sort((a, b) => (0.5 * sozial(b) + 0.3 * ((b.attitudes?.geselligkeit ?? 0) / 100)) - (0.5 * sozial(a) + 0.3 * ((a.attitudes?.geselligkeit ?? 0) / 100)) || a.id - b.id)[0];
  const herz = clamp(0.35 * (Z.zh || 0.5) + 0.4 * (0.5 * sozial(W) + 0.3 * ((W.attitudes?.geselligkeit ?? 0) / 100) + 0.2) + 0.25 * clamp((stimmung(state) + 20) / 40, 0, 1), 0, 1), grad = herzWort(herz);
  const id = emit(state, { type: 'willkommen', actor: W.name, about: N.name, cause: e.id, reason: `ist gesellig, hat gehört, dass ${N.name} neu im Dorf ist, und stellt ${N.name} den anderen vor (Herzlichkeit im Dorf: ${grad})`, text: `${W.name} heißt ${N.name} in Kleinfeld ${grad === 'herzlich' ? 'herzlich ' : ''}willkommen und stellt ${N.name} vor` });
  const d = grad === 'herzlich' ? 1 : grad === 'freundlich' ? 0.4 : -0.2;
  adjust(N.rel, W.name, { affection: 1.5 + 1.5 * d, trust: 1, familiarity: 4 }, state.t); adjust(W.rel, N.name, { affection: 0.8 * d + 0.4, familiarity: 4 }, state.t);
  stir(N, grad === 'zurückhaltend' ? 'einsamkeit' : 'freude', grad === 'herzlich' ? 12 : 6, { about: W.name, why: `${W.name} hat mich im Dorf vorgestellt`, t: state.t });
  addEpisode(N.mem, { t: state.t, who: [W.name], kind: 'willkommen', feeling: grad === 'herzlich' ? 30 : grad === 'freundlich' ? 15 : 2, importance: 5, event: id, text: `${W.name} hat mich in Kleinfeld ${grad} aufgenommen.` });
  const vor = kand.filter((o) => o !== W).slice(0, 3);
  for (const o of vor) { adjust(o.rel, N.name, { affection: 0.5 * d, familiarity: 4 }, state.t); adjust(N.rel, o.name, { affection: 0.5 * d, familiarity: 4 }, state.t); }
  Z.willk.push({ name: N.name, wer: W.name, grad, herz: Math.round(herz * 100) / 100, t: Math.round(state.t), ev: id }); decke(Z.willk, MAX_HIST);
  aushaengen(state, Z, { art: 'ankuendigung', von: W.name, was: 'zuzug', text: `Neu in Kleinfeld: ${N.name}, bitte freundlich grüßen`, ref: { npc: N.name }, cause: id, reason: `hat ${N.name} vorgestellt und macht es am Marktplatz bekannt` });
  zusStat(state, `willkommen-${grad}`);
}
function abschied(state, Z, e) {
  const T = npcByName(state, e.actor); if (!T) return;
  const zurueck = e.type === 'reise-zurueck';
  const F = sortiert(state).filter((n) => n !== T && erwachsen(n) && !n.reise && aff(n, T) >= 25).sort((a, b) => aff(b, T) - aff(a, T) || a.id - b.id)[0];
  if (!F || zufall01(zurueck ? 'zus-wz' : 'zus-ab', F.name, T.name, e.id) >= 0.65) return;
  const herz = aff(F, T) >= 50 ? 'herzlich' : 'freundlich';
  const id = emit(state, { type: zurueck ? 'willkommen-zurueck' : 'abschied-reise', actor: F.name, about: T.name, cause: e.id, reason: zurueck ? `mag ${T.name} (Zuneigung ${Math.round(aff(F, T))}) und freut sich, dass ${T.name} aus dem Nachbardorf zurück ist` : `mag ${T.name} (Zuneigung ${Math.round(aff(F, T))}) und wünscht ${T.name} eine gute Reise ins Nachbardorf`, text: zurueck ? `${F.name} begrüßt ${T.name} ${herz} zurück im Dorf` : `${F.name} verabschiedet ${T.name} ${herz} vor der Reise` });
  adjust(T.rel, F.name, { affection: 0.8, trust: 0.4 }, state.t); adjust(F.rel, T.name, { familiarity: 0.6 }, state.t);
  stir(T, 'freude', 4, { about: F.name, why: zurueck ? `${F.name} hat mich zu Hause begrüßt` : `${F.name} hat mich verabschiedet`, t: state.t });
  addEpisode(T.mem, { t: state.t, who: [F.name], kind: 'willkommen', feeling: 10, importance: 3, event: id, text: zurueck ? `${F.name} hat mich nach der Reise ${herz} begrüßt.` : `${F.name} hat mich vor der Reise verabschiedet.` });
  zusStat(state, zurueck ? 'willkommenZurueck' : 'abschiedReise');
}
export const describeDorf = (state, n) => {
  const out = [], D = state.zus?.dienst; if (D?.wer === n.name && D.status === 'offen') out.push(`Dorfdienst diese Woche: ${DIENSTE[D.art].was}`);
  if ((n.zus?.dienste ?? 0) >= 1) out.push(`Dorfdienste erledigt: ${n.zus.dienste}`);
  const w = (state.zus?.willk ?? []).find((x) => x.name === n.name); if (w && state.t - w.t < 20 * DAY) out.push(`Neu im Dorf, von ${w.wer} ${w.grad} aufgenommen`);
  return out;
};
