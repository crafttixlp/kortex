// Die Bewohner und der Anfangszustand der Welt.
import { HOMES } from './world.js';
import { rnd } from './rng.js';
import { emit, URHEBER_NATUR } from './events.js';
import { createMemory } from './memory.js';
import { initPlanFields } from './plans.js';
import { initLearnFields } from './learning.js';
import { assignTalents } from './hobbies.js';
import { initInfluenceFields } from './influence.js';
import { createRelations } from './relations.js';
import { initInnerFields } from './inner.js';
import { decide } from './actions.js';
import { initRuf } from './village.js';
import { initEconomy } from './economy.js';
import { initMacht } from './macht.js';
import { initGlaube } from './glaube.js';
import { initRecht } from './recht.js';
import { initGeheimnis } from './geheimnis.js';
import { initLeben } from './lebenslauf.js';
import { initGesundheit } from './gesundheit.js';
import { initBeruf } from './beruf.js';
import { initTier } from './tier.js';
import { initKultur } from './kultur.js';
import { initDorf } from './dorffrage.js';
import { initTraum } from './traum.js';
import { initSprache } from './sprache/kontext.js';
import { initMenschlich } from './menschlich.js';
import { initGehirn } from './gehirn/index.js';
import { initMenschlich2 } from './menschlich2.js';
import { initRausch } from './rausch.js';
import { initMenschlich3 } from './menschlich3.js';
import { initWeltteile } from './weltteile.js';
import { initJahr } from './jahr.js';
import { initLebenslauf } from './leben-basis.js';
import { initFeinheiten } from './fein-basis.js';
import { initVertiefung2 } from './v2-basis.js';
import { initVertiefung3 } from './v3-basis.js';
import { initErwachen } from './erw-basis.js';
import { initTiefe } from './tief-basis.js';
import { initWelt } from './welt-grund.js';
import { initVertiefung1 } from './v1-basis.js';
import { initStimmen } from './stimmen-basis.js';
import { initZusammen } from './zus-basis.js';

// w = Gewichte pro Handlung (Charakter), wake = Aufstehzeit
export const NPC_DEFS = [
  { name: 'Mara', col: '#f2b45c', trait: 'fleißig, Frühaufsteherin', w: { eat: 1, sleep: 1, work: 1.6, social: 0.8, relax: 0.7 }, wake: 6 },
  { name: 'Jonas', col: '#6cc3d5', trait: 'gesellig, redet gern', w: { eat: 1, sleep: 0.9, work: 0.9, social: 1.7, relax: 0.9 }, wake: 8 },
  { name: 'Ilka', col: '#e48bb5', trait: 'verfressen, eher faul', w: { eat: 1.7, sleep: 1.3, work: 0.6, social: 1, relax: 1.2 }, wake: 9 },
  { name: 'Bertram', col: '#a99be0', trait: 'grantig, Einzelgänger', w: { eat: 1, sleep: 1, work: 1.2, social: 0.35, relax: 1.3 }, wake: 7, grudge: 1.6 },
  { name: 'Selin', col: '#8fd17a', trait: 'verspielt, neugierig', w: { eat: 1, sleep: 0.8, work: 0.8, social: 1.2, relax: 1.6 }, wake: 8, curious: true },
  { name: 'Otto', col: '#e8826b', trait: 'gutmütig, vergibt schnell', w: { eat: 1.1, sleep: 1.1, work: 1, social: 1.1, relax: 1 }, wake: 7, forgive: 2 },
];

export function createState(seed = 1) {
  const state = {
    seed, rng: seed >>> 0, t: 7 * 60, acc: 0,
    player: { x: 470, y: 300, tx: null, ty: null },
    npcs: [], events: [], nextEventId: 1, plans: [], planSeq: 0, planStats: {}, influenceStats: {}, goalStats: {}, feelStats: {},
    villageStats: {}, chronik: [], chronikLast: 0, ruf: {}, rufAt: {}, du: null,
  };
  state.npcs = NPC_DEFS.map((d, i) => ({
    ...d, w: { ...d.w }, id: i, home: i, x: HOMES[i].door.x, y: HOMES[i].door.y,
    needs: { hunger: rnd(state, 50, 80), energy: rnd(state, 55, 85), social: rnd(state, 40, 80), fun: rnd(state, 40, 80) },
    money: rnd(state, 15, 40), action: 'wander', target: null, arrived: false, lock: 0,
    thought: 'Was mache ich heute?', scores: {}, bubble: null, lastGossip: 0, greeted: false,
    lastActionEvent: null, lastPlayerEvent: null,
    mem: createMemory(), rel: createRelations(), lastMet: {}, stageNoted: {}, pull: {},
  }));
  initRuf(state);
  state.npcs.forEach(initPlanFields);
  state.npcs.forEach(initLearnFields);
  state.npcs.forEach(initInnerFields); // keine Zufallszahlen nötig
  state.npcs.forEach((n) => assignTalents(state, n)); // zuletzt gezogen, damit bestehende Startzahlen möglichst gleich bleiben
  emit(state, { type: 'tagesbeginn', actor: URHEBER_NATUR, reason: 'die Sonne geht auf', text: 'Ein neuer Tag in Kleinfeld beginnt.' });
  for (const n of state.npcs) decide(state, n);
  state.npcs.forEach((n) => initInfluenceFields(state, n)); // ganz zuletzt gezogen, damit bestehende Startzahlen gleich bleiben
  initEconomy(state); // ohne Zufallszahlen
  initMacht(state); initGlaube(state); // Dorfstimme und Glaube: ohne Zufallszahlen
  initRecht(state); initGeheimnis(state); // Regeln und Geheimnisse: ohne Zufallszahlen
  initLeben(state); // Alter, Familie und Paare: ganz am Ende, aus dem zweiten Zufallsstrom
  initGesundheit(state); initBeruf(state); initTier(state); // Gesundheit, Berufe und Tiere: ganz am Ende, aus dem zweiten Zufallsstrom
  initKultur(state); initDorf(state); initTraum(state); // Kultur, Dorffragen, Träume: ohne Zufallszahlen
  initMenschlich(state); // Erinnerung, Zwiespalt, Selbstbild: ganz am Ende, Merkfähigkeit aus dem zweiten Strom
  initSprache(state); // Sprachkern: ohne Zufallszahlen
  initGehirn(state); // lernendes Gehirn: ohne Zufallszahlen, die Gehirne entstehen bei der ersten Entscheidung
  initMenschlich2(state); // Wetter, Tagesform, Eigenheiten, Vermutungen, Launen: ganz am Ende, aus dem zweiten Strom
  initRausch(state); // Rauschmittel: Einstellung und Neigungen, ohne Zufallszahlen
  initMenschlich3(state); // Groll, Vermissen, Prägung, Krisen, Rollen: ganz am Ende, ohne Zufallszahlen
  initWeltteile(state); // Dinge, Sehen und Hören, Körpergefühl: ganz am Ende, ohne Zufallszahlen
  initJahr(state); // Jahreslauf: nur der Schalter, ohne Zufallszahlen (Natur und Dorf-Zustand entstehen beim ersten Schritt)
  initLebenslauf(state); // Lebenslauf 12c: ohne Zufallszahlen, schreibt für neue Spielstände nichts (fehlender Schlüssel = 'an')
  initStimmen(state); // Etappe 13a: ohne Zufallszahlen, schreibt nichts (fehlender Schlüssel = 'an'; Zustand entsteht nach 60 Tagen)
  initFeinheiten(state); // Feinheiten 13b: ohne Zufallszahlen, schreibt für neue Spielstände nichts (fehlender Schlüssel = 'an')
  initVertiefung2(state); // Vertiefungen 14c: ohne Zufallszahlen, schreibt nichts (fehlender Schlüssel = 'an')
  initVertiefung1(state); // Vertiefungen 14b: ohne Zufallszahlen, schreibt für neue Spielstände nichts (fehlender Schlüssel = 'an')
  initZusammen(state); // Zusammenleben 14a: ohne Zufallszahlen, schreibt nichts (fehlender Schlüssel = 'an'; Zustand entsteht nach 76 Tagen)
  initVertiefung3(state); // Vertiefungen 14d: ohne Zufallszahlen, schreibt nichts (fehlender Schlüssel = 'an'; Zustand entsteht nach 76 Tagen)
  initErwachen(state); // Erwachen (Etappe 15): ohne Zufallszahlen, schreibt nichts (fehlender Schlüssel = 'an'; Zustand entsteht nach 76 Tagen)
  initWelt(state); // Selbst lebende Welt (Etappe 16): ohne Zufallszahlen, schreibt nichts (fehlender Schlüssel = 'an'; Zustand entsteht nach 76 Tagen)
  initTiefe(state); // Tiefe des Erlebens (Etappe 16): ohne Zufallszahlen, schreibt nichts (fehlender Schlüssel = 'an'; Zustand entsteht nach 76 Tagen)
  return state;
}
