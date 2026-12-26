// Vertiefungen Teil 2 (14c): der gemeinsame Einstieg für sim.js, social.js, save.js und die Brücke.
// Taktiken (v2-taktik.js), Innenleben (v2-innen.js), Geld (v2-geld.js), Macht (v2-macht.js), Glaube (v2-glaube.js), Lebenswege (v2-leben.js), Recht (v2-recht.js), Kultur (v2-kultur.js).
// Bei settings.vertiefung2 'aus' kehrt jeder Einstieg sofort zurück: kein Zustand, kein Ereignis, kein Zufall. Alles läuft einmal pro Nacht (und nach Gesprächen) nach 60 Tagen.
import { v2Aktiv, v2Zustand, v2An } from './v2-basis.js';
import { taktikNach, taktikNacht, describeTaktik } from './v2-taktik.js';
import { innenNacht, describeInnen } from './v2-innen.js';
import { geldNacht, describeGeldV2 } from './v2-geld.js';
import { machtNacht, describeMachtV2 } from './v2-macht.js';
import { glaubeNacht, aberglaubeMorgen, describeGlaubeV2 } from './v2-glaube.js';
import { lebenNacht, describeLebenV2 } from './v2-leben.js';
import { rechtNacht, describeRechtV2 } from './v2-recht.js';
import { kulturNacht, describeKulturV2 } from './v2-kultur.js';

export { v2An, initVertiefung2 } from './v2-basis.js';
// Einmal pro Nacht (sim.js), als Letztes
export function vertiefung2Daily(state) {
  if (!v2Aktiv(state) || !v2Zustand(state)) return;
  innenNacht(state); taktikNacht(state); geldNacht(state); machtNacht(state); glaubeNacht(state); lebenNacht(state); rechtNacht(state); kulturNacht(state); aberglaubeMorgen(state);
}
// Nach einem Gespräch (social.js): Taktik der Überzeugungsversuche
export function vertiefung2Gespraech(state, rec) { if (v2Aktiv(state)) taktikNach(state, rec); }
// Anzeige für den Inspektor
export const describeV2 = (state, n) => (v2Aktiv(state) ? [...describeTaktik(state, n), ...describeInnen(state, n), ...describeGeldV2(state, n), ...describeMachtV2(state, n), ...describeGlaubeV2(state, n), ...describeLebenV2(state, n), ...describeRechtV2(state, n), ...describeKulturV2(state, n)] : []);
