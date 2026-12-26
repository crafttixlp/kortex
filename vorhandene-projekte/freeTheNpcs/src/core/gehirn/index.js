// Lernendes Gehirn je Bewohner: sitzt auf der Nutzen-KI (actions.js), die als Instinkt bleibt. Einstieg für alle Haken.
// state.settings.gehirn: 'lernend' (Standard) oder 'aus'. Bei 'aus' kehrt jeder Haken sofort zurück und nichts wird gezogen,
// die Simulation läuft dann genau wie ohne Gehirn. Ein Gehirn entsteht erst bei der ersten Entscheidung (Zufall aus dem zweiten Strom).
import { erschaffe, waehle, wechsel, tatWert, guteTaten } from './lernen.js';
import { wahrnehmen, BLICK } from './bewusst.js';
import { nacht } from './schlaf.js';
import { gespraechRat, spielerRat } from './glauben.js';
import { spielerGehoert } from './spielerbild.js';
import { einfallAnlaesse, einfallFrage } from './einfall.js';
import { vorhabenTat } from './vorhaben.js';

export const gehirnAn = (state) => state.settings?.gehirn === 'lernend';
// Ganz am Ende von createState und beim Laden alter Stände (ohne Zufall)
export function initGehirn(state) {
  state.settings ??= {}; state.settings.gehirn ??= 'lernend';
  if (gehirnAn(state)) state.gehirnStats ??= { einsichten: 0, stufen: 0 };
}
const gehirn = (state, n) => n.gehirn ?? erschaffe(state, n);
// Jede Entscheidungsrunde: wahrnehmen (Aufmerksamkeit, Gedanken), auch wenn der Bewohner beschäftigt ist
// FAELLIG: frühester nächster Blick je Bewohner (nur abgeleitet aus g.tw, nicht im Spielstand; spart die Prüfung in jedem Takt)
const FAELLIG = new WeakMap();
export function gehirnSehen(state, n) {
  if (!gehirnAn(state)) return;
  const f = FAELLIG.get(n); if (f && f.g === n.gehirn && state.t >= f.ab && state.t < f.bis) return;
  const g = gehirn(state, n); wahrnehmen(state, n, g);
  FAELLIG.set(n, { g, ab: g.tw ?? -99, bis: (g.tw ?? -99) + BLICK });
}
// Vor der Wahl: gelernte Verschiebung, Regeln, Neugier und Vorstellung zu n.scores
export function gehirnWahl(state, n) { if (gehirnAn(state)) waehle(state, n, gehirn(state, n)); }
// Eine neue Handlung beginnt: die vorige auswerten und daraus lernen
export function gehirnWechsel(state, n, best) { if (gehirnAn(state) && n.gehirn) wechsel(state, n, n.gehirn, best); }
// Einmal pro Nacht je Bewohner
export function gehirnNacht(state, n) { if (gehirnAn(state) && n.gehirn) nacht(state, n, n.gehirn); }
// Nach einem Gespräch zweier Bewohner (talk.js): Rat weitergeben
export function gehirnGespraech(state, a, b) { if (gehirnAn(state) && a.gehirn && b.gehirn) gespraechRat(state, a, b); }
// Der Spieler spricht (player.js): Spielerbild lernen, freien Text als Rat prüfen
export function gehirnSpieler(state, n, intent, text) {
  if (!gehirnAn(state) || !n?.gehirn) return;
  spielerGehoert(state, n, intent); if (text) spielerRat(state, n, text);
}
// Rausch (rausch-nutz.js): gelerntes Maß dämpft die Lust, gelernte Gewohnheit verstärkt sie (bei 'aus' genau 1)
export function gehirnMass(state, n) {
  if (!gehirnAn(state) || !n.gehirn?.mass) return 1;
  return Math.min(1.3, Math.max(0.4, 1 - n.gehirn.mass));
}
// Kultur (kultur.js) und Dorffrage (dorffrage.js): bewährte Einfälle als Anlass und als Gewicht
export const gehirnAnlaesse = (state, n) => (gehirnAn(state) && n.gehirn ? einfallAnlaesse(state, n) : []);
export const gehirnFrage = (state, n, key) => (gehirnAn(state) && n.gehirn ? einfallFrage(n, key) : 0);

// Eigene Tätigkeiten (eigentat.js): gelernter Wert einer Tätigkeit und die Tätigkeiten mit guter Erfahrung
export const gehirnTatWert = (n, id) => tatWert(n.gehirn, id);
export const gehirnTaten = (state, n) => (gehirnAn(state) ? guteTaten(n.gehirn) : []);
// Vorhaben über mehrere Tage (vorhaben.js): die Tätigkeit, die man meistern will, zieht etwas mehr (ohne Eigensinn 0)
export const gehirnVorhabenTat = (state, n, id) => (gehirnAn(state) ? vorhabenTat(n.gehirn, id) : 0);
export { describeGehirn, gehirnBericht } from './bericht.js';
export { spracheZeilen, sprachBericht } from './sprechen.js';
export { dorfWoerter } from './woerter.js';
export { protokollZeilen, dorfProtokoll, PROTOKOLL_HINWEIS } from './protokoll.js';
export { farbenText } from './gefuehl.js';
export { spielerZeilen } from './spielerbild.js';
export { zuletztGelernt } from './sprache.js';
