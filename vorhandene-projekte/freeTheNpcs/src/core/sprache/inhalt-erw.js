// Gesprächsinhalt für das Erwachen (Etappe 15). Jeder Inhalt zeigt auf echten Zustand (n.fein.gw, n.gehirn.wunsch, state.erw.fragen). Liest nur, verändert nichts, zieht keine Zufallszahlen.
import { erwAn } from '../erw-basis.js';
import { GW_ART } from '../gewohnheit.js';

export const ERW_THEMEN = ['erwachen'];
const npc = (state, name) => state.npcs.find((n) => n.name === name) ?? null;

export function erwFakten(state, sp, li, topic) {
  if (!erwAn(state) || !ERW_THEMEN.includes(topic?.kind) || !state.erw) return null;
  const ref = (r) => ({ typ: 'erw', sub: topic.sub, npc: sp.name, ...r }), f = (x, r = {}) => [{ art: 'erwachen', sub: topic.sub, wer: sp.name, ...x, ref: ref(r) }];
  switch (topic.sub) {
    case 'selbstfrage': {
      if (topic.was === 'routine') { const g = sp.fein?.gw?.find((x) => x.h === topic.h); return g && GW_ART[g.akt] ? f({ was: 'routine', h: g.h, ort: GW_ART[g.akt].ort }, { h: g.h }) : null; }
      const b = sp.erw?.b?.[sp.erw.b.length - 1]; return b ? f({ was: 'erlebnis', text: b.text }, { was: 'erlebnis' }) : null;
    }
    case 'wunsch': { const w = sp.gehirn?.wunsch; return w ? f({ text: w.text }, { an: li.name }) : null; }
    case 'ermutigen': { const g = li.fein?.gw?.[0]; return sp.erw ? f({ wunsch: sp.gehirn?.wunsch?.text ?? null, h: g?.h ?? null, ort: g ? GW_ART[g.akt]?.ort ?? null : null }, { an: li.name }) : null; }
    case 'weltfrage': { const q = state.erw.fragen.find((x) => x.wer === sp.name && x.frage === topic.frage); return q ? f({ frage: q.frage, umgang: q.umgang }, { frage: q.frage }) : null; }
    default: return null;
  }
}
// Beleg: gibt es den Eintrag noch?
export function erwBeleg(state, ref) {
  const n = npc(state, ref.npc), E = state.erw; if (!E || !n) return null;
  switch (ref.sub) {
    case 'selbstfrage': return ref.h != null ? n.fein?.gw?.find((x) => x.h === ref.h) ?? null : n.erw ?? null;
    case 'wunsch': return n.gehirn?.wunsch ?? null;
    case 'weltfrage': return E.fragen.find((x) => x.wer === ref.npc && x.frage === ref.frage) ?? null;
    default: return n;
  }
}
