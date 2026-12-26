// Brennholz speist die Wärmequellen aus "Dinge in der Welt": Feuerstelle und Ofen wärmen nur, solange Holz brennt (state.jahr.glut: Ding -> Brennende bis).
// Ein Bewohner, den friert und der Holz hat, legt an einer kalten Feuerstelle nach. Die ersten drei Tage brennen die Feuer von selbst (Startvorrat).
// Bei 'aus' (oder ohne Jahreslauf-Zustand) ist jedes Feuer wie früher immer warm.
import { emit } from './events.js';
import { dist } from './world.js';
import { jahrAn, zeitInfo, jstat, lebt, tagesDeckel, DAY } from './jahr-basis.js';

export const FEUER = ['feuerstelle', 'ofen'];
export const BRENNDAUER = 300; // Spielminuten je Holzscheit
export function feuerKalt(state, d) {
  const J = state.jahr;
  if (!jahrAn(state) || !J || !FEUER.includes(d.art)) return false;
  const g = J.glut?.[d.id];
  return g === undefined ? state.t > J.t0 + 3 * DAY : g <= state.t;
}
// Wärmt die Quelle d (oder kann n sie mit Holz in Gang bringen)? Für die Wahl von Wärmequellen.
export const waermtFuer = (state, n, d) => !feuerKalt(state, d) || (n.vorrat?.h ?? 0) >= 1;

// Alle 5 Spielminuten: wen friert und wer Holz hat, legt an einer kalten Quelle in der Nähe nach
export function feuerTick(state) {
  const kalt = (state.dinge ?? []).filter((d) => feuerKalt(state, d)); if (!kalt.length) return;
  const J = state.jahr, Z = zeitInfo(state);
  for (const n of state.npcs) {
    if (!lebt(n) || !(n.vorrat?.h >= 1) || (n.koerper?.kaelte ?? (Z.z === 3 ? 0.5 : 0)) < 0.3) continue;
    const d = kalt.find((x) => dist(n, x) < 60); if (!d) continue;
    n.vorrat.h--; (J.glut ??= {})[d.id] = Math.round(state.t + BRENNDAUER); jstat(state, 'feuer');
    if (tagesDeckel(state, n, 'feuer')) emit(state, { type: 'feuer', actor: n.name, reason: `friert (Kälte ${n.koerper?.kaelte ?? 'hoch'}) und hat Holz dabei`, cause: n.lastActionEvent ?? null, text: `${n.name} legt Holz auf ${d.name} nach und zündet es an` });
    kalt.splice(kalt.indexOf(d), 1);
  }
}
