// Selbst lebende Welt (Etappe 16): der gemeinsame Einstieg für sim.js, save.js und die Brücke.
// Was es zu den Bausteinen des Konzepts schon gab, ist angebunden und nicht doppelt gebaut (Vorhaben und Ursachenkette: plans.js, events.js; Erfinden: erfinden.js, entdecken/;
// Besitz und Herstellen: dinge/, leihe.js, werk.js; Arbeitsteilung: beruf.js; Zusagen: v2-taktik.js, v1-meister.js; Chronik: village.js; Spitznamen: spitzname.js; Wissen: wissen-basis.js,
// schule.js; Regie: regie.js; Zuzug und Geburten: zuzug.js, leben.js). Neu in diesem Paket: Eigene Zeitrechnung (welt-zeit.js), Namen für Bauwerke (welt-ort.js), Scheitern mit
// Folgen und unbeabsichtigte Folgen (welt-folge.js), die Modi und das Zuschauen (welt-modus.js), Gesprächsstoff (welt-rede.js, sprache/inhalt-selbst.js, sprache/bau-selbst.js).
// Bei settings.welt 'aus' kehrt jeder Einstieg sofort zurück: kein Zustand, kein Ereignis, kein Zufall. Alles läuft einmal pro Nacht (und nach Gesprächen) nach 76 Tagen.
import { weltAktiv, weltZustand } from './welt-grund.js';
import { zeitNacht, describeZeit } from './welt-zeit.js';
import { ortNacht, describeOrtNamen } from './welt-ort.js';
import { folgeNacht } from './welt-folge.js';

export { weltAn, initWelt } from './welt-grund.js';
// Einmal pro Nacht (sim.js), als Letztes
export function weltDaily(state) {
  if (!weltAktiv(state) || !weltZustand(state)) return;
  const W = state.welt, neue = []; // die neuen Ereignisse seit der letzten Nacht, einmal gesammelt für alle Teile
  for (let i = state.events.length - 1; i >= 0 && state.events[i].id >= W.seen; i--) neue.push(state.events[i]);
  neue.reverse(); zeitNacht(state, neue); W.seen = state.nextEventId;
  folgeNacht(state, neue); ortNacht(state);
}
// Anzeige für den Inspektor
export const describeWeltLauf = (state, n) => (weltAktiv(state) && state.welt ? [...describeZeit(state, n), ...describeOrtNamen(state, n)] : []);
