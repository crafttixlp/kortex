// Gesprächsinhalt für Dinge, Sehen und Hören, Körpergefühl: über ein Ding reden, Lieblingsplatz, Frieren, Schmerz, Dunkelheit, Lärm,
// Gehörtes. Jeder Inhalt zeigt auf echten Zustand (n.dinge, n.koerper, n.sinne). Liest nur, verändert nichts, zieht keine Zufallszahlen.
import { lieblingsding } from '../dinge-nutzung.js';
import { lieblingsort, ortText } from '../koerper-ort.js';
import { findeDing } from '../dinge-basis.js';
import { findEvent } from '../events.js';

export const WELT_THEMEN = ['ding', 'platz', 'koerper', 'gehoert'];
const NOMEN = { 'dinge-streit': 'Streit', schuldenstreit: 'Streit', 'lied-vorgetragen': 'Gesang', fest: 'Feiern', spott: 'Gestichel', rempler: 'Gerangel', 'koerper-hilfe': 'Stimmen' };
const VERB = { 'dinge-streit': 'streiten', schuldenstreit: 'streiten', 'lied-vorgetragen': 'singen', fest: 'feiern', spott: 'sticheln', rempler: 'rangeln', 'koerper-hilfe': 'reden' };

// Was ein Bewohner gerade körperlich am stärksten spürt: { k: 'kalt'|'schmerz'|'dunkel'|'laut', v } oder null
export function koerperThema(n) {
  const K = n.koerper; if (!K || K.kaelte === undefined) return null;
  const c = [['schmerz', K.schmerz >= 0.3 ? K.schmerz + 0.2 : 0], ['kalt', Math.max(K.kaelte, K.naesse * 0.8) >= 0.5 ? Math.max(K.kaelte, K.naesse * 0.8) : 0], ['dunkel', K.licht < 0.22 ? 1 - K.licht : 0], ['laut', Math.max(K.laerm, K.enge) >= 0.6 ? Math.max(K.laerm, K.enge) : 0]].sort((a, b) => b[1] - a[1])[0];
  return c[1] > 0 ? { k: c[0], v: c[1] } : null;
}
// Ein gehörtes Ereignis, das noch in n.sinne steht: { id, e } oder null
export function gehoertThema(state, n) {
  for (const s of n.sinne?.gehoert ?? []) { if (s.art !== 'ereignis') continue; const e = findEvent(state, +s.id); if (e && NOMEN[e.type]) return { id: +s.id, e }; }
  return null;
}
export function weltFakten(state, sp, li, topic) {
  switch (topic?.kind) {
    case 'ding': {
      const l = lieblingsding(sp), id = l?.id ?? Object.keys(sp.dinge ?? {}).sort((a, b) => sp.dinge[b].n - sp.dinge[a].n)[0], d = id && findeDing(state, id); if (!d) return null;
      const e = sp.dinge[id];
      return [{ art: 'ding', name: d.name, dart: d.art, kann: d.kann ?? [], lieb: !!l, gut: e.w >= 0.15, wer: sp.name, ref: { typ: 'welt', sub: 'ding', npc: sp.name, id } }];
    }
    case 'platz': { const l = lieblingsort(sp); if (!l) return null; return [{ art: 'platz', text: ortText(state, l.key), wer: sp.name, ref: { typ: 'welt', sub: 'platz', npc: sp.name, id: l.key } }]; }
    case 'koerper': { const k = koerperThema(sp); if (!k) return null; return [{ art: 'koerper', k: k.k, wer: sp.name, ref: { typ: 'welt', sub: 'koerper', npc: sp.name, id: k.k } }]; }
    case 'gehoert': {
      const g = gehoertThema(state, sp); if (!g) return null; const e = g.e, mit = e.actor === li.name || e.about === li.name;
      return [{ art: 'gehoert', nomen: NOMEN[e.type], verb: VERB[e.type], mit, wer: e.actor === sp.name ? e.about : e.actor, about: e.about && e.about !== sp.name ? e.about : null, ref: { typ: 'welt', sub: 'gehoert', npc: sp.name, id: g.id } }];
    }
    default: return null;
  }
}
// Belege: lösen auf den echten Zustand des Sprechers auf; undefined: kein Typ von hier
export function weltAufloesen(ref, n) {
  if (ref.typ !== 'welt') return undefined;
  switch (ref.sub) {
    case 'ding': return n?.dinge?.[ref.id] ?? null;
    case 'platz': return n?.koerper?.orte?.[ref.id] ?? null;
    case 'koerper': return n?.koerper ?? null;
    case 'gehoert': return n?.sinne?.gehoert?.find((s) => +s.id === ref.id) ?? null;
    default: return null;
  }
}
