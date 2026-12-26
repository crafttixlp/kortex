// Nachrichten der Brücke für das Erwachen (Etappe 15, Protokoll 4 rein additiv): Nachricht „erwachen“.
// art: 'messlatte' (optional wer: die fünf Momente aus dem Konzept, welche belegt sind, mit Ereignissen), 'spur' (wer: Belege, belegte und gemessene Stufe, was zur nächsten fehlt),
// 'stufen' (alle Bewohner mit belegter und gemessener Stufe), 'weltfragen' (Fragen über die eigene Welt und die Lager).
// Streng geprüft: jede fehlerhafte Eingabe ergibt { typ: 'fehler', grund } und ändert nichts. Bei settings.erwachen 'aus' antworten sie mit einem Fehler.
// Alles sind reine Abfragen: kein Zufall, keine Änderung des Zustands. Gemessen werden Verhalten und Ursachen; die Nachrichten sagen nichts darüber, ob dahinter Erleben steckt.
import { erwAn, npcByName } from '../core/erw-basis.js';
import { messlatte } from '../core/erw-mess.js';
import { spurVon, stufenListe } from '../core/erw-spur.js';
import { weltfragen } from '../core/erw-lage.js';

export const ERW_ARTEN = ['messlatte', 'spur', 'stufen', 'weltfragen'];
const FELDER = ['art', 'wer'];
const fehler = (grund) => ({ typ: 'fehler', grund });
const name40 = (x) => typeof x === 'string' && x.length > 0 && x.length <= 40;
const HINWEIS = 'Gemessen werden Verhalten und Ursachen, nicht Erleben.';

export function erwachenNachricht(welt, m) {
  const { state } = welt;
  const fremd = Object.keys(m).find((k) => k !== 'typ' && !FELDER.includes(k));
  if (fremd) return fehler(`Unbekanntes Feld "${fremd.slice(0, 30)}" in erwachen.`);
  if (!ERW_ARTEN.includes(m.art)) return fehler(`art muss eines von ${ERW_ARTEN.join(', ')} sein.`);
  if (!erwAn(state)) return fehler('Das Erwachen ist aus (einstellung erwachen "an").');
  if (m.wer !== undefined && (!name40(m.wer) || !npcByName(state, m.wer))) return fehler('wer muss der Name eines Bewohners sein.');
  const ok = (rest) => ({ typ: 'erwachen', art: m.art, hinweis: HINWEIS, ...rest });
  switch (m.art) {
    case 'messlatte': return ok({ wer: m.wer ?? null, momente: messlatte(state, m.wer ?? null) });
    case 'spur': return m.wer === undefined ? fehler('spur braucht wer.') : ok({ spur: spurVon(state, m.wer) });
    case 'stufen': return ok({ stufen: stufenListe(state) });
    default: return ok({ ...weltfragen(state) });
  }
}
