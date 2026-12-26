// Dinge in der Welt: Beschreibung für Inspektor und Sprache. Anlegen und Prüfen steht in dinge-basis.js, Nutzen in dinge-nutzung.js.
import { dingeAn } from './welt-basis.js';
import { findeDing } from './dinge-basis.js';
import { lieblingsding } from './dinge-nutzung.js';

export function describeDinge(state, n) {
  if (!dingeAn(state)) return [];
  const out = [], U = n.nutzt, l = lieblingsding(n);
  if (U) { const d = findeDing(state, U.id); if (d) out.push(`Nutzt: ${d.name} (${U.art}), weil ${U.grund}`); }
  if (n.warte && !n.warte.aus) { const d = findeDing(state, n.warte.id); if (d) out.push(`Wartet auf ${d.name}`); }
  if (l) { const d = findeDing(state, l.id); if (d) out.push(`Lieblingsding: ${d.name} (${l.n}-mal, Wohl ${l.w})`); }
  const erf = Object.keys(n.dinge ?? {}).filter((id) => findeDing(state, id)).map((id) => `${findeDing(state, id).name} ${n.dinge[id].n}x`);
  if (erf.length) out.push(`Kennt: ${erf.join(', ')}`);
  return out;
}
