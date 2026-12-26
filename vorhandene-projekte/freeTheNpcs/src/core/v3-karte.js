// Vertiefung: Beziehungskarte (14d, Mehr Werkzeuge für dich). Ein Schaubild aller Bewohner mit Linien für Freundschaft, Streit, Familie und Liebe (kartenBild, reine Abfrage),
// das sich über die Zeit abspielen lässt: alle acht Tage hält das Dorf einen kleinen Stand fest (höchstens 14 Bilder, kartenVerlauf). Zufall: keiner.
import { peekRelation, stageOf } from './relations.js';
import { verwandt } from './leben.js';
import { sortiert, tagVon, decke, STELL } from './v3-basis.js';

export const KANTE = { 1: 'freundschaft', 2: 'streit', 3: 'familie', 4: 'liebe' };
const K = STELL.karte;
const stufeFreund = (r) => ['freund', 'enger-freund'].includes(stageOf(r));
const feind = (r) => stageOf(r) === 'feindschaft';
// Kanten des Dorfes jetzt: [Name, Name, Art 1..4, Stärke 0..10] (eine Kante je Paar und Art)
export function kanten(state) {
  const out = [], ns = sortiert(state), paare = new Set((state.paare ?? []).map((p) => [p.a, p.b].sort().join('|')));
  for (let i = 0; i < ns.length; i++) for (let j = i + 1; j < ns.length; j++) {
    const a = ns[i], b = ns[j], ra = peekRelation(a.rel, b.name), rb = peekRelation(b.rel, a.name), m = (ra.affection + rb.affection) / 2, st = (x) => Math.min(10, Math.round(Math.abs(x) / 10));
    if (paare.has([a.name, b.name].sort().join('|')) || Math.max(ra.love ?? 0, rb.love ?? 0) >= 40) out.push([a.name, b.name, 4, st(Math.max(ra.love ?? 0, rb.love ?? 0))]);
    if (verwandt(state, a, b)) out.push([a.name, b.name, 3, 10]);
    if (m <= -20 || feind(ra) || feind(rb)) out.push([a.name, b.name, 2, st(Math.min(m, -10))]);
    else if (m >= 35 || (stufeFreund(ra) && stufeFreund(rb))) out.push([a.name, b.name, 1, st(Math.max(m, 10))]);
  }
  return out;
}
export const kartenBild = (state) => ({ tag: tagVon(state), bewohner: sortiert(state).map((n) => ({ name: n.name, alter: n.age ?? null })), linien: kanten(state).map(([a, b, art, st]) => ({ a, b, art: KANTE[art], staerke: st })) });
export function kartenNacht(state) {
  const V = state.v3, tag = tagVon(state); if (tag - V.kartenT < K.alle) return;
  V.kartenT = tag; V.karte.push({ tag, k: kanten(state) }); decke(V.karte, K.bilder);
}
// Zum Abspielen: die festgehaltenen Stände, alt nach neu, plus der heutige
export const kartenVerlauf = (state) => [...(state.v3?.karte ?? []).map((b) => ({ tag: b.tag, linien: b.k.map(([a, c, art, st]) => ({ a, b: c, art: KANTE[art], staerke: st })) })), { tag: tagVon(state), linien: kartenBild(state).linien, jetzt: true }];
