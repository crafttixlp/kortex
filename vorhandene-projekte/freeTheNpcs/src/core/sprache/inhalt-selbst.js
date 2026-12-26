// Gesprächsinhalt für die selbst lebende Welt (Etappe 16; die Dateien inhalt-welt.js und bau-welt.js gehören zu Dinge, Sehen und Hören). Jeder Inhalt zeigt auf echten Zustand
// (state.welt). Liest nur, verändert nichts, zieht keine Zufallszahlen.
import { weltAn } from '../welt-grund.js';
import { jahrNameFuer } from '../welt-zeit.js';

export const WELTLAUF_THEMEN = ['weltlauf'];

export function weltlaufFakten(state, sp, li, topic) {
  if (!weltAn(state) || !WELTLAUF_THEMEN.includes(topic?.kind) || !state.welt) return null;
  const W = state.welt, ref = (r) => ({ typ: 'weltlauf', sub: topic.sub, npc: sp.name, ...r }), f = (x, r = {}) => [{ art: 'weltlauf', sub: topic.sub, wer: sp.name, ...x, ref: ref(r) }];
  switch (topic.sub) {
    case 'jahrname': { const j = W.jahre.find((x) => x.jahr === topic.jahr), name = j && jahrNameFuer(j, sp); return name ? f({ name, von: j.alt?.kennt.includes(sp.name) ? j.alt.von : j.von, selbst: j.von === sp.name || j.alt?.von === sp.name }, { jahr: j.jahr }) : null; }
    case 'ortsname': { const e = W.namen.find((x) => x.ding === topic.ding); return e && e.kennt.includes(sp.name) ? f({ name: e.name, alt: e.alt, von: e.von, selbst: e.von === sp.name }, { ding: e.ding }) : null; }
    default: return null;
  }
}
// Beleg: gibt es den Eintrag noch?
export function weltlaufBeleg(state, ref) {
  const W = state.welt; if (!W) return null;
  switch (ref.sub) {
    case 'jahrname': return W.jahre.find((x) => x.jahr === ref.jahr) ?? null;
    case 'ortsname': return W.namen.find((x) => x.ding === ref.ding) ?? null;
    default: return null;
  }
}
