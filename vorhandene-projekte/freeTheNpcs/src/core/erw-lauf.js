// Erwachen (Etappe 15): der gemeinsame Einstieg für sim.js, player.js, save.js und die Brücke.
// Rolle und Routine (gewohnheit.js, m3-rolle.js, beruf.js), Selbstbild und Gedanken (selbstbild.js, gehirn/) sowie der Wert Eigenständigkeit mit seinen fünf Stufen (gehirn/schlaf.js)
// gab es schon; neu sind hier die Ursachenkette hinter jeder Stufe (erw-spur.js), Routinebruch, Erlebnisse und Dein Anteil (erw-bruch.js), Ermutigung und Ansteckung (erw-ermut.js),
// Fragen über die eigene Welt (erw-lage.js), die Messlatte (erw-mess.js: nachts festgehalten, als Abfrage lesbar) und Gesprächsstoff (erw-talk.js, sprache/inhalt-erw.js, sprache/bau-erw.js). Alle Zahlen: erw-stell.js.
// Bei settings.erwachen 'aus' kehrt jeder Einstieg sofort zurück: kein Zustand, kein Ereignis, kein Zufall. Alles läuft einmal pro Nacht (und nach Sätzen an Bewohner) nach 76 Tagen.
import { erwAktiv, erwZustand, erwAn } from './erw-basis.js';
import { bruchNacht, erlebnisNacht, erwDu } from './erw-bruch.js';
import { wagtNacht } from './erw-ermut.js';
import { lageNacht } from './erw-lage.js';
import { stufenNacht, describeSpur } from './erw-spur.js';
import { messNacht } from './erw-mess.js';

export { erwAn, initErwachen } from './erw-basis.js';
// Einmal pro Nacht (sim.js), als Letztes
export function erwachenDaily(state) {
  if (!erwAktiv(state) || !erwZustand(state)) return;
  bruchNacht(state); erlebnisNacht(state); wagtNacht(state); lageNacht(state); stufenNacht(state); messNacht(state);
}
// Nach einem Satz des Spielers an einen Bewohner (player.js): Dein Anteil
export function erwachenSpieler(state, n, intent, ev) {
  if (!erwAktiv(state) || !erwZustand(state)) return;
  erwDu(state, n, intent, ev);
}
// Anzeige für den Inspektor
export const describeErwachen = (state, n) => (erwAktiv(state) && state.erw ? describeSpur(state, n) : []);
