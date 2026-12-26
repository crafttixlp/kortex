// Einfälle: zwei eigene Begriffe werden neu zusammengesetzt (die Tageszeit des einen, der Ort des anderen, eine Handlung, die dort
// gutgetan hat) zu einer Idee, die der Bewohner einige Male ausprobiert. Bewährt sie sich, wird sie eine eigene Regel und ein Anlass
// für Dorfkultur (kultur.js) oder eine Dorffrage (dorffrage.js); misslingt sie, bleibt sie als Fehlversuch in Erinnerung.
import { emit } from '../events.js';
import { M, AKT, AKT_NOM, ZEITEN, ORTE } from './erleben.js';
import { zufall } from './netz.js';
import { zeichen } from './protokoll.js';
import { profil, wertung, zahl, mittelJe, regelAufnehmen } from './begriffe.js';

const DAY = 1440, VERSUCHE = 4;
const arg = (f, a, b, min) => { let k = a; for (let i = a; i < b; i++) if (f[i] > f[k]) k = i; return f[k] >= min ? k - a : -1; };
const passt = (i, x) => x[M.zeit + i.z] >= 0.5 && x[M.ort + i.o] >= 0.5;
const ideeText = (i) => `${ZEITEN[i.z][0].toUpperCase()}${ZEITEN[i.z].slice(1)} ${ORTE[i.o]}: ${AKT_NOM[AKT[i.a]]}`;
const bestAkt = (c) => { const R = wertung(c), K = zahl(c); let b = null; for (let i = 0; i < R.length; i++) if (K[i] >= 4 && (b == null || R[i] > R[b])) b = i; return b; };

// Nachts: vielleicht ein Einfall (eigener Zufallsstrom des Gehirns)
export function einfallNacht(state, n, g) {
  if (g.idee) { if (state.t - g.idee.t > 8 * DAY) g.idee = null; return; } // nie ausprobiert: vergessen
  if (g.beg.length < 2 || zufall(g) > 0.08 + 0.15 * g.temp.neugier) return;
  const A = g.beg[Math.floor(zufall(g) * g.beg.length)], B = g.beg[Math.floor(zufall(g) * g.beg.length)];
  if (A === B) return;
  const z = arg(profil(A), 0, 5, 0.5), o = arg(profil(B), 6, 11, 0.5), a = bestAkt(A);
  if (z < 0 || o < 0 || a == null || wertung(A)[a] <= 0.02) return;
  const i = { z, o, a, t: state.t, n: 0, d: 0 }, text = ideeText(i);
  if ((g.fehl ?? []).includes(text) || (g.ideen ?? []).some((x) => x.text === text) || (arg(profil(A), 6, 11, 0.5) === o)) return; // nichts Neues
  g.idee = { ...i, text };
  g.log.push({ t: state.t, text: `Einfall: „${text}“. Das probiere ich aus.` });
}
export const einfallBias = (g, x, k) => (g.idee && AKT[g.idee.a] === k && passt(g.idee, x) ? 0.06 : 0);
// Ausprobiert: mit dem Üblichen der Lage vergleichen, nach vier Versuchen urteilen
export function einfallPruefe(state, n, g, ep, r, c) {
  const i = g.idee; if (!i || ep.a !== i.a || !passt(i, ep.x)) return;
  i.n++; i.d = Math.round(i.d + (r - (mittelJe(g)[i.a] ?? 0)) * 100) + 0; // gegen das, was diese Handlung sonst bringt
  if (i.n < VERSUCHE) return;
  g.idee = null;
  const gut = i.d / 100 / i.n > 0.02;
  const id = emit(state, { type: 'einfall', actor: n.name, cause: n.lastActionEvent ?? null, reason: `hat den eigenen Einfall ${i.n}-mal ausprobiert (im Schnitt ${(i.d / 100 / i.n).toFixed(2)} gegenüber sonst)`, text: `${n.name} hat etwas Neues ausprobiert: „${i.text}“ – ${gut ? 'bewährt' : 'hat nicht geklappt'}` });
  zeichen(state, n, g, 'einfall', `„${i.text}“ ${i.n}-mal ausprobiert, ${gut ? 'bewährt' : 'verworfen'}`, id);
  if (gut) {
    (g.ideen ??= []).push({ text: i.text, z: i.z, o: i.o, a: i.a, t: state.t, ev: id }); if (g.ideen.length > 3) g.ideen.shift();
    // Bewährt: der Einfall wird eine eigene Regel für die Lage, in der er sich bewährt hat (wirkt künftig auf die Wahl)
    const text = `${ZEITEN[i.z][0].toUpperCase()}${ZEITEN[i.z].slice(1)} ${ORTE[i.o]} tut mir ${AKT_NOM[AKT[i.a]]} gut.`;
    if (g.es && c && !g.regeln.some((x) => x.text === text || (x.c === c.id && x.a === i.a))) regelAufnehmen(g, { id: ++g.rid, c: c.id, a: i.a, s: 1, t: state.t, text, ev: id, w: Math.min(0.2, Math.round((i.d / i.n)) / 100) });
  }
  else { (g.fehl ??= []).push(i.text); if (g.fehl.length > 4) g.fehl.shift(); }
  g.log.push({ t: state.t, text: gut ? `Bewährt: „${i.text}“` : `Ausprobiert, hat nicht geklappt: „${i.text}“` });
}
// Für kultur.js: ein bewährter Einfall ist ein Anlass für einen Spruch (einmal je Einfall)
export function einfallAnlaesse(state, n) {
  const i = n.gehirn?.ideen?.find((x) => !x.kultur && state.t - x.t < 3 * DAY);
  if (!i) return [];
  i.kultur = true;
  return [{ typ: 'lehre', w: 1.2, l: `${i.text} tut gut`, cause: i.ev }];
}
// Für dorffrage.js: ein bewährter Einfall macht eine passende Dorffrage wichtiger
export function einfallFrage(n, key) {
  let v = 0;
  for (const i of n.gehirn?.ideen ?? []) {
    if (key === 'park' && i.o === 1) v += 0.15;
    else if ((key === 'markt' || key === 'fest') && i.o === 2 && (i.a === 3 || i.a === 6)) v += 0.15;
    else if (key === 'ruhe' && i.o === 0 && i.z >= 3 && (i.a === 4 || i.a === 1)) v += 0.15;
  }
  return Math.min(0.3, v);
}
