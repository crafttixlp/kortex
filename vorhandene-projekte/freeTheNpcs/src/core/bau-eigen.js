// Eigene Bauwerke (nur mit state.settings.eigensinn = 'an'; ohne den Schalter geschieht hier nichts und kein Feld entsteht).
// Bisher gab es nur die sechs festen Bauwerke aus bau-werk-katalog.js. Hier erfindet ein Bewohner ein eigenes, und zwar aus einem echten,
// wiederholt erlebten Mangel: Er sitzt, ruht, friert, spielt, werkelt oder schaut oft an derselben Stelle, und dort gibt es kein Ding,
// das dazu passt (state.dinge). Jede volle Stunde merkt sich jeder wache Erwachsene solche Stellen (n.mangel, höchstens 4, Zellen von 80 Punkten).
// Wird ein Mangel oft genug (Üben am Hobby ist Alltag und zählt erst doppelt so oft) und an mindestens zwei Tagen erlebt, wird daraus nachts eine Bauidee: ein Bauwerk aus Bausteinen
// (feste Liste von Grundformen, Nutzungsarten passend zum Mangel, Größe 1 bis 3 nach Häufigkeit), nahe der Stelle (feste Suchfolge).
// Die Idee steht in state.bauEigen[key] (reines JSON, höchstens 8); gebaut wird sie über den vorhandenen Ablauf (bau-werk-plan.js).
// Kein Zufall: alles folgt aus Zustand und Zeit.
import { emit } from './events.js';
import { PLACES, HOMES, W, H } from './world.js';
import { BAUWERKE } from './bau-werk-katalog.js';
import { jahrZustand, zeitInfo, clamp, lebt, erwachsen, DAY } from './jahr-basis.js';
import { dingeAn } from './welt-basis.js';

export const eigensinnAn = (state) => state.settings?.eigensinn === 'an';
export const MAX_EIGEN_BAUTEN = 4; // gleichzeitig stehende eigene Bauwerke (feste zählen gegen MAX_BAUTEN in bau-werk-katalog.js)
export const istEigenBau = (state, key) => Boolean(state.bauEigen && Object.hasOwn(state.bauEigen, key));
export const MAX_EIGEN = 8, MAX_IDEEN_OFFEN = 2, MAX_MANGEL = 4, ZELLE = 80, NAH = 80, MANGEL_MIN = 6, MANGEL_STARK = 14, MANGEL_SEHR = 28, MANGEL_VERFALL = 6 * DAY;

// Grundformen: Nutzungsarten, Grundmittel (Größe 1); jede Größe darüber kostet mehr (siehe groesse)
export const GRUNDFORMEN = {
  unterstand: { n: 'Unterstand', kann: ['ruhen', 'sitzen'], holz: 4, geld: 15, e: 5 },
  sitzplatz: { n: 'Sitzplatz', kann: ['sitzen', 'ruhen'], holz: 3, geld: 10, e: 4 },
  feuerstelle: { n: 'Feuerstelle', kann: ['waermen', 'anschauen'], holz: 2, geld: 10, e: 4 },
  werkplatz: { n: 'Werkplatz', kann: ['arbeiten', 'sitzen'], holz: 5, geld: 25, e: 7 },
  spielplatz: { n: 'Spielplatz', kann: ['spielen'], holz: 5, geld: 20, e: 6 },
  lager: { n: 'Lager', kann: ['nehmen', 'anschauen'], holz: 6, geld: 25, e: 7 },
  garten: { n: 'Garten', kann: ['anschauen', 'essen'], holz: 2, geld: 15, e: 5 },
  turm: { n: 'Turm', kann: ['anschauen'], holz: 6, geld: 30, e: 8 },
};
export const ART_KEYS = Object.keys(GRUNDFORMEN);
// Mangel → Nutzungsart, die fehlt (kann), und Grund für den Text
const MANGEL = {
  ruhen: { fehlt: ['sitzen', 'ruhen'], grund: 'sitzt oft müde draußen und hat keinen Platz zum Ausruhen' },
  kalt: { fehlt: ['ruhen', 'sitzen'], grund: 'sitzt oft frierend draußen und hat sich einen Unterstand ausgedacht' },
  waermen: { fehlt: ['waermen'], grund: 'friert draußen oft und findet keinen Ort zum Aufwärmen' },
  spielen: { fehlt: ['spielen'], grund: 'langweilt sich oft und hat keinen Platz zum Spielen' },
  arbeiten: { fehlt: ['arbeiten'], grund: 'übt oft draußen und hat keinen festen Platz zum Werkeln' },
  anschauen: { fehlt: ['anschauen'], grund: 'streift oft ohne Ziel herum und hätte gern etwas zum Anschauen' },
  nehmen: { fehlt: ['nehmen', 'essen'], grund: 'hat oft Hunger ohne Vorrat und wünscht sich einen Platz mit Vorräten' },
};
// Welche Grundform aus welchem Mangel wird (feste Regel; Garten im Frühling und Sommer, sonst Turm)
const formFuer = (mangel, z) => ({ ruhen: 'sitzplatz', kalt: 'unterstand', waermen: 'feuerstelle', spielen: 'spielplatz', arbeiten: 'werkplatz', anschauen: z <= 1 ? 'garten' : 'turm', nehmen: 'lager' })[mangel];

const rect = (x, y, w, h) => ({ x, y, w, h });
const HAEUSER = [...HOMES.map((h) => rect(h.x, h.y, h.w, h.h)), ...Object.values(PLACES).filter((p) => !p.area).map((p) => rect(p.x, p.y, p.w, p.h))];
const imHaus = (x, y, r = 12) => HAEUSER.some((h) => x >= h.x - r && x <= h.x + h.w + r && y >= h.y - r && y <= h.y + h.h + r);
const ZIELE = [['Marktplatz', 470, 295], ['Park', 785, 455], ['Teich', 905, 540], ['Bäckerei', 135, 85], ['Büro', 830, 90]];
const ortName = (x, y) => { let b = null; for (const [n, ox, oy] of ZIELE) { const d = Math.hypot(ox - x, oy - y); if (!b || d < b.d) b = { n, d }; } return b.d > 220 ? 'am Weg' : { Marktplatz: 'am Marktplatz', Park: 'im Park', Teich: 'am Teich', Bäckerei: 'an der Bäckerei', Büro: 'am Büro' }[b.n]; };
const zelle = (v, max) => Math.min(Math.floor(max / ZELLE) - 1, Math.floor(v / ZELLE)) * ZELLE + ZELLE / 2;

const hatDingNah = (state, x, y, kann) => (state.dinge ?? []).some((d) => Math.hypot(d.x - x, d.y - y) <= NAH && d.kann.some((k) => kann.includes(k)));
// Welcher Mangel zeigt sich bei diesem Bewohner jetzt? Gibt den Schlüssel oder null
function mangelJetzt(state, n) {
  if (n.nutzt || n.sleeping || n.action === 'sleep' || !Number.isFinite(n.x) || !Number.isFinite(n.y) || imHaus(n.x, n.y, 4)) return null;
  const nd = n.needs ?? {}, K = n.koerper ?? {}, frei = n.action === 'relax' || n.action === 'wander', Vsumme = Object.values(n.vorrat ?? {}).reduce((a, b) => a + (+b || 0), 0);
  if (frei && (K.kaelte ?? 0) >= 0.4) return (nd.energy ?? 100) < 55 ? 'kalt' : 'waermen';
  if (frei && (nd.energy ?? 100) < 55) return (K.kaelte ?? 0) >= 0.3 ? 'kalt' : 'ruhen';
  if (frei && (nd.fun ?? 100) < 45) return 'spielen';
  if (frei && (nd.hunger ?? 100) < 45 && Vsumme <= 0) return 'nehmen';
  if (n.action === 'hobby') return 'arbeiten';
  if (frei && (nd.fun ?? 100) < 55) return 'anschauen';
  return null;
}

// Jede volle Stunde (jahr.js): wache Erwachsene merken sich Stellen, an denen ihnen etwas fehlt
export function mangelTick(state) {
  if (!eigensinnAn(state) || !dingeAn(state)) return;
  for (const n of state.npcs) {
    if (!lebt(n) || !erwachsen(n)) continue;
    const m = mangelJetzt(state, n); if (!m) continue;
    const kann = MANGEL[m].fehlt, cx = zelle(n.x, W), cy = zelle(n.y, H), key = `${m}@${cx},${cy}`;
    if (hatDingNah(state, cx, cy, kann)) continue;
    const M = (n.mangel ??= {});
    for (const [k, e] of Object.entries(M)) if (state.t - e.t > MANGEL_VERFALL) delete M[k];
    const e = (M[key] ??= { n: 0, d0: Math.floor(state.t / DAY), t: state.t }); e.n++; e.t = Math.round(state.t);
    const ks = Object.keys(M);
    if (ks.length > MAX_MANGEL) { ks.sort((a, b) => M[a].n - M[b].n || M[a].t - M[b].t || (a < b ? -1 : 1)); delete M[ks[0]]; }
  }
}

const groesseVon = (n) => (n >= MANGEL_SEHR ? 3 : n >= MANGEL_STARK ? 2 : 1);
// Mittel nach Grundform und Größe: jede Stufe mehr kostet 2 Holz, 10 € und 2 Arbeitseinsätze
export const mittel = (art, g) => { const f = GRUNDFORMEN[art]; return { holz: f.holz + 2 * (g - 1), geld: f.geld + 10 * (g - 1), e: f.e + 2 * (g - 1) }; };
const eigenName = (erfinder, art, ort) => {
  const s = `${erfinder}${/[sßxz]$/i.test(erfinder) ? '' : 's'}`, voll = `${s} ${GRUNDFORMEN[art].n} ${ort}`;
  return (voll.length <= 28 ? voll : `${s} ${GRUNDFORMEN[art].n}`).slice(0, 28).trim();
};
// Platz nahe der Stelle: feste Suchfolge, nicht im Haus, nicht auf einem anderen Ding oder geplanten Bau, auf der Karte
function findePlatz(state, cx, cy) {
  const belegt = [...(state.dinge ?? []), ...Object.values(BAUWERKE), ...Object.values(state.bauEigen ?? {})];
  for (const [dx, dy] of [[24, 0], [-24, 0], [0, 24], [0, -24], [48, 24], [-48, 24], [48, -24], [-48, -24], [0, 56], [0, -56], [72, 0], [-72, 0]]) {
    const x = clamp(cx + dx, 20, W - 20), y = clamp(cy + dy, 20, H - 20);
    if (!imHaus(x, y) && belegt.every((b) => Math.hypot(b.x - x, b.y - y) >= 36)) return { x, y };
  }
  return null;
}

// Einmal pro Nacht (bau-werk-plan.js, vor dem Wünschen): aus einem starken Mangel wird eine Bauidee. Gibt true, wenn eine entstand.
export function baueIdeen(state, gebaut) {
  if (!eigensinnAn(state)) return false;
  const E = state.bauEigen ?? {}, keys = Object.keys(E);
  if (keys.length >= MAX_EIGEN || keys.filter((k) => !gebaut.has(k)).length >= MAX_IDEEN_OFFEN) return false;
  const Z = zeitInfo(state);
  for (const n of state.npcs) {
    if (!lebt(n) || !erwachsen(n) || !n.mangel || (n.mood ?? 0) < -10) continue;
    const kand = Object.entries(n.mangel).filter(([mk, e]) => e.n >= (mk.startsWith('arbeiten') ? 2 * MANGEL_MIN : MANGEL_MIN) && Math.floor(state.t / DAY) > e.d0).sort((a, b) => b[1].n - a[1].n || (a[0] < b[0] ? -1 : 1));
    for (const [mk, e] of kand) {
      const [m, ort] = mk.split('@'), [cx, cy] = ort.split(',').map(Number), art = formFuer(m, Z.z);
      if (!art || hatDingNah(state, cx, cy, MANGEL[m].fehlt) || Object.values(E).some((b) => b.art === art && Math.hypot(b.x - cx, b.y - cy) <= 2 * NAH)) { delete n.mangel[mk]; continue; }
      const p = findePlatz(state, cx, cy); if (!p) continue;
      const key = `e-${art}-${cx}-${cy}`; if (E[key]) continue;
      const g = groesseVon(e.n), mt = mittel(art, g), wo = ortName(cx, cy);
      const bw = { key, art, name: eigenName(n.name, art, wo), kann: [...GRUNDFORMEN[art].kann], ...mt, x: p.x, y: p.y, g, u: n.name, m, v: Math.round(clamp(0.4 + 0.3 * Math.min(1, e.n / MANGEL_SEHR), 0, 0.7) * 100) / 100, n: e.n, grund: MANGEL[m].grund, t: Math.round(state.t) };
      (state.bauEigen ??= {})[key] = bw; delete n.mangel[mk];
      emit(state, { type: 'bau-idee', actor: n.name, cause: n.lastActionEvent ?? null, reason: `${MANGEL[m].grund} (${e.n}-mal erlebt)`, text: `${n.name} erfindet ein Bauwerk: ${bw.name}` });
      const J = jahrZustand(state); if (J) { const st = (J.st ??= {}); st.bauIdeen = (st.bauIdeen || 0) + 1; }
      return true;
    }
  }
  return false;
}

// Wunschstärke für ein eigenes Bauwerk: nur wer es erfunden hat, mit Gewicht aus der Häufigkeit des Mangels (gespeichert in v)
export function eigenWunsch(state, n, key) {
  const b = state.bauEigen?.[key]; if (!b || b.u !== n.name) return null;
  return { v: b.v, grund: b.grund };
}
export const eigeneKeys = (state) => Object.keys(state.bauEigen ?? {});
