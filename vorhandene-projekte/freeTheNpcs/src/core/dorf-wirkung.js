// Wirkung beschlossener Dorffragen auf die Rechnung der Simulation. Liest nur state.dorf; importiert fast nichts,
// damit step.js, actions.js und amt.js es ohne Kreise nutzen können.
import { hourOf, dayOf } from './world.js';

export const PARK_STEP = 0.25, MARKT_BONUS = 0.5, ABGABE_FAKTOR = { '-1': 0.5, 0: 1, 1: 1.5 }, SAMSTAG = 5;
// Park: wie viel Erholung eine Stunde im Park bringt (jede Vergrößerung +25 %)
export const parkFaktor = (state) => 1 + PARK_STEP * (state.dorf?.park ?? 0);
// Markttag: Samstag 9 bis 15 Uhr, am Marktplatz kommt man leichter ins Gespräch
export const marktTag = (state) => !!state.dorf?.markt && dayOf(state.t) === SAMSTAG && hourOf(state.t) >= 9 && hourOf(state.t) < 15;
export const marktFaktor = (state) => (marktTag(state) ? 1 + MARKT_BONUS : 1);
// Abgabe: Faktor auf die freiwilligen Beiträge zur Dorfkasse
export const abgabeFaktor = (state) => ABGABE_FAKTOR[state.dorf?.abgabe ?? 0] ?? 1;
// Kleine Verschiebung der Nutzenwerte (actions.js): Markttag lockt, Abendruhe dämpft das Plaudern nach 21 Uhr
export function dorfBias(state, n, k, h) {
  const d = state.dorf;
  if (!d) return 0;
  let v = 0;
  if (d.markt && k === 'social' && marktTag(state)) v += 0.25;
  if (d.ruhe && h >= 21) { if (k === 'social') v -= 0.4; if (k === 'sleep') v += 0.1; }
  return v;
}
