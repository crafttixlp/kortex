// Gesprächsinhalt für die Tiefe des Erlebens (Etappe 16). Jeder Inhalt zeigt auf echten Zustand (n.tief.hal, state.tief.tabu). Liest nur, verändert nichts, zieht keine Zufallszahlen.
import { tiefAn } from '../tief-basis.js';
import { HALTUNGEN } from '../tief-philo.js';
import { reaktion } from '../tief-tabu.js';

export const TIEF_THEMEN = ['tiefe'];
const npc = (state, name) => state.npcs.find((n) => n.name === name) ?? null;

export function tiefFakten(state, sp, li, topic) {
  if (!tiefAn(state) || !TIEF_THEMEN.includes(topic?.kind) || !state.tief) return null;
  const ref = (r) => ({ typ: 'tief', sub: topic.sub, npc: sp.name, ...r }), f = (x, r = {}) => [{ art: 'tiefe', sub: topic.sub, wer: sp.name, ...x, ref: ref(r) }];
  switch (topic.sub) {
    case 'philo': { const hl = sp.tief?.hal; return f({ frage: topic.frage, satz: hl ? HALTUNGEN[hl.art].satz : null }, { frage: topic.frage }); }
    case 'tabu': { const t = state.tief.tabu.find((x) => x.thema === topic.thema); return t ? f({ thema: t.thema, r: reaktion(state, sp, li, t) }, { thema: t.thema }) : null; }
    default: return null;
  }
}
// Beleg: gibt es den Eintrag noch?
export function tiefBeleg(state, ref) {
  const n = npc(state, ref.npc), V = state.tief; if (!V || !n) return null;
  switch (ref.sub) {
    case 'tabu': return V.tabu.find((x) => x.thema === ref.thema) ?? null;
    default: return n;
  }
}
