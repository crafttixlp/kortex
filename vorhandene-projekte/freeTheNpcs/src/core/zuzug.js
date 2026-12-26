// Zuzug: Ein Bewohner lädt jemanden von außerhalb ein, wenn ein Haus frei ist; Tage später kommt ein Neuer an.
// Nichts davon ist festgelegt: Einladen will nur, wer offen für Fremde ist (oder Dorfstimme), und nur nach den eigenen Zahlen.
// Rein; Zufall nur über withX. Importiert bewusst nicht sim.js.
import { emit } from './events.js';
import { rnd } from './rng.js';
import { withX } from './util.js';
import { feel, initInfluenceFields } from './influence.js';
import { ACTIVITIES, practice } from './hobbies.js';
import { flow } from './economy.js';
import { DAY, MAX_VILLAGERS, jahrTage, lebenStat, freeHomes, erwachsen } from './leben.js';
import { buildNpc, addVillager, freierName, randomColor, pickArt, ZUZUG_NAMEN } from './bewohner.js';

export const ZUZUG_START = 60 * DAY, ZUZUG_PAUSE = 60 * DAY, WISH_MIN = 0.4, WISH_P = 0.08, FREMDE_MIN = 35;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Lust, jemanden von außerhalb einzuladen: { score, reason } oder null. Offenheit für Fremde, Amt, ein kleines Dorf, leere Häuser.
export function einladungsWunsch(state, n) {
  const fremde = n.attitudes?.fremde ?? 0, stimme = state.macht?.stimme === n.name;
  if (!erwachsen(n) || (fremde < FREMDE_MIN && !stimme) || !freeHomes(state).length) return null;
  const klein = clamp((8 - state.npcs.length) / 4, 0, 1), leer = state.verstorbene?.find((v) => !state.npcs.some((x) => x.home === v.home) && v.home != null);
  const score = 0.05 + 0.3 * clamp(fremde / 100, 0, 1) + (stimme ? 0.12 : 0) + 0.2 * klein + (n.curious ? 0.1 : 0) + (n.mood ?? 0) / 600 + (leer ? 0.1 : 0);
  if (score < WISH_MIN) return null;
  const reason = leer ? `findet es schade, dass das Haus von ${leer.name} leer steht, und lädt jemanden ein` : fremde >= FREMDE_MIN ? 'findet, das Dorf braucht frische Gesichter' : 'sorgt sich als Dorfstimme, dass das Dorf zu klein wird';
  return { score, reason };
}

export const zuzugDaily = (state) => withX(state, () => daily(state));
function daily(state) {
  const L = state.leben;
  if (L.zuzug) { // Der Neue ist unterwegs
    if (state.t >= L.zuzug.at) { if (state.npcs.length < MAX_VILLAGERS) makeNewcomer(state, L.zuzug.by, L.zuzug.home, L.zuzug.eventId); L.zuzug = null; }
    return;
  }
  if (state.t < ZUZUG_START || state.npcs.length >= MAX_VILLAGERS || (L.lastZuzug != null && state.t - L.lastZuzug < ZUZUG_PAUSE) || (L.lastEinladung != null && state.t - L.lastEinladung < ZUZUG_PAUSE)) return;
  const home = freeHomes(state)[0];
  if (home == null) return;
  let best = null;
  for (const n of [...state.npcs].sort((a, b) => a.id - b.id)) { const w = einladungsWunsch(state, n); if (w && (!best || w.score > best.w.score)) best = { n, w }; }
  if (!best || rnd(state, 0, 1) > WISH_P) return;
  einladen(state, best.n, best.w, home);
}
export function einladen(state, n, w, home) {
  const id = emit(state, { type: 'einladung-zuzug', actor: n.name, reason: w.reason, text: `${n.name} lädt jemanden von außerhalb nach Kleinfeld ein` });
  state.leben.zuzug = { by: n.name, eventId: id, at: state.t + Math.round(rnd(state, 3, 10) * DAY), home };
  state.leben.lastEinladung = state.t;
  return id;
}

// Ein Erwachsener von außerhalb: Name, Alter 20 bis 45, Charakter aus einer Art mit Streuung, etwas Geld, ein Hobby schon probiert; allen fremd
export function makeNewcomer(state, by, home, cause = null) {
  const name = freierName(state, ZUZUG_NAMEN);
  if (!name || home == null) return null;
  const art = pickArt(state), w = {};
  for (const k of ['eat', 'sleep', 'work', 'social', 'relax']) w[k] = Math.round(clamp(art.w[k] + rnd(state, -0.15, 0.15), 0.3, 2) * 100) / 100;
  const def = { name, col: randomColor(state), trait: art.trait, w, wake: clamp(art.wake + Math.round(rnd(state, -1, 1)), 6, 9) };
  for (const k of ['curious', 'forgive', 'grudge']) if (art[k]) def[k] = art[k];
  const n = buildNpc(state, def, { home, age: Math.floor(rnd(state, 20, 46)), geburtstag: Math.floor(rnd(state, 0, jahrTage(state))) });
  initInfluenceFields(state, n);
  addVillager(state, n);
  flow(state, n, Math.round(rnd(state, 20, 45))); // Startgeld kommt von außen
  const solo = ACTIVITIES.filter((a) => a.solo), act = solo[Math.floor(rnd(state, 0, solo.length))];
  practice(state, n, act.id, 0.5);
  const id = emit(state, { type: 'zuzug', actor: n.name, cause, reason: `zieht nach Kleinfeld, weil ${by} davon erzählt hat`, text: `${n.name} zieht nach Kleinfeld` });
  state.leben.lastZuzug = state.t; lebenStat(state, 'zuzuege');
  feel(n, 5, 'ist in Kleinfeld angekommen', state.t);
  return n;
}
