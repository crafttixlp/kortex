// Nachrichten der Brücke für die selbst lebende Welt (Etappe 16, Protokoll 4 rein additiv): Nachricht „selbstwelt“.
// art: 'modus' (ohne modus: abfragen; mit modus: mitleben, verstehen, regie oder beobachten setzen), 'kette' (ev: Ursachenkette zu einem Ereignis, wer es wollte und warum),
// 'kamera' (wem die Ansicht gerade folgt), 'halt' (seit: besondere Momente seit dieser Ereignis-id, für den Zeitraffer mit Halt), 'erzaehler' (ev optional: eine Zeile mit dem Grund),
// 'langzeit' (tage: das Dorf läuft ohne dich weiter, nur im Modus beobachten, höchstens 120 Tage; die Antwort ist der Chronik-Bericht), 'chronik' (tage, limit), 'jahre' (benannte Jahre),
// 'namen' (Namen der Bauwerke), 'zustand' (Zähler des Pakets).
// Streng geprüft: jede fehlerhafte Eingabe ergibt { typ: 'fehler', grund } und ändert nichts. Bei settings.welt 'aus' antworten sie mit einem Fehler.
// Bis auf den Modus (deine Anzeige-Einstellung) und den Langzeitlauf (die Zeit läuft) lesen die Abfragen nur: kein Zufall, keine Änderung des Zustands.
import { weltAn, DAY, STELL } from '../core/welt-grund.js';
import { MODI, weltModus, setzeModus, modusRechte, ursachenkette, kameraZiel, haltepunkte, erzaehlzeile, chronikBericht } from '../core/welt-modus.js';
import { jahrNamen } from '../core/welt-zeit.js';
import { ortNamen } from '../core/welt-ort.js';
import { advance } from '../core/sim.js';

export const SELBST_ARTEN = ['modus', 'kette', 'kamera', 'halt', 'erzaehler', 'langzeit', 'chronik', 'jahre', 'namen', 'zustand'];
const FELDER = ['art', 'modus', 'ev', 'seit', 'tage', 'limit'];
const fehler = (grund) => ({ typ: 'fehler', grund });
const ganz = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;

export function selbstNachricht(welt, m) {
  const { state } = welt;
  const fremd = Object.keys(m).find((k) => k !== 'typ' && !FELDER.includes(k));
  if (fremd) return fehler(`Unbekanntes Feld "${fremd.slice(0, 30)}" in selbstwelt.`);
  if (!SELBST_ARTEN.includes(m.art)) return fehler(`art muss eines von ${SELBST_ARTEN.join(', ')} sein.`);
  if (!weltAn(state)) return fehler('Die selbst lebende Welt ist aus (einstellung welt "an").');
  if (m.ev !== undefined && !ganz(m.ev, 0, 1e9)) return fehler('ev muss eine ganze Zahl (Ereignis-id) sein.');
  if (m.seit !== undefined && !ganz(m.seit, 0, 1e9)) return fehler('seit muss eine ganze Zahl (Ereignis-id) sein.');
  if (m.tage !== undefined && !ganz(m.tage, 1, STELL.nachtTage)) return fehler(`tage muss eine ganze Zahl von 1 bis ${STELL.nachtTage} sein.`);
  if (m.limit !== undefined && !ganz(m.limit, 1, 60)) return fehler('limit muss eine ganze Zahl von 1 bis 60 sein.');
  if (m.modus !== undefined && !MODI.includes(m.modus)) return fehler(`modus muss eines von ${MODI.join(', ')} sein.`);
  const ok = (art, rest) => ({ typ: 'selbstwelt', art, ...rest });
  switch (m.art) {
    case 'modus': { if (m.modus !== undefined) { const r = setzeModus(state, m.modus); if (r.fehler) return fehler(r.fehler); } return ok('modus', { modus: weltModus(state), rechte: modusRechte(state), modi: MODI }); }
    case 'kette': { if (m.ev === undefined) return fehler('kette braucht ev.'); const r = ursachenkette(state, m.ev); return r.fehler ? fehler(r.fehler) : ok('kette', r); }
    case 'kamera': return ok('kamera', { ziel: kameraZiel(state) });
    case 'halt': return ok('halt', { momente: haltepunkte(state, m.seit ?? 0, m.limit ?? STELL.halt) });
    case 'erzaehler': return ok('erzaehler', { zeile: erzaehlzeile(state, m.ev ?? null) });
    case 'langzeit': {
      if (weltModus(state) !== 'beobachten') return fehler('Der Langzeitlauf gehört zum Modus beobachten (art "modus", modus "beobachten").');
      if (m.tage === undefined) return fehler('langzeit braucht tage.');
      advance(state, m.tage * DAY); return ok('langzeit', { tage: m.tage, ...chronikBericht(state, m.tage, m.limit ?? 20) });
    }
    case 'chronik': return ok('chronik', chronikBericht(state, m.tage ?? 24, m.limit ?? 20));
    case 'jahre': return ok('jahre', { jahre: jahrNamen(state) });
    case 'namen': return ok('namen', { namen: ortNamen(state) });
    default: return ok('zustand', { zaehler: { ...(state.welt?.st ?? {}) }, modus: weltModus(state) });
  }
}
