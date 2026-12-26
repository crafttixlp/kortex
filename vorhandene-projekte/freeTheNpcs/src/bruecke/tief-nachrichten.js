// Nachrichten der Brücke für die Tiefe des Erlebens (Etappe 16, Protokoll 4 rein additiv): Nachricht „tiefe“.
// art: 'rhythmus' (Chronotyp, Rhythmus der Freunde, Nachtkreis, Anpassungen), 'haltungen' (Überzeugungen und Denkrichtungen), 'tabus' (Tabus mit Grund oder vergessenem Grund, Brüche),
// 'einsamkeit' (wer einsam ist, Gründe, Auswege, gewähltes Alleinsein), 'kunst' (Deutungen von Werken, wie das Dorf dich sieht), 'woerterbuch' (Dorfwörter mit Herkunft, Wandel, Gruppensprache,
// Generationen), 'koerper' (Grenzen und Aufmerksamkeit), 'abschied' (Abschied von dir: wer dich vermisst, verblasst, wie die Rückkehr ausfiele, das Dorf ohne dich).
// Optional wer: nur dieser Bewohner (bei rhythmus, koerper, abschied). Streng geprüft: jede fehlerhafte Eingabe ergibt { typ: 'fehler', grund } und ändert nichts. Bei settings.tiefe 'aus' antworten
// sie mit einem Fehler. Alles sind reine Abfragen: kein Zufall, keine Änderung des Zustands. Sie sagen nichts darüber, ob hinter Verhalten Erleben steckt.
import { tiefAn, npcByName } from '../core/tief-basis.js';
import { rhythmusListe } from '../core/tief-rhythmus.js';
import { haltungen } from '../core/tief-philo.js';
import { tabus } from '../core/tief-tabu.js';
import { einsamkeit } from '../core/tief-einsam.js';
import { kunst } from '../core/tief-kunst.js';
import { woerterbuch } from '../core/tief-sprache.js';
import { koerperListe } from '../core/tief-koerper.js';
import { abschied } from '../core/tief-abschied.js';

export const TIEF_ARTEN = ['rhythmus', 'haltungen', 'tabus', 'einsamkeit', 'kunst', 'woerterbuch', 'koerper', 'abschied'];
const FELDER = ['art', 'wer'];
const fehler = (grund) => ({ typ: 'fehler', grund });
const name40 = (x) => typeof x === 'string' && x.length > 0 && x.length <= 40;
const HINWEIS = 'Gemessen werden Verhalten und Ursachen, nicht Erleben.';

export function tiefeNachricht(welt, m) {
  const { state } = welt;
  const fremd = Object.keys(m).find((k) => k !== 'typ' && !FELDER.includes(k));
  if (fremd) return fehler(`Unbekanntes Feld "${fremd.slice(0, 30)}" in tiefe.`);
  if (!TIEF_ARTEN.includes(m.art)) return fehler(`art muss eines von ${TIEF_ARTEN.join(', ')} sein.`);
  if (!tiefAn(state)) return fehler('Die Tiefe des Erlebens ist aus (einstellung tiefe "an").');
  if (m.wer !== undefined && (!name40(m.wer) || !npcByName(state, m.wer))) return fehler('wer muss der Name eines Bewohners sein.');
  const nur = (l) => (m.wer === undefined ? l : l.filter((x) => x.bewohner === m.wer));
  const ok = (rest) => ({ typ: 'tiefe', art: m.art, hinweis: HINWEIS, ...rest });
  switch (m.art) {
    case 'rhythmus': { const r = rhythmusListe(state); return ok({ ...r, bewohner: nur(r.bewohner) }); }
    case 'haltungen': return ok({ ...haltungen(state) });
    case 'tabus': return ok({ tabus: tabus(state) });
    case 'einsamkeit': return ok({ ...einsamkeit(state) });
    case 'kunst': return ok({ ...kunst(state) });
    case 'woerterbuch': return ok({ ...woerterbuch(state) });
    case 'koerper': return ok({ bewohner: nur(koerperListe(state)) });
    default: { const a = abschied(state); return ok({ ...a, bewohner: nur(a.bewohner) }); }
  }
}
