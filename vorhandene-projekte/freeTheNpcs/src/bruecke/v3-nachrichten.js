// Nachrichten der Brücke für die Vertiefungen 14d (Protokoll 4 rein additiv): Nachricht „werkzeug“.
// art: 'aufgaben' (limit), 'tagebuch' (wer, limit), 'karte' (Schaubild jetzt), 'verlauf' (festgehaltene Stände zum Abspielen), 'suche' (text), 'geruecht' (name),
// 'lesezeichen' (op: 'setzen' mit optional ev und notiz, 'liste', 'loeschen' mit id, 'ansehen' mit id), 'orte', 'museum', 'dorfwoerter', 'stimme' (wer), 'speicher',
// 'zweig' (den Spielstand an dieser Stelle verzweigen), 'zweig-laufen' (der Zweig läuft ohne dich bis zur jetzigen Zeit weiter, höchstens 30 Tage), 'vergleich' (beide Verläufe), 'zweig-weg'.
// Streng geprüft: jede fehlerhafte Eingabe ergibt { typ: 'fehler', grund } und ändert nichts. Bei settings.vertiefung3 'aus' antworten sie mit einem Fehler.
// Bis auf lesezeichen (dein eigener kleiner Eintrag) und den Zweig (eine Kopie neben der Welt) lesen die Abfragen nur: kein Zufall, keine Änderung des Zustands.
import { v3An, DAY } from '../core/v3-basis.js';
import { aufgabenAusNot } from '../core/v3-aufgaben.js';
import { tagebuchVon } from '../core/v3-tagebuch.js';
import { kartenBild, kartenVerlauf } from '../core/v3-karte.js';
import { frageDorf, geruechtWeg, zeichenSetzen, zeichenListe, zeichenLoeschen, zeichenAnsehen, stimmeBeispiele } from '../core/v3-suche.js';
import { verzweige, vergleiche } from '../core/v3-verzweig.js';
import { ortGeschichten } from '../core/v3-orte.js';
import { advance } from '../core/sim.js';

export const WERKZEUG_ARTEN = ['aufgaben', 'tagebuch', 'karte', 'verlauf', 'suche', 'geruecht', 'lesezeichen', 'orte', 'museum', 'dorfwoerter', 'stimme', 'speicher', 'zweig', 'zweig-laufen', 'vergleich', 'zweig-weg'];
const FELDER = ['art', 'wer', 'name', 'limit', 'text', 'op', 'id', 'ev', 'notiz'];
const MAX_ZWEIG_TAGE = 30;
const fehler = (grund) => ({ typ: 'fehler', grund });
const name40 = (x) => typeof x === 'string' && x.length > 0 && x.length <= 40;

export function werkzeugNachricht(welt, m) {
  const { state } = welt;
  const fremd = Object.keys(m).find((k) => k !== 'typ' && !FELDER.includes(k));
  if (fremd) return fehler(`Unbekanntes Feld "${fremd.slice(0, 30)}" in werkzeug.`);
  if (!WERKZEUG_ARTEN.includes(m.art)) return fehler(`art muss eines von ${WERKZEUG_ARTEN.join(', ')} sein.`);
  if (!v3An(state)) return fehler('Die Werkzeuge sind aus (einstellung vertiefung3 "an").');
  if (m.limit !== undefined && (!Number.isInteger(m.limit) || m.limit < 1 || m.limit > 30)) return fehler('limit muss eine ganze Zahl von 1 bis 30 sein.');
  const ok = (art, rest) => ({ typ: 'werkzeug', art, ...rest });
  switch (m.art) {
    case 'aufgaben': return ok('aufgaben', { aufgaben: aufgabenAusNot(state, { limit: m.limit ?? 6 }) });
    case 'tagebuch': { if (!name40(m.wer)) return fehler('wer muss der Name eines Bewohners sein.'); const e = tagebuchVon(state, m.wer, m.limit ?? 5); return e ? ok('tagebuch', { bewohner: m.wer, eintraege: e, hinweis: 'Im Dorf wäre es ein Vertrauensbruch, fremde Tagebücher zu lesen.' }) : fehler('Unbekannter Bewohner.'); }
    case 'karte': return ok('karte', { karte: kartenBild(state) });
    case 'verlauf': return ok('verlauf', { staende: kartenVerlauf(state) });
    case 'suche': { if (typeof m.text !== 'string' || !m.text.trim() || m.text.length > 200) return fehler('text muss eine Frage sein (höchstens 200 Zeichen).'); return ok('suche', { ergebnis: frageDorf(state, m.text) }); }
    case 'geruecht': { if (!name40(m.name)) return fehler('name muss der Name eines Bewohners sein.'); return ok('geruecht', { weg: geruechtWeg(state, m.name) }); }
    case 'lesezeichen': return zeichen(state, m, ok);
    case 'orte': return ok('orte', { orte: ortGeschichten(state) });
    case 'museum': return ok('museum', { museum: state.v3?.mus ? { gegruendet: state.v3.mus.tag, hueter: state.v3.mus.hueter, stuecke: state.v3.mus.stuecke.map((s) => ({ ...s })) } : null });
    case 'dorfwoerter': return ok('dorfwoerter', { woerter: (state.v3?.woerter ?? []).map((w) => ({ wort: w.wort, sinn: w.sinn, von: w.von, tag: w.tag, kennen: w.kennt.length })) });
    case 'stimme': { if (!name40(m.wer)) return fehler('wer muss der Name eines Bewohners sein.'); const b = stimmeBeispiele(state, m.wer); return b ? ok('stimme', { bewohner: m.wer, beispiele: b }) : fehler('Unbekannter Bewohner.'); }
    case 'speicher': return ok('speicher', { speicher: speicherBericht(state) });
    case 'zweig': welt.zweig = verzweige(state); return ok('zweig', { tag: Math.floor(state.t / DAY), startzahl: state.seed });
    case 'zweig-weg': welt.zweig = null; return ok('zweig-weg', {});
    case 'zweig-laufen': {
      if (!welt.zweig) return fehler('Es gibt keinen Zweig (art "zweig").');
      const d = state.t - welt.zweig.t; if (d < 0) return fehler('Der Zweig ist weiter als die Welt.');
      if (d > MAX_ZWEIG_TAGE * DAY) return fehler(`Der Zweig dürfte höchstens ${MAX_ZWEIG_TAGE} Tage nachlaufen.`);
      advance(welt.zweig, d); return ok('zweig-laufen', { tag: Math.floor(welt.zweig.t / DAY) });
    }
    default: { // vergleich
      if (!welt.zweig) return fehler('Es gibt keinen Zweig (art "zweig").');
      return ok('vergleich', { vergleich: vergleiche(state, welt.zweig, { limit: m.limit ?? 6 }) });
    }
  }
}
function zeichen(state, m, ok) {
  const op = m.op ?? 'liste';
  if (!['setzen', 'liste', 'loeschen', 'ansehen'].includes(op)) return fehler('op muss setzen, liste, loeschen oder ansehen sein.');
  if (m.ev !== undefined && !Number.isInteger(m.ev)) return fehler('ev muss eine ganze Zahl (Ereignis-id) sein.');
  if (m.notiz !== undefined && (typeof m.notiz !== 'string' || m.notiz.length > 80)) return fehler('notiz muss Text mit höchstens 80 Zeichen sein.');
  if (op === 'setzen') { const r = zeichenSetzen(state, { ev: m.ev ?? null, notiz: m.notiz ?? '' }); return r.fehler ? fehler(r.fehler) : ok('lesezeichen', { op, zeichen: r.zeichen }); }
  if (op === 'liste') return ok('lesezeichen', { op, zeichen: zeichenListe(state) });
  if (!Number.isInteger(m.id)) return fehler('id muss eine ganze Zahl sein.');
  if (op === 'loeschen') return zeichenLoeschen(state, m.id) ? ok('lesezeichen', { op, id: m.id }) : fehler('Unbekanntes Lesezeichen.');
  const a = zeichenAnsehen(state, m.id); return a ? ok('lesezeichen', { op, ...a }) : fehler('Unbekanntes Lesezeichen.');
}
// Wie groß ist der Spielstand und woraus besteht er? (Lange Spielstände werden von selbst verdichtet: Erinnerungen, Ereignisprotokoll, Chronik)
export function speicherBericht(state) {
  const kb = (x) => Math.round(JSON.stringify(x ?? null).length / 100) / 10, teile = { bewohner: kb(state.npcs), ereignisse: kb(state.events), chronik: kb(state.chronik), gespraeche: kb(state.talks), dorf: kb(state.v3) };
  return { kilobyte: kb(state), teile, ereignisse: state.events.length, erinnerungen: state.npcs.reduce((s, n) => s + (n.mem?.episodes?.length ?? 0), 0) };
}
