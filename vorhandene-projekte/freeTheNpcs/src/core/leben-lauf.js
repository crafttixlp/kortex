// Lebenslauf 12c: der gemeinsame Einstieg für sim.js, save.js und die Brücke.
// Humor und Spitznamen (spitzname.js), Charakterwandel über Jahre (wandel-lang.js), Tod und Erbe (Unterschalter tod in lebenslauf.js, Annahme in erbe.js),
// Rückblick (rueckblick.js), Regie-Modus (regie.js). Bei settings.lebenslauf 'aus' kehrt jeder Einstieg sofort zurück: kein Zustand, kein Ereignis, kein Zufall.
import { lebenAktiv } from './leben-basis.js';
import { witzDaily, describeWitze } from './spitzname.js';
import { wandelLangDaily, describeWandelLang } from './wandel-lang.js';

export { lebenslaufAn, todAn, initLebenslauf } from './leben-basis.js';
// Einmal pro Nacht (sim.js), erst nach der Eingewöhnung von 60 Tagen
export function lebenslaufDaily(state) {
  if (!lebenAktiv(state)) return;
  witzDaily(state); wandelLangDaily(state);
}
// Anzeige für den Inspektor
export const describeLeben = (state, n) => (lebenAktiv(state) ? [...describeWitze(state, n), ...describeWandelLang(state, n)] : []);
