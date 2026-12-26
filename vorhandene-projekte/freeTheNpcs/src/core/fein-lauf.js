// Feinheiten 13b: der gemeinsame Einstieg für sim.js, save.js und die Brücke.
// Macken und Gewohnheiten (gewohnheit.js), Dinge mit Bedeutung (andenken.js), Gewissen (gewissen.js), Wettbewerbe (wettbewerb.js), mehrere Spieler (mitspieler.js).
// Bei settings.feinheiten 'aus' kehrt jeder Einstieg sofort zurück: kein Zustand, kein Ereignis, kein Zufall.
import { feinAktiv, feinZustand, feinAn } from './fein-basis.js';
import { gewohnheitDaily, gewohnheitTakt, describeGewohnheit } from './gewohnheit.js';
import { andenkenDaily, describeAndenken } from './andenken.js';
import { gewissenDaily, describeGewissen } from './gewissen.js';
import { wettbewerbDaily, wettbewerbTakt, describeWettbewerb } from './wettbewerb.js';
import { mitspielerTakt } from './mitspieler.js';

export { feinAn, initFeinheiten } from './fein-basis.js';
// Einmal pro Nacht (sim.js), als Letztes, erst nach der Eingewöhnung von 60 Tagen
export function feinheitenDaily(state) {
  if (!feinAktiv(state)) return;
  feinZustand(state);
  gewohnheitDaily(state); andenkenDaily(state); gewissenDaily(state); wettbewerbDaily(state);
}
// Jede Spielminute aufgerufen, rechnet aber nur alle 30 Spielminuten (und Gäste ohne Wartezeit)
export function feinheitenStep(state) {
  if (!feinAn(state)) return;
  if (state.spieler?.length && Math.floor(state.t / 30) !== state.gastHalb) { state.gastHalb = Math.floor(state.t / 30); mitspielerTakt(state); }
  if (!feinAktiv(state)) return;
  const F = feinZustand(state), halb = Math.floor(state.t / 30);
  if (F.halb === halb) return;
  F.halb = halb;
  gewohnheitTakt(state); wettbewerbTakt(state);
}
// Anzeige für den Inspektor
export const describeFein = (state, n) => (feinAktiv(state) ? [...describeGewohnheit(state, n), ...describeAndenken(state, n), ...describeGewissen(state, n), ...describeWettbewerb(state, n)] : []);
