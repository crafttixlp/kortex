// Nachrichten der Brücke für das Zusammenleben (Etappe 14a, Protokoll 4 additiv): zusammen (Vereine und Schwarzes Brett für den Spieler).
// Streng geprüft: jede fehlerhafte Eingabe ergibt { typ: 'fehler', grund } und ändert nichts. Wirkt nur bei settings.zusammen nicht 'aus' und nach der Eingewöhnung (76 Tage).
// art: 'liste' (Vereine und Aushänge), 'beitreten' (id), 'austreten' (id), 'gruenden' (hobby), 'aushaengen' (aushang: gesuch, angebot, einladung oder ankuendigung; text).
import { zusAn } from '../core/zus-basis.js';
import { vereinBeitretenDu, vereinAustretenDu, vereinGruendenDu, aushaengenDu, brettListe, vereinListe } from '../core/zus-du.js';

export const ZUSAMMEN_ARTEN = ['liste', 'beitreten', 'austreten', 'gruenden', 'aushaengen'];
const FELDER = ['art', 'id', 'hobby', 'aushang', 'text'];
const fehler = (grund) => ({ typ: 'fehler', grund });

export function zusammenNachricht(welt, m) {
  const { state } = welt;
  const fremd = Object.keys(m).find((k) => k !== 'typ' && !FELDER.includes(k));
  if (fremd) return fehler(`Unbekanntes Feld "${fremd.slice(0, 30)}" in zusammen.`);
  if (!ZUSAMMEN_ARTEN.includes(m.art)) return fehler(`art muss eines von ${ZUSAMMEN_ARTEN.join(', ')} sein.`);
  if (!zusAn(state)) return fehler('Das Zusammenleben ist aus (einstellung zusammen "an").');
  if (m.art === 'liste') return { typ: 'zusammen', art: 'liste', vereine: vereinListe(state), aushaenge: brettListe(state) };
  let r;
  if (m.art === 'beitreten' || m.art === 'austreten') {
    if (!Number.isInteger(m.id)) return fehler('id muss eine ganze Zahl sein.');
    r = m.art === 'beitreten' ? vereinBeitretenDu(state, m.id) : vereinAustretenDu(state, m.id);
  } else if (m.art === 'gruenden') {
    if (typeof m.hobby !== 'string') return fehler('hobby muss Text sein.');
    r = vereinGruendenDu(state, m.hobby);
  } else {
    if (typeof m.aushang !== 'string') return fehler('aushang muss Text sein (gesuch, angebot, einladung oder ankuendigung).');
    if (typeof m.text !== 'string') return fehler('text muss Text sein.');
    r = aushaengenDu(state, m.aushang, m.text);
  }
  if (r.fehler) return fehler(r.fehler);
  return { typ: 'zusammen', art: m.art, ...r, vereine: vereinListe(state), aushaenge: brettListe(state) };
}
