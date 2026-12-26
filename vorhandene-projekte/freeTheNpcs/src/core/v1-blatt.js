// Vertiefungen 14b: kleine Funktionen, die hobbies.js und gehirn/glauben.js brauchen. Alles, was aus anderen Modulen kommt, wird erst beim Aufruf
// benutzt: so entsteht beim gegenseitigen Laden der Module (welt-basis, hobbies, gehirn) kein Zugriff auf noch nicht gesetzte Werte.
import { adjust } from './relations.js';
import { v1An, v1Stat } from './v1-basis.js';

export const DURST_BREMSE = 0.4;
export const durstTempo = (n, id) => (n.v1?.durst?.[id] ? DURST_BREMSE : 1);
export const ausrBonus = (n, id) => 1 + 0.08 * (n.v1?.ausr?.[id]?.guete ?? 0); // Faktor auf den Übungsfortschritt (hobbies.js)

// Folge der Ratsprüfung (gehirn/glauben.js): wer richtig lag, gewinnt Vertrauen
export function ratFolge(state, n, von, recht) {
  if (!v1An(state) || !state.v1 || !state.npcs.some((o) => o.name === von)) return;
  adjust(n.rel, von, { trust: recht ? 2 : -1.5 }, state.t);
  v1Stat(state, recht ? 'ratGut' : 'ratSchlecht');
}
