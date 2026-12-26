// Offenes Entdecken: Einstieg. Schalter state.settings.entdecken: nur 'an' schaltet ein; sonst ändert dieses Modul nichts
// (kein Feld, kein Ereignis, kein Zufall). Beschreibung: docs/ENTDECKEN.md.
import './bereiche.js';
export { entdeckenAn, registriereBereich, bereiche, bereich, erfahre, entdeckenStunde, entdeckenWechsel, entdeckenWahl, entdeckenNacht, kenntKonzepte, describeEntdecken, entdeckenDaten, schaerfe, besterWeg, deckeln, WEGE, GRENZEN } from './schicht.js';
export { entdeckenGespraech, erklaere } from './teilen.js';
export { benenneUm } from './wort.js';
export { weltWissen, weltName, weltGespraech } from './b-welt.js';
export { naechsterVersuch, versuche, koennenStunde, koennenGespraech, koennenNacht, koennenDaten, describeKoennen, KOENNEN } from './koennen.js';

import { entdeckenAn as an, entdeckenStunde, entdeckenNacht, deckeln } from './schicht.js';
import { entdeckenGespraech } from './teilen.js';
import { weltGespraech, meldeWelt as meldeWeltRoh, spielerZeigt as spielerZeigtRoh } from './b-welt.js';
import { koennenStunde, koennenGespraech, koennenNacht, spielerMachtVor as spielerMachtVorRoh } from './koennen.js';
// Einstiege von außen (Brücke, Ansichten): danach bleibt n.entd unter dem Speicherdeckel (schicht.js, deckeln)
const gedeckelt = (f) => (state, n, ...rest) => { const r = f(state, n, ...rest); if (n?.entd) deckeln(state, n); return r; };
export const meldeWelt = gedeckelt(meldeWeltRoh), spielerZeigt = gedeckelt(spielerZeigtRoh), spielerMachtVor = gedeckelt(spielerMachtVorRoh);
// Die drei Haken des Kerns (sim.js, talk.js): je Takt (wirkt einmal je Spielstunde), je Nacht, nach jedem Gespräch
export function entdeckenTakt(state) {
  if (!an(state)) return;
  const std = Math.floor(state.t / 60); if (state.entdStd === std) return; state.entdStd = std;
  entdeckenStunde(state); koennenStunde(state);
  for (const n of state.npcs) if (n.entd) deckeln(state, n);
}
export function entdeckenTag(state) { if (an(state)) { entdeckenNacht(state); koennenNacht(state); for (const n of state.npcs) if (n.entd) deckeln(state, n); } }
export function entdeckenReden(state, a, b) { if (an(state)) { entdeckenGespraech(state, a, b); weltGespraech(state, a, b); koennenGespraech(state, a, b); deckeln(state, a); deckeln(state, b); } }
