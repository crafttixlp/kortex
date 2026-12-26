// Weltmodell und Vorhersage: ein zweiter kleiner Lerner sagt voraus, wie sich die eigenen Bedürfnisse durch eine Handlung ändern,
// je bekannter Person ein winziges Modell, was sie als Nächstes tut (nur aus Beobachtetem), und ein Selbstmodell, was man selbst tut.
// Gewichte in ganzen Hundertsteln (hält den Spielstand klein; Fassung 2 mit Eigensinn: Tausendstel). Vorhersagefehler ergeben Überraschung, Unsicherheit ergibt Neugier; vor wichtigen Entscheidungen spielt die Vorstellung Möglichkeiten durch.
import { AKT, NEEDS, M } from './erleben.js';
import { alsZahlen, alsText, alsZaehler } from './netz.js';

const R4 = (v) => Math.round(v * 1e4) / 1e4 + 0, R3 = (v) => Math.round(v * 1000) / 1000 + 0, R2 = (v) => Math.round(v * 100) / 100 + 0, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const NU = 5, NS = 10;
// Eingang des Weltmodells: Grundwert und die vier Bedürfnisse
const uWelt = (x) => [1, x[M.need], x[M.need + 1], x[M.need + 2], x[M.need + 3]];
// Erweitert (Eigensinn, welt.nu = NX): dazu Ort, allein/unter Leuten und Tageszeit, und eine fünfte Vorhersage: wie sich das übrige
// Wohlbefinden ändert (Stimmung, Wärme, Sinn …). So sieht die Vorstellung nicht nur die Bedürfnisse, sondern auch wo, mit wem und wann.
const NX = 17, uWeltX = (x) => [1, x[M.need], x[M.need + 1], x[M.need + 2], x[M.need + 3], x[M.ort], x[M.ort + 1], x[M.ort + 2], x[M.ort + 3], x[M.ort + 4], x[M.allein], x[M.leute], x[M.zeit], x[M.zeit + 1], x[M.zeit + 2], x[M.zeit + 3], x[M.zeit + 4]];
const nuVon = (welt) => (welt.nu === NX ? NX : NU), uVon = (welt, x) => (welt.nu === NX ? uWeltX(x) : uWelt(x));
export function weltWeiten(welt) {
  if (welt.nu === NX || welt.v === 2) return;
  welt.w = welt.w.map((w0) => { const alt = alsZahlen(w0), neu = Array((NEEDS.length + 1) * NX).fill(0); NEEDS.forEach((_, k) => { for (let i = 0; i < NU; i++) neu[k * NX + i] = alt[k * NU + i] ?? 0; }); return alsText(neu); });
  welt.nu = NX;
}
// Vorhergesagte Änderung des übrigen Wohlbefindens nach Handlung a (nur im erweiterten Modell, sonst 0)
export function sageRest(welt, x, a, t) {
  if (welt.v === 2) return sage2(welt, x, a, t)[NEEDS.length];
  if (welt.nu !== NX) return 0;
  const u = uWeltX(x), w = alsZahlen(welt.w[a]), k = NEEDS.length; let s = 0; for (let i = 0; i < NX; i++) s += w[k * NX + i] * u[i]; return s / 100;
}
// Eingang des Selbstmodells: Grundwert, Bedürfnisse, Tageszeit
const uIch = (x) => [1, x[M.need], x[M.need + 1], x[M.need + 2], x[M.need + 3], x[M.zeit], x[M.zeit + 1], x[M.zeit + 2], x[M.zeit + 3], x[M.zeit + 4]];

// Gewichtszeilen als Text (netz.js: zwei Zeichen je ganze Zahl)
export const neueWelt = () => ({ w: AKT.map(() => alsText(Array(NEEDS.length * NU).fill(0))), f: AKT.map(() => 0.3), k: AKT.map(() => 0) });
export const neuesIch = () => AKT.map(() => alsText(Array(NS).fill(0)));

// ---------- Weltmodell Fassung 2 (nur mit Eigensinn, welt.v = 2) ----------
// Gemessen sagte das erweiterte Modell nur etwa 13 % besser voraus als der bloße Durchschnitt je Handlung. Zwei Gründe: Die Gewichte
// in ganzen Hundertsteln schluckten kleine Lernschritte (Runden), und ein fester kleiner Lernschritt braucht viel zu viele Erlebnisse.
// Fassung 2 lernt wie ein sorgfältiger Statistiker (rekursive kleinste Quadrate): je Handlung merkt sie sich, wie sicher sie bei jedem
// Eingang schon ist (Matrix P), und lernt bei Unbekanntem schnell, bei gut Bekanntem behutsam. Eingänge: Grundwert, Bedürfnisse, Ort,
// allein/unter Leuten, die genaue Uhrzeit (als Kreis: Sinus und Kosinus, zweimal) und die Bedürfnisse im Quadrat (je dringender, desto
// mehr wird gestillt). Gewichte und P in Tausendsteln als Text. Dazu der gleitende Durchschnitt je Handlung (welt.m) und die eigene
// Treffsicherheit (welt.tf: gleitender Fehler des Modells und des Durchschnitts), aus der lernen.js den Einfluss des Gelernten bemisst.
const TREFF_GUT = 0.2, TREFF_SCHLECHT = 0.1;
const NR = 20, NP = (NR * (NR + 1)) / 2, AUS = NEEDS.length + 1, P0 = 0.5, PQ = 0.001, WMAX = 2;
const TAU = 2 * Math.PI;
function uWelt2(x, t) {
  const u = [1, x[M.need], x[M.need + 1], x[M.need + 2], x[M.need + 3], x[M.ort], x[M.ort + 1], x[M.ort + 2], x[M.ort + 3], x[M.ort + 4], x[M.allein], x[M.leute], 0, 0, 0, 0];
  if (t != null) { const h = ((t % 1440) / 1440) * TAU; u[12] = Math.sin(h); u[13] = Math.cos(h); u[14] = Math.sin(2 * h); u[15] = Math.cos(2 * h); }
  for (let k = 0; k < 4; k++) u.push(x[M.need + k] * x[M.need + k]);
  return u;
}
const pI = (i, j) => (i <= j ? i * NR - (i * (i - 1)) / 2 + (j - i) : j * NR - (j * (j - 1)) / 2 + (i - j)); // obere Dreieckshälfte
const P_START = (() => { const P = Array(NP).fill(0); for (let i = 0; i < NR; i++) P[pI(i, i)] = P0; return alsText(P, 1000); })();
// Auf Fassung 2 umstellen (einmal, mit Eigensinn): Gelerntes zu Grundwert, Bedürfnissen, Ort und Leuten wird übernommen
export function weltNeu(welt) {
  if (welt.v === 2) return;
  const nu = nuVon(welt);
  welt.r = AKT.map((_, a) => { const alt = alsZahlen(welt.w[a]), w = Array(AUS * NR).fill(0);
    for (let k = 0; k < AUS; k++) for (let i = 0; i < Math.min(nu, 12); i++) w[k * NR + i] = clamp((alt[k * nu + i] ?? 0) / 100, -WMAX, WMAX);
    return alsText(w, 1000); });
  welt.P = AKT.map(() => P_START); welt.m = alsText(Array(AKT.length * AUS).fill(0), 1000); welt.tf = [0.1, 0.1]; welt.e = 0;
  delete welt.w; welt.v = 2;
}
// Treffsicherheit 0..1 (nur Fassung 2): wie weit die eigene Stufe welt.e gestiegen ist
export const treffsicher = (welt) => (welt.v === 2 ? welt.e ?? 0 : 0);
// Niedrigster vorhergesagter Hunger nach einer der Handlungen as (Fassung 2; Eingang nur einmal gerechnet)
export function hungerTief(welt, x, as, t, hunger) {
  if (welt.v !== 2) return hunger;
  const u = uWelt2(x, t); let tief = hunger;
  for (const a of as) { const w = alsZahlen(welt.r[a], 1000); let s = 0; for (let i = 0; i < NR; i++) if (u[i]) s += w[i] * u[i]; tief = Math.min(tief, hunger + 100 * clamp(s, -1, 1)); }
  return tief;
}
function sage2(welt, x, a, t) {
  const u = uWelt2(x, t), w = alsZahlen(welt.r[a], 1000), p = Array(AUS).fill(0);
  for (let k = 0; k < AUS; k++) { let s = 0; for (let i = 0; i < NR; i++) if (u[i]) s += w[k * NR + i] * u[i]; p[k] = clamp(s, -1, 1); }
  return p;
}
function lerne2(welt, x, a, echt, rest, t) {
  const u = uWelt2(x, t), P = [...alsZahlen(welt.P[a], 1000)], w = [...alsZahlen(welt.r[a], 1000)], p = sage2(welt, x, a, t), y = [...echt, rest ?? 0];
  const Pu = Array(NR).fill(0); let den = 1;
  for (let i = 0; i < NR; i++) { let v = 0; for (let j = 0; j < NR; j++) if (u[j]) v += P[pI(i, j)] * u[j]; Pu[i] = v; den += u[i] * v; }
  if (!(den >= 1)) den = 1; // gerundete Matrix: nie ein zu großer Schritt
  let err = 0, em = 0, eb = 0; const m = [...alsZahlen(welt.m, 1000)], o = a * AUS;
  for (let k = 0; k < AUS; k++) {
    if (k === NEEDS.length && rest == null) continue;
    const d = clamp(y[k] - p[k], -1, 1), db = Math.abs(clamp(y[k] - m[o + k], -1, 1));
    if (k < NEEDS.length) err += Math.abs(d) / NEEDS.length;
    em += Math.abs(d); eb += db;
    for (let i = 0; i < NR; i++) if (Pu[i]) w[k * NR + i] = clamp(w[k * NR + i] + (Pu[i] / den) * d, -WMAX, WMAX);
    m[o + k] += Math.max(0.02, 1 / (welt.k[a] + 1)) * (y[k] - m[o + k]); // der einfache Durchschnitt als Vergleich
  }
  for (let i = 0; i < NR; i++) for (let j = i; j < NR; j++) { const q = pI(i, j); P[q] -= (Pu[i] * Pu[j]) / den; }
  for (let i = 0; i < NR; i++) { const q = pI(i, i); P[q] = clamp(P[q] + PQ, 0, P0); } // ein wenig Unsicherheit wächst nach: die Welt ändert sich
  if (WELT_MESS.f) WELT_MESS.f(welt, a, p.slice(0, NEEDS.length), echt, p[NEEDS.length], rest, x);
  welt.P[a] = alsText(P, 1000); welt.r[a] = alsText(w, 1000); welt.m = alsText(m, 1000);
  return { err, em: em / (rest == null ? NEEDS.length : AUS), eb: eb / (rest == null ? NEEDS.length : AUS) };
}

// Vorhergesagte Änderung der Bedürfnisse (in Hundertsteln) nach Handlung a; t: Zeitpunkt (nur Fassung 2 nutzt die Uhrzeit)
export function sageVoraus(welt, x, a, t) {
  if (welt.v === 2) return sage2(welt, x, a, t).slice(0, NEEDS.length);
  const u = uVon(welt, x), w = alsZahlen(welt.w[a]), nu = nuVon(welt);
  return NEEDS.map((_, k) => { let s = 0; for (let i = 0; i < nu; i++) s += w[k * nu + i] * u[i]; return s / 100; });
}
// Messpunkt für Werkzeuge und Tests (außerhalb des Spielstands, ändert nichts): f(welt, a, vorhergesagt, echt, restVorhergesagt, restEcht, lage)
export const WELT_MESS = { f: null };
// Lernt aus dem tatsächlichen Ergebnis; gibt den mittleren Fehler zurück
export function lerneWelt(welt, x, a, echt, rest = null, t) {
  if (welt.v === 2) {
    const r = lerne2(welt, x, a, echt, rest, t); // Treffsicherheit: gleitender Fehler des Modells gegen den des bloßen Durchschnitts
    welt.tf = [R4(welt.tf[0] * 0.97 + r.em * 0.03), R4(welt.tf[1] * 0.97 + r.eb * 0.03)];
    // Stufe der Treffsicherheit: steigt langsam, solange das Modell nachweislich deutlich besser ist als der Durchschnitt, fällt schneller,
    // wenn nicht. Erst nach genug Erlebnissen (Erfahrung), damit ein Glückstreffer am Anfang nichts beweist.
    const besser = 1 - welt.tf[0] / Math.max(1e-4, welt.tf[1]), erfahren = welt.k.reduce((s, v) => s + v, 0) >= 60;
    welt.e = R2(clamp((welt.e ?? 0) + (erfahren && besser >= TREFF_GUT ? 0.01 : besser < TREFF_SCHLECHT ? -0.03 : 0), 0, 1));
    welt.f[a] = R2(welt.f[a] * 0.85 + r.err * 0.15); welt.k[a] = Math.min(999, welt.k[a] + 1);
    return r.err;
  }
  const u = uVon(welt, x), nu = nuVon(welt), p = sageVoraus(welt, x, a), w = [...alsZahlen(welt.w[a])], lr = welt.k[a] < 10 ? 0.25 : 0.12, lrX = nu === NX ? lr * 0.5 : lr; // mehr Eingänge: vorsichtiger lernen
  let err = 0;
  NEEDS.forEach((_, k) => { const d = clamp(echt[k] - p[k], -1, 1); err += Math.abs(d) / NEEDS.length; for (let i = 0; i < nu; i++) if (u[i]) { const v = Math.round(w[k * nu + i] + 100 * (i < NU ? lr : lrX) * d * u[i]) + 0; w[k * nu + i] = nu === NX ? clamp(v, -1500, 1500) : v; } });
  if (nu === NX && rest != null) { const k = NEEDS.length, d = clamp(rest - sageRest(welt, x, a), -1, 1); for (let i = 0; i < nu; i++) if (u[i]) w[k * nu + i] = clamp(Math.round(w[k * nu + i] + 100 * lrX * d * u[i]), -1500, 1500) + 0; }
  if (WELT_MESS.f) WELT_MESS.f(welt, a, p, echt, nu === NX ? sageRest(welt, x, a) : 0, rest, x);
  welt.w[a] = alsText(w); welt.f[a] = R2(welt.f[a] * 0.85 + err * 0.15); welt.k[a] = Math.min(999, welt.k[a] + 1);
  return err;
}
// Wohlbefinden allein aus Bedürfnissen (für die Vorstellung)
const wohlB = (needs) => -needs.reduce((s, v, k) => { const u = 1 - clamp(v, 0, 100) / 100; return s + u * u * (k < 2 ? 1.3 : 0.7); }, 0);
// Vorstellung: was würde jede Möglichkeit bringen? [{ a, dw }]
export function vorstellen(welt, x, needs, opts, t) {
  const jetzt = wohlB(needs);
  return opts.map((a) => { const d = sageVoraus(welt, x, a, t); return { a, dw: R3(wohlB(needs.map((v, k) => v + 100 * d[k])) - jetzt + clamp(sageRest(welt, x, a, t), -0.5, 0.5)) }; });
}
// Neugier: Lust auf Handlungen, deren Folgen das Weltmodell noch schlecht kennt (0..1)
export const unsicherheit = (welt, a) => (welt.k[a] < 3 ? 1 : clamp(welt.f[a] / 0.12, 0, 1));

// ---------- Selbstmodell: welche Handlung wähle ich wohl? ----------
export function ichWahrscheinlich(ich, x) {
  const u = uIch(x), z = ich.map((w) => alsZahlen(w).reduce((s, v, i) => s + v * u[i], 0) / 100), m = Math.max(...z), e = z.map((v) => Math.exp(v - m)), s = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / s);
}
export function lerneIch(ich, x, a, lr = 0.15) {
  const u = uIch(x), p = ichWahrscheinlich(ich, x);
  ich.forEach((w0, b) => { const w = [...alsZahlen(w0)], d = (b === a ? 1 : 0) - p[b]; for (let i = 0; i < NS; i++) if (u[i]) w[i] = clamp(Math.round(w[i] + 100 * lr * d * u[i]), -600, 600) + 0; ich[b] = alsText(w); });
  return p;
}

// ---------- Andere: was tut eine bekannte Person zu dieser Tageszeit? (Zählungen je Tagesabschnitt) ----------
// Zählungen im Spielstand als Text: ganze Zahlen bis 63, ein Zeichen je Zahl (alte Stände: Zehntel, zwei Zeichen)
export function personSage(pm0, zi) {
  const pm = alsZahlen(pm0, 10), row = pm.slice(zi * AKT.length, (zi + 1) * AKT.length), sum = row.reduce((a, b) => a + b, 0);
  if (sum < 2) return null;
  let best = 0; for (let i = 1; i < row.length; i++) if (row[i] > row[best]) best = i;
  return { a: best, p: row[best] / sum };
}
// Gespeichert ohne die Nullen am Ende (gelesen wird bis zur vollen Länge mit null aufgefüllt)
const PL = 5 * AKT.length;
const voll = (pm0) => { const v = [...alsZahlen(pm0, 10)]; while (v.length < PL) v.push(0); return v; };
const kurz = (v) => { let e = v.length; while (e > 0 && Math.round(v[e - 1]) <= 0) e--; return alsZaehler(v.slice(0, e)); };
export function personLerne(pm0, zi, a) { const pm = voll(pm0).map(Math.round); pm[zi * AKT.length + a] = Math.min(63, pm[zi * AKT.length + a] + 1); return kurz(pm); }
export const neuePerson = () => alsZaehler([]);
// Vergessen: im Schnitt jede Nacht 4 % weniger. Ganze Zahlen: der Bruchteil sammelt sich über die Nächte (tag = Nummer der Nacht),
// so verblasst auch ein einmal Gesehenes allmählich (nach etwa 25 Nächten) statt sofort oder nie.
export const personVergiss = (pm, tag = 0) => kurz(voll(pm).map((v) => { const r = Math.round(v); return r <= 0 ? 0 : r - (Math.floor(0.04 * r * (tag + 1)) - Math.floor(0.04 * r * tag)); }));
