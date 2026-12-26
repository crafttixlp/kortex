// Etappe 13a (Feinere Kommunikation): der gemeinsame Einstieg für social.js, sim.js, save.js und die Brücke.
// Gruppengespräche (gruppe.js), Mithören (mithoeren.js), Briefe und Zettel (zettel.js, stimmen-du.js), Körpersprache (koerpersprache.js), Gesprächsstoff (stimmen-talk.js).
// Bei settings.stimmen 'aus' kehrt jeder Einstieg sofort zurück: kein Zustand, kein Ereignis, kein Zufall. Die ersten 60 Tage bleiben unberührt (stimmen-basis.js).
import { stimmenAktiv, stZustand, MAX_GEHOERT, DAY } from './stimmen-basis.js';
import { gruppeNachGespraech, inGruppe, gruppenMitglieder } from './gruppe.js';
import { mithoeren } from './mithoeren.js';
import { zettelDaily, zettelStep } from './zettel.js';

export { stimmenAn, initStimmen } from './stimmen-basis.js';
export { koerpersprache } from './koerpersprache.js';
export { post, zettelLesen, zettelAntworten, lauschen } from './stimmen-du.js';

// Am Ende von talk() (social.js; talk wird übergeben, damit kein Importkreis entsteht): erst die Gruppe, dann wer in Hörweite zuhört
export function stimmenNachGespraech(state, rec, a, b, talk) {
  if (!stimmenAktiv(state) || !stZustand(state)) return;
  const G = inGruppe() ? null : gruppeNachGespraech(state, rec, a, b, talk);
  mithoeren(state, rec, a, b, G ? G.mit : gruppenMitglieder());
}
// Einmal pro Nacht (sim.js): Zettel entscheiden, Altes aufräumen
export function stimmenDaily(state) {
  const S = stZustand(state); if (!S) return;
  zettelDaily(state);
  S.gehoert = S.gehoert.filter((e) => state.t - e.t < 6 * DAY).slice(-MAX_GEHOERT);
}
// Jede Spielminute (sim.js): was fällig ist, wird zugestellt
export function stimmenStep(state) {
  if (!state.stimmen || !stimmenAktiv(state)) return;
  zettelStep(state);
}
