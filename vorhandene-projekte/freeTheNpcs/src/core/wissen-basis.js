// Wissen und Werke (Etappe 12b): gemeinsame Kleinigkeiten für Nachbardorf, Bücher und Schule, Kunstwerke und Vorbilder.
// Schalter state.settings.wissen: 'aus' schaltet alles ab; sonst läuft der Teil (Standard, ohne Eintrag). Er baut auf dem Jahreslauf auf (Jahreszeiten,
// Vorräte, Bauwerke liefern den Stoff): ohne Jahreslauf (settings.jahr 'aus') bleibt auch dieser Teil still. Bei 'aus' kehrt jeder Einstieg sofort zurück,
// legt nichts an und zieht keinen Zufall. Zufall nie aus dem Haupt-Strom: entweder fester Hash (zufall01) oder wr() (eigener Strom).
// Der Dorf-Zustand state.wissen entsteht erst beim ersten Gebrauch (nur bei 'an').
import { fnv, zufall01, clamp, R2, lebt } from './welt-basis.js';
import { jahrAn, erwachsen, kindHaft, zeitInfo } from './jahr-basis.js';

export { zufall01, clamp, R2, lebt, erwachsen, kindHaft, zeitInfo };
export const DAY = 1440;
export const W_SALZ = fnv('wissen-basis'); // fester Hash des Modulnamens, nicht nach Testergebnissen gewählt
export const MAX_BUECHER = 10, MAX_WERKE = 10, MAX_VORBILDER = 10, MAX_NACHRICHTEN = 6, MAX_KENNT = 12;

export const wissenAn = (state) => state.settings?.wissen !== 'aus' && jahrAn(state);
// Beim Laden alter Stände: kein Eintrag nötig, fehlt er, heißt das 'an' (so bleiben die Fingerabdrücke der älteren Schalter-Tests gleich)
export function initWissen(state) { state.settings ??= {}; } // der Eintrag fehlt absichtlich (fehlt = 'an'); ein vorhandenes 'aus' bleibt

const ORTE = ['Auental', 'Birkenau', 'Lindenbach', 'Wiesengrund'];
const NAMEN = ['Hedwig', 'Gustav', 'Lisbeth', 'Walter', 'Marta', 'Konrad', 'Elsa', 'Heiner', 'Frieda', 'Anselm', 'Rosa', 'Ottokar'];
const BERUFE = ['Imkerei', 'Schmiede', 'Töpferei', 'Weberei', 'Fischerei', 'Bäckerei', 'Tischlerei', 'Gerberei'];

// Dorf-Zustand, erst beim ersten Gebrauch (nur bei 'an'). ort: das Nachbardorf mit 6 bis 8 leichten Bewohnern (Name, Beruf, Ruf),
// nach: Neuigkeiten und Gerüchte von außen, buecher/werke/vorb: die Sammlungen, haltung: Rivalität und Verbundenheit, st: Zähler.
export function wissenZustand(state) {
  if (!wissenAn(state)) return null;
  if (state.wissen) return state.wissen;
  const W = (state.wissen = { rng: ((state.seed ?? 1) ^ W_SALZ) >>> 0, t0: state.t, nid: 0, ort: null, nach: [], buecher: [], werke: [], vorb: [], schule: null, haltung: { riv: 0, ver: 0, art: null }, letzte: {}, bekannt: {}, kennt: {}, lese: {}, enttaeuscht: {}, st: {} });
  const namen = [...NAMEN], n = 6 + Math.floor(wr(state) * 3), bew = [];
  for (let i = 0; i < n; i++) { const k = Math.floor(wr(state) * namen.length); bew.push({ name: namen.splice(k, 1)[0], beruf: BERUFE[(i + Math.floor(wr(state) * BERUFE.length)) % BERUFE.length], ruf: Math.round(wr(state) * 70 - 15) }); }
  W.ort = { name: ORTE[Math.floor(wr(state) * ORTE.length)], bew };
  return W;
}
export function wr(state) { // eigener Zufallsstrom (0..1), unabhängig vom Haupt-Strom
  const W = state.wissen; W.rng = (W.rng + 0x6d2b79f5) >>> 0;
  let t = W.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function wstat(state, key, n = 1) { const st = (wissenZustand(state).st ??= {}); st[key] = (st[key] || 0) + n; return st[key]; }
export const npcOf = (state, name) => state.npcs.find((n) => n.name === name && lebt(n)) ?? null;
export const liste = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} und ${xs.at(-1)}` : xs[0] ?? '');
export const tageSeit = (state, t) => (state.t - t) / DAY;
export const unterwegs = (n) => !!n.reise;
// Höchstens max Einträge je Liste: die ältesten gehen zuerst
export const deckel = (liste, max) => { while (liste.length > max) liste.shift(); return liste; };
