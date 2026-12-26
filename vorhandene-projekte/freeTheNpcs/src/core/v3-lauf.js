// Vertiefungen Teil 3 (14d): der gemeinsame Einstieg für sim.js, social.js, save.js und die Brücke.
// Mehr Welt: Unglücke (v3-unglueck.js), Dorfgeheimnis (v3-raetsel.js), Mode und Trends (v3-trend.js), Sammlungen und Museum (v3-museum.js), Ausflüge und Nacht (v3-ausflug.js),
// Orte mit Geschichte (v3-orte.js). Werkzeuge für dich: Tagebücher (v3-tagebuch.js), Beziehungskarte (v3-karte.js), Aufgaben (v3-aufgaben.js), Suche, Lesezeichen und Gerüchtewege
// (v3-suche.js), Was wäre wenn (v3-verzweig.js). Feinheiten der Sprache: v3-rede.js, v3-talk.js, sprache/inhalt-v3.js, sprache/bau-v3.js. Alle Zahlen: v3-stell.js.
// Bei settings.vertiefung3 'aus' kehrt jeder Einstieg sofort zurück: kein Zustand, kein Ereignis, kein Zufall. Alles läuft einmal pro Nacht (und nach Gesprächen) nach 76 Tagen.
import { v3Aktiv, v3Zustand, v3An } from './v3-basis.js';
import { unglueckNacht, describeUnglueck } from './v3-unglueck.js';
import { raetselNacht, describeRaetsel } from './v3-raetsel.js';
import { trendNacht, describeTrend } from './v3-trend.js';
import { museumNacht, describeMuseum } from './v3-museum.js';
import { ausflugNacht, describeAusflug } from './v3-ausflug.js';
import { ortNotieren, describeOrte } from './v3-orte.js';
import { redeNacht, missverstandNach, describeRede } from './v3-rede.js';
import { tagebuchNacht, describeTagebuch } from './v3-tagebuch.js';
import { kartenNacht } from './v3-karte.js';

export { v3An, initVertiefung3 } from './v3-basis.js';
// Einmal pro Nacht (sim.js), als Letztes
export function vertiefung3Daily(state) {
  if (!v3Aktiv(state) || !v3Zustand(state)) return;
  redeNacht(state); unglueckNacht(state); raetselNacht(state); trendNacht(state); museumNacht(state); ausflugNacht(state); tagebuchNacht(state); kartenNacht(state);
}
// Nach einem Gespräch (social.js): Orte merken sich, was dort geschah; manchmal wird etwas falsch verstanden
export function vertiefung3Gespraech(state, rec) {
  if (!v3Aktiv(state) || !v3Zustand(state)) return;
  ortNotieren(state, rec); missverstandNach(state, rec);
}
// Anzeige für den Inspektor
export const describeV3 = (state, n) => (v3Aktiv(state) && state.v3 ? [...describeUnglueck(state, n), ...describeRaetsel(state, n), ...describeTrend(state, n), ...describeMuseum(state, n), ...describeAusflug(state, n), ...describeOrte(state, n), ...describeRede(state, n), ...describeTagebuch(state, n)] : []);
