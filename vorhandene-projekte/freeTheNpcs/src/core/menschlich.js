// Menschlicher, Teil 1: fehlbare Erinnerung, innere Widersprüche, Selbstbild. Hier laufen die drei Teile zusammen
// (night.js, actions.js und npcs.js rufen nur diese wenigen Einstiegspunkte auf).
import { initErinnern, erinnernNacht } from './erinnern.js';
import { initZwiespalt, zwiespaltNacht, zwiespaltBias } from './zwiespalt.js';
import { initSelbstbild, selbstbildAbend, selbstBias } from './selbstbild.js';

export { tagTick } from './selbstbild.js';
export { zwiespalt } from './zwiespalt.js';

// Ganz am Ende von createState und beim Laden alter Stände (Zufall nur aus dem zweiten Strom)
export function initMenschlich(state) { initErinnern(state); initZwiespalt(state); initSelbstbild(state); }
// Einmal pro Nacht je Bewohner: erst der Rückblick auf Entscheidungen, dann der Abend mit dem Selbstbild, zuletzt driftet die Erinnerung
export function menschNacht(state, n) { zwiespaltNacht(state, n); selbstbildAbend(state, n); erinnernNacht(state, n); }
// Kleine Verschiebung eines Nutzenwerts durch Reue, Rat und Selbstbild
// (Wer genug Geld hat, wird zur Arbeit nicht zusätzlich gedrängt: gleiche Abschwächung wie workDrive in actions.js)
export const menschBias = (n, k, t) => (zwiespaltBias(n, k, t) + selbstBias(n, k, t)) * (k === 'work' ? 1 - 0.7 * Math.min(1, Math.max(0, (n.money - 160) / 200)) : 1);
