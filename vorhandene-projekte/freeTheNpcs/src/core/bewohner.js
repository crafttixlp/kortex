// Neue Bewohner bauen: Namen, Farben, Charakter und alle Felder, die ein Bewohner braucht (für Kinder und Zugezogene).
// Rein; Zufall nur über den zweiten Strom (der Aufrufer ruft aus withX). Importiert bewusst nicht sim.js.
import { HOMES } from './world.js';
import { rnd, pick } from './rng.js';
import { createMemory } from './memory.js';
import { createRelations } from './relations.js';
import { initPlanFields } from './plans.js';
import { initLearnFields } from './learning.js';
import { initInnerFields } from './inner.js';
import { assignTalents } from './hobbies.js';
import { initEconFields } from './economy.js';
import { initMachtVillager } from './macht.js';
import { initGlaubeVillager } from './glaube.js';
import { initRechtVillager } from './recht.js';
import { initGeheimnisVillager } from './geheimnis.js';
import { initLebenVillager } from './leben.js';
import { initRuf } from './village.js';
import { initGesundheitVillager } from './gesundheit.js';
import { initTierVillager } from './tier.js';

// Namen ohne Geschlecht in der Sprache der Texte (die Texte benutzen nur den Namen)
export const KINDER_NAMEN = ['Alex', 'Sascha', 'Robin', 'Kim', 'Charlie', 'Mika', 'Noa', 'Eli', 'Sam', 'Toni', 'Luca', 'Jona', 'Nico', 'René', 'Dani', 'Maxi'];
export const ZUZUG_NAMEN = ['Hanne', 'Fritz', 'Lena', 'Paul', 'Greta', 'Emil', 'Anke', 'Karl', 'Tilda', 'Ruben', 'Birte', 'Jörg', 'Nele', 'Mats', 'Wanda', 'Vera'];
// Eigenschaften zum Zusammensetzen; Zugezogene bekommen eine davon samt kleiner Streuung
export const ARTEN = [
  { trait: 'fleißig, ruhig', w: { eat: 1, sleep: 1, work: 1.4, social: 0.7, relax: 0.8 }, wake: 6 },
  { trait: 'gesellig, redet gern', w: { eat: 1, sleep: 0.9, work: 0.9, social: 1.6, relax: 0.9 }, wake: 8 },
  { trait: 'verspielt, neugierig', w: { eat: 1, sleep: 0.9, work: 0.8, social: 1.2, relax: 1.5 }, wake: 8, curious: true },
  { trait: 'gutmütig, vergibt schnell', w: { eat: 1.1, sleep: 1.1, work: 1, social: 1.1, relax: 1 }, wake: 7, forgive: 2 },
  { trait: 'bedächtig, nachtragend', w: { eat: 1, sleep: 1.1, work: 1.1, social: 0.6, relax: 1.2 }, wake: 7, grudge: 1.5 },
  { trait: 'genussvoll, eher faul', w: { eat: 1.5, sleep: 1.2, work: 0.7, social: 1, relax: 1.3 }, wake: 9 },
];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const usedNames = (state) => new Set([...state.npcs.map((n) => n.name), ...(state.verstorbene ?? []).map((v) => v.name)]);
// Der nächste freie Name aus dem Vorrat (Zufall entscheidet, welcher); null, wenn alle vergeben sind
export function freierName(state, pool) {
  const used = usedNames(state), free = pool.filter((x) => !used.has(x));
  return free.length ? free[Math.floor(rnd(state, 0, free.length))] : null;
}

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const toHex = (v) => `#${v.map((x) => Math.round(clamp(x, 40, 235)).toString(16).padStart(2, '0')).join('')}`;
// Mittel der Farben der Eltern, leicht verschoben
export function blendColor(state, a, b) {
  const [x, y] = [hex(a), hex(b)];
  return toHex(x.map((v, i) => (v + y[i]) / 2 + rnd(state, -22, 22)));
}
export const randomColor = (state) => toHex([rnd(state, 90, 230), rnd(state, 90, 230), rnd(state, 90, 230)]);

// Ein vollständiger Bewohner (ohne Haltungen; die setzt der Aufrufer). Er wird noch nicht eingetragen.
export function buildNpc(state, def, { home, age, geburtstag, money = 0, needs = {} }) {
  const n = {
    ...def, w: { ...def.w }, id: state.nextNpcId++, home, x: HOMES[home].door.x, y: HOMES[home].door.y,
    needs: { hunger: rnd(state, 60, 85), energy: rnd(state, 60, 85), social: rnd(state, 40, 70), fun: rnd(state, 40, 70), ...needs },
    money, action: 'wander', target: null, arrived: false, lock: 0, thought: 'Was mache ich heute?', scores: {}, bubble: null, lastGossip: 0, greeted: false,
    lastActionEvent: null, lastPlayerEvent: null, mem: createMemory(), rel: createRelations(), lastMet: {}, stageNoted: {}, pull: {}, age, geburtstag,
  };
  initPlanFields(n); initLearnFields(n); initInnerFields(n); assignTalents(state, n);
  initEconFields(n); initMachtVillager(n); initGlaubeVillager(n); initRechtVillager(n); initGeheimnisVillager(n); initLebenVillager(n);
  initGesundheitVillager(state, n); initTierVillager(state, n); // der Beruf entsteht mit der Volljährigkeit (beruf.js)
  return n;
}
// Trägt einen Bewohner ein und macht ihn dem Dorf bekannt
export function addVillager(state, n) {
  state.npcs.push(n);
  initRuf(state);
  return n;
}
export const pickArt = (state) => pick(state, ARTEN);
