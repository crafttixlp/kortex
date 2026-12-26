// Vertiefungen Teil 1 (Etappe 14b: Gesprächsführung, Erinnerung, Lernwege, Beziehungen, vom Anfänger zum Meister): gemeinsame Kleinigkeiten.
// Schalter state.settings.vertiefung1: 'an' (Standard, auch wenn der Schlüssel fehlt) oder 'aus'. Bei 'aus' kehrt jeder Haken sofort zurück,
// legt nichts an und zieht keinen Zufall; der Standard 'an' wird nie in die Einstellungen geschrieben (ein fehlender Schlüssel gilt als 'an'),
// damit die bestehenden Fingerabdruck-Tests unverändert bleiben. Die ersten 60 Tage (V1_START) bleiben unberührt.
// Zufall nie aus dem Haupt-Strom: entweder fester Hash (zufall01) oder vr() (eigener Strom state.v1.rng).
import { fnv, zufall01, clamp, R2 } from './welt-basis.js';

export { zufall01, clamp, R2 };
export const DAY = 1440;
export const V1_START = 60 * DAY + 7 * 60; // wie bei den Feinheiten: alle Bilanztests bis 60 Tage laufen bitgleich zum Ausgangsstand
export const v1Salz = () => fnv('v1-basis'); // fester Hash des Modulnamens (erst beim Gebrauch gerechnet: die Module laden sich gegenseitig, siehe hobbies.js)

export const v1An = (state) => state.settings?.vertiefung1 !== 'aus';
// Laufende Arbeit (nachts, alle 30 Spielminuten, nach Gesprächen): nur mit Schalter und nach der Eingewöhnung
export const v1Aktiv = (state) => v1An(state) && state.t > V1_START;
// Die Wirkungsanzeige für den Spieler lässt sich getrennt abschalten (nur 'aus' schaltet ab)
export const wirkungAn = (state) => state.settings?.wirkungsanzeige !== 'aus';

// Einstellung anlegen (ohne Zufall): ganz am Ende von createState und im Ladeschritt „< 30“. Schreibt bewusst nichts (siehe oben).
export function initVertiefung1(state) { state.settings ??= {}; }
// Dorf-Zustand: nur mit Schalter und nach der Eingewöhnung
export function v1Zustand(state) {
  if (!v1Aktiv(state)) return null;
  return (state.v1 ??= { rng: ((state.seed ?? 1) ^ v1Salz()) >>> 0, st: {}, halb: -1, scan: 0, paare: {}, geschichte: {}, erst: {}, dorf: { ereignisse: [], legenden: 0 }, vorhaben: [], ritual: {}, versoehnung: {}, protokoll: [], gehoert: [] });
}
export function vr(state) { // eigener Zufallsstrom (0..1), unabhängig vom Haupt-Strom
  const F = state.v1; F.rng = (F.rng + 0x6d2b79f5) >>> 0;
  let t = F.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function v1Stat(state, key, n = 1) { const st = (state.v1.st ??= {}); st[key] = (st[key] || 0) + n; return st[key]; }

export const tagVon = (state) => Math.floor(state.t / DAY);
export const npcByName = (state, name) => state.npcs.find((n) => n.name === name) ?? null;
export const sortiert = (state) => [...state.npcs].sort((a, b) => a.id - b.id);
// Je Bewohner ein kleiner eigener Zustand (nur nach der Eingewöhnung angelegt)
export const vn = (n) => (n.v1 ??= {});
export const paarKey = (a, b) => [a, b].sort().join('|');
// Die ältesten Einträge einer Liste gehen zuerst
export const decke = (liste, max) => { while (liste.length > max) liste.shift(); return liste; };
// Ein Jahr im Spiel (so lang wie der Jahreslauf, auch wenn der aus ist)
export const jahrTage = (state) => state.jahrTage ?? 24;
