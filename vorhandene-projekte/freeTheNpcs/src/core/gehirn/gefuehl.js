// Gefühlslernen: Orte, Personen, Tageszeiten und Wetter bekommen aus Erfahrung eine gelernte Gefühlsfarbe (Konditionierung nach
// Rescorla-Wagner: alle Merkmale einer Lage teilen sich den Vorhersagefehler). Ein einzelnes starkes Erlebnis prägt sofort,
// unbestätigte Farben verblassen (Löschung), ähnliche Lagen erben einen Teil (Verallgemeinerung). Die Farbe wirkt auf Gefühle,
// Aufmerksamkeit und ist ein Merkmal der Lage. Gespeichert in g.emo als { Schlüssel: Wert in Hundertsteln }.
import { stir } from '../inner.js';
import { M, ORTE, ZEITEN, ortIndex, zeitIndex, SCHLECHT } from './erleben.js';
import { hourOf } from '../world.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), MAX = 12, RATE = 0.12;
// Ähnliche Schlüssel: Park und Marktplatz sind beide draußen, schlechtes Wetter ist schlechtes Wetter, benachbarte Tageszeiten
const AEHNLICH = { o1: ['o2'], o2: ['o1'], o3: ['o4'], o4: ['o3'], z0: ['z1'], z1: ['z0', 'z2'], z2: ['z1', 'z3'], z3: ['z2', 'z4'], z4: ['z3'] };
export const SCHLUESSEL_WORT = (k) => (k[0] === 'o' ? ORTE[+k.slice(1)] : k[0] === 'z' ? ZEITEN[+k.slice(1)] : k === 'w' ? 'bei schlechtem Wetter' : k.slice(2));

// Schlüssel einer Lage aus dem Merkmalsvektor (Ort, Tageszeit, schlechtes Wetter, bemerkte Vertraute)
export function schluessel(g, x) {
  const k = [];
  for (let i = 0; i < 5; i++) { if (x[M.ort + i] >= 0.5) k.push(`o${i}`); if (x[M.zeit + i] >= 0.5) k.push(`z${i}`); }
  if (x[M.wetter] >= 0.5) k.push('w');
  for (let s = 0; s < 3; s++) if (x[M.person + s] >= 0.5 && g.slots[s]) k.push(`p:${g.slots[s]}`);
  return k;
}
const wert = (g, k) => (g.emo?.[k] ?? 0) / 100;
// Farbe einer Lage: eigene Schlüssel voll, ähnliche zu 40 %
export function farbe(g, keys) {
  let s = 0;
  for (const k of keys) { s += wert(g, k); for (const a of AEHNLICH[k] ?? []) if (!keys.includes(a)) s += 0.4 * wert(g, a); }
  return clamp(s, -1, 1);
}
function setze(g, k, v) {
  const E = (g.emo ??= {}); E[k] = Math.round(clamp(v, -1, 1) * 100) + 0;
  if (!E[k]) delete E[k];
  const ks = Object.keys(E); if (ks.length > MAX) { ks.sort((a, b) => Math.abs(E[a]) - Math.abs(E[b])); delete E[ks[0]]; }
}
// Nach einer Handlung: ein deutlich gutes oder schlechtes Erlebnis färbt die Merkmale der Lage (gemeinsamer Fehler)
export function konditioniere(state, n, g, ep, r) {
  if (Math.abs(r) < 0.15) return;
  const keys = schluessel(g, ep.x); if (!keys.length) return;
  const d = clamp(r, -1, 1) - farbe(g, keys);
  for (const k of keys) setze(g, k, wert(g, k) + RATE * d);
}
// Ein einzelnes starkes Erlebnis (neue Erinnerung mit starkem Gefühl) prägt Ort und beteiligte Personen sofort
function praegung(state, n, g) {
  const eps = n.mem.episodes, seit = g.memId ?? (eps.at(-1)?.id ?? 0);
  for (let i = eps.length - 1; i >= 0 && eps[i].id > seit; i--) {
    const e = eps[i]; if (Math.abs(e.feeling) < 40 || e.kind === 'traum') continue;
    const v = e.feeling / 100 * 0.6, o = ortIndex(n);
    if (o >= 0) setze(g, `o${o}`, wert(g, `o${o}`) + v * 0.6);
    for (const w of e.who) if (w !== n.name && state.npcs.some((x) => x.name === w)) setze(g, `p:${w}`, wert(g, `p:${w}`) + v);
    g.praeg = { t: state.t, text: e.text.slice(0, 80), v: Math.round(v * 100) };
  }
  g.memId = eps.at(-1)?.id ?? seit;
}
// Alle paar Minuten (aus der Wahrnehmung): Farbe der Lage, Gefühle beim Ankommen und wenn jemand dazukommt
export function gefuehlSehen(state, n, g, neuBemerkt) {
  praegung(state, n, g);
  const o = ortIndex(n), z = zeitIndex(hourOf(state.t)), keys = [...(o >= 0 ? [`o${o}`] : []), `z${z}`, ...(SCHLECHT.test(state.wetter?.art ?? '') ? ['w'] : []), ...g.bem.filter((b) => g.slots.includes(b)).map((b) => `p:${b}`)];
  g.farbe = Math.round(farbe(g, keys) * 100) / 100 + 0;
  if (o >= 0 && o !== g.ortAlt && n.arrived) { // angekommen: der Ort weckt, was dort erlebt wurde
    const v = wert(g, `o${o}`) + 0.4 * (AEHNLICH[`o${o}`] ?? []).reduce((s, a) => s + wert(g, a), 0);
    if (v <= -0.25) stir(n, 'angst', Math.round(-v * 8), { why: `fühlt sich ${ORTE[o]} unwohl, seit dort etwas Schlechtes geschah`, t: state.t });
    else if (v >= 0.3) stir(n, 'freude', Math.round(v * 6), { why: `ist gern ${ORTE[o]}`, t: state.t });
  }
  g.ortAlt = o;
  for (const p of neuBemerkt) { // jemand kommt dazu: gelernte Freude oder Unbehagen
    const v = wert(g, `p:${p}`);
    if (v >= 0.3) stir(n, 'freude', Math.round(v * 8), { about: p, why: `freut sich, wenn ${p} kommt`, t: state.t });
    else if (v <= -0.3) stir(n, 'angst', Math.round(-v * 6), { about: p, why: `wird unruhig, wenn ${p} kommt`, t: state.t });
  }
}
// Gelernte Wichtigkeit einer Person für die Aufmerksamkeit
export const personFarbe = (g, name) => wert(g, `p:${name}`);
// Nachts: was nicht bestätigt wird, verblasst (Löschung)
export function gefuehlNacht(g) {
  for (const k of Object.keys(g.emo ?? {})) { const v = g.emo[k]; g.emo[k] = v - Math.sign(v) * Math.max(1, Math.round(Math.abs(v) * 0.04)) + 0; if (Math.abs(g.emo[k]) < 3) delete g.emo[k]; }
}
// Für Inspektor und Sprache: die stärksten Farben in Worten
export function farbenText(g) {
  return Object.entries(g.emo ?? {}).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 3)
    .map(([k, v]) => `${k.startsWith('p:') ? `bei ${k.slice(2)}` : SCHLUESSEL_WORT(k)} ${v > 0 ? 'angenehm' : 'unangenehm'} (${v > 0 ? '+' : ''}${(v / 100).toFixed(2)})`);
}
