// Tiefe des Erlebens (Etappe 16): der gemeinsame Einstieg für sim.js und die Brücke.
// Es gab schon: Sehen, Hören, Zeugen, Körpergefühl, Schlaf und Tagesform (sinne.js, mithoeren.js, koerper*.js, tagesform.js), Aufstehzeit und Nachteulen (npcs.js, marotten), Dorfwörter mit Herkunft
// (v3-raetsel.js, v3-rede.js), Glaube (glaube.js, v2-glaube.js), Lieder, Tagebücher, Kunstwerke und Urteile (m3-werk.js, werk.js, wissen.js), Außenseiter und Einbeziehen (m3-kreis.js),
// Vermissen und Wiedersehen (m3-zeit.js) und Tod und Abschied unter Bewohnern (abschied.js). Neu sind: der Rhythmus als Gesellschaft und Anpassung (tief-rhythmus.js), Haltungen und
// Denkrichtungen (tief-philo.js), Tabus (tief-tabu.js), Einsamkeit mit Gründen und Auswegen (tief-einsam.js), die Deutung von Werken und Geschichten über dich (tief-kunst.js),
// Bedeutungswandel, Gruppensprache und das Wörterbuch (tief-sprache.js), körperliche Grenzen und Aufmerksamkeit als Anzeige (tief-koerper.js), Abschied von dir als Abfrage (tief-abschied.js)
// und Gesprächsstoff (tief-talk.js, sprache/inhalt-tief.js, sprache/bau-tief.js). Alle Zahlen: tief-stell.js.
// Bei settings.tiefe 'aus' kehrt jeder Einstieg sofort zurück: kein Zustand, kein Ereignis, kein Zufall. Alles läuft einmal pro Nacht (und im Gespräch) nach 76 Tagen.
import { tiefAktiv, tiefZustand, tiefAn } from './tief-basis.js';
import { rhythmusNacht, describeRhythmus } from './tief-rhythmus.js';
import { philoNacht, describeHaltung } from './tief-philo.js';
import { tabuNacht } from './tief-tabu.js';
import { einsamNacht, describeEinsam } from './tief-einsam.js';
import { kunstNacht } from './tief-kunst.js';
import { spracheNacht } from './tief-sprache.js';
import { abschiedNacht } from './tief-abschied.js';
import { describeKoerperTiefe } from './tief-koerper.js';

export { tiefAn, initTiefe } from './tief-basis.js';
// Einmal pro Nacht (sim.js)
export function tiefeDaily(state) {
  if (!tiefAktiv(state) || !tiefZustand(state)) return;
  tabuNacht(state); einsamNacht(state); rhythmusNacht(state); philoNacht(state); kunstNacht(state); spracheNacht(state); abschiedNacht(state);
}
// Anzeige für den Inspektor
export const describeTiefe = (state, n) => (tiefAktiv(state) && state.tief ? [...describeRhythmus(n), ...describeHaltung(n), ...describeEinsam(state, n), ...describeKoerperTiefe(n)] : []);
