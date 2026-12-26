// Bauwerke, die Bewohner gemeinsam errichten können (nicht zu verwechseln mit sprache/bau-*.js, dem Satzbau der Sprache).
// Je Bauwerk: Name, Art des Dings (state.dinge), Nutzungsarten, Mittel (Holz, Geld), Arbeitseinsätze (Helfer-Tage) und Platz auf der Karte.
// Der Wunsch kommt immer aus einem echten Bedürfnis oder Hobby des Bewohners (wunschStaerke); reine Rechnung ohne Zufall.
import { zeitInfo } from './jahr-basis.js';

export const BAUWERKE = {
  bank: { name: 'Neue Bank', art: 'bank', kann: ['sitzen', 'ruhen'], holz: 3, geld: 10, e: 4, x: 520, y: 335 },
  brunnendach: { name: 'Brunnendach', art: 'brunnendach', kann: ['trinken', 'anschauen'], holz: 4, geld: 20, e: 6, x: 805, y: 470 },
  backofen: { name: 'Steinofen', art: 'ofen', kann: ['arbeiten', 'waermen'], holz: 5, geld: 30, e: 8, x: 470, y: 315 },
  steg: { name: 'Steg am Teich', art: 'steg', kann: ['anschauen', 'ruhen'], holz: 6, geld: 25, e: 8, x: 905, y: 540 },
  spielgeraet: { name: 'Spielgerät', art: 'spielgeraet', kann: ['spielen'], holz: 5, geld: 20, e: 6, x: 760, y: 525 },
  schuppen: { name: 'Vorratsschuppen', art: 'schuppen', kann: ['nehmen', 'anschauen'], holz: 6, geld: 30, e: 8, x: 420, y: 185 },
};
export const BAU_KEYS = Object.keys(BAUWERKE);
export const MAX_BAUTEN = 6;
// Ein Bauwerk nach Schlüssel: die festen aus BAUWERKE (unverändert), sonst ein eigenes aus state.bauEigen (bau-eigen.js, nur mit Eigensinn)
export const bauwerk = (state, key) => BAUWERKE[key] ?? (state?.bauEigen && Object.hasOwn(state.bauEigen, key) ? state.bauEigen[key] : undefined);
// Alle Schlüssel, die jetzt gebaut werden können: die festen, dazu die eigenen (ohne eigene ist es genau BAU_KEYS)
export const bauSchluessel = (state) => (state?.bauEigen ? [...BAU_KEYS, ...Object.keys(state.bauEigen)] : BAU_KEYS);

// Wie sehr sich n dieses Bauwerk wünscht, und warum: { v, grund } oder null
export function wunschStaerke(state, n, key) {
  const Z = zeitInfo(state), skill = (id) => (n.hobbies?.[id]?.skill ?? 0) / 100, V = n.vorrat ?? {}, kinder = state.npcs.some((o) => (o.age ?? 30) < 14);
  switch (key) {
    case 'bank': { const v = 0.2 + ((n.age ?? 30) >= 45 ? 0.2 : 0) + (n.needs.energy < 45 ? 0.15 : 0); return { v, grund: (n.age ?? 30) >= 45 ? 'braucht öfter eine Pause und vermisst eine Bank' : 'will sich unterwegs ausruhen können' }; }
    case 'brunnendach': return { v: 0.2 + (state.wetter?.art === 'regen' ? 0.2 : 0) + 0.25 * (n.wetterfuehlig ?? 0.3), grund: 'steht beim Wasserholen ungern im Regen' };
    case 'backofen': return { v: 0.15 + 0.5 * skill('backen') + (n.beruf?.art === 'baeckerei' ? 0.25 : 0) + (Z.z === 3 ? 0.1 : 0), grund: 'backt gern und möchte einen eigenen Ofen im Dorf' };
    case 'steg': return { v: 0.15 + 0.6 * skill('angeln') + (n.hobby === 'angeln' ? 0.1 : 0), grund: 'angelt gern und möchte trocken am Wasser sitzen' };
    case 'spielgeraet': return { v: kinder ? 0.25 + (n.curious ? 0.15 : 0) + ((n.kinder?.length ?? 0) > 0 ? 0.2 : 0) + ((n.w?.relax ?? 1) > 1.2 ? 0.1 : 0) : 0, grund: 'möchte, dass die Kinder im Dorf einen Platz zum Spielen haben' };
    case 'schuppen': return { v: 0.1 + 0.2 * (V.s ?? 0) + (Z.z >= 2 ? 0.15 : 0) + ((V.e ?? 0) >= 4 ? 0.15 : 0), grund: 'sorgt sich, dass der Vorrat im Winter verdirbt oder nicht reicht' };
    default: return null;
  }
}
