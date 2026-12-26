// Erleben als Daten: die Lage, wie ein Bewohner sie wahrnimmt (Merkmalsvektor), und wie es ihm geht (Wohlbefinden in Teilen).
// Liest nur; Personen in der Nähe zählen nur, wenn der Bewohner sie bemerkt hat (g.bem, siehe bewusst.js).
import { PLACES, HOMES, hourOf, dayOf } from '../world.js';
import { peekRelation } from '../relations.js';
import { goalProgress } from '../inner.js';

export const AKT = ['eat', 'sleep', 'work', 'social', 'relax', 'hobby', 'wander', 'pflege'];
export const AKT_NOM = { eat: 'Essen', sleep: 'Schlafen', work: 'Arbeiten', social: 'Plaudern', relax: 'Ausruhen', hobby: 'mein Hobby', wander: 'Bummeln', pflege: 'Pflegen' };
export const AKT_BEI = { eat: 'beim Essen', sleep: 'beim Schlafen', work: 'bei der Arbeit', social: 'beim Plaudern', relax: 'beim Ausruhen', hobby: 'beim Hobby', wander: 'beim Bummeln', pflege: 'beim Pflegen' };
export const NEEDS = ['hunger', 'energy', 'social', 'fun'];
// Lage der Merkmale im Vektor (neue Merkmale stehen hinten, damit Begriffe und Profile gleich bleiben)
export const M = { bias: 0, need: 1, zeit: 5, werktag: 10, ort: 11, allein: 16, leute: 17, freund: 18, feind: 19, laune: 20, kummer: 21, krank: 22, geld: 23, wetter: 24, ziel: 25, person: 26, rausch: 29, kater: 30, du: 31, farbe: 32 };
export const D = 33, SLOTS = 3;
export const ZEITEN = ['morgens', 'mittags', 'nachmittags', 'abends', 'nachts'];
export const ORTE = ['zu Hause', 'im Park', 'am Marktplatz', 'in der Bäckerei', 'im Büro'];
// Merkmale, aus denen Begriffe ihren Namen bekommen (Zeit, Werktag, Ort, allein/unter Leuten, Personen)
export const PROFIL = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 26, 27, 28];

const urg = (v) => 1 - Math.min(100, Math.max(0, v)) / 100;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const zeitIndex = (h) => (h >= 5 && h < 11 ? 0 : h >= 11 && h < 14 ? 1 : h >= 14 && h < 18 ? 2 : h >= 18 && h < 22 ? 3 : 4);
const inRect = (n, p, pad = 0) => n.x >= p.x - pad && n.x <= p.x + p.w + pad && n.y >= p.y - pad && n.y <= p.y + p.h + pad;
export function ortIndex(n) {
  const home = HOMES[n.home];
  if (home && Math.hypot(n.x - home.door.x, n.y - home.door.y) < 45) return 0;
  if (inRect(n, PLACES.park)) return 1;
  if (inRect(n, PLACES.platz)) return 2;
  if (inRect(n, PLACES.baeckerei, 40)) return 3;
  if (inRect(n, PLACES.buero, 40)) return 4;
  return -1;
}
export const SCHLECHT = /regen|sturm|gewitter|kalt|nebel|schnee|hitze/i;
const rauschPegel = (n) => { const p = n.rausch?.pegel; if (!p) return 0; let s = 0; for (const k in p) s += p[k]; return clamp(s, 0, 1); };
const nachwehen = (n) => clamp((n.rausch?.kater?.s ?? 0) + (n.rausch?.entzug?.jetzt ?? 0), 0, 1);

// Der Merkmalsvektor (Werte 0..1 bzw. -1..1, auf 2 Stellen gerundet)
export function merkmale(state, n, g) {
  const x = Array(D).fill(0), h = hourOf(state.t), nd = n.needs;
  x[M.bias] = 1;
  NEEDS.forEach((k, i) => { x[M.need + i] = urg(nd[k]); });
  x[M.zeit + zeitIndex(h)] = 1;
  x[M.werktag] = dayOf(state.t) < 5 ? 1 : 0;
  const o = ortIndex(n); if (o >= 0) x[M.ort + o] = 1;
  let best = 0, worst = 0, viele = 0;
  for (const name of g.bem) {
    if (name === 'Du') { x[M.du] = 1; continue; }
    const r = peekRelation(n.rel, name); viele++;
    best = Math.max(best, r.affection); worst = Math.min(worst, r.affection);
    const s = g.slots.indexOf(name); if (s >= 0) x[M.person + s] = 1;
  }
  x[M.allein] = viele ? 0 : 1; x[M.leute] = Math.min(1, viele / 3);
  x[M.freund] = best / 100; x[M.feind] = -worst / 100;
  x[M.laune] = (n.mood ?? 0) / 100;
  let kummer = 0; for (const f of ['aerger', 'trauer', 'einsamkeit', 'angst', 'eifersucht']) kummer = Math.max(kummer, n.feelings?.[f] ?? 0);
  x[M.kummer] = kummer / 100;
  x[M.krank] = n.gesund?.krank ? 1 : n.gesund ? Math.max(0, (60 - n.gesund.wert) / 60) : 0;
  x[M.geld] = clamp((60 - (n.money ?? 0)) / 60, 0, 1);
  // Wetter und Tagesform (form.wert etwa -1..1), falls es sie gibt
  x[M.wetter] = clamp((SCHLECHT.test(state.wetter?.art ?? '') ? 0.6 : 0) + Math.max(0, -(n.form?.wert ?? 0)) * 0.5, 0, 1);
  x[M.ziel] = n.goal ? 1 : 0;
  x[M.rausch] = rauschPegel(n); x[M.kater] = nachwehen(n);
  x[M.farbe] = clamp(g.farbe ?? 0, -1, 1); // gelernte Gefühlsfarbe der Lage (gefuehl.js)
  return x.map((v) => Math.round(v * 100) / 100 + 0);
}

// Wohlbefinden in Teilen: alle Bedürfnisse, Wärme der Beziehungen und Zugehörigkeit, Sinn (Ziel, Hobby, Stolz, Dankbarkeit),
// Sicherheit (Geld, Gesundheit) und Rausch (kurz angenehm, Kater und Entzug später unangenehm)
export function wohlTeile(state, n, g) {
  let bed = 0;
  for (const k of NEEDS) { const u = urg(n.needs[k]); bed -= u * u; }
  let kummer = 0; for (const f of ['aerger', 'trauer', 'einsamkeit', 'angst', 'eifersucht']) kummer += n.feelings?.[f] ?? 0;
  const gefuehl = (n.mood ?? 0) / 250 - Math.min(150, kummer) / 450 + (n.feelings?.freude ?? 0) / 500;
  let zu = 0, nah = 0;
  for (const r of Object.values(n.rel ?? {})) zu += Math.max(-40, r.affection);
  for (const name of g?.bem ?? []) nah += Math.max(0, peekRelation(n.rel, name).affection);
  const waerme = zu / 600 + Math.min(150, nah) / 3000; // Zuneigung aller zählt; wer gerade nah ist, nur wenig (sonst zählt der Zufall der Begegnung)
  let hob = 0; for (const h of Object.values(n.hobbies ?? {})) hob = Math.max(hob, h.skill ?? 0);
  const sinn = ((n.feelings?.stolz ?? 0) + (n.feelings?.dankbarkeit ?? 0)) / 400 + (n.goal ? goalProgress(state, n) * 0.25 : 0) + Math.min(1, hob / 100) * 0.15;
  const geld = clamp((80 - (n.money ?? 0)) / 80, 0, 1);
  const sicher = -0.4 * geld * geld + Math.min(300, Math.max(0, n.money ?? 0)) / 2000 - (n.gesund?.krank ? 0.3 : 0);
  const rausch = 0.25 * rauschPegel(n) - 0.45 * nachwehen(n);
  // Eigensinn: selbst entdeckte Bedürfnisse (entdecken/b-beduerfnis.js) zählen fürs Wohlbefinden mit. So lernt das Gehirn, auch sie zu stillen.
  let eigen = 0; if (g?.es && n.entd?.bed) for (const b of Object.values(n.entd.bed)) eigen -= 0.35 * (b.pegel ?? 0) ** 2;
  return eigen ? { bed, gefuehl, waerme, sinn, sicher, rausch, eigen } : { bed, gefuehl, waerme, sinn, sicher, rausch };
}
export function wohl(state, n, g) { const t = wohlTeile(state, n, g); return t.bed + t.gefuehl + t.waerme + t.sinn + t.sicher + t.rausch + (t.eigen ?? 0); }
// Nur der Bedürfnis-Teil, aus einer Liste von Bedürfniswerten (Reihenfolge NEEDS)
export const bedWohl = (werte) => -werte.reduce((s, v) => { const u = urg(v); return s + u * u; }, 0);
// Das Erlebte: Wohlbefinden-Änderung, begrenzt
export const erlebt = (w0, w1) => Math.max(-1, Math.min(1, (w1 - w0) * 2));
