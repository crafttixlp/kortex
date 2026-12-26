// Kleine gemeinsame Helfer der Simulation: Spieler-Kennung, Sprechblasen, Erinnerungen und gezählte Ereignisse.
import { URHEBER_SPIELER, emit } from './events.js';
import { peekRelation } from './relations.js';
import { addEpisode } from './memory.js';
import { sage } from './sprache/stil.js';

export const PLAYER = URHEBER_SPIELER;
export const MEAL_COST = 9; export const WAGE = 11; // Preis einer Mahlzeit und Stundenlohn im Büro // eine Mahlzeit in der Bäckerei
// Die Meinung eines Bewohners über dich ist seine Zuneigung in der Beziehung zu dir.
export const opinionOf = (n) => peekRelation(n.rel, PLAYER).affection;

// Eigener Zufallsstrom für die neueren Teile (Macht, Glaube, Erfinden, Kultur und weitere; state.xrng, aus der Startzahl abgeleitet): So bleibt der Hauptstrom state.rng
// der älteren Teile unberührt und ihre Verläufe ändern sich erst, wenn der neue Teil wirklich etwas bewirkt. Verschachtelte Aufrufe bleiben im selben Strom.
let inX = false;
export function withX(state, fn) {
  if (inX) return fn();
  const main = state.rng;
  state.rng = (state.xrng ??= ((state.seed ?? 1) ^ 0x5bd1e995) >>> 0); inX = true;
  try { return fn(); } finally { inX = false; state.xrng = state.rng; state.rng = main; }
}

export const npcNamed = (state, name) => state.npcs.find((o) => o.name === name);

// ---------- Hobbys ----------
// Das Protokoll ist begrenzt; die Summen der Hobby-Ereignisse zählen deshalb mit.
export function emitHobby(state, ev) {
  const st = (state.hobbyStats ??= {});
  st[ev.type] = (st[ev.type] || 0) + 1;
  return emit(state, ev);
}
// Einfluss, Stimmung und Vorbilder zählen ebenfalls mit, weil das Protokoll begrenzt ist.
export function emitInfluence(state, ev) {
  const st = (state.influenceStats ??= {});
  st[ev.type] = (st[ev.type] || 0) + 1;
  return emit(state, ev);
}

// Sprechblase; mit state formuliert der Sprachkern sie im Ton des Sprechers (ctx: { akt, an })
export function say(n, txt, state = null, ctx = {}) { n.bubble = { txt: state ? sage(state, n, txt, ctx) : txt, ttl: 50 }; }

export function remember(state, n, { who = [PLAYER], ...fields }) {
  return addEpisode(n.mem, { t: state.t, who, ...fields });
}
