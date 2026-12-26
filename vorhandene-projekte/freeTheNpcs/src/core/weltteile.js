// Dinge in der Welt, Sehen und Hören, Körpergefühl: der gemeinsame Einstieg für sim.js, actions.js, npcs.js und save.js.
// Jede Spielminute läuft step; die volle Runde (Sinne, Körper, Dinge) alle 5 Spielminuten. Bei beiden Schaltern 'aus' kehrt alles sofort zurück.
import { lebt, TAKT, dingeAn, koerperAn, sinneAn, initSchalter } from './welt-basis.js';
import { initDinge, findeDing } from './dinge-basis.js';
import { sinneTick, ereignisQuellen, sinneText } from './sinne.js';
import { koerperTick } from './koerper-basis.js';
import { wirkung, haltSuche, nutzen as koerperNutzen } from './koerper-wirkung.js';
import { notiereOrt, pruefeLieblingsort } from './koerper-ort.js';
import { tick as dingeTick, halte as dingeHalte, beginne, nutzen as dingeNutzen } from './dinge-nutzung.js';
import { describeKoerper } from './koerper.js';
import { describeDinge } from './dinge.js';

// Ganz am Ende von createState und beim Laden alter Stände (ohne Zufallszahlen)
export function initWeltteile(state) { initSchalter(state); } // die Startdinge entstehen beim ersten Schritt (dinge-basis.js)

const ankunft = (state, n, s) => { if (s.ding && dingeAn(state)) beginne(state, n, findeDing(state, s.ding), 'waermen', s.grund); };
export function weltteileStep(state) {
  if (!sinneAn(state)) return;
  if (dingeAn(state)) initDinge(state);
  const slot = Math.floor(state.t / TAKT);
  if (state.weltSlot !== slot) {
    state.weltSlot = slot; const q = ereignisQuellen(state);
    for (const n of state.npcs) {
      if (!lebt(n)) continue;
      sinneTick(state, n, q);
      if (koerperAn(state)) { const z = koerperTick(state, n); wirkung(state, n, z); notiereOrt(state, n, n.koerper, z.drin); pruefeLieblingsort(state, n); }
      if (dingeAn(state)) dingeTick(state, n);
    }
  }
  for (const n of state.npcs) { if (n.suche) haltSuche(state, n, ankunft); if (n.nutzt || n.warte) dingeHalte(state, n); }
}
// Einmal pro Nacht: Abgelaufenes aufräumen
export function weltteileDaily(state) {
  if (!sinneAn(state)) return;
  for (const n of state.npcs) { const K = n.koerper; if (K?.meidet) { K.meidet = K.meidet.filter((m) => m.bis > state.t); if (!K.meidet.length) delete K.meidet; } if (n.warte?.aus && n.warte.aus < state.t) delete n.warte; }
}
// Nutzenwerte (actions.js)
export function weltteileNutzen(state, n, s) {
  if (!sinneAn(state)) return;
  if (koerperAn(state) && n.koerper) koerperNutzen(state, n, s);
  if (dingeAn(state)) dingeNutzen(state, n, s);
}
// Inspektor
export function describeWelt(state, n) { return [...describeKoerper(state, n), ...describeDinge(state, n), ...(sinneAn(state) ? sinneText(n) : [])]; }
