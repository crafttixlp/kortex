// Zusammenleben 14a: der gemeinsame Einstieg für sim.js, save.js und die Brücke.
// Vereine (zus-verein.js), Nachbarschaftshilfe und Hilfe in der Not (zus-hilfe.js), Rivalitäten (zus-rival.js), Schwarzes Brett (zus-brett.js), Rollen im Freundeskreis
// (zus-rollen.js), Besuche (zus-besuch.js), Jung und Alt (zus-alt.js), Stammtisch, Dorfdienste, Willkommen und Abschied (zus-dorf.js).
// Bei settings.zusammen 'aus' kehrt jeder Einstieg sofort zurück: kein Zustand, kein Ereignis, kein Zufall. Beginn erst nach 76 Tagen (ZUS_START).
import { zusAktiv, zusZustand } from './zus-basis.js';
import { vereinDaily, vereinTakt, describeVerein } from './zus-verein.js';
import { hilfeDaily, hilfeTakt, describeHilfe } from './zus-hilfe.js';
import { rivalDaily, rivalTakt, describeRival } from './zus-rival.js';
import { brettDaily, brettTakt, describeBrett } from './zus-brett.js';
import { rollenDaily, describeRollen } from './zus-rollen.js';
import { besuchTakt, describeBesuch } from './zus-besuch.js';
import { altDaily, describeAlt } from './zus-alt.js';
import { dorfDaily, dorfTakt, describeDorf } from './zus-dorf.js';

export { zusAn, initZusammen } from './zus-basis.js';
// Einmal pro Nacht (sim.js), als Letztes, erst nach 76 Tagen
export function zusammenDaily(state) {
  if (!zusAktiv(state)) return;
  zusZustand(state);
  altDaily(state); hilfeDaily(state); vereinDaily(state); rivalDaily(state); rollenDaily(state); brettDaily(state); dorfDaily(state);
}
// Jede Spielminute aufgerufen, rechnet aber nur alle 30 Spielminuten
export function zusammenStep(state) {
  if (!zusAktiv(state)) return;
  const Z = zusZustand(state), halb = Math.floor(state.t / 30);
  if (Z.halb === halb) return;
  Z.halb = halb;
  vereinTakt(state); hilfeTakt(state); brettTakt(state); rivalTakt(state); besuchTakt(state); dorfTakt(state);
}
// Anzeige für den Inspektor
export const describeZus = (state, n) => (zusAktiv(state) && state.zus ? [...describeVerein(state, n), ...describeHilfe(state, n), ...describeRival(state, n), ...describeRollen(state, n), ...describeBesuch(state, n), ...describeAlt(state, n), ...describeBrett(state, n), ...describeDorf(state, n)] : []);
