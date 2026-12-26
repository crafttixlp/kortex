// Nachrichten der Brücke für Etappe 13a (Protokoll 4, rein additiv): post, zettel, lauschen (Anzeige an den Kern); im stand: Körpersprache je Bewohner und post.
// Streng geprüft: jede fehlerhafte Eingabe ergibt { typ: 'fehler', grund } und ändert nichts. Bei settings.stimmen 'aus' antworten sie mit einem Fehler.
import { post, zettelLesen, zettelAntworten, lauschen, koerpersprache, stimmenAn } from '../core/stimmen.js';
import { ANTWORTEN } from '../core/stimmen-du.js';

export const STIMMEN_TYPEN = ['post', 'zettel', 'lauschen'];
export const ZETTEL_AKTIONEN = ['lesen', 'antworten'];
const FELDER = { post: [], zettel: ['id', 'aktion', 'antwort'], lauschen: [] };
const fehler = (grund) => ({ typ: 'fehler', grund });

// Felder je Bewohner im stand (Körpersprache); bei 'aus' fehlen sie ganz
export function koerperKurz(state, n) {
  const k = koerpersprache(state, n); if (!k) return {};
  return { haltung: k.haltung, geste: k.geste, zugewandt: k.zugewandt, abgewandt: k.abgewandt, abstand: k.abstand, ...(k.blickGrad != null ? { blickGrad: k.blickGrad } : {}) };
}
// Post an deiner Tür im stand: nur wenn welche da ist
export function postKurz(state) {
  const l = (state.stimmen?.post ?? []).filter((p) => p.an === 'Du' && p.zu); if (!l.length) return {};
  return { post: { ungelesen: l.filter((p) => !p.gel).length, gesamt: l.length } };
}

export function stimmenNachricht(welt, m) {
  const { state } = welt;
  const fremd = Object.keys(m).find((k) => k !== 'typ' && !FELDER[m.typ].includes(k));
  if (fremd) return fehler(`Unbekanntes Feld "${fremd.slice(0, 30)}" in ${m.typ}.`);
  if (!stimmenAn(state)) return fehler('Gruppengespräche, Mithören und Zettel sind aus (einstellung stimmen "an").');
  let r;
  if (m.typ === 'post') { r = post(state); return r.fehler ? fehler(r.fehler) : { typ: 'post', ...r }; }
  if (m.typ === 'lauschen') { r = lauschen(state); return r.fehler ? fehler(r.fehler) : { typ: 'lauschen', ...r }; }
  if (!Number.isInteger(m.id)) return fehler('id muss die ganze Zahl eines Zettels sein.');
  if (!ZETTEL_AKTIONEN.includes(m.aktion)) return fehler(`aktion muss eines von ${ZETTEL_AKTIONEN.join(', ')} sein.`);
  if (m.aktion === 'antworten') {
    if (typeof m.antwort !== 'string' || !ANTWORTEN.includes(m.antwort)) return fehler(`antwort muss eines von ${ANTWORTEN.join(', ')} sein.`);
    r = zettelAntworten(state, m.id, m.antwort);
  } else {
    if (m.antwort !== undefined) return fehler('antwort gehört nur zu aktion "antworten".');
    r = zettelLesen(state, m.id);
  }
  return r.fehler ? fehler(r.fehler) : { typ: 'zettel', aktion: m.aktion, ...r };
}
