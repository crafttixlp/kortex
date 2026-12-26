// Zufall mit Startzahl: gleicher Start ergibt gleichen Verlauf (nötig für Tests und "Was wäre wenn").
export function nextRandom(state) {
  state.rng = (state.rng + 0x6d2b79f5) >>> 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rnd = (state, a, b) => a + nextRandom(state) * (b - a);
export const pick = (state, list) => list[Math.floor(nextRandom(state) * list.length)];
