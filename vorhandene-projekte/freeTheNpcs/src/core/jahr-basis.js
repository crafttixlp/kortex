// Jahreslauf (Jahreszeiten, Natur und Vorräte, Feiertage, Bauen): gemeinsame Kleinigkeiten.
// Schalter state.settings.jahr: 'an' (Standard) oder 'aus'. Bei 'aus' kehrt jeder Haken sofort zurück, legt nichts an und zieht keinen Zufall.
// Die Jahreszeit folgt allein aus der Zeit (kein Zustand nötig). Der Dorf-Zustand state.jahr (Feiertage, Bau, Zähler, eigener Zufallsstrom)
// und state.natur entstehen erst beim ersten Schritt mit 'an'. Zufall nie aus dem Haupt-Strom: entweder fester Hash (zufall01) oder jr() (eigener Strom).
import { fnv, zufall01, clamp, R2, lebt, tagesDeckel } from './welt-basis.js';

export { zufall01, clamp, R2, lebt, tagesDeckel };
export const DAY = 1440;
export const ZEITEN = ['Frühling', 'Sommer', 'Herbst', 'Winter'];
export const J_SALZ = fnv('jahr-basis'); // fester Hash des Modulnamens, nicht nach Testergebnissen gewählt

export const jahrAn = (state) => state.settings?.jahr === 'an';
// Einstellung anlegen (ohne Zufall), ganz am Ende von createState und beim Laden alter Stände
export function initJahr(state) { state.settings ??= {}; state.settings.jahr ??= 'an'; }

// Dorf-Zustand, erst beim ersten Gebrauch (nur bei 'an'). feier: Dorfgedächtnis der Feiertage, bau: die eine Baustelle, st: Zähler, glut: Feuer.
export function jahrZustand(state) {
  if (!jahrAn(state)) return null;
  return (state.jahr ??= { rng: ((state.seed ?? 1) ^ J_SALZ) >>> 0, t0: state.t, z: -1, feier: [], vorschlag: null, bau: null, glut: {}, st: {} });
}
export function jr(state) { // eigener Zufallsstrom (0..1), unabhängig vom Haupt-Strom
  const J = state.jahr; J.rng = (J.rng + 0x6d2b79f5) >>> 0;
  let t = J.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function jstat(state, key, n = 1) { const st = (jahrZustand(state).st ??= {}); st[key] = (st[key] || 0) + n; return st[key]; }

// Wo im Jahr wir sind: z = 0..3 (Frühling bis Winter), im = Tag im Jahr, inZeit = Tag in der Jahreszeit, jahr = Nummer des Spieljahrs (ab 1)
export function zeitInfo(state) {
  const J = state.jahrTage ?? 24, tag = Math.floor(state.t / DAY), im = tag % J, len = J / 4, z = Math.min(3, Math.floor(im / len));
  return { z, name: ZEITEN[z], im, inZeit: Math.floor(im - z * len), jahr: Math.floor(tag / J) + 1, tag, len, J, hour: (state.t / 60) % 24 };
}
// Tage bis die Jahreszeit z beginnt (0 = heute)
export const tageBis = (state, z) => { const i = zeitInfo(state); return (Math.round(z * i.len) - i.im + i.J) % i.J; };
export const erwachsen = (n) => (n.age ?? 30) >= 18;
export const kindHaft = (n) => (n.age ?? 30) < 14;
