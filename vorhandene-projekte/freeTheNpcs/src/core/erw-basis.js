// Erwachen (Etappe 15): gemeinsame Kleinigkeiten. Das Paket bildet ab, wie Bewohner aus ihrer Rolle und Routine herauswachsen: als langsamen,
// nachvollziehbaren Vorgang aus Ursachen (Erlebnisse, Routinebrüche, Gespräche, Anstöße), nie als Zufallsschalter. Es zeigt Mechanismen; es behauptet kein Erleben.
// Schalter state.settings.erwachen: 'an' (Standard, auch wenn der Schlüssel fehlt) oder 'aus'. Bei 'aus' kehrt jeder Haken sofort zurück, legt nichts an
// und zieht keinen Zufall; der Standard wird nie in die Einstellungen geschrieben. Beginn erst nach Tag 76 (ERW_START).
// Zufall nie aus dem Haupt-Strom: fester Hash mit der Startzahl (h) oder er() (eigener Strom state.erw.rng).
import { fnv, zufall01, clamp, R2 } from './welt-basis.js';
import { STELL } from './erw-stell.js';
import { findEvent } from './events.js';

export { zufall01, clamp, R2, STELL };
export const DAY = 1440;
export const ERW_START = STELL.start * DAY + 7 * 60; // nach genau 76 Tagen Laufzeit ist noch nichts passiert
export const ERW_SALZ = fnv('erw-basis');
export const STUFEN_NAMEN = ['Routine', 'Neugier', 'Eigene Wünsche', 'Selbstbestimmung', 'Vorbild'];

export const erwAn = (state) => state.settings?.erwachen !== 'aus';
export const erwAktiv = (state) => erwAn(state) && state.t > ERW_START;
// Einstellung anlegen (ohne Zufall, schreibt bewusst nichts): ganz am Ende von createState und im Ladeschritt „< 33“
export function initErwachen(state) { state.settings ??= {}; }
const neu = (state) => ({ rng: ((state.seed ?? 1) ^ ERW_SALZ) >>> 0, st: {}, bruch: [], wunder: [], lage: [], fragen: [] });
export function erwZustand(state) { // der Zustand des Pakets (entsteht beim ersten Gebrauch nach Tag 76)
  if (!erwAktiv(state)) return null;
  return (state.erw ??= neu(state));
}
export function er(state) { // eigener Zufallsstrom (0..1)
  const F = state.erw; F.rng = (F.rng + 0x6d2b79f5) >>> 0;
  let t = F.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const h = (state, ...teile) => zufall01('erw', state.seed ?? 1, ...teile); // fester Hash mit der Startzahl: in jedem Dorf anders, nie aus dem Haupt-Strom
export function erwStat(state, key, n = 1) { const st = (state.erw.st ??= {}); st[key] = (st[key] || 0) + n; return st[key]; }
export const tagVon = (state) => Math.floor(state.t / DAY);
export const npcByName = (state, name) => state.npcs.find((n) => n.name === name) ?? null;
export const sortiert = (state) => [...state.npcs].sort((a, b) => a.id - b.id);
export const ne = (n) => (n.erw ??= { b: [], z: {}, stufe: 1 });
export const decke = (liste, max) => { while (liste.length > max) liste.shift(); return liste; };
// Bewohner heißen in Texten beim Namen: Erinnerungstexte mit geschlechtlichen Pronomen werden nicht übernommen
export const PRONOMEN = /\b(er|sie|ihn|ihm|ihr|ihre|ihren|ihrem|ihrer|seine|seinen|seinem|seiner|sein)\b/i;
// Ereignis vor dem Kürzen des Protokolls (events.js, höchstens 2000) bewahren: der Hauptstand füllt das Protokoll mit Ereignissen, die nicht in TRIM_ORDER stehen; die Arten dieses Pakets stehen dort
// vor 'wetter' und würden sonst als erste gekürzt. Nur für seltene Ereignisse mit Folge (Stufe, Wagnis, laufende Ermutigung); der Deckel bleibt bei der Zahl der Stufen und Wagnisse.
export function bewahre(state, id, an = true) { const ev = findEvent(state, id); if (ev) { if (an) ev.keep = true; else delete ev.keep; } }
export const lebendig = (n) => !n.tot && !n.dead && !n.reise;
