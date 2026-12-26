// Gesprächsinhalt für Etappe 13a: Mitgehörtes und Zettel. Jeder Inhalt zeigt auf echten Zustand (state.stimmen.gehoert, Zettel-Erinnerung).
// Liest nur, verändert nichts, zieht keine Zufallszahlen.
import { stimmenAn } from '../stimmen-basis.js';

export const STIMMEN_THEMEN = ['mitgehoert', 'zettel'];
export function stimmenFakten(state, sp, li, topic) {
  if (!stimmenAn(state)) return null;
  if (topic?.kind === 'mitgehoert') {
    const e = state.stimmen?.gehoert.find((x) => x.id === topic.id && x.hoerer === sp.name); if (!e) return null;
    return [{ art: 'mitgehoert', von: e.a, mit: e.b, sorte: e.art, thema: e.thema, ort: e.ort, klar: e.klar, ton: e.ton, wer: sp.name, ref: { typ: 'stimmen', sub: 'gehoert', id: e.id } }];
  }
  if (topic?.kind === 'zettel') {
    const ep = sp.mem?.episodes.find((x) => x.id === topic.id && x.kind === 'zettel'); if (!ep) return null;
    return [{ art: 'zettel', von: topic.von, wer: sp.name, ref: { typ: 'stimmen', sub: 'zettel', npc: sp.name, id: ep.id } }];
  }
  return null;
}
// Beleg: gibt es das Gehörte oder die Zettel-Erinnerung noch?
export function stimmenBeleg(state, ref) {
  if (ref.sub === 'gehoert') return state.stimmen?.gehoert.find((x) => x.id === ref.id) ?? null;
  return state.npcs.find((n) => n.name === ref.npc)?.mem.episodes.find((x) => x.id === ref.id) ?? null;
}
