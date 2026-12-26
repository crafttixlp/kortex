// Gesprächsinhalt für den Lebenslauf 12c: Insiderwitze und Spitznamen. Jeder Inhalt zeigt auf echten Zustand (state.ll.witze).
// Liest nur, verändert nichts, zieht keine Zufallszahlen.
import { lebenslaufAn } from '../leben-basis.js';
import { witzById, anlassText } from '../spitzname.js';

export const LEBEN_THEMEN = ['witz'];
export function lebenFakten(state, sp, li, topic) {
  if (topic?.kind !== 'witz' || !lebenslaufAn(state)) return null;
  const w = witzById(state, topic.id); if (!w) return null;
  const lebt = state.npcs.some((n) => n.name === w.holder), rolle = !lebt ? 'tot' : w.holder === sp.name ? 'ich' : w.holder === li.name ? 'du' : 'dritte';
  return [{ art: 'witz', rolle, nick: w.nick, holder: w.holder, anlass: anlassText(w.art), wer: sp.name, ref: { typ: 'leben', sub: 'witz', id: w.id } }];
}
// Beleg: gibt es den Witz noch?
export function lebenBeleg(state, ref) {
  return ref.sub === 'witz' ? witzById(state, ref.id) : null;
}
