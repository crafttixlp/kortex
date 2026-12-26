// Nachrichten der Brücke für Dinge in der Welt (ding), Sehen und Hören (sicht) und Körpergefühl (koerper).
// Streng geprüft: jede fehlerhafte Eingabe ergibt { typ: 'fehler', grund } und ändert nichts. Jede Nachricht wirkt nur, wenn der zugehörige
// Kern-Schalter (settings.dinge, settings.koerper) 'an' ist; Sehen und Hören laufen, sobald einer von beiden an ist.
import { dingeAn, koerperAn, sinneAn } from '../core/welt-basis.js';
import { legeAn, aendere, entferne, initDinge, pruefeId, dingeKompakt, findeDing } from '../core/dinge-basis.js';
import { pruefeSicht, sinneMelden } from '../core/sinne.js';
import { pruefeKoerper } from '../core/koerper-basis.js';
import { koerperMelde } from '../core/koerper.js';
import { baustelle } from '../core/bau-werk-plan.js';
import { bauwerk } from '../core/bau-werk-katalog.js';
import { bauwerkBloecke } from '../../minecraft/lib/bauwerk.js';

export const WELT_TYPEN = ['ding', 'sicht', 'koerper'];
export const AKTIONEN = ['anlegen', 'aendern', 'entfernen'];
const FELDER = { ding: ['aktion', 'id', 'art', 'name', 'x', 'y', 'kann', 'zustand', 'besitzer'], sicht: ['wer', 'gesehen', 'gehoert'] };
const fehler = (grund) => ({ typ: 'fehler', grund });
const werFinden = (state, wer) => (Number.isInteger(wer) ? state.npcs.find((n) => n.id === wer) : typeof wer === 'string' && wer.length <= 40 ? state.npcs.find((n) => n.name === wer) : null) ?? null;

export function weltNachricht(welt, m) {
  const { state } = welt;
  if (FELDER[m.typ]) { const fremd = Object.keys(m).find((k) => k !== 'typ' && !FELDER[m.typ].includes(k)); if (fremd) return fehler(`Unbekanntes Feld "${fremd.slice(0, 30)}" in ${m.typ}.`); }
  if (m.typ === 'ding') {
    if (!dingeAn(state)) return fehler('Dinge sind aus (einstellung dinge "an").');
    if (!AKTIONEN.includes(m.aktion)) return fehler(`aktion muss eines von ${AKTIONEN.join(', ')} sein.`);
    if (m.aktion === 'anlegen') {
      const r = legeAn(state, m, 'welt'); if (r.fehler) return fehler(r.fehler);
      return { typ: 'ding', aktion: 'anlegen', id: r.ding.id, neu: r.neu, anzahl: state.dinge.length };
    }
    const ie = m.id === undefined ? 'id fehlt.' : pruefeId(m.id); if (ie) return fehler(ie);
    initDinge(state);
    const r = m.aktion === 'aendern' ? aendere(state, m.id, m) : entferne(state, m.id); if (r.fehler) return fehler(r.fehler);
    return { typ: 'ding', aktion: m.aktion, id: m.id, anzahl: state.dinge.length };
  }
  const n = werFinden(state, m.wer);
  if (m.typ === 'sicht') {
    if (!sinneAn(state)) return fehler('Sehen und Hören sind aus (einstellung dinge oder koerper "an").');
    if (!n) return fehler('wer: unbekannter Bewohner (id als ganze Zahl oder Name).');
    const [meldung, e] = pruefeSicht(m); if (e) return fehler(e);
    sinneMelden(state, n, meldung); return null; // kommt oft: keine Antwort
  }
  // koerper
  if (!koerperAn(state)) return fehler('Körpergefühl ist aus (einstellung koerper "an").');
  if (!n) return fehler('wer: unbekannter Bewohner (id als ganze Zahl oder Name).');
  const [w, e] = pruefeKoerper(state, m); if (e) return fehler(e);
  koerperMelde(state, n, w); return null;
}
// Neue Dinge für alle Clients: nur, wenn sich seit dem letzten Aufruf etwas geändert hat (sonst null)
export function dingeAenderung(welt) {
  const { state } = welt; if (!dingeAn(state) || !state.dinge) return null;
  if (welt.dingeStand === state && welt.dingeBis === state.dingeV) return null;
  welt.dingeStand = state; welt.dingeBis = state.dingeV;
  return { typ: 'dinge', v: state.dingeV, liste: dingeKompakt(state) };
}

// Arbeitet dieser Bewohner laut Kern gerade an der Baustelle? Dann bekommt er im Stand einen Auftrag `bauen` (Konzept docs/KONZEPT-MINECRAFT-HANDELN.md 3.1),
// sonst keinen. Laut Kern heißt: die Baustelle ist in der Bauzeit (Stufe "baut"), der Bewohner gehört zu den Mitstreitern, ist wach und gesund und
// steht höchstens BAU_REICHWEITE Einheiten von der Baustelle entfernt (oder nutzt sie gerade). Nur Ausgabe: der Kern-Zustand bleibt unberührt.
// Aufträge sind höchstens MAX_BAU_AUFTRAEGE gleichzeitig im Dorf, einer je Bewohner, und nur für Bewohner ohne anderen Auftrag (n.auftrag, heute nie).
export const BAU_REICHWEITE = 80;
export const MAX_BAU_AUFTRAEGE = 4;
export const BAU_FRIST = 60; // Spielminuten, die ein Bau-Auftrag gilt (bis = jetzt + BAU_FRIST)
export const MAX_PLAN = 64;
// Eigene Bauwerke (src/core/bau-eigen.js): Grundform und Größe für bauwerkBloecke(key, fortschritt, { art, groesse })
const eigenBau = (state, key) => { const b = state.bauEigen && Object.hasOwn(state.bauEigen, key) ? state.bauEigen[key] : null; return b ? { art: b.art, groesse: b.g } : null; };
const r10 = (v) => Math.round(v * 10) / 10;

// Gehört dieser Bewohner zur Baustelle und arbeitet gerade? Dann das Ding (mit Baustelle), sonst null.
function bauDing(state, n) {
  if (!dingeAn(state) || n.auftrag) return null;
  const B = baustelle(state); if (!B || B.st !== 'baut' || !B.ding || !Array.isArray(B.h) || !B.h.includes(n.name)) return null;
  const d = findeDing(state, B.ding); if (!d || !d.bau || d.fortschritt === undefined) return null;
  if (n.action === 'sleep' || n.gesund?.krank || n.reise) return null;
  const nah = (n.nutzt?.da && n.nutzt.id === d.id) || Math.hypot(n.x - d.x, n.y - d.y) <= BAU_REICHWEITE;
  return nah ? d : null;
}
// Der Auftrag selbst. id stabil und ohne Zähler: Bauwerk, Fortschritt in Prozent, Bewohner (so ändert sich der Kern-Zustand nicht).
// plan: die Blöcke bei diesem Fortschritt, unten zuerst, höchstens MAX_PLAN; was schon steht, überspringt die Ansicht.
function bauAuftrag(state, n, d) {
  const info = eigenBau(state, d.bau);
  const plan = bauwerkBloecke(d.bau, d.fortschritt, info ?? undefined).slice(0, MAX_PLAN).map((b) => ({ dx: b.dx, dy: b.dy, dz: b.dz, block: b.block }));
  if (!plan.length) return null;
  const name = bauwerk(state, d.bau)?.name ?? d.name ?? d.bau;
  return {
    id: `bau-${d.bau}-${Math.round(d.fortschritt * 100)}-${n.id}`, art: 'bauen', ziel: d.bau, ort: { x: r10(d.x), y: r10(d.y) }, plan,
    bis: Math.round(state.t) + BAU_FRIST, grund: `hilft beim Bau: ${String(name).slice(0, 40)}`,
  };
}
// Alle Bau-Aufträge dieses Standes: Map Bewohner-id → Auftrag (höchstens MAX_BAU_AUFTRAEGE, in der Reihenfolge der Bewohner)
export function bauAuftraege(state) {
  const m = new Map();
  for (const n of state.npcs) {
    if (m.size >= MAX_BAU_AUFTRAEGE) break;
    const d = bauDing(state, n); if (!d) continue;
    const a = bauAuftrag(state, n, d); if (a) m.set(n.id, a);
  }
  return m;
}
