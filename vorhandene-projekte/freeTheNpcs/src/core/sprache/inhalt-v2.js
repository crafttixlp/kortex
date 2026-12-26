// Gesprächsinhalt für die Vertiefungen 14c. Jeder Inhalt zeigt auf echten Zustand (n.v2, state.v2, state.glaube). Liest nur, verändert nichts, zieht keine Zufallszahlen.
import { v2An } from '../v2-basis.js';
import { ANGST_ART, TRAUM_ART } from '../v2-innen.js';
import { WOCHENTAG, sagaVon } from '../v2-glaube.js';
import { living } from '../glaube.js';

export const V2_THEMEN = ['vertiefung'];
const npc = (state, name) => state.npcs.find((n) => n.name === name) ?? null;

export function v2Fakten(state, sp, li, topic) {
  if (!v2An(state) || !V2_THEMEN.includes(topic?.kind) || !state.v2) return null;
  const c = sp.v2, ref = (r) => ({ typ: 'v2', sub: topic.sub, npc: sp.name, ...r }), f = (x, r = {}) => [{ art: 'vertiefung', sub: topic.sub, wer: sp.name, ...x, ref: ref(r) }];
  switch (topic.sub) {
    case 'sorge': { const s = npc(state, li.name)?.v2?.sorge; if (!s || topic.wer !== li.name) return null; return f({ rolle: 'frage' }, { npc: li.name }); }
    case 'heimweh': return c && (c.heim ?? 0) >= 15 ? f({}) : null;
    case 'verdacht': { const v = state.v2.verdacht.find((x) => x.id === topic.id); return v && v.opfer === sp.name ? f({ von: v.von }, { id: v.id }) : null; }
    case 'traum': return c?.traum ? f({ traum: TRAUM_ART[c.traum.art], p: c.traum.p }) : null;
    case 'angst': return c?.aengste?.includes(topic.art) ? f({ angst: ANGST_ART[topic.art] }, { art: topic.art }) : null;
    case 'legende': { const b = living(state).find((x) => x.id === topic.id); return b && (b.followers[sp.name] ?? 0) >= 40 ? f(sagaVon(state, b, sp.name), { id: b.id }) : null; }
    case 'aber': return c?.aber ? f(c.aber.art === 'glueckstag' ? { aber: 'glueckstag', tag: WOCHENTAG[c.aber.wd] } : { aber: 'talisman', was: c.aber.was }) : null;
    case 'geschmack': { const g = c?.geschmack, h = npc(state, li.name)?.v2?.geschmack; return g && h ? f({ essen: g.essen, musik: g.musik, gleich: g.essen === h.essen }) : null; }
    default: return null;
  }
}
// Beleg: gibt es den Eintrag noch?
export function v2Beleg(state, ref) {
  const n = npc(state, ref.npc), c = n?.v2;
  switch (ref.sub) {
    case 'sorge': return c?.sorge ?? null;
    case 'heimweh': return c && (c.heim ?? 0) >= 15 ? c : null;
    case 'verdacht': return state.v2?.verdacht.find((x) => x.id === ref.id) ?? null;
    case 'traum': return c?.traum ?? null;
    case 'angst': return c?.aengste?.includes(ref.art) ? c : null;
    case 'legende': return living(state).find((x) => x.id === ref.id) ?? null;
    case 'aber': return c?.aber ?? null;
    default: return c?.geschmack ?? null;
  }
}
