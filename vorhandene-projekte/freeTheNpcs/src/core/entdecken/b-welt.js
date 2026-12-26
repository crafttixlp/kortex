// Bereich Welt: offenes Lernen über ALLES, was es in der Welt gibt (Blöcke, Gegenstände, Tiere, Wesen aus Minecraft oder Godot).
// Der Kern kennt keine Liste dieser Dinge. Eine Ansicht meldet nur, was ein Bewohner wahrnimmt: einen Schlüssel (z. B. 'oak_log')
// und rohe Eigenschaften 0..1 (z. B. hart, essbar, leuchtet). Unbekannte Eigenschaften werden angelegt (state.weltEig, offen).
// Der Bewohner bildet daraus eigene Sorten (Konzepte mit eigenem Wort), lernt je Sache, was man damit tun kann und wie es ausgeht
// (n.entd.welt), und erkennt Neues, das einer bekannten Sorte ähnelt, als „so etwas wie …“. Der Spieler kann vorzeigen und
// benennen (spielerZeigt): der Bewohner merkt sich das Wort und vertraut ihm je nach Zuneigung; fest sitzt es erst nach eigenem Erleben.
import { emit, URHEBER_SPIELER as DU } from '../events.js';
import { addEpisode } from '../memory.js';
import { peekRelation, adjust } from '../relations.js';
import { registriereBereich, erfahre, entdeckenAn, kenntKonzepte, abstand, alsZahlen } from './schicht.js';
import { KOENNEN } from './koennen.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), R2 = (v) => Math.round(v * 100) / 100 + 0;
export const WELT_EIG = ['hart', 'weich', 'schwer', 'essbar', 'brennbar', 'leuchtend', 'flüssig', 'lebendig', 'gefährlich', 'zahm', 'selten', 'nützlich', 'wachsend', 'laut', 'beweglich', 'tragbar'];
const FRAG = ['Hart', 'Weich', 'Schwer', 'Mampf', 'Zunder', 'Glimm', 'Fließ', 'Leb', 'Graus', 'Zahm', 'Rar', 'Nutz', 'Wuchs', 'Krach', 'Husch', 'Trag'];
const MAX_EIG = 28, MAX_SACHEN = 40, MAX_TATEN = 6;
const eigNamen = (state) => [...WELT_EIG, ...(state?.weltEig ?? [])];
const sauber = (s, max = 24) => String(s ?? '').replace(/[^\p{L}\p{N}_ :-]/gu, '').trim().slice(0, max);
function vektor(state, eig) {
  const N = eigNamen(state), x = Array(MAX_EIG).fill(0);
  for (const [roh, v] of Object.entries(eig ?? {})) {
    const k = sauber(roh, 16).toLowerCase(); if (!k || !Number.isFinite(+v)) continue;
    let i = N.indexOf(k);
    if (i < 0 && N.length < MAX_EIG) { (state.weltEig ??= []).push(k); i = N.length; N.push(k); } // eine Eigenschaft, die der Kern nie kannte
    if (i >= 0) x[i] = clamp(+v, 0, 1);
  }
  return x;
}
registriereBereich({
  id: 'welt', art: 'Sorte', mehrzahl: 'Dinge der Welt', namen: WELT_EIG, frag: FRAG, minN: 4, nah: 0.16, wieder: 0.2, max: 8, takt: 'meldung',
  namenVon: eigNamen, fragVon: (state) => [...FRAG, ...(state?.weltEig ?? []).map((k) => k[0].toUpperCase() + k.slice(1, 5))],
  wege: ['genau hinsehen', 'anfassen und ausprobieren', 'mit Bekanntem vergleichen', 'jemanden fragen', 'aus der Ferne beobachten'],
  merkmale: () => null, bemerkt: (x) => x.some((v) => v >= 0.3),
  wahlImmer(state, n, scores) { wirkeUeben(state, n, scores); wirkeSachen(state, n, scores); },
  satz: (kon) => `${kon.wort} sage ich zu allem, was ${kon.bedeutung} ist`,
});
// Wirkung auf die Wahl (klein, gedeckelt): Was ein Bewohner lernt und üben will, prägt seine Handlung.
// (1) Wer etwas üben will (n.entd.will, noch nicht gekonnt) und nichts Dringendes hat (Hunger und Energie ≥ 40, kein Ausweichen), zieht leicht
//     zu der Handlung, in der geübt wird (koennenStunde: hobby, relax oder wander; die mit dem höchsten Nutzen davon). Höchstens +0.05.
// (2) Was er in den letzten zwei Stunden wahrgenommen hat und aus mehrfacher Erfahrung als gut oder schlecht kennt (S.v), verschiebt die
//     laufende Handlung an diesem Ort leicht: Gutes hält ihn dort, Schlechtes drückt. Mittel der Wertungen mal 0.05, also höchstens ±0.05.
const UEBEN = ['hobby', 'relax', 'wander'], FRISCH = 120, DRINGEND = 40;
function wirkeUeben(state, n, scores) {
  const id = n.entd?.will, S = n.entd?.kann?.[id]; if (!id || !S || !state.koennen?.[id] || S.k >= KOENNEN.meisterAb) return;
  const nd = n.needs ?? {}; if ((nd.hunger ?? 50) < DRINGEND || (nd.energy ?? 50) < DRINGEND || scores.avoid > 0) return;
  let best = null; for (const a of UEBEN) if (scores[a] > 0 && (best === null || scores[a] > scores[best])) best = a;
  if (best) scores[best] += Math.round((0.02 + 0.03 * (1 - S.k)) * 1000) / 1000;
}
function wirkeSachen(state, n, scores) {
  const a = n.action; if (!n.arrived || !(scores[a] > 0)) return;
  let z = 0, sum = 0;
  for (const S of Object.values(n.entd?.welt ?? {})) if (S.n >= 2 && state.t - S.t <= FRISCH && Math.abs(S.v) >= 0.15) { z++; sum += S.v; }
  if (z) scores[a] += Math.round(Math.max(-0.05, Math.min(0.05, (sum / z) * 0.05)) * 1000) / 1000;
}
const wissen = (n) => ((n.entd ??= { w: null, b: {} }).welt ??= {});
function sache(state, n, schluessel) {
  const W = wissen(n);
  if (!W[schluessel]) {
    const keys = Object.keys(W);
    if (keys.length >= MAX_SACHEN) delete W[keys.sort((a, b) => W[a].t - W[b].t)[0]]; // das am längsten nicht Gesehene verblasst
    W[schluessel] = { n: 0, v: 0, t: state.t, kon: null, name: null, von: null, fest: false, tun: {} };
  }
  return W[schluessel];
}
// Eine Ansicht meldet: Bewohner n nimmt etwas wahr oder hat etwas damit getan.
// was = { schluessel, art?, eig: { hart: 0.8, ... }, tat?: 'abbauen', folge?: -1..1 (wie es ausging) }
export function meldeWelt(state, n, was) {
  if (!entdeckenAn(state) || !n || !was) return null;
  const schluessel = sauber(was.schluessel, 40).toLowerCase(); if (!schluessel) return null;
  const x = vektor(state, was.eig), S = sache(state, n, schluessel), erst = S.n === 0;
  S.n = Math.min(999, S.n + 1); S.t = state.t; if (was.art) S.art = sauber(was.art, 12);
  const folge = Number.isFinite(+was.folge) ? clamp(+was.folge, -1, 1) : null;
  if (folge != null) S.v = R2(S.v + (folge - S.v) / Math.min(8, S.n));
  const tat = sauber(was.tat, 20).toLowerCase();
  if (tat && (S.tun[tat] || Object.keys(S.tun).length < MAX_TATEN)) { // was man damit tun kann, lernt er aus dem Ausgang
    const T = (S.tun[tat] ??= { k: 0, r: 0 }); T.k = Math.min(99, T.k + 1); if (folge != null) T.r = R2(T.r + (folge - T.r) / Math.min(8, T.k));
  }
  if (S.n >= 2 && S.name && !S.fest) S.fest = true; // ein gezeigtes Wort sitzt, sobald er die Sache selbst wieder erlebt
  const r = x.some((v) => v >= 0.3) ? erfahre(state, n, 'welt', { x }) : null;
  if (r?.kon) S.kon = r.kon.id;
  // Neu und doch vertraut: ähnelt es einer Sorte, die er kennt, weiß er schon etwas darüber (Übertragen von Wissen)
  let aehnlich = null;
  if (erst && !r?.neu) {
    let bd = 0.2; for (const k of kenntKonzepte(state, n, 'welt')) { const d = abstand(x, alsZahlen(k.p)); if (d < bd) { bd = d; aehnlich = k; } }
    if (aehnlich) { S.kon = aehnlich.id; S.v = R2(aehnlich.wert * 0.5); }
  }
  return { sache: S, kon: r?.kon ?? aehnlich ?? null, neu: !!r?.neu, erst };
}
// Der Spieler zeigt einem Bewohner etwas vor: was = { schluessel, eig, name?: 'Eichenholz', tat?: 'abbauen', folge? }
export function spielerZeigt(state, n, was) {
  if (!entdeckenAn(state) || !n || !was) return null;
  const r = meldeWelt(state, n, { ...was, folge: was.folge ?? 0.2 }); if (!r) return null;
  const S = r.sache, zu = peekRelation(n.rel, DU).affection, name = sauber(was.name, 24), tat = sauber(was.tat, 20).toLowerCase();
  let nimmt = false;
  if (name && zu > -20 && (!S.fest || S.von === DU)) { S.name = name; S.von = DU; S.fest = S.n >= 3; nimmt = true; }
  adjust(n.rel, DU, 1, state.t);
  const teile = [nimmt && `merkt sich dafür das Wort „${name}“`, tat && `sieht, dass man damit ${tat} kann`, r.kon && `ordnet es bei „${r.kon.wort}“ ein`].filter(Boolean);
  const id = emit(state, { type: 'vorgezeigt', actor: DU, about: n.name, reason: 'wollte dem Bewohner etwas zeigen und beibringen',
    text: `Du zeigst ${n.name} etwas${name ? ` („${name}“)` : ''}. ${n.name} ${teile.length ? teile.join(', ') : name ? 'bleibt lieber beim eigenen Wort' : 'sieht es sich genau an'}.` });
  addEpisode(n.mem, { t: state.t, who: [DU], kind: 'gelernt', feeling: 8, source: DU, text: `Du hast mir etwas gezeigt${nimmt ? `: „${name}“` : ''}${tat ? ` (man kann damit ${tat})` : ''}.`, event: id });
  return { ...r, nimmt, ereignis: id };
}
// Wie nennt dieser Bewohner eine Sache? Eigenes oder gelerntes Wort, sonst die Sorte, sonst kennt er sie nicht
export function weltName(state, n, schluessel) {
  const S = n.entd?.welt?.[String(schluessel).toLowerCase()]; if (!S) return null;
  return S.name ?? state.entdeckungen?.[S.kon]?.wort ?? null;
}
// Was ein Bewohner über die Dinge der Welt weiß (für Ansichten und Bericht)
export function weltWissen(state, n) {
  return Object.entries(n.entd?.welt ?? {}).map(([schluessel, S]) => ({ schluessel, name: S.name, von: S.von, fest: S.fest, sorte: state.entdeckungen?.[S.kon]?.wort ?? null, gesehen: S.n, wert: S.v,
    kann: Object.entries(S.tun).map(([tat, T]) => ({ tat, oft: T.k, ausgang: T.r })) }));
}
// Im Gespräch: wer für eine Sache ein festes Wort hat, sagt es dem, der die Sache kennt, aber kein Wort dafür hat
export function weltGespraech(state, a, b) {
  if (!entdeckenAn(state)) return;
  for (const [sp, li] of [[a, b], [b, a]]) {
    const A = sp.entd?.welt, B = li.entd?.welt; if (!A || !B) continue;
    const k = Object.keys(A).filter((s) => A[s].name && A[s].fest && B[s] && !B[s].name).sort((x, y) => A[y].n - A[x].n || (x < y ? -1 : 1))[0]; if (!k) continue;
    B[k].name = A[k].name; B[k].von = sp.name; B[k].fest = false;
    for (const [tat, T] of Object.entries(A[k].tun)) if (!B[k].tun[tat] && Object.keys(B[k].tun).length < MAX_TATEN) B[k].tun[tat] = { k: 0, r: R2(T.r * 0.5) }; // Hörensagen: halbes Gewicht, noch nie selbst getan
    emit(state, { type: 'wort-gelernt', actor: sp.name, about: li.name, reason: `${li.name} kannte die Sache, hatte aber kein Wort dafür`, text: `${sp.name} sagt ${li.name}, dass das „${A[k].name}“ heißt.` });
    return;
  }
}
