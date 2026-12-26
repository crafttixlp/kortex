// Erbe, Annahme: Bleibt nach dem Nachlass (abschied.js) eine Schuld offen, entscheidet der Erbe selbst, ob er den Rest übernimmt.
// Wer dem Verstorbenen nahe stand (Zuneigung ab 40) und genug Geld hat (mindestens das Dreifache des Rests plus 10 €), zahlt den Rest an den Gläubiger,
// damit nichts Offenes bleibt. Sonst gilt wie bisher: der Gläubiger erlässt den Rest (das entscheidet abschied.js). Fester Hash als Zufall, nie der Haupt-Strom.
import { emit } from './events.js';
import { peekRelation } from './relations.js';
import { lebenslaufAn, llZustand, llStat, zufall01 } from './leben-basis.js';

export const NAHE_AB = 40, ERBE_P = 0.8;
export function schuldUebernahme(state, erbe, glaeubiger, toter, rest, tid) {
  if (!lebenslaufAn(state) || !erbe || rest < 1) return false;
  const r = Math.round(rest);
  if (peekRelation(erbe.rel, toter.name).affection < NAHE_AB || erbe.money < 3 * r + 10 || zufall01('erbe-schuld', erbe.name, toter.name) >= ERBE_P) return false;
  erbe.money -= r; glaeubiger.money += r;
  emit(state, { type: 'schuld-beglichen', actor: erbe.name, about: glaeubiger.name, cause: tid, reason: `will nicht, dass ${toter.name} Schulden bei ${glaeubiger.name} hinterlässt, und übernimmt den Rest freiwillig`, text: `${erbe.name} zahlt ${glaeubiger.name} die offenen ${r} € von ${toter.name}` });
  if (llZustand(state, true)) llStat(state, 'schuldUebernommen');
  return true;
}
