// Bereich Beziehungsart: Bewohner finden eigene Sorten von Beziehungen. Je Stunde wird EINE Beziehung als Erfahrung aufgenommen
// (rotierend über Stunde und Index, ohne Zufall). Felder (relations.js): affection, trust, familiarity, lastContact.
// Wirkung (wahlImmer): jemand in der Nähe (90), zu dem eine selbst entdeckte Beziehungsart mit gelernter Wertung passt, hebt oder drückt 'social' leicht.
import { registriereBereich, kenntKonzepte, wirkendeKonzepte, abstand, alsZahlen } from './schicht.js';

const DAY = 1440, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const NAMEN = ['viel Zuneigung', 'Abneigung', 'viel Vertrauen', 'gute Vertrautheit', 'lange nicht gesehen', 'oft gesehen', 'gemeinsames Hobby', 'Familienband', 'Schulden oder Geschäft', 'Liebe'];
const FRAG = ['Herz', 'Groll', 'Treu', 'Kenn', 'Fern', 'Nähe', 'Spiel', 'Sippe', 'Schuld', 'Lieb'];
const nameVon = (v) => (typeof v === 'string' ? v : v?.name);
const lebend = (state, name) => state.npcs.find((o) => o.name === name && !o.tot && !o.dead);
export function beziehungMerkmale(state, n, name) {
  const r = n.rel?.[name]; if (!r) return null;
  const o = lebend(state, name), a = r.affection ?? 0, last = r.lastContact, seit = last == null ? Infinity : state.t - last;
  const tries = (m, k) => (m?.hobbies?.[k]?.tries ?? 0) > 0;
  const hobby = o && Object.keys(n.hobbies ?? {}).some((k) => tries(n, k) && tries(o, k)) ? 1 : 0;
  const fam = (m, wer) => [...(m?.eltern ?? []), ...(m?.kinder ?? [])].some((v) => nameVon(v) === wer);
  const familie = fam(n, name) || fam(o, n.name) ? 1 : 0;
  const schuld = (state.debts ?? []).some((d) => (d.from === n.name && d.to === name) || (d.from === name && d.to === n.name)) ? 1 : 0;
  const paar = (state.paare ?? []).some((p) => (p.a === n.name && p.b === name) || (p.a === name && p.b === n.name)) ? 1 : 0;
  return [clamp(Math.max(0, a) / 100, 0, 1), clamp(Math.max(0, -a) / 100, 0, 1), clamp((r.trust ?? 0) / 100, 0, 1), clamp((r.familiarity ?? 0) / 100, 0, 1),
    seit === Infinity ? 1 : clamp(seit / (7 * DAY), 0, 1), seit === Infinity ? 0 : 1 - clamp(seit / (3 * DAY), 0, 1), hobby, familie, schuld, paar];
}
// Welche Beziehung gerade dran ist: rotierend über Stunde und Index
export function beziehungDran(state, n) {
  const namen = Object.keys(n.rel ?? {}).filter((k) => lebend(state, k)).sort(); if (!namen.length) return null;
  return namen[(Math.floor(state.t / 60) + (n.id ?? 0)) % namen.length];
}
registriereBereich({
  id: 'beziehung', art: 'Beziehungsart', mehrzahl: 'Beziehungsarten', minN: 5, namen: NAMEN, frag: FRAG,
  merkmale(state, n) { const name = beziehungDran(state, n), x = name && beziehungMerkmale(state, n, name); return x ? { x } : null; },
  wertung: (state, n, x) => clamp((x[0] - x[1]) * 1.2 + (x[2] - 0.5) * 0.2, -1, 1),
  wahlImmer(state, n, scores) { if (n.entd) wirkeArt(state, n, scores); },
  satz: (kon) => `${kon.wort} nenne ich eine Beziehung, bei der gilt: ${kon.bedeutung}`,
});
// Das Konzept für die Art, wie ein Bewohner zu einer Person steht (nächstes aus der gegebenen Liste, nah genug), sonst null
function artKonzept(state, n, name, konzepte) {
  const x = beziehungMerkmale(state, n, name); if (!x) return null;
  let best = null, bd = 0.3;
  for (const kon of konzepte) { const d = abstand(x, alsZahlen(kon.p)); if (d <= bd) { bd = d; best = kon; } }
  return best;
}
// Das Wort für die Art, wie ein Bewohner zu einer Person steht (nächstes bekanntes Konzept), sonst null
export function beziehungsartVon(state, n, name) { return artKonzept(state, n, name, kenntKonzepte(state, n, 'beziehung'))?.wort ?? null; }
// Wirkung: Ist jemand in der Nähe, zu dem der Bewohner eine selbst entdeckte Beziehungsart mit gelernter Wertung hat, zieht das 'social'
// leicht hoch (gute Wertung) oder drückt es leicht (schlechte). Je Person höchstens ±0.05, insgesamt höchstens ±0.06.
export const BEZ_UMKREIS = 90, BEZ_GRENZE = 0.06;
function wirkeArt(state, n, scores) {
  if (scores.social == null) return;
  const eigene = wirkendeKonzepte(state, n, 'beziehung'); if (!eigene.length) return;
  let d = 0;
  for (const o of state.npcs) {
    if (o === n || !n.rel?.[o.name] || Math.hypot(o.x - n.x, o.y - n.y) > BEZ_UMKREIS) continue;
    const w = artKonzept(state, n, o.name, eigene)?.wert ?? 0;
    if (w > 0.15) d += Math.min(0.05, w * 0.07); else if (w < -0.15) d -= Math.min(0.05, -w * 0.07);
  }
  scores.social += Math.round(Math.min(BEZ_GRENZE, Math.max(-BEZ_GRENZE, d)) * 1000) / 1000;
}
