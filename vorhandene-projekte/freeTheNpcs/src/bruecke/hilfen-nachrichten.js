// Nachrichten der Brücke für die Hilfen beim Sprechen (Vertiefungen 14b, Protokoll 4 rein additiv): Nachricht „hilfen“.
// art: 'vorschlaege' (wer), 'protokoll' (optional name, limit), 'merkzeichen' (wer), 'rueckmeldung' (wer, urteil 'gut' oder 'nicht-nett'),
// 'taetigkeit' (eine eigene Tätigkeit anlegen: sorte (hobby, rezept, brauch, spiel oder handwerk), name, verb, ort, solo, wirkung, ware, grund).
// Streng geprüft: jede fehlerhafte Eingabe ergibt { typ: 'fehler', grund } und ändert nichts. Bei settings.vertiefung1 'aus' antworten sie mit einem Fehler.
// Die Abfragen (vorschlaege, protokoll, merkzeichen) lesen nur: keine Ansicht, kein Zufall, keine Änderung des Zustands.
import { v1An } from '../core/v1-basis.js';
import { satzvorschlaege, gespraechsprotokoll, merkzeichen } from '../core/v1-hilfen.js';
import { rueckmeldung } from '../core/v1-lernen.js';
import { eigeneTaetigkeit } from '../core/v1-meister.js';
import { dist } from '../core/world.js';

export const HILFEN_ARTEN = ['vorschlaege', 'protokoll', 'merkzeichen', 'rueckmeldung', 'taetigkeit'];
const FELDER = ['art', 'wer', 'name', 'limit', 'urteil', 'sorte', 'verb', 'ort', 'solo', 'wirkung', 'ware', 'grund'];
const REICHWEITE = 55; // wie beim Ansprechen
const fehler = (grund) => ({ typ: 'fehler', grund });

function werFinden(state, wer) {
  if (Number.isInteger(wer)) return state.npcs.find((n) => n.id === wer) ?? null;
  if (typeof wer === 'string' && wer.length <= 40) return state.npcs.find((n) => n.name === wer) ?? null;
  return null;
}

export function hilfenNachricht(welt, m) {
  const { state } = welt;
  const fremd = Object.keys(m).find((k) => k !== 'typ' && !FELDER.includes(k));
  if (fremd) return fehler(`Unbekanntes Feld "${fremd.slice(0, 30)}" in hilfen.`);
  if (!HILFEN_ARTEN.includes(m.art)) return fehler(`art muss eines von ${HILFEN_ARTEN.join(', ')} sein.`);
  if (!v1An(state)) return fehler('Die Hilfen beim Sprechen sind aus (einstellung vertiefung1 "an").');
  if (m.art === 'protokoll') {
    if (m.name !== undefined && (typeof m.name !== 'string' || m.name.length > 40)) return fehler('name muss ein Bewohnername sein.');
    if (m.limit !== undefined && (!Number.isInteger(m.limit) || m.limit < 1 || m.limit > 30)) return fehler('limit muss eine ganze Zahl von 1 bis 30 sein.');
    return { typ: 'hilfen', art: 'protokoll', eintraege: gespraechsprotokoll(state, { name: m.name ?? null, limit: m.limit ?? 10 }) };
  }
  if (m.art === 'taetigkeit') {
    if (typeof m.name !== 'string' || typeof m.verb !== 'string') return fehler('taetigkeit braucht sorte, name und verb (Text).');
    const r = eigeneTaetigkeit(state, { art: m.sorte, name: m.name, verb: m.verb, ort: m.ort, solo: m.solo, wirkung: m.wirkung, ware: m.ware, grund: m.grund });
    return r.ok ? { typ: 'hilfen', art: 'taetigkeit', id: r.erf.id, name: r.erf.name } : fehler(`Tätigkeit abgelehnt: ${[].concat(r.fehler).join(', ').slice(0, 200)}`);
  }
  const n = werFinden(state, m.wer);
  if (!n) return fehler('wer: unbekannter Bewohner (id als ganze Zahl oder Name).');
  if (m.art === 'vorschlaege') return { typ: 'hilfen', art: 'vorschlaege', id: n.id, bewohner: n.name, saetze: satzvorschlaege(state, n) };
  if (m.art === 'merkzeichen') return { typ: 'hilfen', art: 'merkzeichen', id: n.id, bewohner: n.name, zeichen: merkzeichen(state, n) };
  // rueckmeldung
  if (state.player && dist(state.player, n) > REICHWEITE) return fehler(`${n.name} ist zu weit weg.`);
  const r = rueckmeldung(state, n.name, m.urteil);
  return r.fehler ? fehler(r.fehler) : { typ: 'hilfen', art: 'rueckmeldung', id: n.id, bewohner: n.name, urteil: r.urteil, text: r.text };
}
