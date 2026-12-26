// Erinnerungsgestütztes Entscheiden: starke Erlebnisse werden als Fall gespeichert (Ort, Tageszeit, Vertraute, Handlung, Ergebnis,
// Verweis auf die eigene Erinnerung). Vor einer Entscheidung stimmen die ähnlichsten Fälle mit (in der eigenen, womöglich
// abgedrifteten Fassung der Erinnerung): „Das letzte Mal ging das schief.“ Ein einziges starkes Erlebnis reicht (Lernen aus einem Mal).
import { M, AKT, AKT_NOM, ORTE } from './erleben.js';
import { abweichung } from '../erinnern.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), MAX = 2, STARK = 0.35, CAP = 0.08;
const arg = (x, a, n) => { for (let i = 0; i < n; i++) if (x[a + i] >= 0.5) return i; return -1; };
const lage = (g, x) => ({ o: arg(x, M.ort, 5), z: arg(x, M.zeit, 5), p: [0, 1, 2].filter((s) => x[M.person + s] >= 0.5).map((s) => g.slots[s]).filter(Boolean) });

export function merkeEpisode(state, n, g, ep, r, erinnerung) {
  if (Math.abs(r) < STARK) return;
  const L = lage(g, ep.x), E = (g.epi ??= []);
  const mem = erinnerung ?? n.mem.episodes.findLast((e) => e.t >= ep.t && e.kind !== 'traum' && e.kind !== 'tagesnotiz' && Math.sign(e.feeling) === Math.sign(r)) ?? null;
  const fall = { o: L.o, z: L.z, a: ep.a, r: Math.round(r * 100), t: state.t };
  if (L.p[0]) fall.p = L.p[0]; if (mem?.id != null) fall.m = mem.id;
  E.push(fall);
  const max = g.es ? 4 : MAX; // mit Eigensinn mehr erinnerte Fälle
  if (E.length > max) { E.sort((a, b) => Math.abs(b.r) - Math.abs(a.r) || b.t - a.t); E.length = max; }
  g.st.fall = (g.st.fall ?? 0) + 1;
}
// Wie der Fall heute erinnert wird: das Gefühl der eigenen Erinnerung (abgedriftet, falls sie es ist), sonst das Ergebnis
function erinnertesGefuehl(n, f) {
  const m = f.m != null ? n.mem.episodes.find((e) => e.id === f.m) : null;
  if (!m || !m.feeling || Math.sign(m.feeling) !== Math.sign(f.r)) return { v: f.r / 100, drift: false };
  const farbe = m.fassung?.farbe ?? 0; // die Fassung färbt nach: schöner oder schlimmer als es war
  return { v: clamp(m.feeling / 40 + 0.25 * farbe, -1, 1), drift: !!(m.fassung && abweichung(m.fassung) >= 1) };
}
// Stimmen der ähnlichsten Fälle je Handlung; merkt sich die stärkste Mahnung für Gedanken und Sprache
export function erinnernStimme(state, n, g, x) {
  const out = {}; if (!g.epi?.length) return out;
  const L = lage(g, x); let stark = null;
  for (const f of g.epi) {
    const sim = (f.o >= 0 && f.o === L.o ? 0.5 : 0) + (f.z === L.z ? 0.3 : 0) + (f.p && L.p.includes(f.p) ? 0.4 : 0);
    if (sim < 0.5) continue;
    const e = erinnertesGefuehl(n, f), k = AKT[f.a], v = 0.06 * sim * e.v;
    out[k] = clamp((out[k] ?? 0) + v, -CAP, CAP);
    if (!stark || Math.abs(v) > Math.abs(stark.v)) stark = { v, f, e };
  }
  if (stark && Math.abs(stark.v) >= 0.02) {
    const { f, e } = stark, wo = f.o >= 0 ? ` ${ORTE[f.o]}` : '';
    g.erinnert = { t: state.t, a: f.a, v: Math.round(stark.v * 100), text: e.v < 0 ? `Das letzte Mal${wo} ging ${AKT_NOM[AKT[f.a]]} schief.` : `Das letzte Mal${wo} hat mir ${AKT_NOM[AKT[f.a]]} gutgetan.`, drift: e.drift };
  }
  return out;
}
